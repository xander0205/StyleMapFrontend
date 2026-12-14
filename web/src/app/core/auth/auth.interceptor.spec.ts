import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { Session } from './session';

describe('authInterceptor + Session', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let session: Session;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    session = TestBed.inject(Session);
    const login = session.login('a@b.co', 'x');
    ctrl.expectOne('/api/v1/auth/login').flush({ accessToken: 'AT1', tokenType: 'Bearer', expiresIn: 600 });
    await Promise.resolve();
    ctrl.expectOne('/api/v1/me').flush({ id: '1', email: 'a@b.co', fullName: 'Ana', locale: 'es-CO', timezone: 'America/Bogota', roles: [] });
    await login;
  });

  it('agrega el Bearer a las llamadas /api y no a /api/v1/auth', async () => {
    const p = firstValueFrom(http.get('/api/v1/businesses'));
    const req = ctrl.expectOne('/api/v1/businesses');
    expect(req.request.headers.get('Authorization')).toBe('Bearer AT1');
    req.flush([]);
    await p;
    const logout = session.logout();
    expect(ctrl.expectOne('/api/v1/auth/logout').request.headers.has('Authorization')).toBe(false);
  });

  it('ante un 401 hace un único refresh con cabecera CSRF y reintenta con el token nuevo', async () => {
    const p = firstValueFrom(http.get<string[]>('/api/v1/businesses'));
    ctrl.expectOne('/api/v1/businesses').flush(null, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    const refresh = ctrl.expectOne('/api/v1/auth/refresh');
    expect(refresh.request.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
    refresh.flush({ accessToken: 'AT2', tokenType: 'Bearer', expiresIn: 600 });
    await new Promise((r) => setTimeout(r));
    const retry = ctrl.expectOne('/api/v1/businesses');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer AT2');
    retry.flush(['ok']);
    expect(await p).toEqual(['ok']);
  });

  it('si el refresh falla, cierra la sesión local', async () => {
    const p = firstValueFrom(http.get('/api/v1/businesses')).catch((e) => e);
    ctrl.expectOne('/api/v1/businesses').flush(null, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    ctrl.expectOne('/api/v1/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });
    const err = await p;
    expect(err.status).toBe(401);
    expect(session.isAuthenticated()).toBe(false);
  });
});
