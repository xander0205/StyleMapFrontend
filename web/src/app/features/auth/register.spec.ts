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

describe('Register', () => {
  it('exige marcar la autorización de datos (sin marcar por defecto) y la envía al registrarse', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(Register);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const consent = el.querySelector('[data-testid="privacy-consent"]') as HTMLInputElement;
    expect(consent.checked).toBe(false);
    expect(el.querySelector('a[href="/privacidad"]')).toBeTruthy();
    expect(el.querySelector('a[href="/terminos"]')).toBeTruthy();
    type(el.querySelector('input[formControlName="fullName"]'), 'Ana Pérez');
    type(el.querySelector('input[formControlName="email"]'), 'ana@test.local');
    type(el.querySelector('input[formControlName="password"]'), 'Clave-Segura-123');
    fixture.detectChanges();
    const submit = el.querySelector('button.main') as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    consent.click();
    fixture.detectChanges();
    expect(submit.disabled).toBe(false);
    submit.click();
    const req = TestBed.inject(HttpTestingController).expectOne('/api/v1/auth/register');
    expect(req.request.body).toEqual({ email: 'ana@test.local', password: 'Clave-Segura-123', fullName: 'Ana Pérez',
      acceptPrivacyPolicy: true });
  });
});
