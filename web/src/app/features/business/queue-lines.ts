import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { QueueApi } from '../queue/queue-api';
import { problemMessage, QueueBoard, QueueLineStatus } from '../../core/api/api.models';
import { QueueLight } from '../../shared/queue-light';

interface Draft {
  id: string | null;
  name: string;
  serviceIds: string[];
}

/**
 * Filas por grupo de servicios de una sede (ADR-0021). Arriba, el estado de cada fila: semáforo, cuántos esperan,
 * sus nombres y la espera promedio de hoy. Abajo, el editor: cada servicio va en una sola fila; los que no se
 * agrupan quedan en la fila general.
 */
@Component({
  selector: 'app-queue-lines',
  imports: [QueueLight],
  template: `
    <h3>Filas de hoy</h3>
    <ul class="lines" role="list">
      @for (l of lines(); track l.lineId ?? 'general') {
        <li class="line" data-testid="queue-line">
          <div class="head">
            <strong>{{ l.name }}</strong>
            <app-queue-light [load]="l.load" [message]="l.loadMessage" label="Estado" />
          </div>
          <p class="muted">{{ l.serviceNames.join(' · ') || 'Sin servicios' }}</p>
          <p>
            <b>{{ l.waiting }}</b> en espera
            · espera promedio hoy: <b>{{ l.avgWaitMinutes === null ? '—' : l.avgWaitMinutes + ' min' }}</b>
          </p>
          @if (l.waitingNames?.length) {
            <ol class="names">@for (n of l.waitingNames; track $index) { <li>{{ n }}</li> }</ol>
          }
        </li>
      }
    </ul>

    <details class="editor" [open]="editing()" (toggle)="editing.set($any($event.target).open)">
      <summary>Organizar filas por servicios</summary>
      <p class="muted">Agrupa los servicios que se atienden en la misma fila. Ejemplo: "Corte" con Corte y Corte + Barba;
        "Color" con Corte + Tinte. Cada servicio va en una sola fila; los que no agrupes quedan en la fila general.</p>
      @for (d of drafts(); track $index; let i = $index) {
        <fieldset>
          <legend>Fila {{ i + 1 }}</legend>
          <label>Nombre <input [value]="d.name" maxlength="80" (input)="rename(i, $any($event.target).value)" /></label>
          <div class="chips">
            @for (s of services(); track s.serviceId) {
              <label class="chip" [class.on]="d.serviceIds.includes(s.serviceId)" [class.off]="takenElsewhere(i, s.serviceId)">
                <input type="checkbox" [checked]="d.serviceIds.includes(s.serviceId)" [disabled]="takenElsewhere(i, s.serviceId)"
                  (change)="toggle(i, s.serviceId)" />{{ s.name }}
              </label>
            }
          </div>
          <button type="button" class="secondary" (click)="removeLine(i)">Quitar fila</button>
        </fieldset>
      }
      <div class="actions">
        <button type="button" class="secondary" (click)="addLine()" [disabled]="drafts().length >= 10">Agregar fila</button>
        <button type="button" (click)="save()" [disabled]="busy() || !valid()">Guardar filas</button>
      </div>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (saved()) { <p class="info" role="status">Filas guardadas.</p> }
    </details>
  `,
  styles: `
    .lines { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); gap: .75rem; }
    .line { border: 1px solid var(--sm-line); border-radius: 1rem; padding: .8rem 1rem; background: var(--sm-paper); }
    .head { display: flex; justify-content: space-between; align-items: center; gap: .5rem; flex-wrap: wrap; }
    .line p { margin: .35rem 0; }
    .names { margin: .3rem 0 0; padding-left: 1.2rem; }
    .muted { color: var(--sm-muted); }
    .editor { margin: 1rem 0 1.5rem; } summary { cursor: pointer; font-weight: 700; }
    fieldset { border: 1px solid var(--sm-line); border-radius: .75rem; margin: .6rem 0; display: grid; gap: .5rem; }
    legend { font-weight: 700; }
    label { display: grid; gap: .25rem; font-weight: 600; max-width: 22rem; }
    input:not([type='checkbox']) { font: inherit; padding: .45rem .6rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; }
    .chip { display: inline-flex; align-items: center; gap: .3rem; font-weight: 500; border: 1px solid var(--sm-line-strong); border-radius: 999px; padding: .3rem .7rem; max-width: none; }
    .chip.on { background: var(--sm-accent-soft); border-color: var(--sm-accent); } .chip.off { opacity: .45; }
    fieldset > button { justify-self: start; }
    .actions { display: flex; gap: .5rem; }
    .error { color: var(--sm-danger); } .info { color: var(--sm-success); }
  `,
})
export class QueueLines {
  private readonly api = inject(QueueApi);
  readonly branchId = input.required<string>();
  readonly board = input.required<QueueBoard>();
  readonly changed = output<void>();

  protected readonly lines = computed<QueueLineStatus[]>(() => this.board().lines ?? []);
  /** Todos los servicios con fila de la sede (los del semáforo público). */
  private readonly catalog = rxResource({
    params: () => this.branchId(),
    stream: ({ params }) => (params ? this.api.publicQueue(params) : of(undefined)),
  });
  protected readonly services = computed(() => this.catalog.value()?.services ?? []);
  protected readonly drafts = signal<Draft[]>([]);
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal(false);
  protected readonly valid = computed(() => this.drafts().every((d) => d.name.trim() && d.serviceIds.length));

  constructor() {
    // Al cambiar de sede (o al guardar), el editor parte de las filas guardadas.
    effect(() => {
      const groups = (this.board().lines ?? []).filter((l) => l.lineId !== null);
      if (!this.editing()) this.drafts.set(groups.map((l) => ({ id: l.lineId, name: l.name, serviceIds: [...l.serviceIds] })));
    });
  }

  protected takenElsewhere(i: number, serviceId: string): boolean {
    return this.drafts().some((d, j) => j !== i && d.serviceIds.includes(serviceId));
  }

  protected rename(i: number, name: string): void {
    this.drafts.update((list) => list.map((d, j) => (j === i ? { ...d, name } : d)));
  }

  protected toggle(i: number, serviceId: string): void {
    this.drafts.update((list) => list.map((d, j) => j !== i ? d : {
      ...d, serviceIds: d.serviceIds.includes(serviceId) ? d.serviceIds.filter((x) => x !== serviceId) : [...d.serviceIds, serviceId],
    }));
  }

  protected addLine(): void {
    this.drafts.update((list) => [...list, { id: null, name: `Fila ${list.length + 1}`, serviceIds: [] }]);
  }

  protected removeLine(i: number): void {
    this.drafts.update((list) => list.filter((_, j) => j !== i));
  }

  async save(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.saved.set(false);
    try {
      await firstValueFrom(this.api.updateLines(this.branchId(),
        this.drafts().map((d) => ({ id: d.id, name: d.name.trim(), serviceIds: d.serviceIds }))));
      this.saved.set(true);
      this.editing.set(false);
      this.changed.emit();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
