import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { map, of } from 'rxjs';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { BookingApi, newKey } from '../booking/booking-api';
import { QueueApi } from './queue-api';
import { OverlapWarning } from '../booking/overlap-warning';
import { QueueLight } from '../../shared/queue-light';
import { endOfTodayIso, localDate, localHm, problemMessage, QueueTicket, ScheduleOverlap, TICKET_STATUS_LABEL } from '../../core/api/api.models';

/**
 * Turno en una sede: el cliente elige servicio(s) y, si la sede lo permite, profesional. La estrategia la decide la
 * sede. Luego ve su turno en vivo (se actualiza solo): posición y un rango estimado, nunca una hora garantizada.
 */
@Component({
  selector: 'app-queue-page',
  imports: [RouterLink, OverlapWarning, QueueLight],
  template: `
    <h1>Llegar sin cita (fila de hoy)</h1>
    @if (userId()) {
      <p class="muted">La fila es para hoy y por orden de llegada, en el lugar del profesional. Si prefieres día y hora, <a [routerLink]="['/p', userId()]">reserva una cita en su perfil</a>.</p>
    } @else {
      <p class="muted">La fila es para hoy y por orden de llegada: no tiene hora fija, te mostramos una hora aproximada. Si quieres elegir día, hora y profesional, <a [routerLink]="['/reservar', branchId()]">toma un turno con hora</a>.</p>
    }
    @if (ticket(); as t) {
      <section class="live" aria-live="polite" data-testid="live-ticket">
        <p class="number">Turno <strong>#{{ t.number }}</strong> · {{ t.branchName }} · hoy {{ localDate(t.joinedAt) }}</p>
        <p class="status">{{ label[t.status] }}</p>
        @if (t.checkInCode && (t.status === 'WAITING' || t.status === 'CALLED')) {
          <p class="code" data-testid="ticket-code">Tu código de llegada: <b>{{ t.checkInCode }}</b>
            <span class="muted">Entrégalo cuando te llamen; con él empieza tu servicio.</span></p>
        }
        @if (t.status === 'WAITING') {
          <p>Posición: <strong>{{ t.position }}</strong>@if (t.lineName) { en la fila <strong>{{ t.lineName }}</strong> }</p>
          @if (t.etaFrom && t.etaTo) {
            <p>Te atenderían aproximadamente entre <strong>{{ localHm(t.etaFrom) }}</strong> y <strong>{{ localHm(t.etaTo) }}</strong>.</p>
          } @else {
            <p>Hoy no alcanza el tiempo disponible para tu turno; la sede te avisará si se libera.</p>
          }
        }
        @if (t.placeAddress && (t.status === 'WAITING' || t.status === 'CALLED' || t.status === 'IN_SERVICE')) {
          <p data-testid="place-address">Dirección: <strong>{{ t.placeAddress }}</strong></p>
        }
        @if (t.status === 'CALLED') { <p class="call">¡Es tu turno! Acércate ahora con {{ t.professionalName }}.</p> }
        @if (t.professionalName && t.status === 'WAITING') { <p>Profesional: {{ t.professionalName }}</p> }
        <p class="muted">{{ t.notice }}</p>
        @if (t.status === 'WAITING' || t.status === 'CALLED') {
          <button type="button" class="secondary" (click)="cancel(t)" [disabled]="busy()">Cancelar turno</button>
        }
        <p><a routerLink="/cliente">Ver mis citas y turnos</a></p>
      </section>
    } @else {
      @if (queue.error()) { <p role="alert">{{ userId() ? 'Este profesional no tiene fila propia.' : 'Esta sede no existe o no tiene fila.' }}</p> }
      @if (queue.value(); as q) {
        <p>{{ q.branchName }} · {{ q.waiting }} persona(s) en espera.</p>
        <div class="state" role="status" aria-live="polite" data-testid="queue-state">
          <app-queue-light [load]="q.load" />
          @if (q.loadMessage) { <span>{{ q.loadMessage }}</span> }
        </div>
        @if ((q.lines?.length ?? 0) > 1) {
          <ul class="lines" aria-label="Filas de esta sede" data-testid="queue-lines">
            @for (l of q.lines; track l.lineId ?? 'general') {
              <li><strong>{{ l.name }}</strong> <app-queue-light [load]="l.load" [waiting]="l.waiting" label="Estado" />
                <span class="muted">{{ l.serviceNames.join(' · ') }}@if (l.avgWaitMinutes !== null) { · espera promedio {{ l.avgWaitMinutes }} min }</span></li>
            }
          </ul>
          <p class="muted">Entras a la fila del servicio que elijas.</p>
        }
        @if (q.load === 'FULL' && q.accepting) {
          <p class="full" data-testid="queue-full">Por hoy ya no quedan cupos en la fila. Prueba mañana o
            @if (userId()) { <a [routerLink]="['/p', userId()]">reserva una cita con hora</a>. } @else { <a [routerLink]="['/reservar', branchId()]">reserva un turno con hora</a>. }</p>
        } @else if (q.accepting && q.load === 'CLOSED') {
          <p role="status" data-testid="queue-closed-today">Cerrado por hoy: ya terminó el horario de atención. Vuelve mañana o
            @if (userId()) { <a [routerLink]="['/p', userId()]">reserva una cita con hora</a>. } @else { <a [routerLink]="['/reservar', branchId()]">reserva un turno con hora</a>. }</p>
        } @else if (!q.accepting) {
          <p role="status">La fila no está recibiendo turnos ahora{{ q.status === 'PAUSED' ? ' (en pausa)' : '' }}.@if (userId()) { El profesional la abre el día que atiende en su lugar. }</p>
        } @else {
          <fieldset>
            <legend>Servicios</legend>
            @for (s of catalog.value() ?? []; track s.serviceId) {
              @let full = isFull(s.serviceId);
              <label class="check" [class.off]="full">
                <input type="checkbox" [checked]="selected().includes(s.serviceId)" (change)="toggle(s.serviceId)" [disabled]="full" />
                {{ s.name }} · {{ s.durationMinutes }} min
                @if (full) { <span class="tag">sin cupo hoy</span> }
              </label>
            }
          </fieldset>
          @if (q.strategy === 'PER_PROFESSIONAL' && q.allowProfessionalChoice && eligible().length) {
            <label>Profesional
              <select (change)="professional.set($any($event.target).value || null)">
                <option value="">El que tenga menos espera</option>
                @for (p of eligible(); track p.id) { <option [value]="p.id">{{ p.name }}</option> }
              </select>
            </label>
          }
          <p class="muted">{{ q.notice }}</p>
          @if (overlaps(); as o) {
            <app-overlap-warning [overlaps]="o" [queue]="true" [busy]="busy()" (proceed)="join(true)" (back)="overlaps.set(null)" />
          } @else {
            <button type="button" (click)="join()" [disabled]="!selected().length || busy()" data-testid="join-queue">Entrar a la fila</button>
          }
        }
      }
    }
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
  `,
  styles: `
    .lines { list-style: none; padding: 0; display: grid; gap: .45rem; margin: .6rem 0; }
    .lines li { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
    .live { padding: 1rem; border: 1px solid var(--sm-ink); border-radius: 1rem; background-color: var(--sm-paper); }
    .number { font-size: 1.3rem; }
    .code b { font-size: 1.4rem; letter-spacing: .22em; padding: .15rem .55rem; border: 1px dashed var(--sm-ink); border-radius: .5rem; }
    .call { font-weight: bold; color: var(--sm-success); }
    .check { display: block; margin: 0.25rem 0; }
    .check.off { color: var(--sm-muted); }
    .tag { margin-left: .4rem; font-size: .75rem; font-weight: 700; padding: .1rem .5rem; border-radius: 999px; background: #fde8e6; color: #8f2318; }
    .state { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin: .25rem 0 .75rem; }
    .full { padding: .7rem 1rem; border-radius: var(--sm-radius); background: #fde8e6; color: #8f2318; }
  `,
})
export class QueuePage {
  /** Fila de una sede (/fila/:branchId) o fila propia de un profesional independiente (/fila-profesional/:userId). */
  readonly branchId = input<string>();
  readonly userId = input<string>();
  private readonly api = inject(QueueApi);
  private readonly booking = inject(BookingApi);

