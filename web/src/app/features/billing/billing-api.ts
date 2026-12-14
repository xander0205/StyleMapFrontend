import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BillingOverview, Payment, PaymentsInfo, PayWith, Plan, PseBank, SubscriptionLine } from '../../core/api/api.models';

export interface ChangeResult { overview: BillingOverview; payment: Payment | null }

const enc = encodeURIComponent;

/** Los cobros de la suscripción viajan con Idempotency-Key: reintentar nunca cobra dos veces. */
function idem(key: string): { headers: HttpHeaders } {
  return { headers: new HttpHeaders({ 'Idempotency-Key': key }) };
}

@Injectable({ providedIn: 'root' })
export class BillingApi {
  private readonly http = inject(HttpClient);

  plans(audience?: 'BUSINESS' | 'PROFESSIONAL'): Observable<Plan[]> {
    return this.http.get<Plan[]>('/api/v1/public/plans', audience ? { params: { audience } } : {});
  }

  professionalOverview(): Observable<BillingOverview> {
    return this.http.get<BillingOverview>('/api/v1/me/professional-billing');
  }

  changeProfessionalPlan(planCode: string, pay: PayWith, key: string): Observable<ChangeResult> {
    return this.http.post<ChangeResult>('/api/v1/me/professional-subscription', { planCode, ...pay }, idem(key));
  }

  banks(): Observable<PseBank[]> {
    return this.http.get<PseBank[]>('/api/v1/payments/pse/banks');
  }

  payment(id: string): Observable<Payment> {
    return this.http.get<Payment>(`/api/v1/payments/${enc(id)}`);
  }

  /** Respaldo del webhook: el backend consulta a la pasarela el estado del pago al volver del banco. */
  check(id: string): Observable<Payment> {
    return this.http.post<Payment>(`/api/v1/payments/${enc(id)}/check`, null);
  }

  /** Pasarela configurada (simulada o Wompi), términos a aceptar y si exige celular. */
  paymentsInfo(): Observable<PaymentsInfo> {
    return this.http.get<PaymentsInfo>('/api/v1/public/payments/info');
  }

  simulatedBank(id: string, approve: boolean): Observable<Payment> {
    return this.http.post<Payment>(`/api/v1/payments/${enc(id)}/simulated-bank`, { approve });
  }

  overview(businessId: string): Observable<BillingOverview> {
    return this.http.get<BillingOverview>(`/api/v1/businesses/${enc(businessId)}/billing`);
  }

  changePlan(businessId: string, planCode: string, pay: PayWith, key: string): Observable<ChangeResult> {
    return this.http.post<ChangeResult>(`/api/v1/businesses/${enc(businessId)}/subscription`, { planCode, ...pay }, idem(key));
  }

  adminPlans(): Observable<Plan[]> {
    return this.http.get<Plan[]>('/api/v1/platform/plans');
  }

  updatePlan(code: string, body: { monthlyPrice: number | null; active?: boolean;
    features?: Record<string, { enabled: boolean; limit: number | null }> }): Observable<Plan> {
    return this.http.put<Plan>(`/api/v1/platform/plans/${enc(code)}`, body);
  }

  subscriptions(): Observable<SubscriptionLine[]> {
    return this.http.get<SubscriptionLine[]>('/api/v1/platform/subscriptions');
  }
}

/** Clave de sessionStorage con la ruta interna a la que vuelve la persona tras pagar en un banco externo. */
export const PAY_RETURN_KEY = 'sm_pay_volver';

/** Salida a la página externa del banco (separada para poder probarla). */
export const bankRedirect = { open: (url: string): void => window.location.assign(url) };

/**
 * Lleva al pagador a su banco (PSE). Con la pasarela simulada la URL es una página de esta misma web;
 * con un proveedor real (Wompi) es la página externa del banco, que al terminar vuelve a /pagos/resultado/:id.
 * volver: a dónde regresa al terminar.
 */
export function goToBank(navigate: (url: string) => unknown, payment: Payment, volver: string): void {
  const url = payment.redirectUrl;
  if (!url) return;
  if (url.startsWith('/')) {
    navigate(`${url}?volver=${encodeURIComponent(volver)}`);
  } else {
    try {
      sessionStorage.setItem(PAY_RETURN_KEY, volver);
    } catch {
      /* sin almacenamiento: la página de resultado ofrece volver al inicio */
    }
    bankRedirect.open(url);
  }
}
