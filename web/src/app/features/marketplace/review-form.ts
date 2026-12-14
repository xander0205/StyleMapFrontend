import { Component, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MarketApi } from './market-api';
import { problemMessage, Reviewable } from '../../core/api/api.models';

/** Calificar los objetivos pendientes de UNA atención completada: la sede y cada profesional que atendió. */
@Component({
  selector: 'app-review-form',
  template: `
    <article class="attention" data-testid="reviewable">
      <p><strong>{{ item().contextName }}</strong> · {{ item().attendedAt.substring(0, 10) }} · {{ item().services }}</p>
      @for (t of item().targets; track t.targetType + (t.professionalUserId ?? '')) {
        <div class="target">
          <span>{{ t.targetType === 'BRANCH' ? 'La sede' : t.name }}</span>
          @if (t.rating || done()[key(t)]) {
            <span class="muted">Calificaste con {{ t.rating ?? done()[key(t)] }}★. ¡Gracias!</span>
          } @else {
            <span class="pick" role="radiogroup" [attr.aria-label]="'Calificación para ' + (t.targetType === 'BRANCH' ? 'la sede' : t.name)">
              @for (n of [1, 2, 3, 4, 5]; track n) {
                <button type="button" role="radio" class="star" [attr.aria-checked]="rating()[key(t)] === n"
                  [class.on]="(rating()[key(t)] ?? 0) >= n" (click)="setRating(t, n)" [attr.aria-label]="n + ' estrellas'">★</button>
              }
            </span>
            <input type="text" maxlength="1000" placeholder="Comentario (opcional)" (input)="setComment(t, $any($event.target).value)" />
            <button type="button" (click)="send(t)" [disabled]="busy() || !rating()[key(t)]">Enviar</button>
          }
        </div>
      }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    </article>
  `,
  styles: `
    .attention { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .6rem .8rem; }
    .target { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin: .3rem 0; }
    .star { background: none; border: 0; font-size: 1.3rem; color: var(--sm-line); cursor: pointer; padding: 0 .1rem; }
    .star.on { color: var(--sm-warn); }
  `,
})
export class ReviewForm {
  readonly item = input.required<Reviewable>();
  readonly reviewed = output<void>();
  private readonly api = inject(MarketApi);
  protected readonly rating = signal<Record<string, number>>({});
  protected readonly comment = signal<Record<string, string>>({});
  protected readonly done = signal<Record<string, number>>({});
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected key(t: Reviewable['targets'][number]): string {
    return t.targetType + ':' + (t.professionalUserId ?? '');
  }

  protected setRating(t: Reviewable['targets'][number], n: number): void {
    this.rating.update((r) => ({ ...r, [this.key(t)]: n }));
  }

  protected setComment(t: Reviewable['targets'][number], v: string): void {
    this.comment.update((c) => ({ ...c, [this.key(t)]: v }));
  }

  async send(t: Reviewable['targets'][number]): Promise<void> {
    const k = this.key(t);
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.api.createReview({
        sourceType: this.item().sourceType, sourceId: this.item().sourceId, targetType: t.targetType,
        professionalUserId: t.professionalUserId, rating: this.rating()[k], comment: this.comment()[k]?.trim() || null,
      }));
      this.done.update((d) => ({ ...d, [k]: this.rating()[k] }));
      this.reviewed.emit();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
