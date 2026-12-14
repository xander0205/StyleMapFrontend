import { Component, computed, input, output } from '@angular/core';
import { CalendarDay } from '../../core/api/api.models';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Calendario por semanas: los días con cupo se pueden elegir y muestran cuántas horas libres tienen. */
@Component({
  selector: 'app-calendar-picker',
  template: `
    <div class="cal" role="grid" aria-label="Días disponibles">
      @for (h of heads; track h) { <div class="head" role="columnheader">{{ h }}</div> }
      @for (c of cells(); track $index) {
        @if (c) {
          <button type="button" role="gridcell" [disabled]="!c.slotCount" [class.selected]="c.date === selected()"
            [attr.aria-pressed]="c.date === selected()" [attr.data-date]="c.date" (click)="pick.emit(c.date)"
            [title]="c.slotCount ? c.slotCount + ' horarios libres' : 'Sin horarios libres'">
            <span class="day">{{ label(c.date) }}</span>
            <span class="count">{{ c.slotCount ? c.slotCount + ' libres' : '—' }}</span>
          </button>
        } @else { <span></span> }
      }
    </div>
  `,
  styles: `
    .cal { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0.3rem; }
    .head { text-align: center; font-size: 0.8rem; color: var(--sm-muted); }
    .cal button { display: flex; flex-direction: column; align-items: center; padding: 0.45rem 0.1rem; min-height: 3.4rem; border-radius: 1rem; box-shadow: none;
      background: var(--sm-sage-soft); color: var(--sm-success); border: 1px solid var(--sm-sage-line); }
    .cal button:disabled { background: var(--sm-surface-soft); color: var(--sm-faint); border-color: var(--sm-line); cursor: not-allowed; }
    .cal button.selected { background: var(--sm-ink); color: #fff; border-color: var(--sm-ink); }
    .day { font-weight: bold; }
    .count { font-size: 0.7rem; }
  `,
})
export class CalendarPicker {
  readonly days = input.required<CalendarDay[]>();
  readonly selected = input<string | null>(null);
  readonly pick = output<string>();
  protected readonly heads = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  /** Celdas alineadas al lunes: huecos vacíos antes del primer día. */
  protected readonly cells = computed(() => {
    const days = this.days();
    if (!days.length) return [];
    const first = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
    const pad = (first + 6) % 7;
    return [...Array<CalendarDay | null>(pad).fill(null), ...days];
  });

  protected label(date: string): string {
    const [, m, d] = date.split('-');
    return `${+d} ${MONTHS[+m - 1]}`;
  }
}
