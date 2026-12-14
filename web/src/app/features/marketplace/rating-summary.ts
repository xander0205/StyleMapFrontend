import { Component, computed, input } from '@angular/core';
import { Stars } from './stars';
import { RatingSummary } from '../../core/api/api.models';

/** Promedio y distribución 5→1. */
@Component({
  selector: 'app-rating-summary',
  imports: [Stars],
  template: `
    <div class="summary">
      <app-stars [value]="summary().average" [count]="summary().count" />
      @if (summary().count) {
        <ul class="dist">
          @for (n of [5, 4, 3, 2, 1]; track n) {
            <li><span>{{ n }}★</span><span class="bar"><span [style.width.%]="pct(n)"></span></span><span>{{ summary().distribution[n - 1] }}</span></li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    .dist { list-style: none; padding: 0; margin: .3rem 0; max-width: 16rem; font-size: .8rem; }
    .dist li { display: grid; grid-template-columns: 2rem 1fr 2rem; gap: .3rem; align-items: center; }
    .bar { background: var(--sm-line); height: .5rem; border-radius: 999px; overflow: hidden; display: block; }
    .bar span { background: var(--sm-warn); height: 100%; display: block; }
  `,
})
export class RatingSummaryView {
  readonly summary = input.required<RatingSummary>();
  private readonly total = computed(() => this.summary().count || 1);
  protected pct(n: number): number {
    return Math.round((this.summary().distribution[n - 1] / this.total()) * 100);
  }
}
