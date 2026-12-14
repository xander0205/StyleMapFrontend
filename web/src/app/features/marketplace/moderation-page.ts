import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { MarketApi } from './market-api';
import { Stars } from './stars';
import { problemMessage, REPORT_REASON_LABEL, ReviewReport } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/** Moderación de reseñas (administración de plataforma). Ocultar no borra: la reseña deja de verse y de contar. */
@Component({
  selector: 'app-moderation-page',
  imports: [Pager, Stars],
  template: `
    <h1>Plataforma · Moderación de reseñas</h1>
    <label>Estado
      <select (change)="status.set($any($event.target).value)">
        <option value="OPEN">Abiertos</option><option value="HIDDEN">Resueltos: ocultadas</option><option value="KEPT">Resueltos: se mantienen</option>
      </select>
    </label>
    @if (reports.error()) { <p role="alert">No tienes acceso a la moderación de plataforma.</p> }
    <ul class="reports">
      @for (r of pageOf(reports.value() ?? [], repPage()); track r.id) {
        <li data-testid="report">
          <p><strong>Motivo:</strong> {{ reason[r.reason] ?? r.reason }}@if (r.details) { · {{ r.details }} }
            · {{ r.openReportsForReview }} reporte(s) abierto(s) · {{ r.createdAt.substring(0, 10) }}</p>
          <blockquote>
            <app-stars [value]="r.review.rating" [showValue]="false" /> {{ r.review.authorName }} sobre
            {{ r.review.targetType === 'BRANCH' ? r.review.contextName : r.review.professionalName + ' (' + r.review.contextName + ')' }}:
            “{{ r.review.comment ?? 'sin comentario' }}” <span class="muted">[{{ r.review.status }}]</span>
          </blockquote>
          @if (r.status === 'OPEN') {
            <input type="text" maxlength="500" placeholder="Nota de la decisión" (input)="note.set($any($event.target).value)" />
            <button type="button" (click)="decide(r, 'HIDE')" [disabled]="busy()">Ocultar reseña</button>
            <button type="button" class="secondary" (click)="decide(r, 'KEEP')" [disabled]="busy()">Mantener</button>
          } @else if (r.review.status === 'HIDDEN') {
            <button type="button" class="secondary" (click)="decide(r, 'RESTORE')" [disabled]="busy()">Restaurar reseña</button>
          }
        </li>
      } @empty { <li class="muted">No hay reportes en este estado.</li> }
    </ul>
<app-pager [total]="(reports.value() ?? []).length" [(page)]="repPage" label="Páginas de reportes" />
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
  `,
  styles: `
    .reports { list-style: none; padding: 0; display: grid; gap: .8rem; }
    .reports li { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .6rem .8rem; }
    blockquote { margin: .4rem 0; padding: .4rem .6rem; background: var(--sm-surface-soft); border-radius: var(--sm-radius); }
  `,
})
export class ModerationPage {
  protected readonly repPage = signal(0);
  protected readonly pageOf = pageOf;
  private readonly api = inject(MarketApi);
  protected readonly reason = REPORT_REASON_LABEL;
  protected readonly status = signal('OPEN');
  protected readonly note = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly reports = rxResource({ params: () => this.status(), stream: ({ params }) => this.api.reports(params) });

  async decide(r: ReviewReport, decision: 'KEEP' | 'HIDE' | 'RESTORE'): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.api.moderate(r.reviewId, decision, this.note().trim() || null));
      this.reports.reload();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
