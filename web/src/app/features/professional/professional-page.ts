import { Component, computed, effect, inject, signal } from '@angular/core';
import { CheckIn } from '../attendance/check-in';
import { ServiceMetricsPanel } from '../attendance/service-metrics';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ProfessionalApi } from './professional-api';
import { BookingNotice } from '../booking/booking-notice';
import { MyAgenda } from './my-agenda';
import { EngagementDetail } from './engagement-detail';
import { ProfessionalHistory } from './professional-history';
import { MyReviews } from './my-reviews';
import { IndependentPanel } from './independent-panel';
import { BranchQueueWork } from './branch-queue-work';
import { IndependentOperations } from './independent-operations';
import { ContactDetails } from '../../shared/contact-details';
import { NotificationPrefs } from '../notifications/notification-prefs';
import { Session } from '../../core/auth/session';
import { HEADLINE_HINT, HEADLINE_LABEL, MAX_SPECIALTIES, MyEngagement, problemMessage } from '../../core/api/api.models';
import { ImageUpload } from '../../shared/image-upload';
import { Avatar } from '../../shared/avatar';
import { Pager, pageOf } from '../../shared/pager';

const STATUS: Record<MyEngagement['status'], string> = {
  INVITED: 'Invitación pendiente',
  ACTIVE: 'Activo',
  DECLINED: 'Rechazada',
  ENDED: 'Terminado',
};

/**
 * Fase 3: perfil profesional global (una identidad) y vínculos con negocios.
 * Esta vista es privada del profesional: cada negocio solo ve su propio vínculo.
 */
