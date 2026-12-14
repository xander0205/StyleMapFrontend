import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { BillingPanel } from './billing-panel';

const free = { code: 'FREE', name: 'Negocio Free', description: null, monthlyPrice: 0, currency: 'COP', isDefault: true, active: true,
  purchasable: true, audience: 'BUSINESS', features: [{ feature: 'MAX_BRANCHES', label: 'sedes', enabled: true, limit: 2 }] };
const pro = { ...free, code: 'PRO', name: 'Negocio Pro', monthlyPrice: 90000, isDefault: false };
const deposit = { id: 'd1', purpose: 'APPOINTMENT_DEPOSIT', description: 'Anticipo 30 %', amount: 9000, refundedAmount: 0,
  currency: 'COP', status: 'APPROVED', createdAt: '2026-12-01T15:00:00Z' };
const sub = { ...deposit, id: 's1', purpose: 'SUBSCRIPTION', description: 'Plan Negocio Pro', amount: 90000 };
const overview = { businessId: 'b1', businessName: 'Barberia', plan: free, status: 'ACTIVE', periodEnd: null, graceUntil: null,
  usage: [{ feature: 'MAX_BRANCHES', label: 'sedes', used: 2, limit: 2, exceeded: false }], payments: [deposit, sub], history: [] };

async function settle(fixture: { detectChanges(): void }) {
  for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r));
  fixture.detectChanges();
}

async function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const fixture = TestBed.createComponent(BillingPanel);
  fixture.componentRef.setInput('businessId', 'b1');
  fixture.componentRef.setInput('branches', []);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/v1/businesses/b1/billing').flush(overview);
  http.expectOne('/api/v1/public/plans?audience=BUSINESS').flush([free, pro]);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const button = () => Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Cambiar a Negocio Pro'))!;
  return { fixture, http, el, button };
}

describe('BillingPanel', () => {
  it('un plan con costo lleva a la página de pago con PSE, sin cobrar desde el panel', async () => {
    const { http, el, button } = await setup();
    expect(el.textContent).toContain('sedes: 2 de 2');
    // Ya no hay medio de pago ni anticipos en el panel (ADR-0024).
    expect(el.querySelector('[data-testid="pse-bank"]')).toBeNull();
    expect(el.textContent).not.toContain('Anticipo por sede');
    const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    expect(button().disabled).toBe(false);
    button().click();
    await Promise.resolve();
    expect(nav).toHaveBeenCalledWith(['/pagar-plan'], { queryParams: { para: 'negocio', negocio: 'b1', plan: 'PRO' } });
    http.expectNone('/api/v1/businesses/b1/subscription');
    http.verify();
  });

  it('muestra solo los pagos de la suscripción', async () => {
    const { el } = await setup();
    const rows = el.querySelectorAll('[data-testid="payment"]');
    expect(rows.length).toBe(1);
    expect(rows[0]!.textContent).toContain('Plan Negocio Pro');
  });
});
