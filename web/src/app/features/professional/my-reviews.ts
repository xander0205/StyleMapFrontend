import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MarketApi } from '../marketplace/market-api';
import { RatingSummaryView } from '../marketplace/rating-summary';
import { ReviewList } from '../marketplace/review-list';
import { Stars } from '../marketplace/stars';
import { Review } from '../../core/api/api.models';

/** Calificaciones de los clientes del profesional: global, por lugar, y cada comentario con su respuesta. */
@Component({
  selector: 'app-my-reviews',
  imports: [RatingSummaryView, ReviewList, Stars],
  template: `
    <section aria-labelledby="resenas-title">
      <h2 id="resenas-title">Calificaciones de mis clientes</h2>
      @if (reputation.value(); as r) {
        <app-rating-summary [summary]="r.global" />
        @if (r.byContext.length) {
          <ul class="ctx">
            @for (c of r.byContext; track c.contextName) {
              <li>{{ c.contextName }}: <app-stars [value]="c.summary.average" [count]="c.summary.count" /></li>
            }
          </ul>
        }
      }
      @if (reviews.value(); as page) {
        <app-review-list [reviews]="page.items" [canRespond]="canRespond" [showProfessional]="false"
          emptyText="Aún no tienes calificaciones. Solo pueden calificarte clientes con una atención completada contigo."
          (changed)="reviews.reload()" />
      }
    </section>
  `,
  styles: `.ctx { list-style: none; padding: 0; }`,
})
export class MyReviews {
  private readonly api = inject(MarketApi);
  protected readonly canRespond = (_: Review) => true;
  protected readonly reputation = rxResource({ stream: () => this.api.myReputation() });
  protected readonly reviews = rxResource({ stream: () => this.api.myProfessionalReviews() });
}
