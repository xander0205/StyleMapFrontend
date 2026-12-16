import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { CheckIn } from '../attendance/check-in';
import { ServiceMetricsPanel } from '../attendance/service-metrics';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BusinessApi } from './business-api';
import { BookingNotice } from '../booking/booking-notice';
import { BRANCH_STATUS_LABEL, BranchView, BusinessView, City, problemMessage, cityLine } from '../../core/api/api.models';
import { CityPicker } from '../../shared/city-picker';
import { Avatar } from '../../shared/avatar';
import { ImageUpload } from '../../shared/image-upload';
import { Session } from '../../core/auth/session';
import { CatalogPanel } from './catalog-panel';
import { TeamPanel } from './team-panel';
import { SchedulePanel } from './schedule-panel';
import { BranchAppointments } from './branch-appointments';
import { QueuePanel } from './queue-panel';
import { ReviewsPanel } from './reviews-panel';
import { BillingPanel } from '../billing/billing-panel';
import { ManagedProfessionals } from './managed-professionals';
import { BusinessWorkClaims } from '../work-history/business-work-claims';
import { ContactDetails } from '../../shared/contact-details';
import { NotificationPrefs } from '../notifications/notification-prefs';
import { NotificationInbox } from '../notifications/notification-inbox';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AgendaCalendar } from '../professional/agenda-calendar';
import { BranchQr } from './branch-qr';
import { BranchEditor } from './branch-editor';

