import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { BookingApi, newKey } from './booking-api';
import { QueueApi } from '../queue/queue-api';
import { Session } from '../../core/auth/session';
import { MarketApi } from '../marketplace/market-api';
import { ReviewForm } from '../marketplace/review-form';
import { Stars } from '../marketplace/stars';
import { Pager, pageOf } from '../../shared/pager';
import { localDateTime, money } from '../../core/api/api.models';
import {
  Appointment,
  APPOINTMENT_STATUS_LABEL,
  localHm,
  problemMessage,
  QueueTicket,
  TICKET_STATUS_LABEL,
  WaitlistEntry,
} from '../../core/api/api.models';

/**
 * Lo del cliente, por partes del menú (`part`): resumen de inicio, turnos activos (paginados de a 5), historial
 * (citas pasadas o vencidas y turnos de fila terminados, de a 5) y favoritos. Cada parte pide solo lo que muestra.
 */
@Component({
  selector: 'app-my-appointments',
  imports: [RouterLink, ReviewForm, Stars, Pager],
  template: `
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    @switch (part()) {
      @case ('resumen') {
        <div class="cards">
          <section class="card" aria-labelledby="next-title">
            <h2 id="next-title">Tu próxima cita</h2>
            @if (upcoming()[0]; as a) {
              <p><strong>{{ a.startsAt.substring(0, 10) }} {{ localHm(a.startsAt) }}</strong> · {{ a.contextName }}</p>
              <p class="muted">{{ services(a) }}</p>
              @if (a.checkInCode && (a.status === 'CONFIRMED' || a.status === 'CHECKED_IN')) { <p>Código de llegada <b class="code-inline">{{ a.checkInCode }}</b></p> }
            } @else if (!list.isLoading()) { <p class="muted">No tienes citas próximas.</p> }
            <a [routerLink]="[]" [queryParams]="{ s: 'turnos' }">Ver mis turnos ({{ upcoming().length + activeTickets().length }})</a>
          </section>
          <section class="card" aria-labelledby="queue-title">
            <h2 id="queue-title">Fila de hoy</h2>
            @if (activeTickets()[0]; as t) {
              <p><strong>Turno #{{ t.number }}</strong> · {{ t.branchName }} <span class="badge">{{ ticketLabel[t.status] }}</span></p>
              @if (t.position) { <p class="muted">Posición {{ t.position }}@if (t.etaFrom) { · aprox. {{ localHm(t.etaFrom) }} }</p> }
              <a [routerLink]="t.branchId ? ['/fila', t.branchId] : ['/fila-profesional', t.independentProfessionalUserId]">Ver en vivo</a>
            } @else { <p class="muted">No estás en ninguna fila ahora.</p> }
          </section>
          @if (pendingReviews().length) {
            <section class="card" aria-labelledby="rev-title">
              <h2 id="rev-title">Por calificar</h2>
              <p>Tienes {{ pendingReviews().length }} {{ pendingReviews().length === 1 ? 'atención' : 'atenciones' }} por calificar.</p>
              <a [routerLink]="[]" [queryParams]="{ s: 'historial' }">Calificar ahora</a>
            </section>
          }
        </div>
        <p><a class="button" routerLink="/explorar">Tomar un turno nuevo</a></p>
      }
      @case ('turnos') {
        <p><a class="button" routerLink="/explorar">Tomar un turno nuevo</a></p>
        @if (list.isLoading()) { <p>Cargando…</p> }
        <h2>Próximas citas</h2>
        <ul class="appts">
          @for (a of upcomingPage(); track a.id) {
            <li data-testid="upcoming">
              <strong>{{ a.startsAt.substring(0, 10) }} {{ localHm(a.startsAt) }}–{{ localHm(a.endsAt) }}</strong> · {{ a.contextName }}
              <span class="badge">{{ label[a.status] }}</span>
              <div>{{ services(a) }}</div>
              @if (a.checkInCode && (a.status === 'CONFIRMED' || a.status === 'CHECKED_IN')) {
                <div class="code" data-testid="check-in-code">Código de llegada <b>{{ a.checkInCode }}</b>
                  <span class="muted">Entrégalo al llegar para empezar tu servicio.</span></div>
              }
              @if (a.serviceMode === 'AT_HOME') { <div data-testid="where">A domicilio: {{ a.serviceAddress }}</div> }
              @if (a.serviceMode === 'AT_PLACE') { <div data-testid="where">En el lugar del profesional: {{ a.placeAddress || 'te compartirá la dirección' }}</div> }
              @if (canCancel(a)) {
                <button type="button" class="secondary" (click)="cancel(a)" [disabled]="busy()">Cancelar</button>
                <span class="muted">Cancelación en línea hasta {{ a.cancellableUntil.substring(0, 10) }} {{ localHm(a.cancellableUntil) }}</span>
              } @else if (a.status === 'CONFIRMED') {
                <span class="muted">Ya pasó el límite para cancelar en línea; contacta a la sede.</span>
              }
            </li>
          } @empty { <li>No tienes citas próximas.</li> }
        </ul>
        <app-pager [total]="upcoming().length" [(page)]="upPage" label="Páginas de próximas citas" />
        <h2>Fila de hoy (sin cita)</h2>
        <ul class="appts">
          @for (t of activeTickets(); track t.id) {
            <li data-testid="my-ticket">
              <strong>Turno #{{ t.number }}</strong> · {{ t.branchName }} · hoy {{ t.joinedAt.substring(0, 10) }} <span class="badge">{{ ticketLabel[t.status] }}</span>
              @if (t.position) { · posición {{ t.position }} }
              @if (t.etaFrom && t.etaTo) { · hora aproximada {{ localHm(t.etaFrom) }}–{{ localHm(t.etaTo) }} }
              <a [routerLink]="t.branchId ? ['/fila', t.branchId] : ['/fila-profesional', t.independentProfessionalUserId]">Ver en vivo</a>
              @if (t.checkInCode && (t.status === 'WAITING' || t.status === 'CALLED')) {
                <div class="code" data-testid="ticket-code">Código de llegada <b>{{ t.checkInCode }}</b>
                  <span class="muted">Entrégalo cuando te llamen.</span></div>
              }
            </li>
          } @empty { <li>No tienes turnos activos.</li> }
        </ul>
        <h2>Lista de espera</h2>
        <ul class="appts">
          @for (e of activeWaitlist(); track e.id) {
            <li>
              {{ e.date }} · {{ e.serviceName }} · {{ e.contextName }}
              @if (e.status === 'NOTIFIED' && e.offeredStart) {
                <strong>¡Se liberó un horario a las {{ localHm(e.offeredStart) }} con {{ e.offeredProfessionalName }}!</strong>
                <a [routerLink]="['/reservar', e.branchId]">Reservar</a>
              } @else { <span class="muted">esperando un hueco</span> }
              <button type="button" class="secondary" (click)="leave(e)" [disabled]="busy()">Salir de la lista</button>
            </li>
          } @empty { <li>No estás en ninguna lista de espera.</li> }
        </ul>
      }
      @case ('historial') {
        @if (pendingReviews().length) {
          <h2>Por calificar</h2>
          <p class="muted">Tu opinión ayuda a otros clientes. Solo se publica tu nombre y la inicial de tu apellido.</p>
          <div class="to-review">
            @for (r of pendingReviews(); track r.sourceId) { <app-review-form [item]="r" /> }
          </div>
        }
        <h2>Historial de turnos</h2>
        <p class="muted">Citas ya atendidas, canceladas o vencidas y turnos de fila terminados, del más reciente al más antiguo.</p>
        <ul class="appts">
          @for (h of historyPage(); track h.id) {
            <li data-testid="history">
              <strong>{{ h.at.substring(0, 10) }} {{ localHm(h.at) }}</strong> · {{ h.where }} · {{ h.what }}
              <span class="badge">{{ h.status }}</span>
            </li>
          } @empty { <li>Sin historial.</li> }
        </ul>
        <app-pager [total]="history().length" [(page)]="histPage" label="Páginas del historial" />
      }
      @case ('favoritos') {
        @if (favorites.value(); as f) {
          <ul class="appts">
            @for (b of f.branches; track b.id) {
              <li><a [routerLink]="['/sede', b.id]">{{ b.businessName }} · {{ b.name }}</a> <app-stars [value]="b.rating" [count]="b.reviewCount" />
                <a [routerLink]="['/reservar', b.id]">Tomar turno</a></li>
            }
            @for (p of f.professionals; track p.userId) {
              <li>Sigues a <a [routerLink]="['/p', p.userId]">{{ p.displayName }}</a> <app-stars [value]="p.rating" [count]="p.reviewCount" /></li>
            }
            @if (!f.branches.length && !f.professionals.length) { <li>Aún no tienes favoritos. Márcalos con ♡ en Explorar.</li> }
          </ul>
        }
      }
    }
  `,
  styles: `
    .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); gap: 1rem; margin-bottom: 1rem; }
    .card { background: var(--sm-paper); border-radius: 1.2rem; box-shadow: var(--sm-shadow); padding: 1rem 1.2rem; }
    .card h2 { margin: 0 0 .4rem; font-size: 1.1rem; } .card p { margin: .25rem 0; }
    .code-inline { letter-spacing: .2em; }
    .code { display: flex; flex-wrap: wrap; align-items: baseline; gap: .5rem; margin: .35rem 0; }
    .code b { font-size: 1.15rem; letter-spacing: .2em; padding: .15rem .5rem; border: 1px dashed var(--sm-ink); border-radius: .5rem; }
    .appts { list-style: none; padding: 0; display: grid; gap: 0.5rem; }
    .appts li { padding: .85rem 1rem; margin-bottom: .2rem; box-shadow: var(--sm-shadow); border: 1px solid rgb(255 255 255 / .9); border-radius: 1.4rem; background-color: var(--sm-paper); }
    .badge { margin-left: 0.5rem; font-size: 0.85em; padding: 0 0.4rem; border-radius: 999px; background: var(--sm-line); }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
    a.button { display: inline-block; font-weight: 600; padding: .5rem 1rem; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); text-decoration: none; }
  `,
})
export class MyAppointments {
  private readonly api = inject(BookingApi);
  private readonly queueApi = inject(QueueApi);
  protected readonly session = inject(Session);
  /** Qué parte del menú del cliente mostrar. */
  readonly part = input<'resumen' | 'turnos' | 'historial' | 'favoritos'>('turnos');
  protected readonly upPage = signal(0);
  protected readonly histPage = signal(0);
  private readonly market = inject(MarketApi);
  protected readonly fmt = money;
  protected readonly when = localDateTime;

