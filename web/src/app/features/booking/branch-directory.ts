import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, firstValueFrom, of } from 'rxjs';
import { MarketApi } from '../marketplace/market-api';
import { Stars } from '../marketplace/stars';
import { ProfessionalApi } from '../professional/professional-api';
import { Session } from '../../core/auth/session';
import { BranchCard, City, money, problemMessage, cityLine, QueueLoad } from '../../core/api/api.models';
import { QueueApi } from '../queue/queue-api';
import { QueueLight } from '../../shared/queue-light';
import { CityPicker } from '../../shared/city-picker';
import { canBook } from '../../core/auth/menu';
import { Avatar } from '../../shared/avatar';

/**
 * Buscador del marketplace: sedes (por servicio, negocio, ciudad, distancia y calificación) y profesionales con
 * perfil público. La ubicación solo se pide si la persona pulsa "Usar mi ubicación".
 */
@Component({
  selector: 'app-branch-directory',
  imports: [RouterLink, Stars, CityPicker, Avatar, QueueLight],
  template: `
    <header class="hero">
      <h1>Explorar</h1>
      <p class="lead">Tu look, tu hora, <em>cerca de ti</em>: barberías, salones, spas y profesionales independientes.</p>
    </header>
    <div class="tabs" role="tablist">
      <button type="button" role="tab" [attr.aria-selected]="tab() === 'branches'" [class.secondary]="tab() !== 'branches'"
        (click)="tab.set('branches')">Sedes</button>
      <button type="button" role="tab" [attr.aria-selected]="tab() === 'pros'" [class.secondary]="tab() !== 'pros'"
        (click)="tab.set('pros')">Profesionales</button>
    </div>

    <form class="filters" (submit)="$event.preventDefault(); search()" role="search">
      <label>Buscar
        <input type="search" [value]="q()" (input)="draftQ = $any($event.target).value"
          [placeholder]="tab() === 'branches' ? 'Servicio, negocio o sede (ej. corte)' : 'Nombre o especialidad'" />
      </label>
      <app-city-picker [caps]="true" placeholder="Ej. Cartagena" [selected]="draftCityPick" (selectedChange)="onCity($event)"
        [(text)]="draftCity" />
      @if (tab() === 'branches') {
        <label>Ordenar
          <select (change)="sort.set($any($event.target).value)">
            <option value="relevance">Más relevantes</option>
            <option value="rating">Mejor calificadas</option>
            <option value="price">Menor precio</option>
            @if (location()) { <option value="distance">Más cercanas</option> }
          </select>
        </label>
        @if (location()) {
          <label>Radio
            <select (change)="radius.set(+$any($event.target).value || null)">
              <option value="">Sin límite</option><option value="2">2 km</option><option value="5">5 km</option><option value="10">10 km</option>
            </select>
          </label>
        }
      } @else {
        <label>Especialidad
          <select (change)="specialty.set($any($event.target).value)">
            <option value="">Todas</option>
            @for (s of specialties.value() ?? []; track s.code) { <option [value]="s.code">{{ s.name }}</option> }
          </select>
        </label>
      }
      <label>Calificación
        <select (change)="minRating.set(+$any($event.target).value || null)">
          <option value="">Cualquiera</option><option value="4">4 o más</option><option value="4.5">4.5 o más</option>
        </select>
      </label>
      <button type="submit" class="accent">Buscar</button>
      @if (tab() === 'branches') {
        <button type="button" class="secondary" (click)="useLocation()">{{ location() ? 'Ubicación activa' : 'Usar mi ubicación' }}</button>
      }
    </form>
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }

    @if (tab() === 'branches') {
      @if (branches.isLoading()) { <p>Buscando…</p> }
      @if (branches.value(); as page) {
        <p class="muted">{{ page.total }} sede(s)</p>
        <ul class="cards">
          @for (b of page.items; track b.id) {
            <li class="card" data-testid="branch-card">
              <div class="head">
                <app-avatar kind="logo" [src]="b.logoUrl" [name]="b.businessName" [size]="56" />
                <div class="title">
                  <a [routerLink]="['/sede', b.id]"><strong>{{ b.businessName }} · {{ b.name }}</strong></a>
                </div>
                @if (session.user()) {
                  <button type="button" class="fav" [attr.aria-pressed]="isFavorite(b.id)" (click)="toggleFavorite(b)"
                    [attr.aria-label]="isFavorite(b.id) ? 'Quitar de favoritos' : 'Agregar a favoritos'">{{ isFavorite(b.id) ? '♥' : '♡' }}</button>
                }
              </div>
              <span class="muted">{{ b.addressLine }}, {{ cityLine(b.city, b.department) }}@if (b.distanceKm !== null) { · a {{ b.distanceKm }} km }</span>
              <div class="meta-row">
                <app-stars [value]="b.rating" [count]="b.reviewCount" />
                @if (b.priceFrom !== null) { <span class="price">Desde <b>{{ money(b.priceFrom, b.currency) }}</b></span> }
              </div>
              @if (b.matchedServices.length) { <span class="muted small">Ofrece: {{ b.matchedServices.join(', ') }}</span> }
              @if (b.queueEnabled) {
                @let l = loadOf(b.id);
                <app-queue-light [load]="l?.load ?? null" [message]="l?.loadMessage" [waiting]="l?.waiting ?? null" />
              }
              <div class="row">
                <a [routerLink]="['/sede', b.id]" class="button secondary">Ver sede</a>
                @if (b.appointmentsEnabled && bookable()) { <a [routerLink]="['/reservar', b.id]" class="button">Tomar turno</a> }
                @if (b.queueEnabled && bookable()) {
                  @if (queueBlocked(b.id)) {
                    <button type="button" class="secondary" disabled [attr.aria-describedby]="'full-' + b.id">Llegar sin cita (fila llena)</button>
                    <span class="sr-only" [id]="'full-' + b.id">{{ loadOf(b.id)?.loadMessage }}</span>
                  } @else {
                    <a [routerLink]="['/fila', b.id]" class="button secondary">Llegar sin cita (fila de hoy)</a>
                  }
                }
              </div>
            </li>
          } @empty { <li>No encontramos sedes con esos filtros.</li> }
        </ul>
        @if ((page.page + 1) * page.size < page.total) {
          <button type="button" class="secondary" (click)="pageNo.set(page.page + 1)">Siguiente página</button>
        }
        @if (page.page > 0) { <button type="button" class="secondary" (click)="pageNo.set(page.page - 1)">Anterior</button> }
      }
    } @else {
      @if (pros.value(); as page) {
        <p class="muted">{{ page.total }} profesional(es) con perfil público</p>
        <ul class="cards">
          @for (p of page.items; track p.userId) {
            <li class="card" data-testid="pro-card">
              <div class="head">
                <app-avatar kind="photo" [src]="p.photoUrl" [name]="p.displayName" [size]="64" />
                <div class="title">
                  <a [routerLink]="['/p', p.userId]"><strong>{{ p.displayName }}</strong></a>
                  @if (p.featured) { <span class="featured" data-testid="featured">Destacado</span> }
                </div>
              </div>
              @if (p.headline) { <span>{{ p.headline }}</span> }
              <app-stars [value]="p.rating" [count]="p.reviewCount" />
              @if (p.specialties.length) { <span class="muted">{{ p.specialties.join(' · ') }}</span> }
              @if (p.places.length) {
                <span class="places"><span class="muted">Atiende en:</span>
                  @for (pl of p.places; track pl.branchId) {
                    <span class="place"><app-avatar kind="logo" [src]="pl.logoUrl" [name]="pl.businessName" [size]="22" />{{ pl.businessName }} · {{ pl.branchName }}</span>
                  }
                </span>
              }
              @if (p.independent) { <span class="muted">También atiende de forma independiente</span> }
            </li>
          } @empty { <li>No encontramos profesionales con esos filtros.</li> }
        </ul>
      }
    }
  `,
  styles: `
    .hero { margin-bottom: 1.25rem; }
    .hero h1 { margin-bottom: .35rem; }
    .lead { color: var(--sm-muted); font-size: 1.05rem; max-width: 46rem; }
    .lead em { font-style: italic; color: var(--sm-accent); font-weight: 600; }
    .featured { font-size: .75rem; font-weight: 700; background: var(--sm-accent-soft); color: var(--sm-accent-dark); padding: .15rem .6rem; border-radius: 999px; }
    .tabs { margin-bottom: 1rem; }
    .filters { display: flex; flex-wrap: wrap; gap: .75rem; align-items: flex-end; margin-bottom: 1.25rem; padding: 1rem 1.2rem;
      background: rgb(255 255 255 / .85); border: 1px solid rgb(255 255 255 / .95); border-radius: var(--radius-card); box-shadow: var(--sm-shadow); }
    .filters label { display: grid; gap: .3rem; font-size: .72rem; text-transform: uppercase; letter-spacing: .08em; color: var(--sm-muted); }
    .filters input, .filters select { text-transform: none; letter-spacing: 0; color: var(--sm-ink); font-size: .95rem; font-weight: 500; }
    .cards { list-style: none; padding: 0; display: grid; gap: 1.25rem; grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr)); }
    .card { display: flex; flex-direction: column; gap: .45rem; padding: .7rem .6rem 1rem; background: var(--sm-paper);
      border: 0; border-radius: 1.6rem; box-shadow: var(--sm-shadow); overflow: hidden; }
    .card > * { margin-inline: .5rem; }
    .head { display: flex; align-items: center; gap: .8rem; margin-top: .5rem; }
    .head .title { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: .2rem; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .places { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .6rem; font-size: .9rem; }
    .place { display: inline-flex; align-items: center; gap: .35rem; color: var(--sm-ink); }
    .title a, .card > a { text-decoration: none; color: var(--sm-ink); font-size: 1.2rem; letter-spacing: -.02em; }
    .title a strong, .card > a strong { font-weight: 700; }
    .fav { background: var(--sm-paper); border: 1px solid var(--sm-line); color: var(--sm-primary); font-size: 1.1rem; cursor: pointer;
      width: 2.2rem; height: 2.2rem; padding: 0; display: grid; place-items: center; box-shadow: none; flex: none; }
    .fav:hover:not(:disabled) { background: var(--sm-danger-soft); }
    .meta-row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .25rem .75rem; }
    .price { color: var(--sm-muted); } .price b { color: var(--sm-ink); }
    .small { font-size: .88rem; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .5rem; }
    .row .button { padding: .5rem .9rem; font-size: .9rem; }
  `,
})
export class BranchDirectory {
  protected readonly cityLine = cityLine;
  private readonly api = inject(MarketApi);
  private readonly proApi = inject(ProfessionalApi);
  private readonly queueApi = inject(QueueApi);
  protected readonly session = inject(Session);
  /** Las cuentas de negocio no reservan ni toman turnos. */
  protected readonly bookable = computed(() => canBook(this.session.user()));
  protected readonly money = money;

