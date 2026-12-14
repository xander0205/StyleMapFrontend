import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotificationsApi } from './notifications-api';
import { Session } from '../../core/auth/session';
import { canBook } from '../../core/auth/menu';

/** Campana con el número de avisos sin leer. Consulta cada 30 s solo con sesión y con la pestaña visible. */
@Component({
  selector: 'app-notification-bell',
  imports: [RouterLink],
  template: `
    <a [routerLink]="link()" [queryParams]="query()" class="bell" [attr.aria-label]="label()" data-testid="bell">
      <span aria-hidden="true">🔔</span>
      @if (unread() > 0) { <span class="count" aria-hidden="true">{{ unread() > 99 ? '99+' : unread() }}</span> }
    </a>
  `,
  styles: `
    .bell { position: relative; text-decoration: none; font-size: 1.1rem; padding: .2rem .4rem; }
    .count { position: absolute; top: -.35rem; right: -.45rem; background: var(--sm-primary); color: #fff; border-radius: 1rem;
      font-size: .7rem; padding: 0 .35rem; font-weight: 700; }
  `,
})
export class NotificationBell {
  private readonly api = inject(NotificationsApi);
  private readonly session = inject(Session);
  protected readonly unread = signal(0);

  constructor() {
    const refresh = () => {
      if (!this.session.user() || document.visibilityState === 'hidden') return;
      this.api.unread().subscribe({ next: (r) => this.unread.set(r.unread), error: () => undefined });
    };
    effect(() => {
      if (this.session.user()) refresh();
      else this.unread.set(0);
    });
    const timer = setInterval(refresh, 30000);
    const onRead = () => refresh();
    window.addEventListener('stylemap:notifications-read', onRead);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      window.removeEventListener('stylemap:notifications-read', onRead);
    });
  }

  /** Quien reserva (cliente o profesional) ve sus avisos en su área de cliente; una cuenta de negocio, en su área de negocio. */
  protected link(): string {
    return canBook(this.session.user()) ? '/cliente' : '/negocio';
  }

  protected query(): Record<string, string> | null {
    return { s: 'notificaciones' };
  }

  protected label(): string {
    const n = this.unread();
    return n ? `Notificaciones, ${n} sin leer` : 'Notificaciones';
  }
}
