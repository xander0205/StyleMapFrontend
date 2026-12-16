import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { problemMessage } from '../../core/api/api.models';
import { Feedback, FEEDBACK_STATUS_LABEL, FeedbackApi, FeedbackStatus, kindLabel } from '../feedback/feedback-api';

/** Comentarios y reportes de fallas del piloto: la plataforma los revisa, responde con una nota y los marca. */
@Component({
  selector: 'app-platform-feedback',
  template: `
    <p class="muted">Lo que envían clientes, profesionales y negocios desde «Reportar una falla o sugerencia» (web y app).
      La nota que escribas la ve la persona junto con el estado.</p>
    <div class="filters" role="group" aria-label="Filtrar por estado">
      @for (s of filters; track s.id) {
        <button type="button" [class.secondary]="status() !== s.id" (click)="status.set(s.id)">{{ s.label }}</button>
      }
    </div>
    @if (list.isLoading()) { <p>Cargando…</p> }
    @if (list.error()) { <p role="alert" class="error">No se pudo cargar la lista.</p> }
    @if (list.hasValue()) {
      <ul class="list">
        @for (f of list.value(); track f.id) {
          <li>
            <p class="row"><strong>{{ kindLabel(f.kind) }}</strong> <span class="badge">{{ statusLabel[f.status] }}</span>
              <span class="muted">{{ f.createdAt.slice(0, 16).replace('T', ' ') }} · {{ f.channel === 'MOBILE' ? 'App' : 'Web' }}
                · {{ f.authorName }} ({{ f.authorEmail }})@if (f.page) { · {{ f.page }}}</span></p>
            <p class="msg">{{ f.message }}</p>
            <label>Nota para la persona
              <textarea #note rows="2" maxlength="1000" [value]="f.platformNote ?? ''"></textarea></label>
            <div class="actions">
              <button type="button" class="secondary" [disabled]="busy()" (click)="mark(f, 'IN_REVIEW', note.value)">En revisión</button>
              <button type="button" [disabled]="busy()" (click)="mark(f, 'FIXED', note.value)">Corregido</button>
              <button type="button" class="secondary" [disabled]="busy()" (click)="mark(f, 'DISMISSED', note.value)">Cerrar sin cambios</button>
            </div>
          </li>
        } @empty { <li class="muted">No hay reportes en este estado.</li> }
      </ul>
    }
    @if (info()) { <p role="status">{{ info() }}</p> }
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
  `,
  styles: `
    .filters { display: flex; gap: .4rem; flex-wrap: wrap; margin-bottom: .8rem; }
    .list { list-style: none; padding: 0; display: grid; gap: .7rem; }
    .list li { border: 1px solid var(--sm-line); border-radius: .75rem; padding: .7rem .9rem; display: grid; gap: .4rem; }
    .row { display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; margin: 0; }
    .msg { white-space: pre-wrap; margin: 0; }
    .muted { color: var(--sm-muted); font-size: .9rem; }
    .badge { border-radius: 999px; padding: .1rem .6rem; font-size: .8rem; background: var(--sm-line); }
    label { display: grid; gap: .2rem; } textarea { font: inherit; padding: .4rem; }
    .actions { display: flex; gap: .4rem; flex-wrap: wrap; }
  `,
})
export class PlatformFeedback {
  private readonly api = inject(FeedbackApi);
  protected readonly statusLabel = FEEDBACK_STATUS_LABEL;
  protected readonly kindLabel = kindLabel;
  protected readonly filters = [
    { id: 'OPEN', label: 'Recibidos' }, { id: 'IN_REVIEW', label: 'En revisión' },
    { id: 'FIXED', label: 'Corregidos' }, { id: 'DISMISSED', label: 'Cerrados' }, { id: 'ALL', label: 'Todos' },
  ];
  protected readonly status = signal('OPEN');
  protected readonly busy = signal(false);
  protected readonly info = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly list = rxResource({ params: () => this.status(), stream: ({ params }) => this.api.platformList(params) });

  protected async mark(f: Feedback, status: FeedbackStatus, note: string): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.api.review(f.id, status, note.trim() || null);
      this.info.set(`Reporte marcado como «${this.statusLabel[status]}».`);
      this.list.reload();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
