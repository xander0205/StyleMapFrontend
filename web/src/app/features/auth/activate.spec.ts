import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { Activate } from './activate';

async function settle() {
  for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r));
}

describe('Activate', () => {
  it('activa la cuenta con el token del enlace y entra al área profesional', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ token: 'tok-123' }) } } }],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Activate);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const [pw, repeat] = Array.from(el.querySelectorAll<HTMLInputElement>('input[type="password"]'));
    pw.value = 'Clave-Segura-1';
    pw.dispatchEvent(new Event('input'));
    repeat.value = 'Clave-Segura-1';
    repeat.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    const http = TestBed.inject(HttpTestingController);
    const req = http.expectOne('/api/v1/auth/activate');
    expect(req.request.body).toEqual({ token: 'tok-123', password: 'Clave-Segura-1' });
    req.flush({ accessToken: 'a', tokenType: 'Bearer', expiresIn: 900 });
    await settle();
    http.match(() => true).forEach((r) => r.flush({ id: 'u1', email: 'x@corp.test', fullName: 'X' }));
    await settle();
    expect(navigate).toHaveBeenCalledWith('/profesional');
  });
});
