import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { QueueApi } from '../queue/queue-api';
import { ClientDialog } from '../../shared/client-dialog';
import { IndependentPlace, localHm, problemMessage, QueueTicket, TICKET_STATUS_LABEL } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/**
 * Lo operativo del espacio independiente: dónde atiende (la dirección solo la ve quien reserva o toma turno; la
 * zona de domicilios es pública) y su fila del día, que abre y cierra él mismo para atender en su lugar.
 * `show="place"` va en Ajustes (configuración) y `show="queue"` en Agenda (operación del día), para no mezclarlas.
 */
@Component({
  selector: 'app-independent-operations',
  imports: [Pager, ClientDialog],
  template: `
    @if (show() === 'place') {
    <h3>Dónde atiendo</h3>
    <p class="muted">La dirección de tu lugar solo se muestra a quien ya tiene cita o turno contigo. La zona de domicilios sí es pública.</p>
    @if (place.value(); as p) {
      <div class="grid">
        <label>Dirección de tu lugar <input type="text" maxlength="250" [value]="p.placeAddress ?? ''" (input)="addr.set($any($event.target).value)"
          placeholder="Calle 45 # 12-30" data-testid="place-address" /></label>
        <label>Indicaciones <input type="text" maxlength="250" [value]="p.placeReference ?? ''" (input)="ref.set($any($event.target).value)"
          placeholder="Apto 401, timbre 2" /></label>
        <label>Zona que cubres a domicilio <input type="text" maxlength="250" [value]="p.homeServiceArea ?? ''" (input)="area.set($any($event.target).value)"
          placeholder="Chapinero, Teusaquillo" /></label>
      </div>
      <button type="button" (click)="savePlace(p)" [disabled]="busy()">Guardar lugar y zona</button>
      <p class="muted">Las horas a domicilio y en tu lugar se eligen en «Disponibilidad de mi espacio independiente» (más abajo), franja por franja.</p>
      <p class="muted">Tu fila del día (abrir, llamar al siguiente, ver quién está) se maneja en <strong>Agenda</strong>.</p>
    }
    } @else {
    <h3>Mi fila de hoy</h3>
    <p class="muted">Ábrela el día que atiendas por orden de llegada en tu lugar. Se cierra sola al terminar el día y solo recibe turnos dentro de tu disponibilidad publicada.</p>
    @if (board.value(); as b) {
      <p>Estado: <strong>{{ statusLabel(b.settings.status) }}</strong> · {{ waiting(b.tickets) }} en espera</p>
      <div class="row">
        @if (b.settings.status !== 'OPEN') {
          <button type="button" (click)="setStatus('OPEN')" [disabled]="busy()" data-testid="open-queue">Abrir mi fila por hoy</button>
        } @else {
          <button type="button" class="secondary" (click)="setStatus('PAUSED')" [disabled]="busy()">Pausar</button>
          <button type="button" class="secondary" (click)="setStatus('CLOSED')" [disabled]="busy()">Cerrar</button>
          <button type="button" (click)="callNext()" [disabled]="busy()" data-testid="call-next">Llamar al siguiente</button>
        }
        <button type="button" class="secondary" (click)="client.openQueueList('Quién está en mi fila', b.tickets)" data-testid="queue-people">Ver lista de la fila</button>
        @if (b.settings.status === 'PAUSED') {
          <button type="button" class="secondary" (click)="setStatus('CLOSED')" [disabled]="busy()">Cerrar</button>
        }
      </div>
      <ul class="tickets">
        @for (t of pageOf(b.tickets, tPage()); track t.id) {
          <li>#{{ t.number }} · <button type="button" class="who" (click)="client.openTicket(t.id, t)">{{ t.customerName }}</button> · {{ names(t) }} · {{ ticketLabel[t.status] }}
            @if (t.status === 'WAITING' && t.etaFrom) { <span class="muted">(aprox. {{ localHm(t.etaFrom) }})</span> }
            @if (t.status === 'CALLED') { <button type="button" class="secondary" (click)="act(t, 'start')" [disabled]="busy()" title="Úsalo solo si el cliente no tiene su código">Empezar sin código</button>
              <button type="button" class="secondary" (click)="act(t, 'no-show')" [disabled]="busy()">No llegó</button> }
            @if (t.status === 'IN_SERVICE') { <button type="button" class="secondary" (click)="act(t, 'finish')" [disabled]="busy()">Terminar</button> }
          </li>
        } @empty { <li class="muted">Aún no hay turnos hoy.</li> }
      </ul>
<app-pager [total]="(b.tickets).length" [(page)]="tPage" label="Páginas de turnos" />
    }
    }
    @if (message()) { <p role="status">{{ message() }}</p> }
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    <app-client-dialog #client />
  `,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: .5rem; margin-bottom: .5rem; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; }
    .who { font: inherit; font-weight: 600; color: var(--sm-primary); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; box-shadow: none; }
    .tickets { list-style: none; padding: 0; } .tickets li { padding: .3rem 0; border-bottom: 1px solid var(--sm-line); }
    label { display: grid; gap: .2rem; }
    input { font: inherit; padding: .35rem .5rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    button { font: inherit; font-weight: 600; padding: .45rem .8rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    button.secondary { background: #fff; color: var(--sm-ink); border: 1px solid var(--sm-line-strong); }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
  `,
})
export class IndependentOperations {
  protected readonly tPage = signal(0);
  protected readonly pageOf = pageOf;
  /** Qué parte mostrar: el lugar y la zona (Ajustes) o la fila del día (Agenda). */
  readonly show = input<'place' | 'queue'>('place');
  private readonly http = inject(HttpClient);
  private readonly queues = inject(QueueApi);
  protected readonly localHm = localHm;
  protected readonly ticketLabel = TICKET_STATUS_LABEL;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly addr = signal<string | null>(null);
  protected readonly ref = signal<string | null>(null);
  protected readonly area = signal<string | null>(null);

  protected readonly place = rxResource({
    params: () => (this.show() === 'place' ? true : undefined),
    stream: () => this.http.get<IndependentPlace>('/api/v1/me/independent-workspace/place'),
  });
  protected readonly board = rxResource({ params: () => (this.show() === 'queue' ? true : undefined), stream: () => this.queues.independentBoard() });

  constructor() {
    const timer = setInterval(() => {
      if (this.board.value()?.settings.status === 'OPEN') this.board.reload();
    }, 30000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected statusLabel(s: string): string {
    return s === 'OPEN' ? 'Abierta hoy' : s === 'PAUSED' ? 'En pausa' : 'Cerrada';
  }

  protected waiting(list: QueueTicket[]): number {
    return list.filter((t) => t.status === 'WAITING').length;
  }

  protected names(t: QueueTicket): string {
    return t.services.map((s) => s.name).join(' + ');
  }

  async savePlace(p: IndependentPlace): Promise<void> {
    await this.run(async () => {
      this.place.set(
        await firstValueFrom(
          this.http.put<IndependentPlace>('/api/v1/me/independent-workspace/place', {
            placeAddress: this.addr() ?? p.placeAddress,
            placeReference: this.ref() ?? p.placeReference,
            homeServiceArea: this.area() ?? p.homeServiceArea,
          }),
        ),
      );
      this.message.set('Lugar y zona guardados.');
    });
  }

  async setStatus(status: 'OPEN' | 'PAUSED' | 'CLOSED'): Promise<void> {
    await this.run(async () => this.board.set(await firstValueFrom(this.queues.setIndependentStatus(status))));
  }

  async callNext(): Promise<void> {
    await this.run(async () => {
      const t = await firstValueFrom(this.queues.independentCallNext());
      this.message.set(`Llamaste el turno #${t.number}.`);
      this.board.reload();
    });
  }

  async act(t: QueueTicket, action: 'start' | 'finish' | 'no-show'): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.queues.action(t.id, action));
      this.board.reload();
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
