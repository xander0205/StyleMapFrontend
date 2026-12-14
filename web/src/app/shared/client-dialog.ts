import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  Appointment,
  APPOINTMENT_STATUS_LABEL,
  localDateTime,
  localHm,
  problemMessage,
  QueueTicket,
  SERVICE_MODE_LABEL,
  TICKET_STATUS_LABEL,
} from '../core/api/api.models';

type View =
  | { kind: 'appointment'; a: Appointment }
  | { kind: 'ticket'; t: QueueTicket }
  | { kind: 'list'; title: string; groups: { name: string; tickets: QueueTicket[] }[] };

const ACTIVE = ['WAITING', 'CALLED', 'IN_SERVICE'];

/**
 * Ventana con quién está en una reserva o en una fila, para el profesional y el negocio. Solo muestra lo que el
 * servidor ya entrega a quien la abre (el cliente de SU cita o de SU fila); nunca pide datos de otro contexto.
 */
@Component({
  selector: 'app-client-dialog',
  template: `
    <dialog #dlg class="cd" aria-labelledby="cd-title" (close)="view.set(null)" (click)="backdrop($event)">
      <div class="body">
        <button type="button" class="x" (click)="close()" aria-label="Cerrar">✕</button>
        @if (loading()) { <p>Cargando…</p> }
        @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
        @switch (view()?.kind) {
          @case ('appointment') {
            @let a = appt()!;
            <p class="kicker">Cita · {{ a.contextName }}</p>
            <h2 id="cd-title" data-testid="cd-name">{{ a.customerName }}</h2>
            @if (a.customerEmail) { <p class="muted">{{ a.customerEmail }}</p> }
            <dl>
              <dt>Cuándo</dt><dd>{{ when(a.startsAt) }}–{{ hm(a.endsAt) }}</dd>
              <dt>Estado</dt><dd>{{ apptLabel[a.status] }}@if (a.checkInMethod === 'CODE') { · recibido con código }</dd>
              <dt>Servicios</dt>
              <dd><ul>@for (i of a.items; track i.id) { <li>{{ hm(i.startsAt) }} {{ i.serviceName }} · {{ i.professionalName }}</li> }</ul></dd>
              @if (a.serviceMode) { <dt>Dónde</dt><dd>{{ modeLabel[a.serviceMode] }}@if (a.serviceAddress) { · {{ a.serviceAddress }} }</dd> }
              @if (a.notes) { <dt>Nota del cliente</dt><dd>{{ a.notes }}</dd> }
            </dl>
          }
          @case ('ticket') {
            @let t = ticket()!;
            <p class="kicker">Turno #{{ t.number }} · {{ t.lineName ?? 'Fila general' }}</p>
            <h2 id="cd-title" data-testid="cd-name">{{ t.customerName ?? 'Cliente' }}</h2>
            <dl>
              <dt>Estado</dt><dd>{{ ticketLabel[t.status] }}@if (t.position) { · posición {{ t.position }} }@if (t.checkInMethod === 'CODE') { · recibido con código }</dd>
              <dt>Servicios</dt><dd>{{ names(t) }}</dd>
              <dt>Profesional</dt><dd>{{ t.professionalName ?? 'El primero disponible' }}</dd>
              <dt>Llegó a la fila</dt><dd>{{ hm(t.joinedAt) }}</dd>
              @if (t.etaFrom && t.status === 'WAITING') { <dt>Hora aproximada</dt><dd>{{ hm(t.etaFrom) }}–{{ hm(t.etaTo ?? t.etaFrom) }}</dd> }
            </dl>
          }
          @case ('list') {
            @let l = list()!;
            <h2 id="cd-title">{{ l.title }}</h2>
            @for (g of l.groups; track g.name) {
              <h3>{{ g.name }} <span class="muted">· {{ g.tickets.length }} {{ g.tickets.length === 1 ? 'cliente' : 'clientes' }}</span></h3>
              <ol class="people">
                @for (t of g.tickets; track t.id) {
                  <li data-testid="cd-person">
                    <b>#{{ t.number }} {{ t.customerName ?? 'Cliente' }}</b>
                    <span class="muted">{{ names(t) }} · {{ ticketLabel[t.status] }}@if (t.etaFrom && t.status === 'WAITING') { · aprox. {{ hm(t.etaFrom) }} }@if (t.professionalName) { · {{ t.professionalName }} }</span>
                  </li>
                }
              </ol>
            } @empty { <p class="muted">No hay nadie en la fila ahora.</p> }
          }
        }
      </div>
    </dialog>
  `,
  styles: `
    .cd { margin: auto; inset: 0; max-height: 85vh; border: 0; border-radius: 1.25rem; padding: 0; width: min(30rem, 92vw); box-shadow: var(--sm-shadow); background: var(--sm-paper); color: var(--sm-ink); }
    .cd::backdrop { background: rgb(16 32 42 / .45); }
    .body { padding: 1.1rem 1.3rem 1.2rem; position: relative; max-height: 80vh; overflow: auto; }
    .x { position: absolute; top: .6rem; right: .6rem; border: 0; background: transparent; font-size: 1.1rem; cursor: pointer; padding: .3rem .5rem; color: var(--sm-ink); }
    .kicker { margin: 0; color: var(--sm-muted); font-size: .85rem; font-weight: 600; }
    h2 { margin: .1rem 0 .3rem; font-size: 1.35rem; } h3 { margin: .9rem 0 .3rem; font-size: 1rem; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: .35rem .9rem; margin: .6rem 0 0; }
    dt { font-weight: 600; } dd { margin: 0; } dd ul { margin: 0; padding-left: 1rem; }
    .people { margin: 0; padding-left: 0; list-style: none; display: grid; gap: .35rem; }
    .people li { display: grid; padding: .45rem .6rem; border: 1px solid var(--sm-line); border-radius: .7rem; }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
  `,
})
export class ClientDialog {
  private readonly http = inject(HttpClient);
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  protected readonly view = signal<View | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly apptLabel = APPOINTMENT_STATUS_LABEL;
  protected readonly ticketLabel = TICKET_STATUS_LABEL;
  protected readonly modeLabel = SERVICE_MODE_LABEL;
  protected readonly hm = localHm;
  protected readonly when = localDateTime;

