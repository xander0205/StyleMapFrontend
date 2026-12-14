import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { BookingApi, newKey } from '../booking/booking-api';
import { CalendarPicker } from '../booking/calendar-picker';
import { OverlapWarning } from '../booking/overlap-warning';
import { Session } from '../../core/auth/session';
import {
  AgendaOption,
  Appointment,
  ScheduleOverlap,
  localDate,
  localHm,
  money,
  problemMessage,
  SERVICE_MODE_LABEL,
  ServiceMode,
} from '../../core/api/api.models';

/**
 * "Reservar cita o tomar turno" desde el perfil del profesional. Una pestaña por agenda: su espacio independiente
 * (si lo tiene) y cada negocio donde trabaja. Lo que se reserva en la pestaña de un negocio queda a cargo de ese
 * negocio, en su jornada, con sus servicios y precios; lo de "Independiente" queda en la agenda propia.
 */
@Component({
  selector: 'app-professional-booking',
  imports: [RouterLink, CalendarPicker, OverlapWarning],
  template: `
    @if (agendas.value(); as a) {
      @if (a.agendas.length) {
        <section aria-labelledby="reservar-title" data-testid="professional-booking">
          <h2 id="reservar-title">Reservar cita o tomar turno</h2>
          <div class="tabs" role="tablist" aria-label="Agendas del profesional">
            @for (g of a.agendas; track key(g)) {
              <button type="button" role="tab" class="tab" [class.active]="key(g) === activeKey()"
                [attr.aria-selected]="key(g) === activeKey()" (click)="select(g)">{{ tabLabel(g) }}</button>
            }
          </div>
          @if (active(); as g) {
            <div role="tabpanel" class="panel">
              @if (g.type === 'BUSINESS_BRANCH') {
                <p>{{ g.businessName }} · {{ g.name }}@if (g.city) { ({{ g.city }}) }</p>
                <p class="muted">La cita o el turno quedan a cargo de {{ g.businessName }}, dentro de su horario con este negocio, con sus servicios y precios.</p>
                <div class="row">
                  @if (g.appointments) {
                    <a class="button" [routerLink]="['/reservar', g.branchId]" [queryParams]="{ profesional: userId() }">Reservar cita aquí</a>
                  }
                  @if (g.queue) {
                    <a class="button secondary" [routerLink]="['/fila', g.branchId]">Tomar turno en la fila de hoy</a>
                  }
                  @if (!g.appointments && !g.queue) { <span class="muted">Esta sede no recibe reservas en línea.</span> }
                </div>
              } @else {
                <p class="muted">Agenda propia del profesional: no depende de ningún negocio.</p>
                @if (g.queue) {
                  <p><a class="button secondary" [routerLink]="['/fila-profesional', userId()]">Tomar turno en su fila de hoy</a></p>
                }
                @if (done(); as d) {
                  <div class="ok" role="status" data-testid="independent-done">
                    <strong>¡Cita confirmada!</strong> {{ localDate(d.startsAt) }} a las {{ localHm(d.startsAt) }}.
                    @if (d.serviceMode === 'AT_HOME') { <p>Te atenderá a domicilio en: {{ d.serviceAddress }}</p> }
                    @if (d.serviceMode === 'AT_PLACE') {
                      <p>Dirección del lugar: <strong>{{ d.placeAddress || 'el profesional te la compartirá' }}</strong></p>
                    }
                    <a routerLink="/cliente">Ver mis citas</a>
                  </div>
                } @else if (g.appointments) {
                  <fieldset>
                    <legend>1. Servicios</legend>
                    @for (s of services.value() ?? []; track s.id) {
                      <label class="check"><input type="checkbox" [checked]="selected().includes(s.id)" (change)="toggle(s.id)" />
                        {{ s.name }} · {{ s.durationMinutes }} min · {{ money(s.price, s.currency) }}</label>
                    } @empty { <p class="muted">Aún no publica servicios.</p> }
                  </fieldset>
                  @if (g.serviceModes.length) {
                    <fieldset>
                      <legend>2. ¿Dónde te atiende?</legend>
                      @for (m of g.serviceModes; track m) {
                        <label class="check"><input type="radio" name="mode" [checked]="mode() === m" (change)="pickMode(m)" />
                          {{ modeLabel[m] }}@if (m === 'AT_HOME' && g.homeServiceArea) { <span class="muted"> · cubre {{ g.homeServiceArea }}</span> }
                          @if (m === 'AT_PLACE') { <span class="muted"> · la dirección se muestra al reservar</span> }</label>
                      }
                      @if (mode() === 'AT_HOME') {
                        <label>Tu dirección <input type="text" maxlength="250" [value]="address()" (input)="address.set($any($event.target).value)"
                          placeholder="Calle, número, barrio, indicaciones" data-testid="home-address" /></label>
                      }
                    </fieldset>
                  }
                  @if (selected().length && (mode() || !g.serviceModes.length)) {
                    <fieldset>
                      <legend>3. Día</legend>
                      @if (calendar.value(); as days) {
                        <app-calendar-picker [days]="days" [selected]="date()" (pick)="pickDate($event)" />
                        @if (!hasAnyDay()) { <p>No hay días con cupo en las próximas semanas{{ mode() ? ' para esta modalidad' : '' }}.</p> }
                      }
                    </fieldset>
                    @if (date()) {
                      <fieldset>
                        <legend>4. Hora del {{ date() }}</legend>
                        <div class="slots" role="group" aria-label="Horarios disponibles">
                          @for (s of slots(); track s) {
                            <button type="button" [class.secondary]="chosen() !== s" (click)="chosen.set(s); overlaps.set(null)">{{ localHm(s) }}</button>
                          } @empty { <p>No hay horarios ese día.</p> }
                        </div>
                      </fieldset>
                    }
                    @if (chosen() && overlaps(); as o) {
                      <app-overlap-warning [overlaps]="o" [busy]="busy()" (proceed)="confirm(true)" (back)="overlaps.set(null); chosen.set(null)" />
                    } @else if (chosen(); as c) {
                      <button type="button" (click)="confirm()" [disabled]="busy() || (mode() === 'AT_HOME' && address().trim().length < 5)"
                        data-testid="confirm-independent">Confirmar cita el {{ localDate(c) }} a las {{ localHm(c) }}</button>
                    }
                  }
                } @else {
                  <p class="muted">Por ahora solo atiende por su fila del día.</p>
                }
              }
            </div>
          }
          @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
        </section>
      }
    }
  `,
  styles: `
    .tabs { display: flex; flex-wrap: wrap; gap: .3rem; border-bottom: 1px solid var(--sm-line); }
    .tab { font: inherit; padding: .45rem .8rem; border: 1px solid var(--sm-line); border-bottom: 0; border-radius: var(--sm-radius) .4rem 0 0; background: var(--sm-surface-soft); color: var(--sm-ink); cursor: pointer; }
    .tab.active { background: #fff; font-weight: 700; border-color: var(--sm-accent); }
    .panel { border: 1px solid var(--sm-line); border-top: 0; padding: .8rem; border-radius: 0 0 .5rem .5rem; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; }
    .check { display: block; margin: .25rem 0; }
    .slots { display: flex; flex-wrap: wrap; gap: .5rem; }
    .ok { padding: .8rem; border: 1px solid var(--sm-success); border-radius: var(--sm-radius); }
    fieldset { margin-block: .8rem; }
    label { display: block; }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
  `,
})
export class ProfessionalBooking {
  readonly userId = input.required<string>();
  private readonly api = inject(BookingApi);
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  protected readonly localHm = localHm;
  protected readonly localDate = localDate;
  protected readonly money = money;
  protected readonly modeLabel = SERVICE_MODE_LABEL;

