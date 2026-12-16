import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Register } from './register';

function type(el: Element | null, value: string) {
  const input = el as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

const LEGAL = {
  policyVersion: '2026-12-14', controllerName: 'INSERTIC', controllerId: null, contactEmail: 'privacidad@test.local',
  pilot: { enabled: true, termsVersion: '2026-12-16', startDate: '2026-12-16', endDate: '2027-02-14', days: 60 },
};

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const fixture = TestBed.createComponent(Register);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  type(el.querySelector('input[formControlName="fullName"]'), 'Ana Pérez');
  type(el.querySelector('input[formControlName="email"]'), 'ana@test.local');
  type(el.querySelector('input[formControlName="password"]'), 'Clave-Segura-123');
  return { fixture, el, http: TestBed.inject(HttpTestingController) };
}

describe('Register', () => {
  it('exige marcar la autorización de datos (sin marcar por defecto) y la envía al registrarse', async () => {
    const { fixture, el, http } = setup();
    http.expectOne('/api/v1/public/legal').flush({ ...LEGAL, pilot: { ...LEGAL.pilot, enabled: false } });
    await fixture.whenStable();
    fixture.detectChanges();
    const consent = el.querySelector('[data-testid="privacy-consent"]') as HTMLInputElement;
    expect(consent.checked).toBe(false);
    expect(el.querySelector('a[href="/privacidad"]')).toBeTruthy();
    expect(el.querySelector('a[href="/terminos"]')).toBeTruthy();
    expect(el.querySelector('[data-testid="pilot-consent"]')).toBeNull();
    const submit = el.querySelector('button.main') as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    consent.click();
    fixture.detectChanges();
    expect(submit.disabled).toBe(false);
    submit.click();
    const req = http.expectOne('/api/v1/auth/register');
    expect(req.request.body).toEqual({ email: 'ana@test.local', password: 'Clave-Segura-123', fullName: 'Ana Pérez',
      acceptPrivacyPolicy: true, acceptPilotTerms: false });
  });

  it('durante la prueba piloto exige además aceptar sus términos, en una casilla aparte sin marcar', async () => {
    const { fixture, el, http } = setup();
    http.expectOne('/api/v1/public/legal').flush(LEGAL);
    await fixture.whenStable();
    fixture.detectChanges();
    const pilot = el.querySelector('[data-testid="pilot-consent"]') as HTMLInputElement;
    expect(pilot.checked).toBe(false);
    expect(el.querySelector('a[href="/prueba-piloto"]')).toBeTruthy();
    expect(el.textContent).toContain('14 de febrero de 2027');
    const submit = el.querySelector('button.main') as HTMLButtonElement;
    (el.querySelector('[data-testid="privacy-consent"]') as HTMLInputElement).click();
    fixture.detectChanges();
    expect(submit.disabled).toBe(true);
    pilot.click();
    fixture.detectChanges();
    expect(submit.disabled).toBe(false);
    submit.click();
    expect(http.expectOne('/api/v1/auth/register').request.body).toMatchObject({ acceptPrivacyPolicy: true, acceptPilotTerms: true });
  });
});
