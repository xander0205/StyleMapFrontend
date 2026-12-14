import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { WORK_STATUS_LABEL, WorkClaim, WorkHistoryApi } from './work-history-api';
import { problemMessage } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/** El profesional pide a un negocio actual o pasado que verifique su experiencia y decide qué se muestra. */
@Component({
  selector: 'app-my-work-history',
  imports: [Pager],
  template: `
    <section aria-labelledby="exp-title">
      <h2 id="exp-title">Experiencia laboral verificada</h2>
      <p class="muted">Pide a un negocio donde trabajas o trabajaste que verifique tu experiencia. Al verificarla puede dejar una
        reseña de tu trabajo; tú decides si se muestran el negocio y esa reseña en tu perfil público.</p>
      <ul class="claims">
        @for (c of pageOf(claims.value() ?? [], claimPage()); track c.id) {
          <li data-testid="work-claim">
            <strong>{{ c.roleTitle }}</strong> en {{ c.businessName }} · {{ c.startedOn }} a {{ c.endedOn ?? 'hoy' }}
            · <span [class.ok]="c.status === 'VERIFIED'">{{ label[c.status] ?? c.status }}</span>
            @if (c.status === 'REJECTED' && c.rejectReason) { <small>({{ c.rejectReason }})</small> }
            @if (c.status === 'VERIFIED') {
              <div class="vis">
                <label class="inline"><input type="checkbox" [checked]="c.showBusiness"
                  (change)="setVisibility(c, $any($event.target).checked, c.showReview)" /> Mostrar este negocio en mi perfil</label>
                @if (c.businessRating) {
                  <p class="review">Reseña del negocio: {{ stars(c.businessRating) }} @if (c.businessComment) { “{{ c.businessComment }}” }</p>
                  <label class="inline"><input type="checkbox" [checked]="c.showReview" [disabled]="!c.showBusiness"
                    (change)="setVisibility(c, c.showBusiness, $any($event.target).checked)" /> Mostrar esta reseña</label>
                }
              </div>
            }
            <button type="button" class="link" (click)="withdraw(c)" [disabled]="busy()">Retirar</button>
          </li>
        } @empty { <li class="muted">Aún no tienes experiencias registradas.</li> }
      </ul>
<app-pager [total]="(claims.value() ?? []).length" [(page)]="claimPage" label="Páginas de experiencia" />
      <h3>Pedir verificación</h3>
      <div class="fields">
        <label>Negocio <input type="search" placeholder="Escribe el nombre" (input)="search($any($event.target).value)" /></label>
        @if (options().length) {
          <label>Elige <select (change)="businessId.set($any($event.target).value)" data-testid="work-business">
            <option value="">—</option>
            @for (o of options(); track o.id) { <option [value]="o.id">{{ o.name }}</option> }
          </select></label>
        }
        <label>Cargo <input type="text" maxlength="120" (input)="role.set($any($event.target).value)" placeholder="Colorista" /></label>
        <label>Desde <input type="date" (change)="from.set($any($event.target).value)" /></label>
        <label>Hasta <input type="date" (change)="to.set($any($event.target).value)" /> <small>Déjalo vacío si aún trabajas ahí.</small></label>
        <div class="actions"><button type="button" (click)="request()" [disabled]="busy() || !businessId() || !role().trim() || !from()">Enviar solicitud</button></div>
      </div>
      @if (message()) { <p role="status">{{ message() }}</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    </section>
  `,
  styles: `
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); } .ok { color: var(--sm-success); font-weight: 600; }
    .claims { padding-left: 1rem; } .claims li { margin-bottom: .5rem; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: flex-end; }
    label { display: grid; gap: .2rem; } label.inline { display: inline-flex; gap: .3rem; margin-right: 1rem; }
    .review { margin: .2rem 0; font-style: italic; }
    button.link { background: none; border: 0; color: var(--sm-accent); text-decoration: underline; cursor: pointer; padding: 0; margin-left: .4rem; }
  `,
})
export class MyWorkHistory {
  protected readonly claimPage = signal(0);
  protected readonly pageOf = pageOf;
  private readonly api = inject(WorkHistoryApi);
  protected readonly label = WORK_STATUS_LABEL;
  protected readonly claims = rxResource({ stream: () => this.api.mine() });
  protected readonly options = signal<{ id: string; name: string }[]>([]);
  protected readonly businessId = signal('');
  protected readonly role = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);

  protected stars(n: number): string {
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  async search(q: string): Promise<void> {
    if (q.trim().length < 2) {
      this.options.set([]);
      return;
    }
    const list = await firstValueFrom(this.api.searchBusinesses(q.trim()));
    this.options.set(list);
    this.businessId.set(list.length === 1 ? list[0].id : '');
  }

  async request(): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.request({ businessId: this.businessId(), roleTitle: this.role().trim(),
        startedOn: this.from(), endedOn: this.to() || null }));
      this.message.set('Solicitud enviada. El negocio la verá en su panel.');
      this.claims.reload();
    });
  }

  async setVisibility(c: WorkClaim, showBusiness: boolean, showReview: boolean): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.visibility(c.id, showBusiness, showReview));
      this.claims.reload();
    });
  }

  async withdraw(c: WorkClaim): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.withdraw(c.id));
      this.claims.reload();
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
