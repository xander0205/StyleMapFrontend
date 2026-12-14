import { Component, input } from '@angular/core';
import { BranchHours, WEEKDAY_NAME, WeekdayHours } from '../../core/api/api.models';

/** Horario publicado de la sede y de cada profesional (no es el cupo: el cupo lo da el calendario). */
@Component({
  selector: 'app-branch-hours',
  template: `
    <details class="hours" [open]="open()">
      <summary>Horario de atención de la sede y de sus profesionales</summary>
      <table>
        <thead>
          <tr><th></th>@for (d of days; track d) { <th>{{ name[d].substring(0, 3) }}</th> }</tr>
        </thead>
        <tbody>
          <tr class="branch">
            <th>Sede</th>
            @for (d of days; track d) { <td>{{ text(hours().branch, d) }}</td> }
          </tr>
          @for (p of hours().professionals; track p.professionalUserId) {
            <tr>
              <th>{{ p.displayName }}</th>
              @for (d of days; track d) { <td>{{ text(p.week, d) }}</td> }
            </tr>
          }
        </tbody>
      </table>
      <p class="muted">{{ hours().notice }}</p>
    </details>
  `,
  styles: `
    .hours table { font-size: 0.85rem; }
    .hours td, .hours th { padding: 0.2rem 0.4rem; white-space: pre-line; vertical-align: top; }
    .branch { font-weight: bold; }
  `,
})
export class BranchHoursView {
  readonly hours = input.required<BranchHours>();
  readonly open = input(false);
  protected readonly days = [1, 2, 3, 4, 5, 6, 7];
  protected readonly name = WEEKDAY_NAME;

  protected text(week: WeekdayHours[], day: number): string {
    const w = week.find((x) => x.weekday === day);
    return w ? w.ranges.map((r) => `${r.from}–${r.to}`).join('\n') : '—';
  }
}
