import { Component, computed, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { Session } from '../../core/auth/session';
import { MyAppointments } from '../booking/my-appointments';
import { NotificationInbox } from '../notifications/notification-inbox';
import { NotificationPrefs } from '../notifications/notification-prefs';
import { BillingApi } from '../billing/billing-api';
import { NotificationsApi } from '../notifications/notifications-api';
import { Avatar } from '../../shared/avatar';
import { ContactDetails } from '../../shared/contact-details';
import { money, Plan } from '../../core/api/api.models';

/**
 * Área del cliente con menú lateral, igual que la del profesional (pedido de Alexander 2026-12-14). La sección
 * elegida va en ?s= para volver con el navegador y para que la campana abra directo las notificaciones.
 */
@Component({
  selector: 'app-client-area',
  imports: [RouterLink, MyAppointments, NotificationInbox, NotificationPrefs, Avatar, ContactDetails],
  template: `
    <div class="area">
      <nav class="side" aria-label="Secciones del área de cliente">
        <div class="me">
          <app-avatar [name]="session.user()?.fullName ?? ''" [size]="44" />
          <span><b>{{ session.user()?.fullName }}</b><small>Cliente</small></span>
        </div>
        @for (x of sections; track x.id) {
          <a [routerLink]="[]" [queryParams]="{ s: x.id }" [class.on]="section() === x.id" [attr.aria-current]="section() === x.id ? 'page' : null"
            [attr.data-testid]="'nav-' + x.id">
            <span aria-hidden="true">{{ x.icon }}</span>{{ x.label }}
            @if (x.id === 'notificaciones' && unread.value()?.unread) { <em class="dot" [attr.aria-label]="unread.value()!.unread + ' sin leer'">{{ unread.value()!.unread }}</em> }
          </a>
        }
      </nav>
      <div class="content">
        <h1>{{ title() }}</h1>
        @switch (section()) {
          @case ('inicio') { <app-my-appointments part="resumen" /> }
          @case ('turnos') { <app-my-appointments part="turnos" /> }
          @case ('historial') { <app-my-appointments part="historial" /> }
          @case ('favoritos') { <app-my-appointments part="favoritos" /> }
          @case ('notificaciones') {
            <app-notification-inbox />
            <p class="muted">¿Quieres elegir qué avisos te llegan y por dónde? Ve a <a [routerLink]="[]" [queryParams]="{ s: 'ajustes' }">Ajustes y planes</a>.</p>
          }
          @case ('ajustes') {
            <section class="card"><app-contact-details /></section>
            <section class="card"><app-notification-prefs /></section>
            <section class="card" aria-labelledby="plans-title">
              <h2 id="plans-title">¿Quieres ofrecer tus servicios?</h2>
              <p class="muted">Como cliente usas StyleMap gratis. Si eres profesional de la belleza o tienes un negocio, puedes
                activar un plan; tu cuenta de cliente sigue igual.</p>
              @if (session.user()?.professional) {
                <p>Ya tienes perfil profesional. <a routerLink="/profesional" [queryParams]="{ s: 'ajustes' }">Ver tu plan de profesional</a></p>
              }
              <div class="plans">
                @for (group of groups(); track group.title) {
                  <div>
                    <h3>{{ group.title }}</h3>
                    <ul>
                      @for (p of group.plans; track p.code) {
                        <li data-testid="plan"><b>{{ p.name }}</b> · {{ p.monthlyPrice ? fmt(p.monthlyPrice, p.currency) + ' al mes' : 'Gratis' }}
                          @if (p.description) { <br /><span class="muted">{{ p.description }}</span> }</li>
                      }
                    </ul>
                    @if (group.title === 'Para profesionales' && !session.user()?.professional) {
                      <a class="button" routerLink="/empezar">Quiero ser profesional</a>
                    }
                    @if (group.title === 'Para negocios') { <a class="button" routerLink="/empezar">Registrar mi negocio</a> }
                  </div>
                }
              </div>
              <p class="muted small">Los planes con costo se pagan con PSE. StyleMap solo cobra la suscripción; los servicios se pagan directamente al profesional o al negocio.</p>
            </section>
          }
        }
      </div>
    </div>
  `,
  styles: `
    .area { display: grid; grid-template-columns: 14rem minmax(0, 1fr); gap: 1.5rem; align-items: start; }
    .side { position: sticky; top: 6rem; display: grid; gap: .2rem; background: var(--sm-paper); border-radius: 1.2rem; padding: .8rem; box-shadow: var(--sm-shadow); }
    .side .me { display: flex; gap: .6rem; align-items: center; padding: .3rem .4rem .8rem; border-bottom: 1px solid var(--sm-line); margin-bottom: .4rem; }
    .side .me b { display: block; font-size: .95rem; } .side .me small { color: var(--sm-muted); }
    .side a { display: flex; gap: .6rem; align-items: center; padding: .55rem .7rem; border-radius: .7rem; color: var(--sm-ink); text-decoration: none; font-weight: 600; }
    .side a span { width: 1.2rem; text-align: center; color: var(--sm-muted); }
    .side a:hover { background: var(--sm-surface-soft); } .side a.on { background: var(--sm-ink); color: #fff; } .side a.on span { color: #fff; }
    .dot { margin-left: auto; font-style: normal; font-size: .75rem; background: var(--sm-primary); color: #fff; border-radius: 1rem; padding: 0 .45rem; }
    .content { min-width: 0; } .content h1 { margin-top: 0; }
    .card { background: var(--sm-paper); border-radius: 1.2rem; box-shadow: var(--sm-shadow); padding: 1.2rem; margin-bottom: 1.25rem; }
    .card h2 { margin-top: 0; }
    .plans { display: grid; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); gap: 1rem; }
    .plans ul { list-style: none; padding: 0; display: grid; gap: .5rem; }
    a.button { display: inline-block; font-weight: 600; padding: .5rem 1rem; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); text-decoration: none; }
    .muted { color: var(--sm-muted); } .small { font-size: .9rem; }
    @media (max-width: 820px) { .area { grid-template-columns: 1fr; } .side { position: static; grid-auto-flow: column; overflow-x: auto; } .side .me { display: none; } .side a { white-space: nowrap; } }
  `,
})
export class ClientArea {
  protected readonly session = inject(Session);
  private readonly billing = inject(BillingApi);
  protected readonly fmt = money;
  /** Orden del menú: lo de hoy, lo pasado, lo guardado, los avisos y al final la configuración. */
  protected readonly sections = [
    { id: 'inicio', label: 'Inicio', icon: '⌂' },
    { id: 'turnos', label: 'Mis turnos', icon: '▦' },
    { id: 'historial', label: 'Historial', icon: '↺' },
    { id: 'favoritos', label: 'Favoritos', icon: '♡' },
    { id: 'notificaciones', label: 'Notificaciones', icon: '🔔' },
    { id: 'ajustes', label: 'Ajustes y planes', icon: '⚙' },
  ];
  protected readonly section = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((q) => {
      const s = q.get('s') ?? 'inicio';
      return this.sections.some((x) => x.id === s) ? s : 'inicio';
    })),
    { initialValue: 'inicio' },
  );
  protected readonly title = computed(() => {
    const s = this.section();
    return s === 'inicio' ? `Hola, ${(this.session.user()?.fullName ?? '').split(' ')[0]}` : this.sections.find((x) => x.id === s)!.label;
  });
  private readonly notifications = inject(NotificationsApi);
  /** Avisos sin leer para el contador del menú; se actualiza al leer (mismo evento que usa la campana). */
  protected readonly unread = rxResource({ params: () => this.section(), stream: () => this.notifications.unread() });

  constructor() {
    const onRead = () => this.unread.reload();
    window.addEventListener('stylemap:notifications-read', onRead);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('stylemap:notifications-read', onRead));
  }
  protected readonly plans = rxResource({ params: () => (this.section() === 'ajustes' ? true : undefined), stream: () => this.billing.plans() });
  protected readonly groups = computed(() => {
    const list = (this.plans.value() ?? []).filter((p: Plan) => p.active);
    return [
      { title: 'Para profesionales', plans: list.filter((p) => p.audience === 'PROFESSIONAL') },
      { title: 'Para negocios', plans: list.filter((p) => p.audience === 'BUSINESS') },
    ];
  });
}
