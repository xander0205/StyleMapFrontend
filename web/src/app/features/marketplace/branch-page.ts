import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, firstValueFrom, of } from 'rxjs';
import { MarketApi } from './market-api';
import { Stars } from './stars';
import { Avatar } from '../../shared/avatar';
import { RatingSummaryView } from './rating-summary';
import { ReviewList } from './review-list';
import { BranchHoursView } from '../booking/branch-hours';
import { BookingApi } from '../booking/booking-api';
import { QueueApi } from '../queue/queue-api';
import { QueueLight } from '../../shared/queue-light';
import { Session } from '../../core/auth/session';
import { canBook } from '../../core/auth/menu';
import { money, problemMessage, cityLine } from '../../core/api/api.models';

/** Ficha pública de una sede: datos, calificación, horario, servicios, equipo y reseñas. No requiere cuenta. */
@Component({
  selector: 'app-branch-page',
  imports: [RouterLink, Stars, RatingSummaryView, ReviewList, BranchHoursView, Avatar, QueueLight],
  template: `
    @if (detail.error()) { <p role="alert">Esta sede no existe o no está activa.</p> }
    @if (detail.value(); as d) {
      @if (androidAppUrl(); as appUrl) {
        <p class="app-banner" role="note">¿Usas Android? <a [href]="appUrl" rel="noopener">Descarga la app de StyleMap</a>
          para recibir avisos de tus turnos.</p>
      }
      <header class="head">
        <div class="ident">
          <app-avatar kind="logo" [src]="d.logoUrl" [name]="d.businessName" [size]="72" [alt]="'Logo de ' + d.businessName" />
          <div>
          <h1>{{ d.businessName }} · {{ d.name }}</h1>
          <p class="muted">{{ d.addressLine }}, {{ cityLine(d.city, d.department) }}
            @if (d.latitude !== null) {
              · <a [href]="'https://www.openstreetmap.org/?mlat=' + d.latitude + '&mlon=' + d.longitude + '#map=17/' + d.latitude + '/' + d.longitude"
                target="_blank" rel="noopener noreferrer">Ver en el mapa</a>
            }
          </p>
          @if (d.phone) {
            <p class="muted">Teléfono: <a [href]="'tel:' + d.phone">{{ d.phone }}</a> ·
              <a [href]="'https://wa.me/' + d.phone.replace('+', '')" target="_blank" rel="noopener noreferrer">WhatsApp</a></p>
          }
          </div>
        </div>
        @if (session.user() && (!d.status || d.status === 'ACTIVE')) {
          <button type="button" class="secondary" (click)="toggleFavorite()" [attr.aria-pressed]="favorite()">
            {{ favorite() ? '♥ En favoritos' : '♡ Agregar a favoritos' }}</button>
        }
      </header>
      @if (d.status && d.status !== 'ACTIVE') {
        <section class="closed" role="status" data-testid="closed-notice">
          @if (d.status === 'TEMPORARILY_CLOSED') {
            <h2>Cerrada temporalmente</h2>
            <p>{{ d.reopensOn ? 'Reabre el ' + longDay(d.reopensOn) + '.' : 'Por ahora no recibe reservas ni turnos.' }}
              {{ d.closureReason ? 'Motivo: ' + d.closureReason + '.' : '' }}</p>
            <p class="muted">Si ya tenías una cita, sigue registrada: revísala en Mis turnos.</p>
          } @else {
            <h2>Esta sede ya no está disponible</h2>
            <p class="muted">Si tenías una cita, revísala en Mis turnos.</p>
          }
          <a routerLink="/explorar" class="button secondary">Buscar otros lugares</a>
        </section>
      } @else {
      <div class="row">
        @if (!bookable()) { <p class="muted">Las cuentas de negocio no reservan citas ni toman turnos.</p> }
        @if (d.appointmentsEnabled && bookable()) { <a [routerLink]="['/reservar', d.id]" class="button">Tomar turno</a> }
        @if (d.queueEnabled && bookable()) {
          @if (queue.value()?.load === 'FULL' || queue.value()?.load === 'CLOSED') {
            <button type="button" class="secondary" disabled>Llegar sin cita (fila llena)</button>
          } @else {
            <a [routerLink]="['/fila', d.id]" class="button secondary">Llegar sin cita (fila de hoy)</a>
          }
        }
      </div>
      @if (d.queueEnabled && queue.value(); as q) {
        <p class="queue-state" role="status">
          <app-queue-light [load]="q.load" [waiting]="q.waiting" />
          <span class="muted">{{ q.loadMessage }}</span>
        </p>
      }

      <section><h2>Calificación de la sede</h2><app-rating-summary [summary]="d.rating" /></section>

      @if (hours.value(); as h) { <section><h2>Horario</h2><app-branch-hours [hours]="h" [open]="true" /></section> }

      <section>
        <h2>Servicios</h2>
        <ul>
          @for (s of catalog.value() ?? []; track s.serviceId) {
            <li>{{ s.name }} · {{ s.durationMinutes }} min · desde {{ money(s.price, s.currency) }}</li>
          } @empty { <li>Esta sede aún no publica servicios.</li> }
        </ul>
      </section>

      <section>
        <h2>Equipo</h2>
        <ul class="team">
          @for (t of d.team; track t.professionalUserId) {
            <li>
              <app-avatar [src]="t.photoUrl" [name]="t.displayName" [size]="40" />
              @if (t.publicProfile) { <a [routerLink]="['/p', t.professionalUserId]">{{ t.displayName }}</a> } @else { {{ t.displayName }} }
              <app-stars [value]="t.contextRating.average" [count]="t.contextRating.count" />
              <span class="muted">en esta sede</span>
            </li>
          } @empty { <li>Sin profesionales publicados.</li> }
        </ul>
      </section>

      <section>
        <h2>Reseñas</h2>
        <p class="muted">Solo pueden opinar clientes que fueron atendidos aquí.</p>
        @if (reviews.value(); as page) {
          <app-review-list [reviews]="page.items" [canReport]="!!session.user()" [showProfessional]="false" />
          <div class="row">
            @if (page.page > 0) { <button type="button" class="secondary" (click)="reviewPage.set(page.page - 1)">Anteriores</button> }
            @if ((page.page + 1) * page.size < page.total) {
              <button type="button" class="secondary" (click)="reviewPage.set(page.page + 1)">Más reseñas</button>
            }
          </div>
        }
      </section>
      }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    }
  `,
  styles: `
    .queue-state { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin: .25rem 0 0; }
    .head { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; align-items: flex-start; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; margin: .5rem 0; }
    .team { list-style: none; padding: 0; display: grid; gap: .6rem; }
    .team li { display: flex; gap: .6rem; align-items: center; flex-wrap: wrap; }
    .ident { display: flex; gap: 1rem; align-items: center; }
    section { margin-top: 1.2rem; }
    .closed { border: 1px solid var(--sm-line); border-radius: 10px; padding: .8rem 1rem; }
    .closed h2 { margin-top: 0; }
    .app-banner { margin: 0 0 .8rem; padding: .45rem .7rem; border: 1px solid var(--sm-line); border-radius: 8px; font-size: .92rem; }
  `,
})
export class BranchPage {
  protected readonly cityLine = cityLine;
  readonly branchId = input.required<string>();
  private readonly api = inject(MarketApi);
  private readonly booking = inject(BookingApi);
  private readonly queueApi = inject(QueueApi);
  protected readonly session = inject(Session);
  protected readonly bookable = computed(() => canBook(this.session.user()));
  protected readonly money = money;
  protected longDay(iso: string): string {
    return new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  protected readonly reviewPage = signal(0);
  protected readonly favorite = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly detail = rxResource({ params: () => this.branchId(), stream: ({ params }) => this.api.branch(params) });
  protected readonly queue = rxResource({
    params: () => (this.openId() && this.detail.value()?.queueEnabled ? this.openId() : undefined),
    stream: ({ params }) => (params ? this.queueApi.publicQueue(params).pipe(catchError(() => of(undefined))) : of(undefined)),
  });
  /** Solo una sede abierta carga horario, servicios y reseñas (cerrada: solo el aviso). */
  private readonly openId = computed(() => {
    const d = this.detail.hasValue() ? this.detail.value() : undefined;
    return d && (!d.status || d.status === 'ACTIVE') ? d.id : undefined;
  });
  protected readonly hours = rxResource({
    params: () => this.openId(),
    stream: ({ params }) => (params ? this.booking.hours(params) : of(undefined)),
  });
  protected readonly catalog = rxResource({
    params: () => this.openId(),
    stream: ({ params }) => (params ? this.booking.catalog(params) : of(undefined)),
  });
  protected readonly reviews = rxResource({
    params: () => (this.openId() ? { id: this.openId()!, page: this.reviewPage() } : undefined),
    stream: ({ params }) => (params ? this.api.branchReviews(params.id, params.page) : of(undefined)),
  });
  /** Banner "Descarga la app": solo en Android y si la plataforma publico el enlace (PUBLIC_ANDROID_APP_URL). */
  private readonly appLinks = rxResource({
    params: () => (isAndroid() ? true : undefined),
    stream: ({ params }) => (params ? this.api.appLinks().pipe(catchError(() => of(undefined))) : of(undefined)),
  });
  protected readonly androidAppUrl = computed(() => this.appLinks.value()?.androidAppUrl ?? null);
  private readonly favorites = rxResource({
    params: () => this.session.user()?.id ?? null,
    stream: ({ params }) => (params ? this.api.favorites() : of(undefined)),
  });

  constructor() {
    // Estado inicial del favorito desde la lista privada del cliente.
    effect(() => {
      const favs = this.favorites.value();
      if (favs) this.favorite.set(favs.branches.some((b) => b.id === this.branchId()));
    });
  }

  async toggleFavorite(): Promise<void> {
    const on = !this.favorite();
    try {
      await firstValueFrom(this.api.setFavorite(this.branchId(), on));
      this.favorite.set(on);
    } catch (e) {
      this.error.set(problemMessage(e));
    }
  }
}

function isAndroid(): boolean {
  return typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
}
