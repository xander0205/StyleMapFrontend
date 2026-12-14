import { Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { Router } from '@angular/router';
import { BillingApi, goToBank } from './billing-api';
import { BranchView, localDateTime, money, PAYMENT_STATUS_LABEL, Payment, Plan, problemMessage } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/**
 * Plan y facturación del negocio: plan vigente, uso frente a límites y pagos de la suscripción. Elegir o renovar un
 * plan con costo lleva a la página de pago (PSE). StyleMap no cobra los servicios del negocio (ADR-0024).
 */
@Component({
  selector: 'app-billing-panel',
  imports: [Pager, ],
  template: `
    <section aria-labelledby="plan-title">
      <h2 id="plan-title">Plan y facturación</h2>
      @if (overview.value(); as o) {
        <p>Plan actual: <strong>{{ o.plan.name }}</strong>
          @if (o.status === 'GRACE') { <span class="warn">· venció; tienes hasta el {{ when(o.graceUntil, false) }} para renovarlo</span> }
          @else if (o.periodEnd) { <span class="muted">· vigente hasta el {{ when(o.periodEnd, false) }}</span> }
        </p>
        <ul class="usage">
          @for (u of o.usage; track u.feature) {
            <li [class.exceeded]="u.exceeded">{{ u.label }}: {{ u.used }} de {{ u.limit === null ? 'ilimitado' : u.limit }}
              @if (u.exceeded) { · por encima del plan: no puedes crear más }</li>
          }
        </ul>
        <div class="plans">
          @for (p of plans.value() ?? []; track p.code) {
            <article class="plan" [class.current]="p.code === o.plan.code" data-testid="plan">
              <h3>{{ p.name }}</h3>
              <p class="price">{{ priceText(p) }}</p>
              @if (p.description) { <p class="muted">{{ p.description }}</p> }
              <ul>
                @for (f of p.features; track f.feature) {
                  <li>{{ f.enabled ? '✓' : '✗' }} {{ f.label }}@if (f.enabled && f.feature.startsWith('MAX_')) {: {{ f.limit === null ? 'ilimitado' : f.limit }}}</li>
                }
              </ul>
              @if (canManage()) {
                @if (p.code === o.plan.code && o.status === 'ACTIVE' && !(p.monthlyPrice ?? 0)) {
                  <span class="muted">Tu plan actual</span>
                } @else if (!p.purchasable) {
                  <span class="muted">Precio por definir</span>
                } @else {
                  <button type="button" (click)="change(p)" [disabled]="busy()">
                    {{ p.code === o.plan.code ? 'Renovar' : (p.monthlyPrice ? 'Cambiar a ' + p.name : 'Pasar a ' + p.name) }}</button>
                }
              }
            </article>
          }
        </div>
        @if (canManage()) {
          <p class="muted">Los planes con costo se pagan con PSE: al elegirlos o renovarlos te llevamos a la página de pago.
            StyleMap solo cobra la suscripción; el precio de tus servicios lo defines tú en el catálogo y lo cobras directamente.</p>
        }
        @if (message()) { <p role="status">{{ message() }}</p> }

        <h3>Pagos de la suscripción</h3>
        <table class="payments">
          <thead><tr><th scope="col">Fecha</th><th scope="col">Concepto</th><th scope="col">Valor</th><th scope="col">Estado</th></tr></thead>
          <tbody>
            @for (p of pageOf(subscriptionPayments(o.payments), payPage()); track p.id) {
              <tr data-testid="payment">
                <td>{{ when(p.createdAt, false) }}</td>
                <td>{{ p.description }}</td>
                <td>{{ money(p.amount, p.currency) }}@if (p.refundedAmount > 0) { <br /><small>reembolsado {{ money(p.refundedAmount, p.currency) }}</small> }</td>
                <td>{{ statusLabel[p.status] ?? p.status }}@if (p.method === 'PSE') { <br /><small>PSE · {{ p.pseBankName }}</small> }</td>
              </tr>
            } @empty { <tr><td colspan="4" class="muted">Aún no hay pagos.</td></tr> }
          </tbody>
        </table>
<app-pager [total]="(subscriptionPayments(o.payments)).length" [(page)]="payPage" label="Páginas de pagos" />
      }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    </section>
  `,
  styles: `
    .usage { list-style: none; padding: 0; }
    .usage li.exceeded, .warn { color: var(--sm-danger); }
    .plans { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: .6rem; margin: .6rem 0; }
    .plan { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .6rem .8rem; }
    .plan.current { border: 2px solid var(--sm-accent); }
    .plan ul { list-style: none; padding: 0; font-size: .9rem; }
    .price { font-size: 1.2rem; font-weight: 600; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: flex-end; }
    .payments { border-collapse: collapse; width: 100%; }
    .payments th, .payments td { padding: .35rem .5rem; border-bottom: 1px solid var(--sm-line); text-align: left; vertical-align: top; }
  `,
})
export class BillingPanel {
  protected readonly payPage = signal(0);
  protected readonly pageOf = pageOf;
  readonly businessId = input.required<string>();
  readonly branches = input.required<BranchView[]>();
  readonly canManage = input(true);
  private readonly api = inject(BillingApi);
  protected readonly money = money;
  protected readonly when = localDateTime;
  protected readonly statusLabel = PAYMENT_STATUS_LABEL;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  private readonly router = inject(Router);
  private pendingKey: { plan: string; key: string } | null = null;

  protected readonly overview = rxResource({ params: () => this.businessId(), stream: ({ params }) => this.api.overview(params) });
  protected readonly plans = rxResource({ stream: () => this.api.plans('BUSINESS') });
  protected readonly hasBranches = computed(() => this.branches().length > 0);

  protected priceText(p: Plan): string {
    if (p.monthlyPrice === null) return 'Precio por definir';
    if (p.monthlyPrice === 0) return 'Gratis';
    return `${money(p.monthlyPrice, p.currency)} / mes`;
  }

  /** Solo la suscripción: los anticipos antiguos quedan en el historial del servidor, no aquí (ADR-0024). */
  protected subscriptionPayments(list: Payment[]): Payment[] {
    return list.filter((p) => p.purpose === 'SUBSCRIPTION');
  }

  async change(p: Plan): Promise<void> {
    // Un plan con costo se paga en la página de pago, siempre con PSE.
    if (p.monthlyPrice) {
      await this.router.navigate(['/pagar-plan'], { queryParams: { para: 'negocio', negocio: this.businessId(), plan: p.code } });
      return;
    }
    // La misma clave se reutiliza si la persona reintenta el mismo plan: nunca se cobra dos veces.
    if (!this.pendingKey || this.pendingKey.plan !== p.code) this.pendingKey = { plan: p.code, key: crypto.randomUUID() };
    await this.run(async () => {
      const r = await firstValueFrom(this.api.changePlan(this.businessId(), p.code,
        { method: 'CARD' }, this.pendingKey!.key)); // plan gratis: no hay cobro
      this.overview.set(r.overview);
      if (r.payment?.status === 'PENDING') {
        this.pendingKey = null;
        goToBank((u) => this.router.navigateByUrl(u), r.payment, '/negocio');
        return;
      }
      if (r.payment?.status === 'DECLINED') {
        this.message.set(`El pago fue rechazado (${r.payment.failureReason ?? 'sin detalle'}). Tu plan no cambió.`);
      } else {
        this.message.set(`Listo: ahora estás en el plan ${r.overview.plan.name}.`);
      }
      this.pendingKey = null;
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
