import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { BillingApi } from '../billing/billing-api';
import { money, Plan, problemMessage } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/** Configuración de planes: precio (vacío = por definir), estado y límites. Los valores viven en BD, no en código. */
@Component({
  selector: 'app-platform-plans',
  imports: [Pager],
  template: `
    <section aria-labelledby="planes-title">
      <h2 id="planes-title">Planes</h2>
      <p class="muted">Precio vacío = "por definir": el plan se muestra pero no se puede comprar. Límite vacío = ilimitado.</p>
      @for (g of groups; track g.audience) {
      <h3 class="group">{{ g.title }}</h3>
      <div class="plans">
        @for (p of byAudience(g.audience); track p.code) {
          <article class="plan" data-testid="admin-plan">
            <h3>{{ p.name }} <small class="muted">({{ p.code }}){{ p.isDefault ? ' · por defecto' : '' }}</small></h3>
            <label>Precio mensual ({{ p.currency }})
              <input type="number" min="0" step="1000" [value]="p.monthlyPrice ?? ''" [disabled]="p.isDefault"
                (input)="draftPrice(p, $any($event.target).value)" /></label>
            <label class="inline"><input type="checkbox" [checked]="p.active" [disabled]="p.isDefault"
              (change)="draftActive(p, $any($event.target).checked)" /> Activo</label>
            <table>
              @for (f of p.features; track f.feature) {
                <tr>
                  <td><label class="inline"><input type="checkbox" [checked]="f.enabled" (change)="draftFeature(p, f.feature, 'enabled', $any($event.target).checked)" /> {{ f.label }}</label></td>
                  <td>@if (f.feature.startsWith('MAX_')) {
                    <input type="number" min="0" [value]="f.limit ?? ''" [attr.aria-label]="'Límite de ' + f.label"
                      (input)="draftFeature(p, f.feature, 'limit', $any($event.target).value)" />
                  }</td>
                </tr>
              }
            </table>
            <button type="button" (click)="save(p)" [disabled]="busy()">Guardar {{ p.name }}</button>
            <p class="muted">Ahora: {{ p.monthlyPrice === null ? 'precio por definir' : money(p.monthlyPrice, p.currency) }}</p>
          </article>
        }
      </div>
      }
      @if (message()) { <p role="status">{{ message() }}</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }

      <h2>Plan de cada negocio y profesional</h2>
      <table class="subs">
        <thead><tr><th scope="col">Tipo</th><th scope="col">Nombre</th><th scope="col">Plan</th><th scope="col">Estado</th><th scope="col">Vence</th></tr></thead>
        <tbody>
          @for (s of pageOf(subs.value() ?? [], subPage()); track s.audience + s.businessId) {
            <tr><td>{{ s.audience === 'PROFESSIONAL' ? 'Profesional' : 'Negocio' }}</td><td>{{ s.businessName }}</td><td>{{ s.plan }}</td><td>{{ s.status }}</td>
              <td>{{ (s.graceUntil ?? s.periodEnd)?.substring(0, 10) ?? '—' }}</td></tr>
          }
        </tbody>
      </table>
<app-pager [total]="(subs.value() ?? []).length" [(page)]="subPage" label="Páginas de suscripciones" />
    </section>
  `,
  styles: `
    .plans { display: grid; grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr)); gap: .8rem; }
    .plan { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .6rem .8rem; display: flex; flex-direction: column; gap: .4rem; }
    .plan input[type=number] { width: 7rem; }
    .subs { border-collapse: collapse; }
    .subs th, .subs td { padding: .3rem .6rem; border-bottom: 1px solid var(--sm-line); text-align: left; }
  `,
})
export class PlatformPlans {
  protected readonly subPage = signal(0);
  protected readonly pageOf = pageOf;
  private readonly api = inject(BillingApi);
  protected readonly money = money;
  protected readonly groups = [
    { audience: 'BUSINESS', title: 'Planes para negocios' },
    { audience: 'PROFESSIONAL', title: 'Planes para profesionales independientes' },
  ] as const;

  protected byAudience(a: Plan['audience']): Plan[] {
    return (this.plans.value() ?? []).filter((p) => (p.audience ?? 'BUSINESS') === a);
  }
  protected readonly plans = rxResource({ stream: () => this.api.adminPlans() });
  protected readonly subs = rxResource({ stream: () => this.api.subscriptions() });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  private readonly drafts = new Map<string, { monthlyPrice: number | null; active: boolean;
    features: Record<string, { enabled: boolean; limit: number | null }> }>();

  private draft(p: Plan) {
    let d = this.drafts.get(p.code);
    if (!d) {
      d = { monthlyPrice: p.monthlyPrice, active: p.active, features: {} };
      for (const f of p.features) d.features[f.feature] = { enabled: f.enabled, limit: f.limit };
      this.drafts.set(p.code, d);
    }
    return d;
  }

  protected draftPrice(p: Plan, v: string): void {
    this.draft(p).monthlyPrice = v === '' ? null : Number(v);
  }

  protected draftActive(p: Plan, v: boolean): void {
    this.draft(p).active = v;
  }

  protected draftFeature(p: Plan, feature: string, field: 'enabled' | 'limit', v: boolean | string): void {
    const f = this.draft(p).features[feature];
    if (field === 'enabled') f.enabled = v as boolean;
    else f.limit = v === '' ? null : Number(v);
  }

  async save(p: Plan): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await firstValueFrom(this.api.updatePlan(p.code, this.draft(p)));
      this.drafts.delete(p.code);
      this.message.set(`Plan ${p.name} guardado.`);
      this.plans.reload();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