  protected readonly tab = signal<'branches' | 'pros'>('branches');
  protected readonly q = signal('');
  protected readonly city = signal('');
  protected readonly sort = signal('relevance');
  protected readonly radius = signal<number | null>(null);
  protected readonly minRating = signal<number | null>(null);
  protected readonly specialty = signal('');
  protected readonly location = signal<{ lat: number; lng: number } | null>(null);
  protected readonly pageNo = signal(0);
  protected readonly error = signal<string | null>(null);
  protected readonly favoriteIds = signal<string[]>([]);
  protected draftQ = '';
  protected draftCity = '';
  protected draftCityPick: City | null = null;
  protected readonly cityId = signal<string | null>(null);

  constructor() {
    // El buscador de la página principal llega con ?q=: se busca de una vez.
    const q = (inject(ActivatedRoute).snapshot.queryParamMap.get('q') ?? '').trim().slice(0, 100);
    if (q) {
      this.draftQ = q;
      this.q.set(q);
    }
  }

  protected readonly branches = rxResource({
    params: () => ({ q: this.q(), city: this.city(), cityId: this.cityId(), sort: this.sort(), radius: this.radius(),
      min: this.minRating(), loc: this.location(), page: this.pageNo(), tab: this.tab() }),
    stream: ({ params }) =>
      params.tab !== 'branches' ? of(undefined) : this.api.searchBranches({
        q: params.q, city: params.cityId ? null : params.city, cityId: params.cityId, sort: params.sort, minRating: params.min, page: params.page,
        lat: params.loc?.lat, lng: params.loc?.lng, radiusKm: params.loc ? params.radius : null,
      }),
  });