  protected readonly label = TICKET_STATUS_LABEL;
  protected readonly localHm = localHm;
  protected readonly localDate = localDate;
  protected readonly selected = signal<string[]>([]);
  protected readonly professional = signal<string | null>(null);
  /** La fila no tiene hora fija: si hoy tiene otras citas o turnos, se le pide reconfirmar (nunca se bloquea). */
  protected readonly overlaps = signal<ScheduleOverlap[] | null>(null);
  protected readonly ticket = signal<QueueTicket | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  private key = newKey();

  protected readonly queue = rxResource({
    params: () => ({ branch: this.branchId(), user: this.userId() }),
    stream: ({ params }) =>
      params.user ? this.api.publicIndependentQueue(params.user) : params.branch ? this.api.publicQueue(params.branch) : of(undefined),
  });
  protected readonly catalog = rxResource({
    params: () => ({ branch: this.branchId(), user: this.userId() }),
    stream: ({ params }) =>
      params.user
        ? this.booking.independentServices(params.user).pipe(
            map((list) => list.map((x) => ({ serviceId: x.id, name: x.name, durationMinutes: x.durationMinutes, professionals: [] as { professionalUserId: string; displayName: string }[] }))),
          )
        : params.branch
          ? this.booking.catalog(params.branch)
          : of(undefined),
  });

