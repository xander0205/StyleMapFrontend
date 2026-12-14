import { Component, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { BusinessApi } from './business-api';
import { money, problemMessage, ProfessionalServiceSetting } from '../../core/api/api.models';

/**
 * Qué servicios del negocio realiza un profesional y, si se quiere, con precio o duración propios en ESTE negocio.
 * Precio efectivo al reservar: profesional > sede > base.
 */
@Component({
  selector: 'app-professional-services',
  template: `
    @if (list.value(); as rows) {
      <table class="svc" [attr.aria-label]="'Servicios de ' + name()">
        <thead><tr><th scope="col">Realiza</th><th scope="col">Servicio</th><th scope="col">Precio propio</th><th scope="col">Minutos propios</th><th scope="col"></th></tr></thead>
        <tbody>
          @for (r of rows; track r.serviceId) {
            <tr data-testid="pro-service">
              <td><input type="checkbox" [checked]="r.enabled" (change)="toggle(r, $any($event.target).checked)" [disabled]="busy()"
                [attr.aria-label]="'Realiza ' + r.name" /></td>
              <td>{{ r.name }} <small class="muted">(base {{ money(r.basePrice, r.currency) }}, {{ r.baseDurationMinutes }} min)</small></td>
              <td><input type="number" min="0" step="500" [value]="r.priceOverride ?? ''" placeholder="Sin cambio" [disabled]="!r.enabled"
                (input)="edit(r.serviceId, 'price', $any($event.target).value)" /></td>
              <td><input type="number" min="5" max="720" step="5" [value]="r.durationOverride ?? ''" placeholder="Sin cambio" [disabled]="!r.enabled"
                (input)="edit(r.serviceId, 'minutes', $any($event.target).value)" /></td>
              <td>@if (r.enabled) { <button type="button" class="secondary" (click)="save(r)" [disabled]="busy()">Guardar</button> }</td>
            </tr>
          } @empty { <tr><td colspan="5" class="muted">El negocio aún no tiene servicios.</td></tr> }
        </tbody>
      </table>
    }
    @if (message()) { <p role="status">{{ message() }}</p> }
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
  `,
  styles: `
    .svc { border-collapse: collapse; width: 100%; margin: .4rem 0; } .svc th, .svc td { padding: .3rem .4rem; border-bottom: 1px solid var(--sm-line); text-align: left; }
    input[type='number'] { width: 7rem; font: inherit; padding: .3rem .4rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    button.secondary { font: inherit; padding: .3rem .6rem; background: #fff; border: 1px solid var(--sm-line-strong); border-radius: 999px; cursor: pointer; }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
  `,
})
export class ProfessionalServices {
  readonly engagementId = input.required<string>();
  readonly name = input('');
  private readonly api = inject(BusinessApi);
  protected readonly money = money;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  private readonly edits = new Map<string, { price?: number | null; minutes?: number | null }>();

  protected readonly list = rxResource({
    params: () => this.engagementId(),
    stream: ({ params }) => this.api.professionalServices(params),
  });

  protected edit(serviceId: string, field: 'price' | 'minutes', raw: string): void {
    const value = raw === '' ? null : Number(raw);
    this.edits.set(serviceId, { ...this.edits.get(serviceId), [field]: value });
  }

  async toggle(r: ProfessionalServiceSetting, on: boolean): Promise<void> {
    await this.run(async () => {
      if (on) await firstValueFrom(this.api.setProfessionalService(this.engagementId(), r.serviceId, null, null));
      else await firstValueFrom(this.api.removeProfessionalService(this.engagementId(), r.serviceId));
      this.list.reload();
    });
  }

  async save(r: ProfessionalServiceSetting): Promise<void> {
    const e = this.edits.get(r.serviceId) ?? {};
    const price = 'price' in e ? e.price! : r.priceOverride;
    const minutes = 'minutes' in e ? e.minutes! : r.durationOverride;
    await this.run(async () => {
      await firstValueFrom(this.api.setProfessionalService(this.engagementId(), r.serviceId, price, minutes));
      this.edits.delete(r.serviceId);
      this.message.set(`Guardado: ${r.name}.`);
      this.list.reload();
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
