import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { BookingApi, newKey } from './booking-api';
import { QueueApi } from '../queue/queue-api';
import { addDays, Appointment, localDate, localHm, problemMessage, ScheduleOverlap } from '../../core/api/api.models';
import { BranchHoursView } from './branch-hours';
import { CalendarPicker } from './calendar-picker';
import { OverlapWarning } from './overlap-warning';

function today(): string {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().substring(0, 10);
}

/**
 * Reserva en una sede: servicios (en secuencia, mismo profesional), profesional o "cualquiera",
 * fecha y franja. La franja se revalida en el servidor; si alguien la tomó antes, se informa y se recarga.
 */
@Component({
  selector: 'app-booking-page',
  imports: [RouterLink, BranchHoursView, CalendarPicker, OverlapWarning],
  template: `
    <h1>Tomar turno</h1>
    <p class="muted">Elige el servicio, el profesional, el día y la hora. Solo se muestran horas dentro del horario de la sede y del profesional.</p>
    @if (hours.value(); as h) { <app-branch-hours [hours]="h" [open]="!selected().length" /> }
    @if (done(); as a) {
      <div class="ok" role="status" data-testid="booking-done">
        <h2>¡Turno confirmado!</h2>
        <p>{{ a.contextName }} · {{ a.startsAt.substring(0, 10) }} a las {{ localHm(a.startsAt) }}</p>
        <ul>
          @for (i of a.items; track i.id) {
            <li>{{ localHm(i.startsAt) }} {{ i.serviceName }} con {{ i.professionalName }}
              @if (i.assignmentMode === 'AUTOMATIC') { <span class="muted">({{ i.assignmentReason }})</span> }
            </li>
          }
        </ul>
        <p>Total: {{ money(a.totalPrice, a.currency) }}. Puedes cancelar en línea hasta {{ a.cancellableUntil.substring(0, 10) }} {{ localHm(a.cancellableUntil) }}.</p>
        <a routerLink="/cliente">Ver mis turnos</a>
      </div>
    } @else {
      @if (catalog.error()) { <p role="alert">Esta sede no existe o no tiene reservas en línea.</p> }
      @if (catalog.value(); as services) {
        <fieldset>
          <legend>1. Servicios (se realizan en secuencia)</legend>
          @for (s of services; track s.serviceId) {
            <label class="check">
              <input type="checkbox" [checked]="selected().includes(s.serviceId)" (change)="toggle(s.serviceId)" />
              {{ s.name }} · {{ s.durationMinutes }} min · desde {{ money(s.price, s.currency) }}
            </label>
          } @empty { <p>Esta sede aún no publica servicios.</p> }
        </fieldset>

        @if (selected().length) {
          <fieldset>
            <legend>2. Profesional</legend>
            <label>Profesional
              <select (change)="pickProfessional($any($event.target).value || null)">
                <option value="">Cualquiera disponible</option>
                @for (p of eligible(); track p.id) { <option [value]="p.id" [selected]="p.id === professional()">{{ p.name }}</option> }
              </select>
            </label>
            @if (profesional() && !eligibleIds().includes(profesional()!)) {
              <p class="muted" role="note">Ese profesional no realiza todos los servicios elegidos en esta sede.</p>
            }
          </fieldset>

          <fieldset>
            <legend>3. Día</legend>
            <div class="row nav">
              <button type="button" class="secondary" (click)="shift(-28)" [disabled]="from() <= minDate">← Anteriores</button>
              <span>{{ from() }} a {{ to() }}</span>
              <button type="button" class="secondary" (click)="shift(28)" [disabled]="from() >= maxStart">Siguientes →</button>
            </div>
            @if (calendar.isLoading()) { <p>Buscando días con cupo…</p> }
            @if (calendar.value(); as days) {
              <app-calendar-picker [days]="days" [selected]="date()" (pick)="pickDate($event)" />
              @if (!hasAnyDay()) { <p>No hay días con cupo en estas semanas. Prueba las siguientes.</p> }
            }
          </fieldset>

          <fieldset>
            <legend>4. Hora del {{ date() }}</legend>
            @if (availability.isLoading()) { <p>Buscando horarios…</p> }
            @if (availability.value(); as av) {
              <p class="muted">{{ av.notice }}</p>
              @if (slots().length) {
                <div class="slots" role="group" aria-label="Horarios disponibles">
                  @for (s of slots(); track s.start + s.pro) {
                    <button type="button" [class.secondary]="chosen() !== s" (click)="chosen.set(s); overlaps.set(null)">
                      {{ localHm(s.start) }}@if (!professional()) { · {{ s.name }} }
                    </button>
                  }
                </div>
              } @else {
                <p>No hay horarios ese día. Prueba otra fecha.</p>
                @if (waitlisted()) {
                  <p role="status">Te avisaremos si se libera un horario ese día para {{ waitlisted() }}.</p>
                } @else {
                  <button type="button" class="secondary" (click)="waitlist()" [disabled]="busy()" data-testid="join-waitlist">
                    Avísame si se libera un horario
                  </button>
                }
              }
            }
          </fieldset>

          @if (chosen(); as c) {
            <label>Nota para la sede (opcional) <input type="text" maxlength="500" (input)="notes.set($any($event.target).value)" /></label>
            <p>Reservarás el <strong>{{ localDate(c.start) }}</strong> a las <strong>{{ localHm(c.start) }}</strong>@if (professional()) { con {{ c.name }} }@else { (se asigna automáticamente al profesional con menor carga) }.</p>
            @if (overlaps(); as o) {
              <app-overlap-warning [overlaps]="o" [busy]="busy()" (proceed)="confirm(true)" (back)="overlaps.set(null); chosen.set(null)" />
            } @else {
              <button type="button" (click)="confirm()" [disabled]="busy()" data-testid="confirm-booking">Confirmar reserva</button>
            }
          }
        }
      }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    }
  `,
  styles: `
    fieldset { margin-block: 1rem; }
    .check { display: block; margin: 0.25rem 0; }
    .slots { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .ok { padding: 1rem; border: 1px solid var(--sm-success); border-radius: 1rem; background-color: var(--sm-paper); }
    .nav { display: flex; gap: 0.5rem; align-items: center; margin-bottom: 0.5rem; }
  `,
})
export class BookingPage {
  readonly branchId = input.required<string>();
  /** ?profesional=… cuando se llega desde el perfil del profesional: la cita queda a cargo de este negocio. */
  readonly profesional = input<string | undefined>();
  private readonly api = inject(BookingApi);
  private readonly router = inject(Router);
  private readonly queueApi = inject(QueueApi);
  protected readonly waitlisted = signal<string | null>(null);

