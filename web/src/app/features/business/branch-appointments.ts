import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { BookingApi, newKey } from '../booking/booking-api';
import { ClientDialog } from '../../shared/client-dialog';
import { Pager, pageOf } from '../../shared/pager';
import { addDays, Appointment, APPOINTMENT_STATUS_LABEL, AppointmentStatus, BranchView, localHm, problemMessage } from '../../core/api/api.models';

function today(): string {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().substring(0, 10);
}

/** Citas del día de UNA sede. Solo datos de este contexto; el correo del cliente solo lo ve el personal. */
@Component({
  selector: 'app-branch-appointments',
  imports: [ClientDialog, Pager],
  template: `
    <section aria-labelledby="citas-title">
      <h2 id="citas-title">Citas del día</h2>
      <div class="row">
        @if (branch() === null) {
        <label class="inline">Sede
          <select (change)="branchId.set($any($event.target).value)">
            <option value="">Elige una sede</option>
            @for (b of branches(); track b.id) { <option [value]="b.id">{{ b.name }}</option> }
          </select>
        </label>
        }
        <button type="button" class="secondary" (click)="date.set(addDays(date(), -1))">← Día anterior</button>
        <input type="date" [value]="date()" (change)="date.set($any($event.target).value)" aria-label="Fecha" />
        <button type="button" class="secondary" (click)="date.set(addDays(date(), 1))">Día siguiente →</button>
      </div>
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      @if (branchId()) {
        @if (list.value(); as items) {
          <table>
            <thead><tr><th>Hora</th><th>Cliente</th><th>Servicios</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              @for (a of pageOf(items, page()); track a.id) {
                <tr data-testid="branch-appointment">
                  <td>{{ localHm(a.startsAt) }}–{{ localHm(a.endsAt) }}</td>
                  <td><button type="button" class="who" (click)="client.openAppointment(a.id, a)" [attr.aria-label]="'Ver la cita de ' + a.customerName">{{ a.customerName }}</button><br /><span class="muted">{{ a.customerEmail }}</span></td>
                  <td>
                    @for (i of a.items; track i.id) {
                      <div>{{ i.serviceName }} · {{ i.professionalName }}
                        @if (i.assignmentMode === 'AUTOMATIC') { <span class="muted" [title]="i.assignmentReason ?? ''">(auto)</span> }
                      </div>
                    }
                  </td>
                  <td>{{ label[a.status] }}</td>
                  <td>
                    @for (n of next(a); track n.status) {
                      <button type="button" class="secondary" (click)="move(a, n.status)" [disabled]="busy()">{{ n.label }}</button>
                    }
                    @if (a.status === 'CONFIRMED' || a.status === 'HELD' || a.status === 'CHECKED_IN') {
                      <button type="button" class="secondary" (click)="cancel(a)" [disabled]="busy()">Cancelar</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5">Sin citas este día.</td></tr>
              }
            </tbody>
          </table>
          <app-pager [total]="items.length" [(page)]="page" label="Páginas de citas del día" />
        }
      }
      <app-client-dialog #client />
    </section>
  `,
  styles: `.who { font: inherit; font-weight: 600; color: var(--sm-primary); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; box-shadow: none; }`,
})
export class BranchAppointments {
  readonly businessId = input.required<string>();
  readonly branches = input.required<BranchView[]>();
  private readonly api = inject(BookingApi);

  protected readonly addDays = addDays;
  protected readonly localHm = localHm;
  protected readonly label = APPOINTMENT_STATUS_LABEL;
  /** Sede elegida arriba en «Agenda y fila»: si llega, este panel no muestra su propio selector. */
  readonly branch = input<string | null>(null);
  protected readonly branchId = linkedSignal(() => this.branch() ?? '');
  protected readonly date = signal(today());
  protected readonly page = signal(0);
  protected readonly pageOf = pageOf;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly list = rxResource({
    params: () => ({ b: this.branchId(), d: this.date() }),
    stream: ({ params }) => (params.b ? this.api.forBranch(params.b, params.d) : of([] as Appointment[])),
  });

  protected next(a: Appointment): { status: AppointmentStatus; label: string }[] {
    switch (a.status) {
      case 'CONFIRMED':
        return [{ status: 'CHECKED_IN', label: 'Llegó' }, { status: 'NO_SHOW', label: 'No asistió' }];
      case 'CHECKED_IN':
        return [{ status: 'IN_PROGRESS', label: 'Iniciar sin código' }];
      case 'IN_PROGRESS':
        return [{ status: 'COMPLETED', label: 'Finalizar' }];
      default:
        return [];
    }
  }

  async move(a: Appointment, status: AppointmentStatus): Promise<void> {
    await this.run(() => firstValueFrom(this.api.changeStatus(a.id, status)));
  }

  async cancel(a: Appointment): Promise<void> {
    const reason = prompt('Motivo de la cancelación (se registra):');
    if (reason === null) return;
    await this.run(() => firstValueFrom(this.api.cancel(newKey(), a.id, reason || null)));
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
      this.list.reload();
    } catch (err) {
      this.error.set(problemMessage(err));
    } finally {
      this.busy.set(false);
    }
  }
}
