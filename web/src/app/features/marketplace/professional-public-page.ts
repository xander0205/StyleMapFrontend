import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { MarketApi } from './market-api';
import { WorkHistoryApi } from '../work-history/work-history-api';
import { RatingSummaryView } from './rating-summary';
import { ReviewList } from './review-list';
import { Stars } from './stars';
import { Avatar } from '../../shared/avatar';
import { ProfessionalBooking } from './professional-booking';
import { Session } from '../../core/auth/session';
import { canBook } from '../../core/auth/menu';
import { problemMessage } from '../../core/api/api.models';

/**
 * Perfil público del profesional (solo si lo publicó): presentación, especialidades, portafolio, calificación
 * global y por sede, dónde atiende, reservar o tomar turno (por agenda) y reseñas. Nada de su agenda privada.
 */
@Component({
  selector: 'app-professional-public-page',
  imports: [RouterLink, RatingSummaryView, ReviewList, Stars, ProfessionalBooking, Avatar],
  template: `
    @if (profile.error()) { <p role="alert">Este perfil no existe o no es público.</p> }
    @if (profile.value(); as p) {
      <header class="head">
        <div class="ident">
          <app-avatar [src]="p.photoUrl" [name]="p.displayName" [size]="96" [alt]="'Foto de ' + p.displayName" />
          <div>
          <h1>{{ p.displayName }}</h1>
          @if (p.headline) { <p class="headline">{{ p.headline }}</p> }
          @if (p.specialties.length) { <p class="muted">{{ specialtyNames(p.specialties) }}</p> }
          </div>
        </div>
        @if (session.user() && session.user()!.id !== p.userId) {
          <button type="button" class="secondary" (click)="toggleFollow()" [attr.aria-pressed]="following()">
            {{ following() ? '✓ Siguiendo' : '+ Seguir' }}</button>
        }
      </header>
      @if (p.bio) { <p>{{ p.bio }}</p> }
      @if (session.user()?.id === p.userId) {
        <p class="own" role="note" data-testid="own-profile">Así ven tu perfil los clientes. Tus citas y turnos están en
          <a routerLink="/cliente">Mis turnos</a> y tu agenda de trabajo en <a routerLink="/profesional">Profesional</a>.</p>
      } @else if (!bookable()) {
        <p class="own" role="note">Las cuentas de negocio no reservan citas ni toman turnos.</p>
      } @else {
        <app-professional-booking [userId]="p.userId" />
      }

      @if (overview.value(); as o) {
        <section>
          <h2>Calificación</h2>
          <app-rating-summary [summary]="o.reputation.global" />
          @if (o.reputation.byContext.length > 1) {
            <ul class="ctx">
              @for (c of o.reputation.byContext; track c.contextName) {
                <li>{{ c.contextName }}: <app-stars [value]="c.summary.average" [count]="c.summary.count" /></li>
              }
            </ul>
          }
        </section>
        <section>
          <h2>Dónde atiende</h2>
          <ul>
            @for (pl of o.places; track pl.branchId) {
              <li class="place"><app-avatar kind="logo" [src]="pl.logoUrl" [name]="pl.businessName" [size]="32" />
                <a [routerLink]="['/sede', pl.branchId]">{{ pl.businessName }} · {{ pl.branchName }}</a> ({{ pl.city }})</li>
            }
            @if (o.independent) { <li>También atiende de forma independiente.</li> }
            @if (!o.places.length && !o.independent) { <li>Sin lugares publicados.</li> }
          </ul>
        </section>
      }

      @if (experience.value()?.length) {
        <section>
          <h2>Experiencia verificada</h2>
          <ul class="exp">
            @for (x of experience.value()!; track x.businessName + x.startedOn) {
              <li data-testid="experience"><strong>{{ x.roleTitle }}</strong> en {{ x.businessName }}
                · {{ x.startedOn }} a {{ x.endedOn ?? 'hoy' }} ({{ x.months }} {{ x.months === 1 ? 'mes' : 'meses' }})
                · <span class="badge">verificada por el negocio</span>
                @if (x.reviewsInBusiness) { <br /><small>Clientes en ese negocio: <app-stars [value]="x.ratingInBusiness" [count]="x.reviewsInBusiness" /></small> }
                @if (x.businessRating) { <br /><small>Reseña del negocio: {{ x.businessRating }}/5 @if (x.businessComment) { “{{ x.businessComment }}” }</small> }
              </li>
            }
          </ul>
        </section>
      }

      @if (p.portfolio.length) {
        <section>
          <h2>Portafolio</h2>
          <div class="portfolio">
            @for (item of p.portfolio; track item.id) {
              <figure><img [src]="item.imageUrl" [alt]="item.title" loading="lazy" referrerpolicy="no-referrer" />
                <figcaption>{{ item.title }}</figcaption></figure>
            }
          </div>
        </section>
      }

      <section>
        <h2>Reseñas</h2>
        @if (overview.value()?.places?.length) {
          <label>Ver
            <select (change)="branchFilter.set($any($event.target).value || null)">
              <option value="">Todas</option>
              @for (pl of overview.value()!.places; track pl.branchId) { <option [value]="pl.branchId">Solo en {{ pl.branchName }}</option> }
            </select>
          </label>
        }
        @if (reviews.value(); as page) {
          <app-review-list [reviews]="page.items" [canReport]="!!session.user()" [showProfessional]="false" />
          @if ((page.page + 1) * page.size < page.total) {
            <button type="button" class="secondary" (click)="reviewPage.set(page.page + 1)">Más reseñas</button>
          }
        }
      </section>
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    }
  `,
  styles: `
    .own { background: var(--sm-accent-soft); border-radius: var(--sm-radius); padding: .7rem 1rem; }
    .ident { display: flex; gap: 1rem; align-items: center; }
    .place { display: flex; gap: .5rem; align-items: center; margin-bottom: .4rem; }
    .head { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; align-items: flex-start; }
    .headline { font-size: 1.1rem; }
    .ctx { list-style: none; padding: 0; }
    .portfolio { display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); gap: .6rem; }
    .portfolio img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: var(--sm-radius); }
    section { margin-top: 1.2rem; }
  `,
})
export class ProfessionalPublicPage {
  readonly userId = input.required<string>();
  private readonly workApi = inject(WorkHistoryApi);
  private readonly api = inject(MarketApi);
  protected readonly session = inject(Session);
  protected readonly bookable = computed(() => canBook(this.session.user()));
  protected readonly branchFilter = signal<string | null>(null);
  protected readonly reviewPage = signal(0);
  protected readonly following = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly profile = rxResource({ params: () => this.userId(), stream: ({ params }) => this.api.professional(params) });
  protected readonly experience = rxResource({ params: () => this.userId(), stream: ({ params }) => this.workApi.publicFor(params) });
  protected readonly overview = rxResource({ params: () => this.userId(), stream: ({ params }) => this.api.professionalOverview(params) });
  protected readonly reviews = rxResource({
    params: () => ({ id: this.userId(), branch: this.branchFilter(), page: this.reviewPage() }),
    stream: ({ params }) => this.api.professionalReviews(params.id, params.branch, params.page),
  });
  private readonly favorites = rxResource({
    params: () => this.session.user()?.id ?? null,
    stream: ({ params }) => (params ? this.api.favorites() : of(undefined)),
  });

  constructor() {
    effect(() => {
      const favs = this.favorites.value();
      if (favs) this.following.set(favs.professionals.some((p) => p.userId === this.userId()));
    });
  }

  protected specialtyNames(list: { name: string }[]): string {
    return list.map((s) => s.name).join(' · ');
  }

  async toggleFollow(): Promise<void> {
    const on = !this.following();
    try {
      await firstValueFrom(this.api.setFollow(this.userId(), on));
      this.following.set(on);
    } catch (e) {
      this.error.set(problemMessage(e));
    }
  }
}