  protected readonly localHm = localHm;
  protected readonly localDate = localDate;
  protected readonly minDate = today();
  protected readonly maxStart = addDays(today(), 63);
  protected readonly from = signal(today());
  protected readonly to = computed(() => addDays(this.from(), 27));
  protected readonly selected = signal<string[]>([]);
  protected readonly professional = signal<string | null>(null);
  protected readonly date = signal(addDays(today(), 1));
  protected readonly chosen = signal<{ start: string; pro: string; name: string } | null>(null);
  protected readonly notes = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly done = signal<Appointment | null>(null);
  /** Citas o turnos del cliente que se cruzan con el horario elegido: se pide reconfirmar (nunca se bloquea). */
  protected readonly overlaps = signal<ScheduleOverlap[] | null>(null);
  /** Una clave por intento de reserva: si el usuario reintenta (doble clic, red lenta) no se duplica la cita. */
  private key = newKey();

  protected readonly catalog = rxResource({ params: () => this.branchId(), stream: ({ params }) => this.api.catalog(params) });
  protected readonly hours = rxResource({ params: () => this.branchId(), stream: ({ params }) => this.api.hours(params) });

  /** Cuatro semanas de días con cupo para los servicios y el profesional elegidos. */
  protected readonly calendar = rxResource({
    params: () => ({ ids: this.selected(), pro: this.professional(), from: this.from() }),
    stream: ({ params }) =>
      params.ids.length
        ? this.api.calendar(this.branchId(), params.ids, params.from, addDays(params.from, 27), params.pro)
        : of(undefined),
  });
  protected readonly hasAnyDay = computed(() => (this.calendar.value() ?? []).some((d) => d.slotCount > 0));

  constructor() {
    effect(() => {
      const pro = this.profesional();
      if (pro) this.professional.set(pro);
    });
    // Al cargar el calendario, si el día elegido no tiene cupo se propone el primero que sí tenga.
    effect(() => {
      const days = this.calendar.value();
      if (!days?.length) return;
      const current = days.find((d) => d.date === this.date());
      if (!current?.slotCount) {
        const first = days.find((d) => d.slotCount > 0);
        if (first) this.pickDate(first.date);
      }
    });
  }

