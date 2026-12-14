import { Component, input, output } from '@angular/core';
import { localDate, localHm, ScheduleOverlap } from '../../core/api/api.models';

/**
 * Reconfirmación cuando el horario elegido se cruza con otra cita o turno del cliente (en cualquier negocio o
 * profesional). Solo avisa: el cliente decide; StyleMap no cancela nada automáticamente.
 */
@Component({
  selector: 'app-overlap-warning',
  template: `
    <div class="overlap" role="alertdialog" aria-labelledby="overlap-title" data-testid="overlap-warning">
      <h3 id="overlap-title">Ojo: {{ queue() ? 'hoy tienes' : 'este horario se cruza con' }} {{ overlaps().length === 1 ? 'otra cita o turno' : overlaps().length + ' citas o turnos' }}</h3>
      <ul>
        @for (o of overlaps(); track o.id) {
          <li>{{ o.kind === 'APPOINTMENT' ? 'Cita' : 'Turno de fila' }} en <strong>{{ o.place }}</strong>:
            {{ localDate(o.startsAt) }} de {{ localHm(o.startsAt) }} a {{ localHm(o.endsAt) }}@if (o.estimated) { (hora aproximada)}@if (o.services) { · {{ o.services }} }</li>
        }
      </ul>
      <p>
        @if (queue()) { La fila no tiene hora fija y tu turno podría cruzarse. }
        Puedes seguir de todas formas: te avisaremos antes para que decidas cuál priorizar. StyleMap no cancela nada; si no vas a ir a alguna, cancélala tú en Mis turnos.
      </p>
      <div class="actions">
        <button type="button" (click)="proceed.emit()" [disabled]="busy()" data-testid="overlap-proceed">{{ queue() ? 'Sí, entrar a la fila' : 'Sí, reservar de todas formas' }}</button>
        <button type="button" class="secondary" (click)="back.emit()" [disabled]="busy()">{{ queue() ? 'Volver' : 'Elegir otro horario' }}</button>
      </div>
    </div>
  `,
  styles: `
    .overlap { border: 1px solid #ecd39b; background: var(--sm-gold-soft); color: #5e420b; border-radius: 1rem; padding: .75rem 1rem; margin: .75rem 0; }
    h3 { margin: 0 0 .4rem; font-size: 1.05rem; color: #7a4600; }
    ul { margin: .3rem 0 .5rem; padding-left: 1.2rem; }
    .actions { display: flex; gap: .5rem; flex-wrap: wrap; }
  `,
})
export class OverlapWarning {
  readonly overlaps = input.required<ScheduleOverlap[]>();
  readonly queue = input(false);
  readonly busy = input(false);
  readonly proceed = output<void>();
  readonly back = output<void>();
  protected readonly localDate = localDate;
  protected readonly localHm = localHm;
}
