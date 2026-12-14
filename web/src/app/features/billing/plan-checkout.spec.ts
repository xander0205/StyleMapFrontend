import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { PlanCheckout } from './plan-checkout';

const free = { code: 'FREE', name: 'Negocio Free', description: null, monthlyPrice: 0, currency: 'COP', isDefault: true, active: true,
  purchasable: true, audience: 'BUSINESS', features: [{ feature: 'MAX_BRANCHES', label: 'sedes', enabled: true, limit: 2 }] };
const pro = { ...free, code: 'PRO', name: 'Negocio Pro', monthlyPrice: 90000, isDefault: false };
const overview = { businessId: 'b1', businessName: 'Barberia', plan: free, status: 'ACTIVE', periodEnd: null, graceUntil: null,
  usage: [], payments: [], history: [] };

async function settle(fixture: { detectChanges(): void }) {
  for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r));
  fixture.detectChanges();
}

function change(el: Element | null, value: string) {
  const input = el as HTMLInputElement | HTMLSelectElement;
  input.value = value;
  input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input'));
}

describe('PlanCheckout', () => {
  it('pide banco y documento, cobra por PSE con Idempotency-Key y lleva al banco', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(PlanCheckout);
    fixture.componentRef.setInput('para', 'negocio');
    fixture.componentRef.setInput('negocio', 'b1');
    fixture.componentRef.setInput('plan', 'PRO');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/public/plans?audience=BUSINESS').flush([free, pro]);
    http.expectOne('/api/v1/businesses/b1/billing').flush(overview);
    await settle(fixture);
    http.expectOne('/api/v1/payments/pse/banks').flush([{ code: 'SIM-BANCOLOMBIA', name: 'Bancolombia' }]);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Pagar el plan Negocio Pro');
    expect(el.querySelector('input[value="CARD"]')).toBeNull();
    const button = () => el.querySelector('[data-testid="pay-pse"]') as HTMLButtonElement;
    expect(button().disabled).toBe(true);
    change(el.querySelector('[data-testid="pse-bank"]'), 'SIM-BANCOLOMBIA');
    change(el.querySelector('[data-testid="pse-doc"]'), '1020304050');
    fixture.detectChanges();
    expect(button().disabled).toBe(false);
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    button().click();
    const req = http.expectOne('/api/v1/businesses/b1/subscription');
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(req.request.body).toEqual({ planCode: 'PRO', method: 'PSE', pse: { bankCode: 'SIM-BANCOLOMBIA',
      personType: 'NATURAL', documentType: 'CC', documentNumber: '1020304050' } });
    req.flush({ overview, payment: { id: 'p1', status: 'PENDING', redirectUrl: '/pagos/banco-simulado/p1' } });
    await settle(fixture);
    expect(nav).toHaveBeenCalledWith('/pagos/banco-simulado/p1?volver=%2Fnegocio%3Fs%3Dajustes');
    http.verify();
  });
});