  protected readonly pros = rxResource({
    params: () => ({ q: this.q(), city: this.city(), cityId: this.cityId(), sp: this.specialty(), min: this.minRating(),
      tab: this.tab() }),
    stream: ({ params }) =>
      params.tab !== 'pros' ? of(undefined)
        : this.api.searchProfessionals({ q: params.q, city: params.cityId ? null : params.city, cityId: params.cityId,
          specialty: params.sp, minRating: params.min, sort: 'rating' }),
  });

  /** Semáforo de la fila de hoy de las sedes visibles (una sola consulta por página). */
  private readonly loads = rxResource({
    params: () => (this.branches.value()?.items ?? []).filter((b) => b.queueEnabled).map((b) => b.id),
    stream: ({ params }) => (params.length ? this.queueApi.loads(params).pipe(catchError(() => of([]))) : of([])),
  });

  protected loadOf(id: string): QueueLoad | undefined {
    return this.loads.value()?.find((l) => l.branchId === id);
  }

  /** Con la fila llena (o cerrada) no se deja intentar: ya no cabe nadie hoy según el horario y los turnos en espera. */
  protected queueBlocked(id: string): boolean {
    const l = this.loadOf(id)?.load;
    return l === 'FULL' || l === 'CLOSED';
  }

  protected readonly specialties = rxResource({ stream: () => this.proApi.specialties() });

