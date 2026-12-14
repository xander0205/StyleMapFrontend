import { Component, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { MarketApi } from '../marketplace/market-api';
import { RatingSummaryView } from '../marketplace/rating-summary';
import { ReviewList } from '../marketplace/review-list';
import { BranchView, Review } from '../../core/api/api.models';

/** Reseñas de UNA sede para el equipo: responder las de la sede y reportar las abusivas. Incluye las ocultas. */
@Component({
  selector: 'app-reviews-panel',
  imports: [ReviewList, RatingSummaryView],
  template: `
    <section aria-labelledby="resenas-sede">
      <h2 id="resenas-sede">Reseñas de la sede</h2>
      <label class="inline">Sede
        <select (change)="branchId.set($any($event.target).value)">
          <option value="">Elige una sede</option>
          @for (b of branches(); track b.id) { <option [value]="b.id">{{ b.name }}</option> }
        </select>
      </label>
      @if (rating.value(); as r) { <app-rating-summary [summary]="r" /> }
      @if (reviews.value(); as page) {
        <p class="muted">La respuesta de la sede es pública. Las reseñas de cada profesional las responde el profesional.</p>
        <app-review-list [reviews]="page.items" [canRespond]="canRespond" [canReport]="true" (changed)="reviews.reload()" />
      }
    </section>
  `,
})
export class ReviewsPanel {
  readonly branches = input.required<BranchView[]>();
  private readonly api = inject(MarketApi);
  protected readonly branchId = signal('');
  protected readonly canRespond = (r: Review) => r.targetType === 'BRANCH';
  protected readonly reviews = rxResource({
    params: () => this.branchId(),
    stream: ({ params }) => (params ? this.api.staffBranchReviews(params) : of(undefined)),
  });
  protected readonly rating = rxResource({
    params: () => this.branchId(),
    stream: ({ params }) => (params ? this.api.branchRating(params) : of(undefined)),
  });
}
