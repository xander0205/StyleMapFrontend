import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Session } from '../../core/auth/session';
import { GUIDE } from '../../shared/guide';
import { GuidePage } from './guide-page';

function setup(query: Record<string, string> = {}) {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } }],
  });
}

const steps = (el: HTMLElement) => [...el.querySelectorAll('[data-testid="guide-steps"] h2')].map((h) => h.textContent?.trim());

describe('GuidePage (Cómo usar StyleMap)', () => {
  it('sin sesión abre la guía de clientes y cambia de pestaña', async () => {
    setup();
    const fixture = TestBed.createComponent(GuidePage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(steps(el)).toEqual(GUIDE.clientes.map((s) => s.title));
    expect(el.textContent).toContain('Crear mi cuenta');
    (el.querySelector('[data-testid="guide-tab-negocios"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(steps(el)).toEqual(GUIDE.negocios.map((s) => s.title));
    expect(el.textContent).toContain('Registrar mi negocio');
  });

  it('una cuenta de negocio abre su guía y el botón lleva a su negocio', async () => {
    setup();
    TestBed.inject(Session).user.set({ id: 'u1', email: 'a@test.local', fullName: 'Ana', roles: [{ role: 'BUSINESS_OWNER' }] } as never);
    const fixture = TestBed.createComponent(GuidePage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(steps(el)).toEqual(GUIDE.negocios.map((s) => s.title));
    expect(el.querySelector('a[href="/negocio"]')).not.toBeNull();
  });

  it('?para=profesionales elige esa pestaña', async () => {
    setup({ para: 'profesionales' });
    const fixture = TestBed.createComponent(GuidePage);
    await fixture.whenStable();
    expect(steps(fixture.nativeElement)).toEqual(GUIDE.profesionales.map((s) => s.title));
  });
});
