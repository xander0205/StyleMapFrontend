import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { problemMessage } from '../../core/api/api.models';
import { Session } from '../../core/auth/session';
import { Legal } from '../../core/legal/legal';
import { SUPPORT_WHATSAPP } from '../../shared/support';
import { FEEDBACK_KINDS, FEEDBACK_STATUS_LABEL, FeedbackApi, FeedbackKind, kindLabel } from './feedback-api';

/**
 * «Reportar una falla o sugerencia» (prueba piloto): cualquier cuenta (cliente, profesional o negocio) envía su
 * comentario y ve el estado de los que ya envió. La plataforma los revisa en Plataforma › Comentarios y fallas.
 */
@Component({
  selector: 'app-feedback-page',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="fb">
      <h1>Reportar una falla o sugerencia</h1>
      <p class="lead">StyleMap está en prueba piloto. Cuéntanos qué falló, qué te gustaría o cómo te fue: revisamos cada mensaje
        y aquí verás cuando lo corrijamos.</p>
      @if (!session.user()) {
        <p>Para enviar un reporte desde aquí <a routerLink="/ingresar" [queryParams]="{ volver: '/comentarios' }">ingresa a tu cuenta</a>.
          También puedes escribirnos a <a [href]="'mailto:' + (email() ?? '')">{{ email() ?? '…' }}</a>@if (whatsapp) { o por
          <a [href]="'https://wa.me/' + whatsapp" target="_blank" rel="noopener">WhatsApp</a>}.</p>
      } @else {
        <form [formGroup]="form" (ngSubmit)="send()" novalidate>
          <fieldset>
            <legend>¿Sobre qué nos escribes?</legend>
            @for (k of kinds; track k.id) {
              <label class="radio"><input type="radio" formControlName="kind" [value]="k.id" /> {{ k.label }}</label>
            }
          </fieldset>
          <label>Cuéntanos
            <textarea formControlName="message" rows="5" maxlength="2000" data-testid="feedback-message"
              placeholder="Qué estabas haciendo, qué esperabas y qué pasó. Si es una falla, dinos en qué pantalla."></textarea>
            <span class="hint">No incluyas contraseñas, datos de pago ni datos de otras personas.</span>
          </label>
          @if (page) { <p class="hint">Se adjunta la página donde estabas: {{ page }}</p> }
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          @if (sent()) { <p class="info" role="status">{{ sent() }}</p> }
          <button type="submit" [disabled]="busy() || form.invalid">{{ busy() ? 'Enviando…' : 'Enviar' }}</button>
        </form>

        <h2>Lo que has enviado</h2>
        @if (mine.isLoading()) { <p>Cargando…</p> }
        @if (mine.error()) { <p class="error" role="alert">No se pudo cargar la lista.</p> }
        @if (mine.hasValue()) {
          <ul class="list">
            @for (f of mine.value(); track f.id) {
              <li>
                <p class="row"><strong>{{ kindLabel(f.kind) }}</strong>
                  <span class="badge" [attr.data-status]="f.status">{{ statusLabel[f.status] }}</span>
                  <span class="muted">{{ f.createdAt.slice(0, 10) }}</span></p>
                <p class="msg">{{ f.message }}</p>
                @if (f.platformNote) { <p class="note"><strong>Respuesta de StyleMap:</strong> {{ f.platformNote }}</p> }
              </li>
            } @empty { <li class="muted">Aún no has enviado comentarios.</li> }
          </ul>
        }
      }
    </section>
  `,
  styles: `
    .fb { max-width: 42rem; margin: 1rem auto 2rem; }
    form { display: grid; gap: .8rem; }
    fieldset { border: 1px solid var(--sm-line); border-radius: .75rem; padding: .6rem .9rem; display: grid; gap: .3rem; }
    .radio { display: flex; gap: .5rem; align-items: center; font-weight: 400; }
    label { display: grid; gap: .3rem; }
    textarea { font: inherit; padding: .6rem; border-radius: .6rem; border: 1px solid var(--sm-line); }
    .hint, .muted { color: var(--sm-muted); font-size: .9rem; }
    .list { list-style: none; padding: 0; display: grid; gap: .6rem; }
    .list li { border: 1px solid var(--sm-line); border-radius: .75rem; padding: .6rem .9rem; }
    .row { display: flex; gap: .6rem; align-items: center; flex-wrap: wrap; margin: 0; }
    .msg { white-space: pre-wrap; margin: .4rem 0; }
    .note { background: var(--sm-gold-soft); border-radius: .5rem; padding: .4rem .6rem; margin: 0; }
    .badge { border-radius: 999px; padding: .1rem .6rem; font-size: .8rem; background: var(--sm-line); }
    .badge[data-status='FIXED'] { background: #d7f5df; color: #14532d; }
    .badge[data-status='IN_REVIEW'] { background: #fff1c2; color: #6b4b00; }
  `,
})
export class FeedbackPage {
  protected readonly session = inject(Session);
  private readonly api = inject(FeedbackApi);
  private readonly legal = inject(Legal);
  protected readonly kinds = FEEDBACK_KINDS;
  protected readonly statusLabel = FEEDBACK_STATUS_LABEL;
  protected readonly kindLabel = kindLabel;
  protected readonly whatsapp = SUPPORT_WHATSAPP;
  /** Página desde donde se abrió (?desde=/ruta), para ubicar la falla. */
  protected readonly page = inject(ActivatedRoute).snapshot.queryParamMap.get('desde');
  protected readonly email = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly sent = signal<string | null>(null);
  private readonly loggedIn = computed(() => !!this.session.user());
  protected readonly mine = rxResource({ params: () => this.loggedIn(), stream: ({ params }) => (params ? this.api.mine() : of([])) });
  protected readonly form = inject(FormBuilder).nonNullable.group({
    kind: ['BUG' as FeedbackKind, Validators.required],
    message: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(2000)]],
  });

  constructor() {
    this.legal.info().then((i) => this.email.set(i.contactEmail)).catch(() => undefined);
  }

  async send(): Promise<void> {
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set(null);
    this.sent.set(null);
    try {
      const { kind, message } = this.form.getRawValue();
      await this.api.send(kind, message.trim(), this.page);
      this.form.reset({ kind: 'BUG', message: '' });
      this.sent.set('¡Gracias! Recibimos tu mensaje. Aquí abajo verás su estado.');
      this.mine.reload();
    } catch (e) {
      this.error.set(problemMessage(e, 'No se pudo enviar. Intenta de nuevo.'));
    } finally {
      this.busy.set(false);
    }
  }
}
