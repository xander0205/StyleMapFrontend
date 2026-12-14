import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { NotificationsApi } from './notifications-api';
import { CATEGORY_LABEL, NotificationPreference, problemMessage } from '../../core/api/api.models';

/** Qué avisos recibir y por qué canal. Vive en Ajustes. */
@Component({
  selector: 'app-notification-prefs',
  template: `
    <h2>Cómo quieres recibir tus avisos</h2>
    <p class="muted">En la app siempre puedes ver tus avisos. El correo se envía a tu cuenta. Las notificaciones push
      llegarán con la app móvil; por ahora no hay un proveedor configurado, así que no se envían.</p>
    @if (prefs.value(); as list) {
      <div class="scroll">
      <table class="prefs">
        <thead><tr><th scope="col">Tipo</th><th scope="col">En la app</th><th scope="col">Correo</th><th scope="col">Push</th></tr></thead>
        <tbody>
          @for (cat of categories(list); track cat) {
            <tr>
              <th scope="row">{{ label[cat] ?? cat }}</th>
              @for (ch of channels; track ch) {
                @if (find(list, cat, ch); as p) {
                  <td>
                    <input type="checkbox" [checked]="p.enabled && p.available" [disabled]="p.locked || !p.available || busy()"
                      (change)="toggle(p, $any($event.target).checked)" [attr.aria-label]="(label[cat] ?? cat) + ' por ' + ch" />
                  </td>
                }
              }
            </tr>
          }
        </tbody>
      </table>
      </div>
      <p class="muted">Los avisos de seguridad de la cuenta no se pueden desactivar.</p>
    }
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
  `,
  styles: `
    .scroll { overflow-x: auto; }
    .prefs { border-collapse: collapse; width: 100%; }
    .prefs th, .prefs td { padding: .35rem .6rem; border-bottom: 1px solid var(--sm-line); text-align: center; }
    .prefs th[scope=row] { text-align: left; font-weight: normal; }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
  `,
})
export class NotificationPrefs {
  private readonly api = inject(NotificationsApi);
  protected readonly label = CATEGORY_LABEL;
  protected readonly channels = ['IN_APP', 'EMAIL', 'PUSH'] as const;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly prefs = rxResource({ stream: () => this.api.preferences() });

  protected categories(list: NotificationPreference[]): string[] {
    return [...new Set(list.map((p) => p.category))];
  }

  protected find(list: NotificationPreference[], cat: string, ch: string): NotificationPreference | undefined {
    return list.find((p) => p.category === cat && p.channel === ch);
  }

  async toggle(p: NotificationPreference, enabled: boolean): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      this.prefs.set(await firstValueFrom(this.api.updatePreferences([{ category: p.category, channel: p.channel, enabled }])));
    } catch (e) {
      this.error.set(problemMessage(e));
      this.prefs.reload();
    } finally {
      this.busy.set(false);
    }
  }
}
