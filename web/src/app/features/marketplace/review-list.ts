import { Component, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MarketApi } from './market-api';
import { Stars } from './stars';
import { problemMessage, REPORT_REASON_LABEL, Review } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/**
 * Lista de reseñas reutilizable: pública, del equipo de la sede o del profesional. Responder y reportar
 * aparecen solo si la vista lo permite; el backend vuelve a decidir quién puede hacerlo.
 */
@Component({
  selector: 'app-review-list',
  imports: [Pager, Stars],
  template: `
    <ul class="reviews">
      @for (r of pageOf(reviews(), revPage()); track r.id) {
        <li [class.hidden]="r.status === 'HIDDEN'" data-testid="review">
          <div class="head">
            <app-stars [value]="r.rating" [showValue]="false" />
            <strong>{{ r.authorName }}</strong>
            <span class="muted">· visita del {{ r.visitDate }} · {{ r.contextName }}</span>
            @if (r.targetType === 'PROFESSIONAL' && showProfessional()) { <span class="muted">· a {{ r.professionalName }}</span> }
            @if (r.status === 'HIDDEN') { <span class="badge">Oculta por moderación</span> }
          </div>
          @if (r.comment) { <p>{{ r.comment }}</p> }
          @if (r.response; as resp) {
            <p class="response"><strong>Respuesta {{ resp.role === 'BUSINESS' ? 'de la sede' : 'del profesional' }}:</strong> {{ resp.body }}</p>
          }
          <div class="actions">
            @if (canRespond()(r)) {
              @if (replying() === r.id) {
                <textarea rows="2" maxlength="1000" [value]="r.response?.body ?? ''" (input)="draft.set($any($event.target).value)"></textarea>
                <button type="button" (click)="respond(r)" [disabled]="busy() || !draft().trim()">Publicar respuesta</button>
                <button type="button" class="secondary" (click)="replying.set(null)">Cancelar</button>
              } @else {
                <button type="button" class="secondary" (click)="startReply(r)">{{ r.response ? 'Editar respuesta' : 'Responder' }}</button>
              }
            }
            @if (canReport() && r.status !== 'HIDDEN') {
              @if (reporting() === r.id) {
                <select (change)="reason.set($any($event.target).value)" aria-label="Motivo del reporte">
                  @for (k of reasons; track k) { <option [value]="k" [selected]="k === reason()">{{ reasonLabel[k] }}</option> }
                </select>
                <button type="button" (click)="report(r)" [disabled]="busy()">Enviar reporte</button>
                <button type="button" class="secondary" (click)="reporting.set(null)">Cancelar</button>
              } @else if (reported().includes(r.id)) {
                <span class="muted">Reportada, gracias.</span>
              } @else {
                <button type="button" class="link" (click)="reporting.set(r.id)">Reportar</button>
              }
            }
          </div>
        </li>
      } @empty { <li class="muted">{{ emptyText() }}</li> }
    </ul>
<app-pager [total]="(reviews()).length" [(page)]="revPage" label="Páginas de reseñas" />
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
  `,
  styles: `
    .reviews { list-style: none; padding: 0; display: grid; gap: .6rem; }
    .reviews li { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .6rem .8rem; }
    .reviews li.hidden { opacity: .6; }
    .head { display: flex; flex-wrap: wrap; gap: .4rem; align-items: baseline; }
    .response { background: var(--sm-surface-soft); padding: .4rem .6rem; border-radius: var(--sm-radius); }
    .actions { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
    .badge { background: var(--sm-danger-soft); color: var(--sm-danger); padding: 0 .4rem; border-radius: 999px; font-size: .8rem; }
    button.link { background: none; border: 0; color: var(--sm-muted); text-decoration: underline; cursor: pointer; padding: 0; }
    textarea { width: 100%; }
  `,
})
export class ReviewList {
  protected readonly revPage = signal(0);
  protected readonly pageOf = pageOf;
  readonly reviews = input.required<Review[]>();
  readonly canRespond = input<(r: Review) => boolean>(() => false);
  readonly canReport = input(false);
  readonly showProfessional = input(true);
  readonly emptyText = input('Aún no hay reseñas.');
  readonly changed = output<void>();
  private readonly api = inject(MarketApi);

  protected readonly reasons = Object.keys(REPORT_REASON_LABEL);
  protected readonly reasonLabel = REPORT_REASON_LABEL;
  protected readonly replying = signal<string | null>(null);
  protected readonly reporting = signal<string | null>(null);
  protected readonly reported = signal<string[]>([]);
  protected readonly reason = signal('OFFENSIVE');
  protected readonly draft = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected startReply(r: Review): void {
    this.draft.set(r.response?.body ?? '');
    this.replying.set(r.id);
  }

  async respond(r: Review): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.respond(r.id, this.draft().trim()));
      this.replying.set(null);
      this.changed.emit();
    });
  }

  async report(r: Review): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.report(r.id, this.reason(), null));
      this.reporting.set(null);
      this.reported.update((l) => [...l, r.id]);
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
