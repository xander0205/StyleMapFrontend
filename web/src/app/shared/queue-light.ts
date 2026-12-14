import { Component, computed, input } from '@angular/core';
import { QueueLoadLevel } from '../core/api/api.models';

const TEXT: Record<QueueLoadLevel, string> = {
  LOW: 'disponibilidad amplia',
  MEDIUM: 'disponibilidad media',
  FULL: 'fila llena por hoy',
  CLOSED: 'no recibe turnos ahora',
};

/**
 * Semáforo de la fila de hoy: verde (amplia), amarillo (media), rojo (llena) o gris (cerrada). El color nunca va solo:
 * siempre lleva el texto, para quien no distingue colores y para lectores de pantalla.
 */
@Component({
  selector: 'app-queue-light',
  template: `
    @if (load(); as l) {
      <span class="ql" [class]="'ql ql-' + l" [attr.title]="message() || null" data-testid="queue-light">
        <i aria-hidden="true"></i><span>{{ label() }}: <b>{{ text() }}</b>@if (waiting() !== null && l !== 'CLOSED') { · {{ waiting() }} en espera }</span>
      </span>
    }
  `,
  styles: `
    :host { display: inline-flex; }
    .ql { display: inline-flex; align-items: center; gap: .45rem; font-size: .82rem; padding: .3rem .7rem; border-radius: 999px; border: 1px solid; line-height: 1.2; }
    .ql i { width: .62rem; height: .62rem; border-radius: 50%; flex: none; }
    .ql-LOW { background: #e6f4ec; border-color: #b7dfc7; color: #1d5a39; } .ql-LOW i { background: #2c7a4f; box-shadow: 0 0 0 3px #2c7a4f33; }
    .ql-MEDIUM { background: #fdf3dc; border-color: #f0d28c; color: #7a5208; } .ql-MEDIUM i { background: #d69e2e; box-shadow: 0 0 0 3px #d69e2e33; }
    .ql-FULL { background: #fde8e6; border-color: #f3b9b2; color: #8f2318; } .ql-FULL i { background: #c53030; box-shadow: 0 0 0 3px #c5303033; }
    .ql-CLOSED { background: #eef1f3; border-color: #d5dbe0; color: #4a5964; } .ql-CLOSED i { background: #8a99a4; }
  `,
})
export class QueueLight {
  readonly load = input<QueueLoadLevel | null | undefined>(null);
  readonly message = input<string | null | undefined>(null);
  readonly waiting = input<number | null>(null);
  /** Lo que antecede al estado: "Fila de hoy" para toda la sede, "Estado" dentro de la tarjeta de una fila. */
  readonly label = input('Fila de hoy');
  protected readonly text = computed(() => TEXT[this.load() ?? 'CLOSED']);
}