/** Fases 2-4: negocio, sedes, catálogo, equipo y agenda de sede. Solo muestra lo que el backend autoriza para el usuario. */
@Component({
  selector: 'app-business-page',
  imports: [ReactiveFormsModule, RouterLink, BookingNotice, CatalogPanel, TeamPanel, SchedulePanel, BranchAppointments, QueuePanel, ReviewsPanel, BillingPanel, BusinessWorkClaims, ManagedProfessionals, CityPicker, Avatar, ImageUpload, CheckIn, ServiceMetricsPanel, ContactDetails, NotificationPrefs, NotificationInbox, AgendaCalendar, BranchQr, BranchEditor],
  template: `
    <h1>Mis negocios</h1>
    <p class="muted">Hola, {{ session.user()?.fullName }}. Aquí ves solo los negocios y sedes donde tienes un rol.</p>

    @if (businesses.isLoading()) {
      <p>Cargando…</p>
    } @else if (businesses.error()) {
      <p class="error" role="alert">No se pudieron cargar tus negocios.</p>
    } @else {
      @if (!businesses.value()?.length) {
        <p data-testid="empty-businesses">Aún no tienes negocios. Crea el primero.</p>
      }
      <ul class="cards">
        @for (b of businesses.value(); track b.id) {
          <li>
            <button type="button" class="link biz" (click)="selected.set(b)" [attr.aria-pressed]="selected()?.id === b.id">
              <app-avatar kind="logo" [src]="b.logoUrl" [name]="b.name" [size]="28" />{{ b.name }}
            </button>
          </li>
        }
        @if (businesses.value()?.length && !newBiz()) {
          <li><button type="button" class="link" (click)="newBiz.set(true)">+ Nuevo negocio</button></li>
        }
      </ul>
    }

    @if (newBiz() || !businesses.value()?.length) {
      <form [formGroup]="businessForm" (ngSubmit)="createBusiness()" class="inline" novalidate>
        <label>Nuevo negocio <input formControlName="name" placeholder="Barbería La 85" required /></label>
        <button type="submit" [disabled]="businessForm.invalid || busy()">Crear negocio</button>
        @if (businesses.value()?.length) { <button type="button" class="link" (click)="newBiz.set(false)">Cancelar</button> }
      </form>
    }

    @if (selected(); as biz) {
      <div class="area">
        <nav class="side" aria-label="Secciones del negocio">
          <div class="me">
            <app-avatar kind="logo" [src]="biz.logoUrl" [name]="biz.name" [size]="40" />
            <span><b>{{ biz.name }}</b><small>{{ branches.value()?.length ?? 0 }} sede(s)</small></span>
          </div>
          @for (x of sections; track x.id) {
            <button type="button" [class.on]="section() === x.id" [attr.aria-current]="section() === x.id ? 'page' : null"
              (click)="go(x.id)"><span aria-hidden="true">{{ x.icon }}</span>{{ x.label }}</button>
          }
        </nav>
        <div class="content">
        @switch (section()) {
          @case ('inicio') {
            <section class="card hero" aria-label="Tu negocio como lo ven los clientes">
              <app-avatar kind="logo" [src]="biz.logoUrl" [name]="biz.name" [size]="80" />
              <div>
                <h2>{{ biz.name }}</h2>
                <ul class="sedes">
                  @for (s of branches.value() ?? []; track s.id) {
                    <li><b>{{ s.name }}</b> · {{ cityLine(s.city, s.department) }}
                      · {{ s.appointmentsEnabled ? 'cita con hora' : '' }}{{ s.appointmentsEnabled && s.queueEnabled ? ' y ' : '' }}{{ s.queueEnabled ? 'fila' : '' }}
                      <a [routerLink]="['/sede', s.id]">Ver como cliente</a></li>
                  }
                </ul>
                <p class="muted small">Las cuentas de negocio administran; no reservan citas ni toman turnos.</p>
              </div>
            </section>
            <app-check-in />
            <section class="card" aria-label="Métricas de la sede">
              <label class="inline">Métricas de la sede
                <select (change)="metricsBranch.set($any($event.target).value)" data-testid="metrics-branch">
                  @for (s of branches.value() ?? []; track s.id) { <option [value]="s.id" [selected]="s.id === metricsBranchId()">{{ s.name }}</option> }
                </select>
              </label>
              <app-service-metrics [branchId]="metricsBranchId()" title="Cómo va la atención" />
            </section>
            <p><button type="button" class="link" (click)="go('agenda')">Ir a Agenda y fila (citas, fila y horarios) →</button></p>
          }
          @case ('agenda') {
            <section class="card toolbar" aria-label="Sede">
              <label class="inline">Sede
                <select (change)="agendaBranch.set($any($event.target).value)" data-testid="agenda-branch">
                  @for (s of branches.value() ?? []; track s.id) { <option [value]="s.id" [selected]="s.id === agendaBranchId()">{{ s.name }}</option> }
                </select>
              </label>
              <span class="muted">La fila, las citas y la agenda de abajo son de esta sede.</span>
            </section>
            <app-check-in />
            @if (agendaBranchId(); as br) {
              <section class="card"><app-queue-panel [businessId]="biz.id" [branches]="branches.value() ?? []" [branch]="br" /></section>
              <section class="card"><app-branch-appointments [businessId]="biz.id" [branches]="branches.value() ?? []" [branch]="br" /></section>
              <section class="card" aria-labelledby="cal-h">
                <h2 id="cal-h">Calendario de la sede</h2>
                <p class="muted">La semana de la sede y la de cada profesional, según la jornada que cada uno tiene aquí. Toca una cita o un turno para ver al cliente.</p>
                <app-agenda-calendar #cal [branch]="br" />
              </section>
              <section class="card" aria-label="Configurar jornadas y bloqueos"><app-schedule-panel [businessId]="biz.id" [branches]="branches.value() ?? []" [branch]="br" (changed)="cal.reload()" /></section>
            } @else { <p class="muted">Crea una sede en «Perfil y sedes» para ver su fila y su agenda.</p> }
          }
          @case ('clientes') { <app-reviews-panel [branches]="branches.value() ?? []" /> }
          @case ('perfil') {
      <section aria-labelledby="logo-title" class="logo-box">
        <h2 id="logo-title">Logo de {{ biz.name }}</h2>
        <p class="muted">Tus clientes lo ven en los resultados de búsqueda, en la ficha de cada sede y donde atienden tus profesionales.</p>
        <app-image-upload #logoUp kind="logo" [current]="biz.logoUrl" [name]="biz.name" [busy]="busy()"
          (upload)="uploadLogo(biz, $event, logoUp)" (remove)="removeLogo(biz)" />
      </section>

      <section aria-labelledby="sedes-title">
        <h2 id="sedes-title">Sedes de {{ biz.name }}</h2>
        @if (branches.isLoading()) {
          <p>Cargando sedes…</p>
        } @else {
          @if (!branches.value()?.length) { <p>Sin sedes todavía.</p> }
          <table>
            <thead><tr><th>Sede</th><th>Ciudad</th><th>Cita con hora</th><th>Fila</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              @for (s of branches.value(); track s.id) {
                <tr>
                  <td>{{ s.name }}</td><td>{{ cityLine(s.city, s.department) }}</td>
                  <td>{{ s.appointmentsEnabled ? 'Sí' : 'No' }}</td><td>{{ s.queueEnabled ? 'Sí' : 'No' }}</td>
                  <td>{{ statusLabel[s.status] ?? s.status }}</td>
                  <td class="acts">
                    <button type="button" class="secondary" (click)="qrBranch.set(null); editBranch.set(s)"
                      [attr.aria-label]="'Editar ' + s.name" data-testid="edit-branch">Editar</button>
                    <button type="button" class="secondary" (click)="editBranch.set(null); qrBranch.set(s)" [attr.aria-label]="'Mi QR de ' + s.name"
                      data-testid="my-qr">Mi QR</button></td>
                </tr>
              }
            </tbody>
          </table>
          @if (editBranch(); as eb) {
            <app-branch-editor [branch]="eb" (changed)="editBranch.set($event); branches.reload()" (closed)="editBranch.set(null)" />
          }
          @if (qrBranch(); as qb) {
            <app-branch-qr [branch]="qb" [businessName]="biz.name" [logoUrl]="biz.logoUrl"
              (changed)="qrBranch.set($event); branches.reload()" (closed)="qrBranch.set(null)" />
          }
        }

        <h3>Nueva sede</h3>
        <form [formGroup]="branchForm" (ngSubmit)="createBranch(biz)" class="fields two" novalidate>
          <label>Nombre <input formControlName="name" required /></label>
          <app-city-picker label="Ciudad" placeholder="Escribe y elige, ej. Cartagena" [required]="true"
            [(selected)]="branchCity" [(text)]="branchCityText" />
          <label class="wide">Dirección <input formControlName="addressLine" required /></label>
          <div class="checks">
            <label class="check"><input type="checkbox" formControlName="appointmentsEnabled" /> Cita con hora</label>
            <label class="check"><input type="checkbox" formControlName="queueEnabled" /> Fila inteligente</label>
          </div>
          <div class="actions"><button type="submit" [disabled]="branchForm.invalid || !branchCityText().trim() || busy()">Crear sede</button></div>
        </form>
      </section>

          }
          @case ('equipo') {
            <app-team-panel [businessId]="biz.id" [branches]="branches.value() ?? []" />
            <app-managed-professionals [businessId]="biz.id" />
            <app-business-work-claims [businessId]="biz.id" />
          }
          @case ('catalogo') { <app-catalog-panel [businessId]="biz.id" [branches]="branches.value() ?? []" /> }
          @case ('notificaciones') { <app-notification-inbox /> <p class="muted">Qué avisos recibir y por dónde se elige en <button type="button" class="link" (click)="go('ajustes')">Ajustes y plan</button>.</p> }
          @case ('ajustes') {
            <section class="card"><app-contact-details /></section>
            <section class="card"><app-notification-prefs /></section>
            <app-booking-notice [branches]="branches.value() ?? []" />
            <app-billing-panel [businessId]="biz.id" [branches]="branches.value() ?? []" />
          }
        }
        </div>
      </div>
    }

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
  `,
  styles: `
    .area { display: grid; grid-template-columns: 14rem minmax(0, 1fr); gap: 1.5rem; align-items: start; margin-top: 1rem; }
    .side { position: sticky; top: 6rem; display: grid; gap: .2rem; background: var(--sm-paper); border-radius: 1.2rem; padding: .8rem; box-shadow: var(--sm-shadow); }
    .side .me { display: flex; gap: .6rem; align-items: center; padding: .3rem .4rem .8rem; border-bottom: 1px solid var(--sm-line); margin-bottom: .4rem; }
    .side .me b { display: block; font-size: .95rem; } .side .me small { color: var(--sm-muted); }
    .side button { display: flex; gap: .6rem; align-items: center; padding: .55rem .7rem; border-radius: .7rem; color: var(--sm-ink); background: transparent; border: 0; box-shadow: none; font: inherit; font-weight: 600; text-align: left; cursor: pointer; }
    .side button span { width: 1.2rem; text-align: center; color: var(--sm-muted); }
    .side button:hover { background: var(--sm-surface-soft); } .side button.on { background: var(--sm-ink); color: #fff; } .side button.on span { color: #fff; }
    .content { min-width: 0; }
    .card { background: var(--sm-paper); border-radius: 1.2rem; box-shadow: var(--sm-shadow); padding: 1.2rem; margin-bottom: 1.25rem; }
    .hero { display: flex; gap: 1.2rem; align-items: flex-start; } .hero h2 { margin: 0 0 .3rem; }
    .sedes { margin: 0; padding-left: 1.1rem; display: grid; gap: .2rem; } .small { font-size: .85rem; }
    @media (max-width: 820px) { .area { grid-template-columns: 1fr; } .side { position: static; grid-auto-flow: column; overflow-x: auto; } .side .me { display: none; } .side button { white-space: nowrap; } }
    .muted { color: var(--sm-muted); }
    .cards { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: .5rem; }
    .link { font: inherit; padding: .5rem .9rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); background: #fff; cursor: pointer; }
    .link[aria-pressed='true'] { background: var(--sm-primary); color: var(--sm-on-primary); }
    .biz { display: inline-flex; align-items: center; gap: .5rem; }
    .logo-box { margin-bottom: 1.5rem; }
    form.inline { display: flex; gap: .5rem; align-items: end; flex-wrap: wrap; margin: 1rem 0 2rem; }
    form.grid { display: grid; gap: .6rem; max-width: 28rem; margin-top: 1.5rem; }
    label { display: grid; gap: .25rem; font-weight: 600; }
    label.check { display: flex; gap: .5rem; align-items: center; font-weight: 400; }
    input:not([type='checkbox']) { font: inherit; padding: .5rem .6rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    button[type='submit'] { font: inherit; font-weight: 600; padding: .55rem .9rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    table { border-collapse: collapse; width: 100%; } th, td { text-align: left; padding: .4rem .5rem; border-bottom: 1px solid var(--sm-line); }
    td.acts { display: flex; gap: .4rem; flex-wrap: wrap; }
    .error { color: var(--sm-danger); }
    .toolbar { display: flex; flex-wrap: wrap; gap: .4rem 1rem; align-items: center; padding: .8rem 1.2rem; }
    .toolbar label.inline { display: flex; gap: .5rem; align-items: center; }
    .toolbar select { font: inherit; padding: .4rem .6rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
  `,
})
export class BusinessPage {
  /** Secciones del área de negocio (decisión de Alexander 2026-12-13). */
  protected readonly sections = [
    { id: 'inicio', label: 'Inicio', icon: '⌂' },
    { id: 'agenda', label: 'Agenda y fila', icon: '▦' },
    { id: 'clientes', label: 'Clientes y reseñas', icon: '★' },
    { id: 'perfil', label: 'Perfil y sedes', icon: '⌖' },
    { id: 'equipo', label: 'Equipo', icon: '☺' },
    { id: 'catalogo', label: 'Catálogo', icon: '✂' },
    { id: 'notificaciones', label: 'Notificaciones', icon: '🔔' },
    { id: 'ajustes', label: 'Ajustes y plan', icon: '⚙' },
  ];
  /** ?s=ajustes abre esa sección (p. ej. al volver del banco tras pagar el plan). */
  protected readonly section = signal('inicio');
  protected readonly newBiz = signal(false);
  private readonly router = inject(Router);
  /** Sede de «Agenda y fila»: una sola para la fila, las citas y la agenda; por defecto la primera. */
  protected readonly agendaBranch = signal('');
  protected readonly agendaBranchId = computed(() => this.agendaBranch() || this.branches.value()?.[0]?.id || '');

