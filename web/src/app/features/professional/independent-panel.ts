import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { BillingApi, goToBank } from '../billing/billing-api';
import { MyWorkHistory } from '../work-history/my-work-history';
import { IndependentOperations } from './independent-operations';
import { Session } from '../../core/auth/session';
import { localDateTime, money, PAYMENT_STATUS_LABEL, Plan, problemMessage } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

interface IndependentService {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  currency: string;
  active: boolean;
}

/**
 * Perfil independiente del profesional: SU plan (Free, Basic, Pro) y su espacio con servicios propios y sus precios.
 * Nada de esto depende del plan de los negocios donde trabaja. Un plan con costo se paga en la página de pago (PSE);
 * StyleMap no cobra los servicios del profesional (ADR-0024).
 */
@Component({
  selector: 'app-independent-panel',
  imports: [Pager, MyWorkHistory, IndependentOperations],
  template: `
    <section aria-labelledby="mi-plan-title">
      <h2 id="mi-plan-title">Mi plan como profesional</h2>
      <p class="muted">Tu plan es solo tuyo: rige tu agenda independiente y tu perfil. Los negocios donde trabajas usan su propio plan.</p>
      @if (overview.value(); as o) {
        <p>Plan actual: <strong>{{ o.plan.name }}</strong>
          @if (o.status === 'GRACE') { <span class="warn">· venció; tienes hasta el {{ when(o.graceUntil, false) }} para renovarlo</span> }
          @else if (o.periodEnd) { <span class="muted">· vigente hasta el {{ when(o.periodEnd, false) }}</span> }
        </p>
        <ul class="usage">
          @for (u of o.usage; track u.feature) {
            <li>{{ u.label }}: {{ u.used }} de {{ u.limit === null ? 'ilimitado' : u.limit }}</li>
          }
        </ul>
        <div class="plans">
          @for (p of plans.value() ?? []; track p.code) {
            <article class="plan" [class.current]="p.code === o.plan.code" data-testid="pro-plan">
              <h3>{{ p.name }}</h3>
              <p class="price">{{ priceText(p) }}</p>
              @if (p.description) { <p class="muted">{{ p.description }}</p> }
              <ul>
                @for (f of p.features; track f.feature) {
                  <li>{{ f.enabled ? '✓' : '✗' }} {{ f.label }}@if (f.enabled && f.feature.startsWith('MAX_')) {: {{ f.limit === null ? 'ilimitado' : f.limit }}}</li>
                }
              </ul>
              @if (p.code === o.plan.code && o.status === 'ACTIVE' && !(p.monthlyPrice ?? 0)) {
                <span class="muted">Tu plan actual</span>
              } @else if (!p.purchasable) {
                <span class="muted">Precio por definir</span>
              } @else {
                <button type="button" (click)="change(p)" [disabled]="busy()">
                  {{ p.code === o.plan.code ? 'Renovar' : 'Cambiar a ' + p.name }}</button>
              }
            </article>
          }
        </div>
        <p class="muted">Los planes con costo se pagan con PSE: al elegirlos o renovarlos te llevamos a la página de pago.
          StyleMap solo cobra tu suscripción; tus servicios los cobras tú directamente.</p>
        @if (subscriptionPayments().length) {
          <h3>Pagos de mi suscripción</h3>
          <ul class="paid">
            @for (p of pageOf(subscriptionPayments(), payPage()); track p.id) {
              <li>{{ when(p.createdAt, false) }} · {{ p.description }} · {{ money(p.amount, p.currency) }} · {{ statusLabel[p.status] ?? p.status }}</li>
            }
          </ul>
<app-pager [total]="(subscriptionPayments()).length" [(page)]="payPage" label="Páginas de pagos" />
        }
      } @else if (overview.error()) {
        <p class="muted">Crea tu perfil profesional para elegir un plan.</p>
      }

      <h2>Mi espacio independiente</h2>
      @if (!session.user()?.independent) {
        <p>Aún no tienes espacio independiente. Créalo para atender por tu cuenta, con tus servicios y tu agenda.</p>
        <label>Nombre de tu espacio <input type="text" maxlength="120" (input)="spaceName.set($any($event.target).value)"
          placeholder="Ana a domicilio" /></label>
        <button type="button" (click)="createSpace()" [disabled]="busy() || !spaceName().trim()">Crear espacio independiente</button>
      } @else {
        <h3>Mis servicios</h3>
        <ul>
          @for (s of services.value() ?? []; track s.id) {
            <li>{{ s.name }} · {{ s.durationMinutes }} min · {{ money(s.price, s.currency) }}</li>
          } @empty { <li class="muted">Aún no tienes servicios.</li> }
        </ul>
        <div class="fields">
          <label>Servicio <input type="text" maxlength="120" [value]="svcName()" (input)="svcName.set($any($event.target).value)" /></label>
          <label>Minutos <input type="number" min="5" max="720" [value]="svcMinutes()" (input)="svcMinutes.set(+$any($event.target).value)" /></label>
          <label>Precio (COP) <input type="number" min="0" step="1000" [value]="svcPrice()" (input)="svcPrice.set(+$any($event.target).value)" /></label>
          <div class="actions"><button type="button" (click)="addService()" [disabled]="busy() || !svcName().trim()">Agregar servicio</button></div>
        </div>

        <app-independent-operations show="place" />

      }
      @if (message()) { <p role="status">{{ message() }}</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    </section>
    <app-my-work-history />
  `,
  styles: `
    .muted { color: var(--sm-muted); } .warn, .error { color: var(--sm-danger); }
    .usage { list-style: none; padding: 0; }
    .plans { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: .6rem; margin: .6rem 0; }
    .plan { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .6rem .8rem; }
    .plan.current { border: 2px solid var(--sm-accent); }
    .plan ul { list-style: none; padding: 0; font-size: .9rem; }
    .price { font-size: 1.2rem; font-weight: 600; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: flex-end; }
    label { display: grid; gap: .2rem; }
    input { font: inherit; padding: .35rem .5rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    button { font: inherit; font-weight: 600; padding: .45rem .8rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    button.secondary { background: #fff; color: var(--sm-ink); border: 1px solid var(--sm-line-strong); }
    .paid { list-style: none; padding: 0; font-size: .9rem; }
  `,
})
export class IndependentPanel {
  protected readonly payPage = signal(0);
  protected readonly pageOf = pageOf;
  private readonly api = inject(BillingApi);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);
  protected readonly money = money;
  protected readonly when = localDateTime;
  protected readonly statusLabel = PAYMENT_STATUS_LABEL;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly spaceName = signal('');
  protected readonly svcName = signal('');
  protected readonly svcMinutes = signal(30);
  protected readonly svcPrice = signal(30000);
  private pendingKey: { plan: string; key: string } | null = null;

  protected readonly overview = rxResource({ stream: () => this.api.professionalOverview() });
  protected readonly plans = rxResource({ stream: () => this.api.plans('PROFESSIONAL') });
  protected readonly services = rxResource({
    params: () => !!this.session.user()?.independent,
    stream: ({ params }) => (params ? this.http.get<IndependentService[]>('/api/v1/me/independent-workspace/services') : of([])),
  });
  protected priceText(p: Plan): string {
    if (p.monthlyPrice === null) return 'Precio por definir';
    if (p.monthlyPrice === 0) return 'Gratis';
    return `${money(p.monthlyPrice, p.currency)} / mes`;
  }

  protected readonly subscriptionPayments = computed(() =>
    (this.overview.value()?.payments ?? []).filter((p) => p.purpose === 'SUBSCRIPTION'));

  async change(p: Plan): Promise<void> {
    if (p.monthlyPrice) {
      await this.router.navigate(['/pagar-plan'], { queryParams: { para: 'profesional', plan: p.code } });
      return;
    }
    if (!this.pendingKey || this.pendingKey.plan !== p.code) this.pendingKey = { plan: p.code, key: crypto.randomUUID() };
    await this.run(async () => {
      const r = await firstValueFrom(this.api.changeProfessionalPlan(p.code, { method: 'CARD' }, this.pendingKey!.key) /* plan gratis: sin cobro */);
      this.overview.set(r.overview);
      this.pendingKey = null;
      if (r.payment?.status === 'PENDING') {
        goToBank((u) => this.router.navigateByUrl(u), r.payment, '/profesional');
      } else if (r.payment?.status === 'DECLINED') {
        this.message.set(`El pago fue rechazado (${r.payment.failureReason ?? 'sin detalle'}). Tu plan no cambió.`);
      } else {
        this.message.set(`Listo: ahora tienes el plan ${r.overview.plan.name}.`);
      }
    });
  }

  async createSpace(): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.http.post('/api/v1/me/independent-workspace', { displayName: this.spaceName().trim() }));
      await this.session.loadMe();
      this.message.set('Tu espacio independiente está listo.');
    });
  }

  async addService(): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.http.post('/api/v1/me/independent-workspace/services', {
        name: this.svcName().trim(), durationMinutes: this.svcMinutes(), price: this.svcPrice() }));
      this.svcName.set('');
      this.services.reload();
      this.overview.reload();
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