  protected readonly reviewable = rxResource({ params: () => (['resumen', 'historial'].includes(this.part()) ? true : undefined), stream: () => this.market.reviewable() });
  protected readonly favorites = rxResource({ params: () => (['favoritos'].includes(this.part()) ? true : undefined), stream: () => this.market.favorites() });
  /** Atenciones con algo aún sin calificar (sede o profesional). */
  protected readonly pendingReviews = computed(() =>
    (this.reviewable.value() ?? []).filter((r) => r.targets.some((t) => !t.reviewId)),
  );
  protected readonly ticketLabel = TICKET_STATUS_LABEL;
  protected readonly tickets = rxResource({ params: () => (['resumen', 'turnos', 'historial'].includes(this.part()) ? true : undefined), stream: () => this.queueApi.mine() });
  protected readonly waitlist = rxResource({ params: () => (['turnos'].includes(this.part()) ? true : undefined), stream: () => this.queueApi.myWaitlist() });
  protected readonly activeTickets = computed(() =>
    (this.tickets.value() ?? []).filter((t: QueueTicket) => ['WAITING', 'CALLED', 'IN_SERVICE'].includes(t.status)),
  );
  protected readonly localHm = localHm;
  protected readonly label = APPOINTMENT_STATUS_LABEL;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly list = rxResource({ params: () => (['resumen', 'turnos', 'historial'].includes(this.part()) ? true : undefined), stream: () => this.api.mine() });