  constructor() {
    // ?s= abre esa sección, también si ya estás en /negocio (p. ej. la campana lleva a ?s=notificaciones).
    inject(ActivatedRoute).queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      const s = q.get('s');
      if (s && this.sections.some((x) => x.id === s)) this.section.set(s);
    });
  }

  /** Cambia de sección dejando ?s= en la dirección (volver con el navegador, enlaces y la campana). */
  protected go(s: string): void {
    this.section.set(s);
    void this.router.navigate([], { queryParams: { s }, queryParamsHandling: 'merge' });
  }
  /** Sede de las métricas de Inicio: la elegida, o la primera del negocio. */
  protected readonly metricsBranch = signal('');
  protected readonly metricsBranchId = computed(() => this.metricsBranch() || this.branches.value()?.[0]?.id || '');
  protected readonly cityLine = cityLine;
  protected readonly session = inject(Session);
  private readonly api = inject(BusinessApi);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly selected = signal<BusinessView | null>(null);
  protected readonly busy = signal(false);
  /** Sede cuyo "Mi QR" está abierto. */
  protected readonly qrBranch = signal<BranchView | null>(null);
  /** Sede que se está editando (datos y estado). */
  protected readonly editBranch = signal<BranchView | null>(null);
  protected readonly statusLabel = BRANCH_STATUS_LABEL;
  protected readonly branchCity = signal<City | null>(null);
  protected readonly branchCityText = signal('');
  protected readonly error = signal<string | null>(null);

  protected readonly businesses = rxResource({ stream: () => this.api.myBusinesses() });
  /** Con un solo negocio (lo usual) se abre directo; con varios, el primero, y se cambia arriba. */
  private readonly autoSelect = effect(() => {
    const list = this.businesses.value();
    if (list?.length && !untracked(this.selected)) this.selected.set(list[0]!);
  });
  protected readonly branches = rxResource({
    params: () => this.selected()?.id,
    stream: ({ params }) => (params ? this.api.branches(params) : of([])),
  });

  protected readonly businessForm = this.fb.group({ name: ['', [Validators.required, Validators.maxLength(150)]] });
  protected readonly branchForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    addressLine: ['', [Validators.required, Validators.maxLength(250)]],
    appointmentsEnabled: [true],
    queueEnabled: [false],
  });

  async createBusiness(): Promise<void> {
    await this.run(async () => {
      const created = await firstValueFrom(this.api.createBusiness(this.businessForm.getRawValue().name));
      this.businessForm.reset();
      // El rol de propietario nace con el negocio: recargar /me para reflejarlo.
      await this.session.loadMe();
      this.businesses.reload();
      this.selected.set(created);
    });
  }

  async createBranch(biz: BusinessView): Promise<void> {
    await this.run(async () => {
      const city = this.branchCity();
      await firstValueFrom(this.api.createBranch(biz.id, {
        ...this.branchForm.getRawValue(),
        cityId: city?.id ?? null,
        city: city ? undefined : this.branchCityText().trim(),
      }));
      this.branchForm.reset();
      this.branchCity.set(null);
      this.branchCityText.set('');
      this.branches.reload();
    });
  }

  async uploadLogo(biz: BusinessView, image: Blob, up: ImageUpload): Promise<void> {
    await this.run(async () => {
      try {
        const updated = await firstValueFrom(this.api.setLogo(biz.id, image));
        this.selected.set(updated);
        this.businesses.reload();
      } finally {
        up.reset();
      }
    });
  }

  async removeLogo(biz: BusinessView): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.removeLogo(biz.id));
      this.selected.set({ ...biz, logoUrl: null });
      this.businesses.reload();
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