  protected readonly eligible = computed(() => {
    const services = (this.catalog.value() ?? []).filter((s) => this.selected().includes(s.serviceId));
    if (!services.length) return [];
    const [first, ...rest] = services;
    return first.professionals
      .filter((p) => rest.every((s) => s.professionals.some((q) => q.professionalUserId === p.professionalUserId)))
      .map((p) => ({ id: p.professionalUserId, name: p.displayName }));
  });

  constructor() {
    // Turno en vivo: se refresca cada 15 s mientras siga activo.
    const timer = setInterval(() => void this.refresh(), 15000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Servicio que hoy ya no alcanza a atenderse después de los turnos en espera. */
  protected isFull(serviceId: string): boolean {
    return this.queue.value()?.services?.find((x) => x.serviceId === serviceId)?.available === false;
  }

  protected toggle(id: string): void {
    this.selected.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    this.professional.set(null);
  }

  async join(reconfirmed = false): Promise<void> {
    await this.run(async () => {
      if (!reconfirmed) {
        const found = await firstValueFrom(this.booking.scheduleConflicts(new Date().toISOString(), endOfTodayIso()))
          .then((r) => r.overlaps, () => []);
        if (found.length) {
          this.overlaps.set(found);
          return;
        }
      }
      this.overlaps.set(null);
      const t = await firstValueFrom(
        this.userId()
          ? this.api.join(this.key, { independentProfessionalUserId: this.userId(), serviceIds: this.selected() })
          : this.api.join(this.key, { branchId: this.branchId(), serviceIds: this.selected(), preferredProfessionalUserId: this.professional() }),
      );
      this.ticket.set(t);
    }, true);
  }

  async cancel(t: QueueTicket): Promise<void> {
    if (!confirm('¿Cancelar tu turno?')) return;
    await this.run(async () => this.ticket.set(await firstValueFrom(this.api.cancel(newKey(), t.id, null))));
  }

  private async refresh(): Promise<void> {
    const t = this.ticket();
    if (!t || !['WAITING', 'CALLED', 'IN_SERVICE'].includes(t.status)) return;
    try {
      this.ticket.set(await firstValueFrom(this.api.ticket(t.id)));
    } catch {
      /* se reintenta en el siguiente ciclo */
    }
  }

  private async run(action: () => Promise<void>, renewKeyOnError = false): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (err) {
      this.error.set(problemMessage(err));
      if (renewKeyOnError) this.key = newKey();
    } finally {
      this.busy.set(false);
    }
  }
}