  protected appt(): Appointment | null {
    const v = this.view();
    return v?.kind === 'appointment' ? v.a : null;
  }

  protected ticket(): QueueTicket | null {
    const v = this.view();
    return v?.kind === 'ticket' ? v.t : null;
  }

  protected list() {
    const v = this.view();
    return v?.kind === 'list' ? v : null;
  }

  protected names(t: QueueTicket): string {
    return t.services.map((s) => s.name).join(' + ');
  }

  /** Cita: usa la que ya se tiene o la pide (GET /appointments/{id}: solo para quien puede verla). */
  async openAppointment(id: string, known?: Appointment): Promise<void> {
    await this.load(known ? Promise.resolve(known) : firstValueFrom(this.http.get<Appointment>(`/api/v1/appointments/${encodeURIComponent(id)}`)),
      (a) => ({ kind: 'appointment', a }));
  }

  async openTicket(id: string, known?: QueueTicket): Promise<void> {
    await this.load(known ? Promise.resolve(known) : firstValueFrom(this.http.get<QueueTicket>(`/api/v1/queue-tickets/${encodeURIComponent(id)}`)),
      (t) => ({ kind: 'ticket', t }));
  }

  /** Lista de quienes están en la fila (esperando, llamados o en atención), agrupados por fila. */
  openQueueList(title: string, tickets: QueueTicket[]): void {
    const groups = new Map<string, QueueTicket[]>();
    for (const t of tickets.filter((x) => ACTIVE.includes(x.status))) {
      const name = t.lineName ?? 'Fila general';
      groups.set(name, [...(groups.get(name) ?? []), t]);
    }
    const order = (t: QueueTicket) => ACTIVE.indexOf(t.status) * -1000 + (t.position ?? 0);
    this.error.set(null);
    this.view.set({ kind: 'list', title, groups: [...groups].map(([name, list]) => ({ name, tickets: list.sort((a, b) => order(a) - order(b) || a.number - b.number) })) });
    this.show();
  }

  close(): void {
    this.dlg().nativeElement.close();
  }

  /** Clic fuera del contenido (en el fondo) cierra. */
  protected backdrop(e: MouseEvent): void {
    if (e.target === this.dlg().nativeElement) this.close();
  }

  private async load<T>(p: Promise<T>, map: (x: T) => View): Promise<void> {
    this.view.set(null);
    this.error.set(null);
    this.loading.set(true);
    this.show();
    try {
      this.view.set(map(await p));
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  private show(): void {
    const d = this.dlg().nativeElement;
    if (!d.open) d.showModal?.();
  }
}