  private readonly favorites = rxResource({
    params: () => this.session.user()?.id ?? null,
    stream: ({ params }) => (params ? this.api.favorites() : of(undefined)),
  });

  protected readonly favoriteSet = computed(() => new Set([
    ...(this.favorites.value()?.branches.map((b) => b.id) ?? []), ...this.favoriteIds(),
  ]));

  protected search(): void {
    this.q.set(this.draftQ.trim());
    this.city.set(this.draftCityPick ? this.draftCityPick.name : this.draftCity.trim());
    this.cityId.set(this.draftCityPick?.id ?? null);
    this.pageNo.set(0);
  }

  /** Elegir (o quitar) una ciudad busca de inmediato. */
  protected onCity(c: City | null): void {
    this.draftCityPick = c;
    this.search();
  }

  protected useLocation(): void {
    if (!('geolocation' in navigator)) {
      this.error.set('Tu navegador no permite compartir la ubicación.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.location.set({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        this.sort.set('distance');
      },
      () => this.error.set('No pudimos obtener tu ubicación (permiso denegado o no disponible).'),
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  protected isFavorite(id: string): boolean {
    return this.favoriteSet().has(id) && !this.removed.has(id);
  }

  private readonly removed = new Set<string>();

  async toggleFavorite(b: BranchCard): Promise<void> {
    const on = !this.isFavorite(b.id);
    try {
      await firstValueFrom(this.api.setFavorite(b.id, on));
      if (on) {
        this.removed.delete(b.id);
        this.favoriteIds.update((l) => [...l, b.id]);
      } else {
        this.removed.add(b.id);
        this.favoriteIds.update((l) => l.filter((x) => x !== b.id));
      }
    } catch (e) {
      this.error.set(problemMessage(e));
    }
  }

}
