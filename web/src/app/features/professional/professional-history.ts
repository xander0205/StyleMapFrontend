import { Component, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ProfessionalApi } from './professional-api';
import { APPOINTMENT_STATUS_LABEL, localDate, localHm } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/** Historial de atenciones del profesional (todas o solo las de su espacio independiente). */
@Component({
  selector: 'app-professional-history',
  imports: [Pager],
  template: `
    <section aria-labelledby="hist-title">
      <h2 id="hist-title">Mi historial</h2>
      @if (canFilter()) {
        <label class="check"><input type="checkbox" [checked]="onlyIndependent()" (change)="onlyIndependent.set($any($event.target).checked)" />
          Solo mi espacio independiente</label>
      }
      <table>
        <thead><tr><th>Fecha</th><th>Dónde</th><th>Servicios</th><th>Cliente</th><th>Estado</th></tr></thead>
        <tbody>
          @for (h of pageOf(history.value() ?? [], histPage()); track h.appointmentId) {
            <tr>
              <td>{{ localDate(h.startsAt) }} {{ localHm(h.startsAt) }}</td>
              <td>{{ h.contextType === 'INDEPENDENT' ? 'Independiente' : h.contextName }}</td>
              <td>{{ h.services }}</td>
              <td>{{ h.customerFirstName }}</td>
              <td>{{ status[h.status] }}</td>
            </tr>
          } @empty { <tr><td colspan="5">Aún no tienes atenciones pasadas.</td></tr> }
        </tbody>
      </table>
<app-pager [total]="(history.value() ?? []).length" [(page)]="histPage" label="Páginas del historial" />
    </section>
  `,
})
export class ProfessionalHistory {
  protected readonly histPage = signal(0);
  protected readonly pageOf = pageOf;
  readonly canFilter = input(false);
  private readonly api = inject(ProfessionalApi);
  protected readonly onlyIndependent = signal(false);
  protected readonly history = rxResource({ params: () => this.onlyIndependent(), stream: ({ params }) => this.api.history(params) });
  protected readonly localDate = localDate;
  protected readonly localHm = localHm;
  protected readonly status = APPOINTMENT_STATUS_LABEL;
}
