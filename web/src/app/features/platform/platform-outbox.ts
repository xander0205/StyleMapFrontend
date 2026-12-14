import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { NotificationsApi } from '../notifications/notifications-api';
import { problemMessage } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/** Salud de las notificaciones: eventos por estado, entregas por canal y dead-letter con reintento. */
@Component({
  selector: 'app-platform-outbox',
  imports: [Pager],
  template: `
    <section aria-labelledby="outbox-title">
      <h2 id="outbox-title">Notificaciones</h2>
      @if (stats.value(); as s) {
        <p>Eventos: @for (e of entries(s.byStatus); track e[0]) { <span class="chip">{{ e[0] }}: {{ e[1] }}</span> }</p>
        <p>Entregas: @for (e of entries(s.deliveries); track e[0]) { <span class="chip">{{ e[0] }}: {{ e[1] }}</span> }</p>
        <p class="muted">SKIPPED:NO_PROVIDER = canal sin proveedor configurado (no se envió nada). SKIPPED:OPTED_OUT = la persona lo desactivó.</p>
        <h3>Sin entregar tras varios intentos (dead-letter)</h3>
        <ul>
          @for (d of pageOf(s.dead, deadPage()); track d.id) {
            <li>{{ d.eventType }} · {{ d.attempts }} intentos · {{ d.lastError }}
              <button type="button" class="secondary" (click)="retry(d.id)" [disabled]="busy()">Reintentar</button></li>
          } @empty { <li class="muted">Nada pendiente.</li> }
        </ul>
<app-pager [total]="(s.dead).length" [(page)]="deadPage" label="Páginas de eventos" />
      }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    </section>
  `,
  styles: `.chip { display: inline-block; background: var(--sm-surface-soft); border-radius: 999px; padding: 0 .4rem; margin: 0 .2rem .2rem 0; font-size: .85rem; }`,
})
export class PlatformOutbox {
  protected readonly deadPage = signal(0);
  protected readonly pageOf = pageOf;
  private readonly api = inject(NotificationsApi);
  protected readonly stats = rxResource({ stream: () => this.api.outbox() });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected entries(o: Record<string, number>): [string, number][] {
    return Object.entries(o);
  }

  async retry(id: string): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.retry(id));
      this.stats.reload();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