  protected readonly activeKey = signal<string | null>(null);
  protected readonly selected = signal<string[]>([]);
  protected readonly mode = signal<ServiceMode | null>(null);
  protected readonly address = signal('');
  protected readonly date = signal<string | null>(null);
  protected readonly chosen = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly done = signal<Appointment | null>(null);
  protected readonly overlaps = signal<ScheduleOverlap[] | null>(null);
  private idemKey = newKey();

  protected readonly agendas = rxResource({ params: () => this.userId(), stream: ({ params }) => this.api.professionalAgendas(params) });
  protected readonly active = computed(() => {
    const list = this.agendas.value()?.agendas ?? [];
    return list.find((g) => this.key(g) === this.activeKey()) ?? list[0] ?? null;
  });
  private readonly independentActive = computed(() => this.active()?.type === 'INDEPENDENT');

  protected readonly services = rxResource({
    params: () => (this.independentActive() ? this.userId() : null),
    stream: ({ params }) => (params ? this.api.independentServices(params) : of([])),
  });
  protected readonly calendar = rxResource({
    params: () => ({ ids: this.selected(), mode: this.mode(), on: this.independentActive() }),
    stream: ({ params }) =>
      params.on && params.ids.length ? this.api.independentCalendar(this.userId(), params.ids, params.mode) : of(undefined),
  });
  protected readonly hasAnyDay = computed(() => (this.calendar.value() ?? []).some((d) => d.slotCount > 0));
  private readonly availability = rxResource({
    params: () => ({ ids: this.selected(), mode: this.mode(), date: this.date() }),
    stream: ({ params }) =>
      params.ids.length && params.date
        ? this.api.independentAvailability(this.userId(), params.ids, params.date, params.mode)
        : of(undefined),
  });
  protected readonly slots = computed(() => this.availability.value()?.professionals[0]?.slots ?? []);

