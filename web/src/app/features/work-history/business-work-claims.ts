import { Component, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { BusinessWorkClaim, WorkHistoryApi } from './work-history-api';
import { problemMessage } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/** Negocio: verifica o rechaza la experiencia que piden los profesionales y puede reseñar su trabajo. */
@Component({
  selector: 'app-business-work-claims',
  imports: [Pager],
  template: `
    <section aria-labelledby="exp-neg-title">
      <h2 id="exp-neg-title">Experiencia laboral</h2>
      <p class="muted">Profesionales que dicen haber trabajado en tu negocio. Verifica solo lo que sea cierto; tu reseña es opcional
        y el profesional decide si la muestra.</p>
      <ul class="claims">
        @for (c of pageOf(claims.value() ?? [], claimPage()); track c.id) {
          <li data-testid="business-claim">
            <strong>{{ c.professionalName }}</strong> · {{ c.roleTitle }} · {{ c.startedOn }} a {{ c.endedOn ?? 'hoy' }}
            · {{ c.status === 'PENDING' ? 'pendiente' : 'verificada' }}
            @if (c.businessRating) { · tu reseña: {{ c.businessRating }}/5 }
            <div class="row">
              <label>Calificación <select (change)="rating.set(+$any($event.target).value)">
                <option value="0">Sin reseña</option>
                @for (n of [5, 4, 3, 2, 1]; track n) { <option [value]="n">{{ n }}</option> }
              </select></label>
              <label>Comentario <input type="text" maxlength="1000" (input)="comment.set($any($event.target).value)" /></label>
              @if (c.status === 'PENDING') {
                <button type="button" (click)="verify(c)" [disabled]="busy()">Verificar</button>
                <button type="button" class="secondary" (click)="reject(c)" [disabled]="busy()">No la reconozco</button>
              } @else {
                <button type="button" (click)="review(c)" [disabled]="busy() || !rating()">Guardar reseña</button>
              }
            </div>
          </li>
        } @empty { <li class="muted">No hay solicitudes.</li> }
      </ul>
<app-pager [total]="(claims.value() ?? []).length" [(page)]="claimPage" label="Páginas de solicitudes" />
      @if (message()) { <p role="status">{{ message() }}</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    </section>
  `,
  styles: `
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
    .claims { padding-left: 1rem; } .claims li { margin-bottom: .7rem; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: flex-end; margin-top: .3rem; }
    label { display: grid; gap: .2rem; }
  `,
})
export class BusinessWorkClaims {
  protected readonly claimPage = signal(0);
  protected readonly pageOf = pageOf;
  readonly businessId = input.required<string>();
  private readonly api = inject(WorkHistoryApi);
  protected readonly claims = rxResource({ params: () => this.businessId(), stream: ({ params }) => this.api.forBusiness(params) });
  protected readonly rating = signal(0);
  protected readonly comment = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);

  async verify(c: BusinessWorkClaim): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.verify(this.businessId(), c.id,
        this.rating() ? { rating: this.rating(), comment: this.comment().trim() || null } : {}));
      this.message.set(`Experiencia de ${c.professionalName} verificada.`);
    });
  }

  async reject(c: BusinessWorkClaim): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.reject(this.businessId(), c.id, this.comment().trim() || null));
      this.message.set('Solicitud rechazada.');
    });
  }

  async review(c: BusinessWorkClaim): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.review(this.businessId(), c.id, this.rating(), this.comment().trim() || null));
      this.message.set('Reseña guardada. El profesional decide si la muestra.');
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await action();
      this.claims.reload();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
