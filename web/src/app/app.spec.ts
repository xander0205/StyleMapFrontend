import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
  });

  it('muestra la marca, las áreas y el acceso a ingresar', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand')?.textContent).toContain('StyleMap');
    // Sin sesión el menú ofrece Explorar y Cómo usar; las demás áreas dependen del rol.
    expect([...el.querySelectorAll('nav a')].map((a) => a.textContent?.trim())).toEqual(['Explorar', 'Cómo usar']);
    expect(el.querySelector('.account')?.textContent).toContain('Ingresar');
  });

  it('el punto del pie de página se pone verde si la API responde y rojo si falla', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const http = TestBed.inject(HttpTestingController);
    await router.navigateByUrl('/privacidad');
    http.match('/api/v1/system/info').forEach((r) => r.flush({ name: 'StyleMap API', version: '1' }));
    fixture.detectChanges();
    const dot = () => (fixture.nativeElement as HTMLElement).querySelector('[data-testid=api-status]')!;
    expect(dot().classList).toContain('up');
    expect(dot().getAttribute('aria-label')).toBe('Sistema en línea');

    await router.navigateByUrl('/terminos');
    http.match('/api/v1/system/info').forEach((r) => r.flush(null, { status: 503, statusText: 'Service Unavailable' }));
    fixture.detectChanges();
    expect(dot().classList).toContain('down');
  });
});
