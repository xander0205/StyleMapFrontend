import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { PaymentResult } from './payment-result';
import { Session } from '../../core/auth/session';

async function settle(fixture: { detectChanges(): void }) {
  for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r));
  fixture.detectChanges();
}

describe('PaymentResult', () => {
  it('sin sesión (pagó desde la app) explica cómo ver el resultado y no consulta nada', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(PaymentResult);
    fixture.componentRef.setInput('paymentId', 'p1');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('vuelve a la app');
    TestBed.inject(HttpTestingController).verify();
  });

  it('con sesión pide al backend consultar la pasarela y muestra el resultado', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(Session).user.set({ id: 'u1' } as never);
    const fixture = TestBed.createComponent(PaymentResult);
    fixture.componentRef.setInput('paymentId', 'p1');
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/v1/payments/p1/check' }).flush({
      id: 'p1', status: 'APPROVED', description: 'Plan Pro', amount: 90000, currency: 'COP', pseBankName: 'Banco que aprueba' });
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="payment-status"]')?.textContent).toBe('Aprobado');
    expect(el.textContent).toContain('Tu plan ya quedó activo');
  });
});
