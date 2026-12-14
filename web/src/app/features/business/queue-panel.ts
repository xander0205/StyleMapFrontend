import { Component, DestroyRef, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { QueueApi } from '../queue/queue-api';
import { QueueLines } from './queue-lines';
import { ClientDialog } from '../../shared/client-dialog';
import { Pager, pageOf } from '../../shared/pager';
import { newKey } from '../booking/booking-api';
import { BranchView, localHm, problemMessage, QueueBoard, QueueSettings, QueueTicket, TICKET_STATUS_LABEL } from '../../core/api/api.models';

/** Fila de hoy de UNA sede: configuración, carriles por profesional y acciones de atención. */
@Component({
  selector: 'app-queue-panel',
  imports: [QueueLines, ClientDialog, Pager],
  template: `
    <section aria-labelledby="fila-title">
      <h2 id="fila-title">Fila de hoy</h2>
      @if (branch() === null) {
      <label class="inline">Sede
        <select (change)="branchId.set($any($event.target).value)">
          <option value="">Elige una sede</option>
          @for (b of branches(); track b.id) { <option [value]="b.id">{{ b.name }}</option> }
        </select>
      </label>
      }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      @if (board.value(); as b) {
        @if (!b.queueEnabled) { <p class="warn">La sede no tiene la fila habilitada (actívala en los datos de la sede).</p> }
        <form class="fields" (submit)="$event.preventDefault(); save(b.settings)">
          <label>Estrategia
            <select [value]="b.settings.strategy" (change)="b.settings.strategy = $any($event.target).value">
              <option value="SHARED">Compartida (asigna el sistema)</option>
              <option value="PER_PROFESSIONAL">Por profesional</option>
            </select>
          </label>
          <label>Estado
            <select [value]="b.settings.status" (change)="b.settings.status = $any($event.target).value">
              <option value="OPEN">Abierta</option><option value="PAUSED">En pausa</option><option value="CLOSED">Cerrada</option>
            </select>
          </label>
          <label>Tolerancia no-show (min)
            <input type="number" min="0" max="120" [value]="b.settings.noShowToleranceMinutes"
              (change)="b.settings.noShowToleranceMinutes = +$any($event.target).value" />
          </label>
          <div class="checks">
            <label class="check"><input type="checkbox" [checked]="b.settings.allowProfessionalChoice"
              (change)="b.settings.allowProfessionalChoice = $any($event.target).checked" /> El cliente elige profesional</label>
            <label class="check"><input type="checkbox" [checked]="b.settings.professionalCanMarkNoShow"
              (change)="b.settings.professionalCanMarkNoShow = $any($event.target).checked" /> El profesional puede marcar no-show</label>
          </div>
          <div class="actions"><button type="submit" [disabled]="busy()">Guardar fila</button></div>
        </form>

        <app-queue-lines [branchId]="branchId()" [board]="b" (changed)="board.reload()" />

        <h3>Profesionales</h3>
        <ul class="lanes">
          @for (p of b.professionals; track p.professionalUserId) {
            <li>
              <strong>{{ p.name }}</strong>
              @if (p.currentNumber) { · atendiendo #{{ p.currentNumber }} ({{ label[p.currentStatus!] }}) }
              @else if (p.availableNow) { · libre } @else { · sin tiempo libre ahora }
              @if (p.waitingPinned) { · {{ p.waitingPinned }} en su fila }
              <button type="button" (click)="callNext(p.professionalUserId)" [disabled]="busy() || !!p.currentNumber">Llamar siguiente</button>
            </li>
          }
        </ul>

        <div class="turnos-head">
          <h3>Turnos</h3>
          <button type="button" class="secondary" (click)="client.openQueueList('Quién está en la fila', b.tickets)" data-testid="queue-people">Ver lista de clientes</button>
        </div>
        <table>
          <thead><tr><th>#</th><th>Cliente</th><th>Fila</th><th>Servicios</th><th>Estado</th><th>Profesional</th><th>ETA</th><th></th></tr></thead>
          <tbody>
            @for (t of pageOf(b.tickets, page()); track t.id) {
              <tr data-testid="queue-ticket">
                <td>{{ t.number }}@if (t.priority) { <span title="{{ t.priorityReason }}">★</span> }</td>
                <td><button type="button" class="who" (click)="client.openTicket(t.id, t)" [attr.aria-label]="'Ver el turno de ' + (t.customerName ?? 'cliente')">{{ t.customerName }}</button></td>
                <td>{{ t.lineName ?? 'General' }}</td>
                <td>{{ names(t) }}</td>
                <td>{{ label[t.status] }}@if (t.position) { (pos. {{ t.position }}) }</td>
                <td>{{ t.professionalName ?? 'Compartido' }}</td>
                <td>{{ t.etaFrom ? localHm(t.etaFrom) : '—' }}</td>
                <td>
                  @if (t.status === 'CALLED') {
                    <button type="button" class="secondary" (click)="act(t, 'start')" [disabled]="busy()" title="Úsalo solo si el cliente no tiene su código">Iniciar sin código</button>
                    <button type="button" class="secondary" (click)="act(t, 'no-show')" [disabled]="busy()">No se presentó</button>
                  }
                  @if (t.status === 'IN_SERVICE') {
                    <button type="button" class="secondary" (click)="delay(t)" [disabled]="busy()">+10 min</button>
                    <button type="button" class="secondary" (click)="act(t, 'finish')" [disabled]="busy()">Finalizar</button>
                  }
                  @if (t.status === 'WAITING' || t.status === 'CALLED') {
                    <button type="button" class="secondary" (click)="remove(t)" [disabled]="busy()">Retirar</button>
                  }
                </td>
              </tr>
            } @empty { <tr><td colspan="8">Sin turnos hoy.</td></tr> }
          </tbody>
        </table>
        <app-pager [total]="b.tickets.length" [(page)]="page" label="Páginas de turnos" />
      }
      <app-client-dialog #client />
    </section>
  `,
  styles: `
    .who { font: inherit; font-weight: 600; color: var(--sm-primary); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; box-shadow: none; }
    .turnos-head { display: flex; align-items: center; gap: .8rem; flex-wrap: wrap; }
    .lanes { list-style: none; padding: 0; display: grid; gap: 0.4rem; }
    .lanes button { margin-left: 0.5rem; }
    .check { display: inline-flex; gap: 0.3rem; align-items: center; }
  `,
})
export class QueuePanel {
  readonly businessId = input.required<string>();
  readonly branches = input.required<BranchView[]>();
  private readonly api = inject(QueueApi);

  protected readonly label = TICKET_STATUS_LABEL;
  protected readonly localHm = localHm;
  /** Sede elegida arriba en «Agenda y fila»: si llega, este panel no muestra su propio selector. */
  readonly branch = input<string | null>(null);
  protected readonly branchId = linkedSignal(() => this.branch() ?? '');
  protected readonly busy = signal(false);
  protected readonly page = signal(0);
  protected readonly pageOf = pageOf;
  protected readonly error = signal<string | null>(null);

  protected readonly board = rxResource({
    params: () => this.branchId(),
    stream: ({ params }) => (params ? this.api.board(params) : of(undefined as QueueBoard | undefined)),
  });

  constructor() {
    const timer = setInterval(() => {
      if (this.branchId() && !this.busy()) this.board.reload();
    }, 20000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected names(t: QueueTicket): string {
    return t.services.map((s) => s.name).join(', ');
  }

  save(s: QueueSettings): Promise<void> {
    return this.run(() => firstValueFrom(this.api.updateSettings(this.branchId(), s)));
  }

  callNext(pro: string): Promise<void> {
    return this.run(() => firstValueFrom(this.api.callNext(this.branchId(), pro)));
  }

  act(t: QueueTicket, action: 'start' | 'finish' | 'no-show'): Promise<void> {
    return this.run(() => firstValueFrom(this.api.action(t.id, action)));
  }

  delay(t: QueueTicket): Promise<void> {
    return this.run(() => firstValueFrom(this.api.delay(t.id, 10)));
  }

  remove(t: QueueTicket): Promise<void> {
    const reason = prompt('Motivo para retirar el turno (se registra):');
    if (reason === null) return Promise.resolve();
    return this.run(() => firstValueFrom(this.api.cancel(newKey(), t.id, reason || null)));
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (err) {
      this.error.set(problemMessage(err));
    } finally {
      this.busy.set(false);
      this.board.reload();
    }
  }
}