  protected shift(days: number): void {
    this.from.set(addDays(this.from(), days) < this.minDate ? this.minDate : addDays(this.from(), days));
  }

  protected pickProfessional(id: string | null): void {
    this.professional.set(id);
    this.chosen.set(null);
  }

  protected pickDate(date: string): void {
    this.date.set(date);
    this.chosen.set(null);
    this.overlaps.set(null);
    this.waitlisted.set(null);
  }

  /** Profesionales que realizan TODOS los servicios elegidos. */
  protected readonly eligible = computed(() => {
    const services = (this.catalog.value() ?? []).filter((s) => this.selected().includes(s.serviceId));
    if (!services.length) return [];
    const [first, ...rest] = services;
    return first.professionals
      .filter((p) => rest.every((s) => s.professionals.some((q) => q.professionalUserId === p.professionalUserId)))
      .map((p) => ({ id: p.professionalUserId, name: p.displayName }));
  });

  protected readonly eligibleIds = computed(() => this.eligible().map((p) => p.id));

  protected readonly availability = rxResource({
    params: () => ({ ids: this.selected(), date: this.date(), pro: this.professional() }),
    stream: ({ params }) =>
      params.ids.length ? this.api.availability(this.branchId(), params.ids, params.date, params.pro) : of(undefined),
  });

  /** Con "cualquiera", una franja por hora (el servidor decide a quién asignar). */
  protected readonly slots = computed(() => {
    const av = this.availability.value();
    if (!av) return [];
    const byTime = new Map<string, { start: string; pro: string; name: string }>();
    for (const p of av.professionals) {
      for (const s of p.slots) {
        if (!byTime.has(s)) byTime.set(s, { start: s, pro: p.professionalUserId, name: p.displayName });
      }
    }
    return [...byTime.values()].sort((a, b) => a.start.localeCompare(b.start));
  });

  /** Lista de espera para el primer servicio elegido, todo el día elegido. */
  async waitlist(): Promise<void> {
    const serviceId = this.selected()[0];
    this.busy.set(true);
    this.error.set(null);
    try {
      const e = await firstValueFrom(
        this.queueApi.joinWaitlist(newKey(), { branchId: this.branchId(), serviceId, date: this.date(), fromTime: '00:00', toTime: '23:59' }),
      );
      this.waitlisted.set(e.serviceName);
    } catch (err) {
      this.error.set(problemMessage(err));
    } finally {
      this.busy.set(false);
    }
  }

  protected toggle(id: string): void {
    this.selected.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    this.professional.set(this.profesional() ?? null);
    this.chosen.set(null);
    this.waitlisted.set(null);
  }

  protected money(v: number, c: string): string {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: c, maximumFractionDigits: 0 }).format(v);
  }

  /** Minutos del bloque elegido (servicios en secuencia; precio y duración del profesional si se eligió uno). */
  private blockMinutes(pro: string | null): number {
    return (this.catalog.value() ?? []).filter((s) => this.selected().includes(s.serviceId))
      .reduce((sum, s) => sum + (s.professionals.find((p) => p.professionalUserId === pro)?.durationMinutes ?? s.durationMinutes), 0);
  }

  async confirm(reconfirmed = false): Promise<void> {
    const c = this.chosen();
    if (!c) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      if (!reconfirmed) {
        const end = new Date(new Date(c.start).getTime() + this.blockMinutes(c.pro) * 60000).toISOString();
        const found = await firstValueFrom(this.api.scheduleConflicts(c.start, end)).then((r) => r.overlaps, () => []);
        if (found.length) {
          this.overlaps.set(found);
          return;
        }
      }
      this.overlaps.set(null);
      const a = await firstValueFrom(
        this.api.book(this.key, {
          branchId: this.branchId(),
          serviceIds: this.selected(),
          professionalUserId: this.professional(),
          startsAt: c.start,
          notes: this.notes() || null,
        }),
      );
      this.done.set(a);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        await this.router.navigateByUrl('/ingresar');
        return;
      }
      this.error.set(problemMessage(err));
      this.key = newKey();
      this.chosen.set(null);
      this.availability.reload();
    } finally {
      this.busy.set(false);
    }
  }
}