  private readonly active = new Set(['HELD', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS']);
  /** Activa y aún no terminada: lo que ya pasó (aunque siga confirmada) se considera vencida y va al historial. */
  private isUpcoming(a: Appointment): boolean {
    return this.active.has(a.status) && new Date(a.endsAt).getTime() > Date.now();
  }
  protected readonly upcoming = computed(() =>
    (this.list.value() ?? []).filter((a) => this.isUpcoming(a)).sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
  );
  protected readonly upcomingPage = computed(() => pageOf(this.upcoming(), this.upPage()));
  protected readonly activeWaitlist = computed(() => (this.waitlist.value() ?? []).filter((e) => e.status === 'ACTIVE' || e.status === 'NOTIFIED'));
  /** Historial único: citas pasadas o vencidas y turnos de fila ya cerrados, del más reciente al más antiguo. */
  protected readonly history = computed(() => {
    const appts = (this.list.value() ?? []).filter((a) => !this.isUpcoming(a)).map((a) => ({
      id: 'a' + a.id, at: a.startsAt, where: a.contextName, what: this.services(a),
      status: this.active.has(a.status) ? 'Vencida' : this.label[a.status],
    }));
    const tickets = (this.tickets.value() ?? []).filter((t) => !['WAITING', 'CALLED', 'IN_SERVICE'].includes(t.status)).map((t) => ({
      id: 't' + t.id, at: t.joinedAt, where: t.branchName, what: `Turno de fila #${t.number} · ${t.services.map((x) => x.name).join(' + ')}`,
      status: this.ticketLabel[t.status],
    }));
    return [...appts, ...tickets].sort((a, b) => b.at.localeCompare(a.at));
  });
  protected readonly historyPage = computed(() => pageOf(this.history(), this.histPage()));

  protected services(a: Appointment): string {
    return a.items.map((i) => `${i.serviceName} con ${i.professionalName}`).join(', ');
  }

  protected canCancel(a: Appointment): boolean {
    return a.status === 'HELD' || (a.status === 'CONFIRMED' && new Date(a.cancellableUntil).getTime() > Date.now());
  }

  async leave(e: WaitlistEntry): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.queueApi.leaveWaitlist(e.id));
      this.waitlist.reload();
    } catch (err) {
      this.error.set(problemMessage(err));
    } finally {
      this.busy.set(false);
    }
  }

  async cancel(a: Appointment): Promise<void> {
    if (!confirm('¿Cancelar esta cita?')) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.api.cancel(newKey(), a.id, null));
      this.list.reload();
    } catch (err) {
      this.error.set(problemMessage(err));
    } finally {
      this.busy.set(false);
    }
  }
}
