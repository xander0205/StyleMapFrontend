import { Component, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { BusinessApi } from './business-api';
import { BranchOffering, BranchView, problemMessage } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/** Catálogo del negocio y oferta por sede (precio efectivo: profesional > sede > base). */
@Component({
  selector: 'app-catalog-panel',
  imports: [Pager, ReactiveFormsModule, CurrencyPipe],
  template: `
    <section aria-labelledby="cat-title">
      <h2 id="cat-title">Servicios</h2>
      @if (services.value()?.length) {
        <table>
          <thead><tr><th>Servicio</th><th>Categoría</th><th>Duración</th><th>Precio base</th></tr></thead>
          <tbody>
            @for (s of services.value(); track s.id) {
              <tr>
                <td>{{ s.name }}</td><td>{{ categoryName(s.categoryId) }}</td>
                <td>{{ s.durationMinutes }} min</td>
                <td>{{ s.basePrice | currency: s.currency : 'symbol-narrow' : '1.0-0' }}</td>
              </tr>
            }
          </tbody>
        </table>
      } @else if (!services.isLoading()) {
        <p>Aún no hay servicios.</p>
      }

      <form [formGroup]="form" (ngSubmit)="create()" class="fields" novalidate>
        <label>Nombre <input formControlName="name" required /></label>
        <label>Categoría
          <input formControlName="category" list="cats" placeholder="Opcional" />
          <datalist id="cats">@for (c of categories.value(); track c.id) { <option [value]="c.name"></option> }</datalist>
        </label>
        <label>Minutos <input type="number" formControlName="durationMinutes" min="5" max="720" step="5" required /></label>
        <label>Precio (COP) <input type="number" formControlName="basePrice" min="0" step="500" required /></label>
        <div class="actions"><button type="submit" [disabled]="form.invalid || busy()">Agregar servicio</button></div>
      </form>

      @if (branches().length) {
        <h3>Oferta por sede</h3>
        <label class="inline">Sede
          <select (change)="branchId.set($any($event.target).value)">
            <option value="">Elige una sede</option>
            @for (b of branches(); track b.id) { <option [value]="b.id">{{ b.name }}</option> }
          </select>
        </label>
        @if (offerings.value()?.length) {
          <table>
            <thead><tr><th>Ofrecer</th><th>Servicio</th><th>Precio en la sede</th><th>Precio propio de la sede</th><th>Minutos propios</th><th></th></tr></thead>
            <tbody>
              @for (o of pageOf(offerings.value() ?? [], offPage()); track o.serviceId) {
                <tr>
                  <td><input type="checkbox" [checked]="o.offered" [attr.aria-label]="'Ofrecer ' + o.name"
                             (change)="toggle(o, $any($event.target).checked)" /></td>
                  <td>{{ o.name }}</td>
                  <td>{{ o.effectivePrice | currency: o.currency : 'symbol-narrow' : '1.0-0' }} · {{ o.effectiveDurationMinutes }} min</td>
                  <td><input type="number" min="0" step="500" [value]="o.priceOverride ?? ''" placeholder="Precio base" [disabled]="!o.offered"
                    (input)="edit(o.serviceId, 'price', $any($event.target).value)" [attr.aria-label]="'Precio en la sede de ' + o.name" /></td>
                  <td><input type="number" min="5" max="720" step="5" [value]="o.durationOverride ?? ''" placeholder="Duración base" [disabled]="!o.offered"
                    (input)="edit(o.serviceId, 'minutes', $any($event.target).value)" [attr.aria-label]="'Minutos en la sede de ' + o.name" /></td>
                  <td>@if (o.offered) { <button type="button" class="secondary" (click)="saveOverride(o)" [disabled]="busy()">Guardar</button> }</td>
                </tr>
              }
            </tbody>
          </table>
<app-pager [total]="(offerings.value() ?? []).length" [(page)]="offPage" label="Páginas de servicios" />
        }
      }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </section>
  `,
  styles: `
    form.row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: end; margin: 1rem 0; }
    label { display: grid; gap: .2rem; font-weight: 600; } label.inline { display: inline-grid; margin: .5rem 0; }
    input, select { font: inherit; padding: .4rem .5rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    input[type='number'] { width: 7rem; }
    button { font: inherit; font-weight: 600; padding: .5rem .8rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    table { border-collapse: collapse; width: 100%; } th, td { text-align: left; padding: .35rem .5rem; border-bottom: 1px solid var(--sm-line); }
    .error { color: var(--sm-danger); }
    button.secondary { background: #fff; color: var(--sm-ink); border: 1px solid var(--sm-line-strong); padding: .3rem .6rem; }
  `,
})
export class CatalogPanel {
  protected readonly offPage = signal(0);
  protected readonly pageOf = pageOf;
  readonly businessId = input.required<string>();
  readonly branches = input<BranchView[]>([]);
  private readonly api = inject(BusinessApi);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly branchId = signal<string>('');

  protected readonly services = rxResource({ params: () => this.businessId(), stream: ({ params }) => this.api.services(params) });
  protected readonly categories = rxResource({ params: () => this.businessId(), stream: ({ params }) => this.api.categories(params) });
  protected readonly offerings = rxResource({
    params: () => this.branchId(),
    stream: ({ params }) => (params ? this.api.offerings(params) : of([])),
  });

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    category: [''],
    durationMinutes: [30, [Validators.required, Validators.min(5), Validators.max(720)]],
    basePrice: [0, [Validators.required, Validators.min(0)]],
  });

  categoryName(id: string | null): string {
    return this.categories.value()?.find((c) => c.id === id)?.name ?? '—';
  }

  async create(): Promise<void> {
    await this.run(async () => {
      const v = this.form.getRawValue();
      let categoryId: string | null = null;
      const catName = v.category.trim();
      if (catName) {
        const existing = this.categories.value()?.find((c) => c.name.toLowerCase() === catName.toLowerCase());
        categoryId = existing?.id ?? (await firstValueFrom(this.api.createCategory(this.businessId(), catName))).id;
      }
      await firstValueFrom(
        this.api.createService(this.businessId(), { name: v.name, durationMinutes: v.durationMinutes, basePrice: v.basePrice, categoryId }),
      );
      this.form.reset();
      this.services.reload();
      this.categories.reload();
      this.offerings.reload();
    });
  }

  private readonly edits = new Map<string, { price?: number | null; minutes?: number | null }>();

  protected edit(serviceId: string, field: 'price' | 'minutes', raw: string): void {
    this.edits.set(serviceId, { ...this.edits.get(serviceId), [field]: raw === '' ? null : Number(raw) });
  }

  /** Precio o duración propios de la sede (vacío = vuelve al valor base del servicio). */
  async saveOverride(o: BranchOffering): Promise<void> {
    const e = this.edits.get(o.serviceId) ?? {};
    const price = 'price' in e ? e.price! : o.priceOverride;
    const minutes = 'minutes' in e ? e.minutes! : o.durationOverride;
    await this.run(async () => {
      await firstValueFrom(this.api.setOffering(this.branchId(), o.serviceId, true, price, minutes));
      this.edits.delete(o.serviceId);
      this.offerings.reload();
    });
  }

  async toggle(o: BranchOffering, active: boolean): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.setOffering(this.branchId(), o.serviceId, active, o.priceOverride, o.durationOverride));
      this.offerings.reload();
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
