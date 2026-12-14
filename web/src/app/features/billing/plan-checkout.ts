import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { BillingApi, goToBank } from './billing-api';
import { PaymentMethod } from './payment-method';
import { localDateTime, money, PayWith, problemMessage } from '../../core/api/api.models';

/**
 * Página de pago de la suscripción (ADR-0024). Se llega aquí al elegir un plan con costo o al renovarlo; es el único
 * lugar donde StyleMap cobra, y solo por PSE. Query: para=negocio|profesional, negocio=<id> (si es negocio), plan=<código>.
 */
@Component({
  selector: 'app-plan-checkout',
  imports: [PaymentMethod, RouterLink],
  template: `
    <section class="checkout" aria-labelledby="checkout-title">
      <a [routerLink]="back()" [queryParams]="{ s: 'ajustes' }" class="back">← Volver a los planes</a>
      @if (plan(); as p) {
        <h1 id="checkout-title">{{ renewal() ? 'Renovar' : 'Pagar' }} el plan {{ p.name }}</h1>
        <div class="summary">
          <p class="price">{{ money(p.monthlyPrice ?? 0, p.currency) }} <span class="muted">/ mes</span></p>
          @if (p.description) { <p class="muted">{{ p.description }}</p> }
          <ul>
            @for (f of p.features; track f.feature) {
              @if (f.enabled) { <li>✓ {{ f.label }}@if (f.feature.startsWith('MAX_')) {: {{ f.limit === null ? 'ilimitado' : f.limit }}}</li> }
            }
          </ul>
          @if (renewal() && overview.value()?.periodEnd) {
            <p class="muted">Tu plan sigue vigente hasta el {{ when(overview.value()!.periodEnd!, false) }}; al pagar se extiende un mes más.</p>
          }
          <p class="muted">StyleMap solo cobra la suscripción a la plataforma. Los servicios los cobra cada negocio o profesional directamente.</p>
        </div>
        @if (!p.purchasable || !p.monthlyPrice) {
          <p class="muted">Este plan no tiene un precio para pagar en línea.</p>
        } @else {
          <app-payment-method (changed)="pay.set($event)" />
          <button type="button" (click)="payNow()" [disabled]="busy() || !pay()" data-testid="pay-pse">
            Pagar {{ money(p.monthlyPrice, p.currency) }} con PSE</button>
        }
      } @else if (plans.error() || (plans.value() && !plan())) {
        <h1 id="checkout-title">Pagar plan</h1>
        <p role="alert" class="error">No encontramos ese plan.</p>
      }
      @if (message()) { <p role="status">{{ message() }}</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    </section>
  `,
  styles: `
    .checkout { max-width: 34rem; margin: 1rem auto; display: grid; gap: .6rem; }
    .summary { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .6rem .9rem; background: var(--sm-paper); }
    .summary ul { list-style: none; padding: 0; margin: .3rem 0; }
    .price { font-size: 1.4rem; font-weight: 700; margin: 0; }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
    button { justify-self: start; font: inherit; font-weight: 600; padding: .55rem 1rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    button:disabled { opacity: .55; cursor: not-allowed; }
  `,
})
export class PlanCheckout {
  readonly para = input<string | undefined>(undefined);
  readonly negocio = input<string | undefined>(undefined);
  readonly planCode = input<string | undefined>(undefined, { alias: 'plan' });
  private readonly api = inject(BillingApi);
  private readonly router = inject(Router);
  protected readonly money = money;
  protected readonly when = localDateTime;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly pay = signal<PayWith | null>(null);
  private key: string | null = null;

  protected readonly isBusiness = computed(() => this.para() === 'negocio');
  protected readonly back = computed(() => (this.isBusiness() ? '/negocio' : '/profesional'));
  protected readonly plans = rxResource({
    params: () => (this.isBusiness() ? 'BUSINESS' : 'PROFESSIONAL') as 'BUSINESS' | 'PROFESSIONAL',
    stream: ({ params }) => this.api.plans(params),
  });
  protected readonly overview = rxResource({
    params: () => ({ business: this.isBusiness(), id: this.negocio() }),
    stream: ({ params }) => (params.business ? this.api.overview(params.id ?? '') : this.api.professionalOverview()),
  });
  protected readonly plan = computed(() => (this.plans.value() ?? []).find((p) => p.code === this.planCode()) ?? null);
  protected readonly renewal = computed(() => this.overview.value()?.plan.code === this.planCode());

  async payNow(): Promise<void> {
    const p = this.plan();
    const pay = this.pay();
    if (!p || !pay) return;
    // La misma clave se reutiliza si la persona reintenta: nunca se cobra dos veces.
    this.key ??= crypto.randomUUID();
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      const r = this.isBusiness()
        ? await firstValueFrom(this.api.changePlan(this.negocio() ?? '', p.code, pay, this.key))
        : await firstValueFrom(this.api.changeProfessionalPlan(p.code, pay, this.key));
      this.key = null;
      if (r.payment?.status === 'PENDING') {
        goToBank((u) => this.router.navigateByUrl(u), r.payment, `${this.back()}?s=ajustes`);
      } else if (r.payment?.status === 'DECLINED') {
        this.error.set(`El pago fue rechazado (${r.payment.failureReason ?? 'sin detalle'}). Tu plan no cambió.`);
      } else {
        this.message.set(`Listo: ahora tienes el plan ${r.overview.plan.name}.`);
      }
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
