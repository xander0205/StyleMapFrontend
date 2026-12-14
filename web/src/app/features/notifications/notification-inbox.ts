import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { NotificationsApi } from './notifications-api';
import { InboxItem, localDateTime } from '../../core/api/api.models';
import { Pager } from '../../shared/pager';

const SIZE = 5;

/**
 * Bandeja de avisos en dos vistas: «Nuevas» (sin leer) y «Leídas» (historial). Al abrir una nueva queda leída y pasa
 * al historial. Paginada en el servidor de a 5.
 */
@Component({
  selector: 'app-notification-inbox',
  imports: [Pager],
  template: `
    <div class="tabs" role="tablist" aria-label="Notificaciones">
      <button type="button" role="tab" [attr.aria-selected]="state() === 'UNREAD'" (click)="go('UNREAD')" data-testid="tab-unread">
        Nuevas @if (inbox.value(); as i) { ({{ i.unread }}) }</button>
      <button type="button" role="tab" [attr.aria-selected]="state() === 'READ'" (click)="go('READ')" data-testid="tab-read">Leídas (historial)</button>
      @if (state() === 'UNREAD' && inbox.value()?.unread) {
        <button type="button" class="link" (click)="markAll()">Marcar todas como leídas</button>
      }
    </div>
    <ul class="inbox">
      @for (n of inbox.value()?.items ?? []; track n.id) {
        <li [class.unread]="!n.readAt" data-testid="notification">
          <button type="button" class="item" (click)="open(n)">
            <strong>{{ n.title }}</strong>
            <span>{{ n.body }}</span>
            <small class="muted">{{ when(n.createdAt) }}@if (n.readAt) { · leída {{ when(n.readAt) }} }</small>
          </button>
        </li>
      } @empty {
        @if (!inbox.isLoading()) {
          <li class="muted empty">{{ state() === 'UNREAD' ? 'No tienes avisos nuevos.' : 'Aún no has leído avisos.' }}</li>
        }
      }
    </ul>
    <app-pager [total]="inbox.value()?.total ?? 0" [size]="size" [(page)]="page" label="Páginas de notificaciones" />
  `,
  styles: `
    .tabs { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; margin: 0 0 .8rem; }
    .tabs button[role=tab] { font: inherit; font-weight: 600; padding: .45rem 1rem; border-radius: 999px; border: 1px solid var(--sm-line-strong); background: var(--sm-paper); color: var(--sm-ink); cursor: pointer; }
    .tabs button[aria-selected='true'] { background: var(--sm-ink); color: #fff; border-color: var(--sm-ink); }
    .link { font: inherit; background: none; border: 0; color: var(--sm-primary); text-decoration: underline; cursor: pointer; }
    .inbox { list-style: none; padding: 0; display: grid; gap: .4rem; }
    .inbox li { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); background: var(--sm-paper); }
    .inbox li.unread { border-left: 4px solid var(--sm-accent); background: var(--sm-surface-soft); }
    .inbox li.empty { padding: .8rem; }
    .item { all: unset; display: flex; flex-direction: column; gap: .15rem; padding: .6rem .8rem; cursor: pointer; width: 100%; box-sizing: border-box; }
    .item:focus-visible { outline: 2px solid var(--sm-accent); }
    .muted { color: var(--sm-muted); }
  `,
})
export class NotificationInbox {
  private readonly api = inject(NotificationsApi);
  private readonly router = inject(Router);
  protected readonly when = localDateTime;
  protected readonly size = SIZE;
  protected readonly state = signal<'UNREAD' | 'READ'>('UNREAD');
  protected readonly page = signal(0);
  protected readonly inbox = rxResource({
    params: () => ({ state: this.state(), page: this.page() }),
    stream: ({ params }) => this.api.inbox(SIZE, params.page * SIZE, params.state),
  });

  protected go(state: 'UNREAD' | 'READ'): void {
    this.state.set(state);
    this.page.set(0);
  }

  async open(n: InboxItem): Promise<void> {
    if (!n.readAt) {
      await firstValueFrom(this.api.markRead(n.id)).catch(() => undefined);
      window.dispatchEvent(new Event('stylemap:notifications-read'));
    }
    if (n.link) await this.router.navigateByUrl(n.link);
    else this.inbox.reload();
  }

  async markAll(): Promise<void> {
    await firstValueFrom(this.api.markAllRead());
    window.dispatchEvent(new Event('stylemap:notifications-read'));
    this.page.set(0);
    this.inbox.reload();
  }
}