  constructor() {
    // Propone el primer día con cupo.
    effect(() => {
      const days = this.calendar.value();
      if (!days?.length) return;
      const current = days.find((d) => d.date === this.date());
      if (!current?.slotCount) {
        const first = days.find((d) => d.slotCount > 0);
        this.date.set(first?.date ?? null);
        this.chosen.set(null);
      }
    });
    // Si solo hay una modalidad, queda elegida.
    effect(() => {
      const g = this.active();
      if (g?.type === 'INDEPENDENT' && g.serviceModes.length === 1 && !this.mode()) this.mode.set(g.serviceModes[0]);
    });
  }

  protected key(g: AgendaOption): string {
    return g.type === 'INDEPENDENT' ? 'independent' : g.branchId!;
  }

  protected tabLabel(g: AgendaOption): string {
    return g.type === 'INDEPENDENT' ? 'Independiente' : `${g.businessName} · ${g.name}`;
  }

  protected select(g: AgendaOption): void {
    this.activeKey.set(this.key(g));
    this.error.set(null);
  }

  protected toggle(id: string): void {
    this.selected.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    this.chosen.set(null);
  }

  protected pickMode(m: ServiceMode): void {
    this.mode.set(m);
    this.chosen.set(null);
  }

  protected pickDate(d: string): void {
    this.date.set(d);
    this.chosen.set(null);
  }

  async confirm(reconfirmed = false): Promise<void> {
    const c = this.chosen();
    if (!c) return;
    if (!this.session.user()) {
      await this.router.navigateByUrl('/ingresar');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      if (!reconfirmed) {
        const minutes = (this.services.value() ?? []).filter((s) => this.selected().includes(s.id)).reduce((t, s) => t + s.durationMinutes, 0);
        const end = new Date(new Date(c).getTime() + minutes * 60000).toISOString();
        const found = await firstValueFrom(this.api.scheduleConflicts(c, end)).then((r) => r.overlaps, () => []);
        if (found.length) {
          this.overlaps.set(found);
          return;
        }
      }
      this.overlaps.set(null);
      this.done.set(
        await firstValueFrom(
          this.api.book(this.idemKey, {
            independentProfessionalUserId: this.userId(),
            serviceIds: this.selected(),
            startsAt: c,
            serviceMode: this.mode(),
            serviceAddress: this.mode() === 'AT_HOME' ? this.address().trim() : null,
          }),
        ),
      );
    } catch (e) {
      this.error.set(problemMessage(e));
      this.idemKey = newKey();
      this.chosen.set(null);
      this.availability.reload();
    } finally {
      this.busy.set(false);
    }
  }
}
