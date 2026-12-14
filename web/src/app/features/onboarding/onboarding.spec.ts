import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Onboarding } from './onboarding';

describe('Onboarding', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Onboarding], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });

  it('ofrece las tres formas de usar StyleMap y, como profesional, crea el perfil y muestra los planes', async () => {
    const fixture = TestBed.createComponent(Onboarding);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/specialties').flush([{ code: 'BARBERIA', name: 'Barbería' }]);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('¿Cómo planeas usar StyleMap?');
    expect(el.querySelectorAll('.opt').length).toBe(3);

    (el.querySelector('[data-testid="opt-pro"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const name = el.querySelector('input') as HTMLInputElement;
    name.value = 'Ana Estilista';
    name.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (el.querySelector('button[type=submit]') as HTMLButtonElement).click();
    const save = http.expectOne('/api/v1/me/professional-profile');
    expect(save.request.method).toBe('PUT');
    expect(save.request.body.displayName).toBe('Ana Estilista');
    save.flush({});
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/v1/me/independent-workspace').flush({});
    await new Promise((r) => setTimeout(r));
    http.match('/api/v1/me').forEach((r) => r.flush({ id: 'u', email: 'a@b.co', fullName: 'Ana', professional: true, roles: [] }));
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/public/plans').flush([
      { code: 'PRO_FREE', name: 'Gratis', description: null, monthlyPrice: 0, currency: 'COP', isDefault: true, active: true, purchasable: true, features: [], audience: 'PROFESSIONAL' },
      { code: 'PRO_BASIC', name: 'Básico', description: null, monthlyPrice: 30000, currency: 'COP', isDefault: false, active: true, purchasable: true, features: [], audience: 'PROFESSIONAL' },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Elige tu plan');
    expect(el.querySelectorAll('.plan').length).toBe(2);
  });
});