@Component({
  selector: 'app-professional-page',
  imports: [Pager, ReactiveFormsModule, RouterLink, BookingNotice, MyAgenda, EngagementDetail, ProfessionalHistory, MyReviews, IndependentPanel, BranchQueueWork, IndependentOperations, ContactDetails, NotificationPrefs, ImageUpload, Avatar, CheckIn, ServiceMetricsPanel],
  template: `
    @if (!hasProfile() && !profile.isLoading()) {
      <h1>Crea tu perfil profesional</h1>
      <p class="muted">Tu perfil es uno solo. También puedes hacerlo paso a paso en <a routerLink="/empezar">Empezar</a>.</p>
    <form [formGroup]="form" (ngSubmit)="save()" class="fields two profile" novalidate>
      <label>Nombre visible <input formControlName="displayName" required /></label>
      <label>{{ headlineLabel }} <input formControlName="headline" maxlength="160" placeholder="Ej. Barbero especialista en degradados y barba" />
        <small class="muted">{{ headlineHint }}</small></label>
      <label class="wide">Biografía <textarea formControlName="bio" rows="3"></textarea></label>
      <fieldset>
        <legend>Especialidades · elige hasta {{ maxSpecialties }} ({{ selected().length }}/{{ maxSpecialties }})</legend>
        <div class="options">
          @for (s of specialties.value(); track s.code) {
            @let off = !selected().includes(s.code) && selected().length >= maxSpecialties;
            <label class="check" [class.off]="off">
              <input type="checkbox" [checked]="selected().includes(s.code)" (change)="toggleSpecialty(s.code)" [disabled]="off" />
              {{ s.name }}
            </label>
          }
        </div>
      </fieldset>
      <div class="checks"><label class="check"><input type="checkbox" formControlName="publicProfileEnabled" /> Perfil público visible para clientes</label></div>
      <div class="actions"><button type="submit" [disabled]="form.invalid || busy()">{{ hasProfile() ? 'Guardar cambios' : 'Crear perfil' }}</button>
      @if (saved()) { <p class="info" role="status">Perfil guardado.</p> }</div>
    </form>
    <section aria-labelledby="vinculos-title-0">
      <h2 id="vinculos-title-0">Negocios donde trabajo</h2>
      @if (engagements.value()?.length) {
        <table>
          <thead><tr><th>Negocio</th><th>Estado</th><th>Sedes</th><th></th></tr></thead>
          <tbody>
            @for (e of pageOf(engagements.value() ?? [], bizPage()); track e.engagementId) {
              <tr>
                <td>{{ e.businessName }}</td>
                <td>{{ statusLabel(e.status) }}</td>
                <td>{{ e.branchNames.join(', ') || '—' }}</td>
                <td class="actions">
                  @if (e.status === 'INVITED') {
                    <button type="button" (click)="respond(e, 'accept')" [disabled]="busy()">Aceptar</button>
                    <button type="button" class="secondary" (click)="respond(e, 'decline')" [disabled]="busy()">Rechazar</button>
                  } @else if (e.status === 'ACTIVE') {
                    <button type="button" class="secondary" (click)="respond(e, 'leave')" [disabled]="busy()">Dejar negocio</button>
                  }
                  @if (e.status !== 'INVITED') {
                    <button type="button" class="secondary" (click)="toggleDetail(e.engagementId)">
                      {{ detail() === e.engagementId ? 'Ocultar relación' : 'Ver relación' }}
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
<app-pager [total]="(engagements.value() ?? []).length" [(page)]="bizPage" label="Páginas de negocios" />
        @if (detail(); as id) { <app-engagement-detail [engagementId]="id" /> }
      } @else if (!engagements.isLoading()) {
        <p>No tienes vínculos con negocios.</p>
      }
    </section>
    } @else if (hasProfile()) {
    <div class="area">
      <nav class="side" aria-label="Secciones del área profesional">
        <div class="me">
          <app-avatar [src]="profile.value()?.photoUrl" [name]="profile.value()?.displayName ?? ''" [size]="44" />
          <span><b>{{ profile.value()?.displayName }}</b><small>Profesional</small></span>
        </div>
        @for (x of sections; track x.id) {
          <a [routerLink]="[]" [queryParams]="{ s: x.id }" [class.on]="section() === x.id" [attr.aria-current]="section() === x.id ? 'page' : null">
            <span aria-hidden="true">{{ x.icon }}</span>{{ x.label }}</a>
        }
      </nav>
      <div class="content">
      @switch (section()) {
        @case ('inicio') {
          <section class="card hero" aria-label="Mi perfil como lo ven los clientes">
            <app-avatar [src]="profile.value()?.photoUrl" [name]="profile.value()?.displayName ?? ''" [size]="88" />
            <div>
              <h1>{{ profile.value()?.displayName }}</h1>
              @if (profile.value()?.headline) { <p>{{ profile.value()?.headline }}</p> }
              <p class="muted">{{ profile.value()?.publicProfileEnabled ? 'Perfil público visible para clientes' : 'Perfil oculto para clientes' }}
                @if (managedBy(); as m) { · gestionado por {{ m.businessName }} }</p>
              <div class="row">
                <a class="button secondary" [routerLink]="['/p', profile.value()?.userId]">Ver como cliente</a>
                @if (!managedBy()) { <a class="button secondary" [routerLink]="[]" [queryParams]="{ s: 'perfil' }">Editar perfil</a> }
                <a class="button" [routerLink]="[]" [queryParams]="{ s: 'agenda' }">Ver mi agenda</a>
              </div>
            </div>
          </section>
          <app-check-in />
          <app-service-metrics title="Mis métricas de atención" />
          <app-my-reviews />
        }
        @case ('agenda') {
          <app-check-in />
          @if (session.user()?.independent) {
            <section class="card" aria-label="Mi fila de hoy"><app-independent-operations show="queue" /></section>
          }
          <app-branch-queue-work />
          <app-my-agenda />
        }
        @case ('clientes') {
          <app-my-reviews />
          <app-professional-history [canFilter]="!!session.user()?.independent" />
        }
        @case ('perfil') {
          <h1>Mi perfil</h1>
          @if (managedBy(); as m) {
            <section class="managed" data-testid="managed-notice">
              <app-avatar [src]="profile.value()?.photoUrl" [name]="profile.value()?.displayName ?? ''" [size]="72" />
              <h2>{{ profile.value()?.displayName }}</h2>
              @if (profile.value()?.headline) { <p>{{ profile.value()?.headline }}</p> }
              <p class="muted">Tu perfil lo gestiona <strong>{{ m.businessName }}</strong> porque tu cuenta usa su correo
                corporativo. Pídele a ese negocio los cambios de tu perfil. Esta cuenta no tiene plan ni agenda independiente
                propios; si quieres trabajar por tu cuenta, crea otra con tu correo personal.</p>
            </section>
          } @else {
            <p class="muted">Tu perfil es uno solo. Cada negocio ve únicamente su vínculo contigo.
              <a [routerLink]="['/p', profile.value()?.userId]">Ver como cliente</a></p>
            <section class="photo" aria-label="Foto de perfil">
              <app-image-upload #photoUp kind="photo" [current]="profile.value()?.photoUrl" [name]="profile.value()?.displayName ?? ''"
                [busy]="busy()" (upload)="uploadPhoto($event, photoUp)" (remove)="removePhoto()" />
            </section>
    <form [formGroup]="form" (ngSubmit)="save()" class="fields two profile" novalidate>
      <label>Nombre visible <input formControlName="displayName" required /></label>
      <label>{{ headlineLabel }} <input formControlName="headline" maxlength="160" placeholder="Ej. Barbero especialista en degradados y barba" />
        <small class="muted">{{ headlineHint }}</small></label>
      <label class="wide">Biografía <textarea formControlName="bio" rows="3"></textarea></label>
      <fieldset>
        <legend>Especialidades · elige hasta {{ maxSpecialties }} ({{ selected().length }}/{{ maxSpecialties }})</legend>
        <div class="options">
          @for (s of specialties.value(); track s.code) {
            @let off = !selected().includes(s.code) && selected().length >= maxSpecialties;
            <label class="check" [class.off]="off">
              <input type="checkbox" [checked]="selected().includes(s.code)" (change)="toggleSpecialty(s.code)" [disabled]="off" />
              {{ s.name }}
            </label>
          }
        </div>
      </fieldset>
      <div class="checks"><label class="check"><input type="checkbox" formControlName="publicProfileEnabled" /> Perfil público visible para clientes</label></div>
      <div class="actions"><button type="submit" [disabled]="form.invalid || busy()">{{ hasProfile() ? 'Guardar cambios' : 'Crear perfil' }}</button>
      @if (saved()) { <p class="info" role="status">Perfil guardado.</p> }</div>
    </form>
          }
        }
        @case ('negocios') {
    <section aria-labelledby="vinculos-title">
      <h2 id="vinculos-title">Negocios donde trabajo</h2>
      @if (engagements.value()?.length) {
        <table>
          <thead><tr><th>Negocio</th><th>Estado</th><th>Sedes</th><th></th></tr></thead>
          <tbody>
            @for (e of pageOf(engagements.value() ?? [], bizPage()); track e.engagementId) {
              <tr>
                <td>{{ e.businessName }}</td>
                <td>{{ statusLabel(e.status) }}</td>
                <td>{{ e.branchNames.join(', ') || '—' }}</td>
                <td class="actions">
                  @if (e.status === 'INVITED') {
                    <button type="button" (click)="respond(e, 'accept')" [disabled]="busy()">Aceptar</button>
                    <button type="button" class="secondary" (click)="respond(e, 'decline')" [disabled]="busy()">Rechazar</button>
                  } @else if (e.status === 'ACTIVE') {
                    <button type="button" class="secondary" (click)="respond(e, 'leave')" [disabled]="busy()">Dejar negocio</button>
                  }
                  @if (e.status !== 'INVITED') {
                    <button type="button" class="secondary" (click)="toggleDetail(e.engagementId)">
                      {{ detail() === e.engagementId ? 'Ocultar relación' : 'Ver relación' }}
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
<app-pager [total]="(engagements.value() ?? []).length" [(page)]="bizPage" label="Páginas de negocios" />
        @if (detail(); as id) { <app-engagement-detail [engagementId]="id" /> }
      } @else if (!engagements.isLoading()) {
        <p>No tienes vínculos con negocios.</p>
      }
    </section>
        }
        @case ('ajustes') {
          <section class="card"><app-contact-details /></section>
          <section class="card">
            <app-notification-prefs />
            <p class="muted">Tus avisos (nuevos y leídos) están en la campana <a routerLink="/cliente" [queryParams]="{ s: 'notificaciones' }">🔔 Notificaciones</a>.</p>
          </section>
          @if (managedBy()) {
            <p class="muted">Tu cuenta es corporativa: el plan y la agenda los define el negocio que la gestiona.</p>
          } @else {
            @if (session.user()?.independent) { <app-booking-notice /> }
            <app-independent-panel />
          }
        }
      }
      </div>
    </div>
    }

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
  `,
  styles: `
    .area { display: grid; grid-template-columns: 14rem minmax(0, 1fr); gap: 1.5rem; align-items: start; }
    .side { position: sticky; top: 6rem; display: grid; gap: .2rem; background: var(--sm-paper); border-radius: 1.2rem; padding: .8rem; box-shadow: var(--sm-shadow); }
    .side .me { display: flex; gap: .6rem; align-items: center; padding: .3rem .4rem .8rem; border-bottom: 1px solid var(--sm-line); margin-bottom: .4rem; }
    .side .me b { display: block; font-size: .95rem; } .side .me small { color: var(--sm-muted); }
    .side a { display: flex; gap: .6rem; align-items: center; padding: .55rem .7rem; border-radius: .7rem; color: var(--sm-ink); text-decoration: none; font-weight: 600; }
    .side a span { width: 1.2rem; text-align: center; color: var(--sm-muted); }
    .side a:hover { background: var(--sm-surface-soft); } .side a.on { background: var(--sm-ink); color: #fff; } .side a.on span { color: #fff; }
    .content { min-width: 0; }
    .card { background: var(--sm-paper); border-radius: 1.2rem; box-shadow: var(--sm-shadow); padding: 1.2rem; margin-bottom: 1.25rem; }
    .hero { display: flex; gap: 1.2rem; align-items: center; } .hero h1 { margin: 0; } .hero p { margin: .2rem 0; }
    .row { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .6rem; }
    @media (max-width: 820px) { .area { grid-template-columns: 1fr; } .side { position: static; grid-auto-flow: column; overflow-x: auto; } .side .me { display: none; } .side a { white-space: nowrap; } }
    .photo { margin: .5rem 0 1rem; }
    .managed { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .5rem 1rem; margin: 1rem 0; }
    .muted { color: var(--sm-muted); }
    form.profile { max-width: 52rem; margin-bottom: 2rem; }
    label { display: grid; gap: .25rem; font-weight: 600; }
    label.check { display: flex; gap: .4rem; align-items: center; font-weight: 400; }
    fieldset { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); } legend { font-weight: 600; }
    .chips { display: flex; flex-wrap: wrap; gap: .3rem 1rem; }
    input:not([type='checkbox']), textarea { font: inherit; padding: .5rem .6rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    button { font: inherit; font-weight: 600; padding: .45rem .8rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    button.secondary { background: #fff; color: var(--sm-ink); border: 1px solid var(--sm-line-strong); }
    .actions { display: flex; gap: .4rem; }
    table { border-collapse: collapse; width: 100%; } th, td { text-align: left; padding: .4rem .5rem; border-bottom: 1px solid var(--sm-line); }
    .error { color: var(--sm-danger); } .info { color: var(--sm-success); }
    .view-as { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; margin: 0 0 1.2rem; }
    .view-as button { background: #fff; color: var(--sm-ink); border: 1px solid var(--sm-line-strong); }
    .view-as button.on { background: var(--sm-primary); color: var(--sm-on-primary); }
  `,
})
export class ProfessionalPage {
  protected readonly bizPage = signal(0);
  protected readonly pageOf = pageOf;
  private readonly api = inject(ProfessionalApi);
  protected readonly session = inject(Session);
  protected readonly detail = signal<string | null>(null);
  /** Secciones del área (decisión de Alexander 2026-12-13); la elegida va en ?s= para poder volver con el navegador. */
  protected readonly sections = [
    { id: 'inicio', label: 'Inicio', icon: '⌂' },
    { id: 'agenda', label: 'Agenda', icon: '▦' },
    { id: 'clientes', label: 'Clientes y reseñas', icon: '★' },
    { id: 'perfil', label: 'Mi perfil', icon: '☺' },
    { id: 'negocios', label: 'Negocios', icon: '⌂' },
    { id: 'ajustes', label: 'Ajustes y plan', icon: '⚙' },
  ];
  protected readonly section = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((q) => {
      const s = q.get('s') ?? 'inicio';
      return this.sections.some((x) => x.id === s) ? s : 'inicio';
    })),
    { initialValue: 'inicio' },
  );
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal(false);
  protected readonly selected = signal<string[]>([]);
  protected readonly maxSpecialties = MAX_SPECIALTIES;
  protected readonly headlineLabel = HEADLINE_LABEL;
  protected readonly headlineHint = HEADLINE_HINT;
  protected readonly hasProfile = signal(false);

  protected readonly specialties = rxResource({ stream: () => this.api.specialties() });
  /** 404 = aún no hay perfil: se muestra el formulario vacío. */
  protected readonly profile = rxResource({
    stream: () =>
      this.api.myProfile().pipe(
        catchError((e: unknown) => (e instanceof HttpErrorResponse && e.status === 404 ? of(null) : throwError(() => e))),
      ),
  });
  protected readonly managedBy = computed(() => this.profile.value()?.managedBy ?? null);
  protected readonly engagements = rxResource({ stream: () => this.api.myEngagements() });
  /** 'ALL' = vista consolidada; 'INDEPENDENT' = perfil independiente; o el id del vínculo con un negocio. */
  protected readonly view = signal<string>('ALL');
  protected readonly activeEngagements = computed(() => (this.engagements.value() ?? []).filter((e) => e.status === 'ACTIVE'));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    displayName: ['', [Validators.required, Validators.maxLength(120)]],
    headline: ['', Validators.maxLength(160)],
    bio: ['', Validators.maxLength(2000)],
    publicProfileEnabled: [false],
  });

  constructor() {
    effect(() => {
      const p = this.profile.value();
      if (!p) return;
      this.hasProfile.set(true);
      this.form.patchValue({
        displayName: p.displayName,
        headline: p.headline ?? '',
        bio: p.bio ?? '',
        publicProfileEnabled: p.publicProfileEnabled,
      });
      this.selected.set(p.specialties.map((s) => s.code));
    });
  }

  toggleDetail(id: string): void {
    this.detail.update((d) => (d === id ? null : id));
  }

  statusLabel(s: MyEngagement['status']): string {
    return STATUS[s];
  }

  toggleSpecialty(code: string): void {
    this.selected.update((list) => (list.includes(code) ? list.filter((c) => c !== code)
      : list.length >= MAX_SPECIALTIES ? list : [...list, code]));
  }

  async save(): Promise<void> {
    await this.run(async () => {
      const v = this.form.getRawValue();
      await firstValueFrom(
        this.api.saveProfile({
          displayName: v.displayName,
          headline: v.headline || null,
          bio: v.bio || null,
          publicProfileEnabled: v.publicProfileEnabled,
          specialties: this.selected(),
        }),
      );
      this.saved.set(true);
      this.profile.reload();
      // Crear el perfil habilita el menú "Profesional".
      await this.session.loadMe();
    });
  }

  async uploadPhoto(image: Blob, up: ImageUpload): Promise<void> {
    await this.run(async () => {
      try {
        await firstValueFrom(this.api.setPhoto(image));
        this.profile.reload();
      } finally {
        up.reset();
      }
    });
  }

  async removePhoto(): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.removePhoto());
      this.profile.reload();
    });
  }

  async respond(e: MyEngagement, action: 'accept' | 'decline' | 'leave'): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.respond(e.engagementId, action));
      this.engagements.reload();
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.saved.set(false);
    try {
      await action();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
