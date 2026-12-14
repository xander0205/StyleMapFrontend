import { Component, inject, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AttendanceApi } from './attendance-api';
import { CheckInResult, problemMessage } from '../../core/api/api.models';

/**
 * Aceptar el servicio con el código de llegada (ADR-0022): el cliente lo entrega al llegar y quien atiende lo ingresa.
 * La cita o el turno llamado pasa a "en atención" hasta que se cierra.
 */
@Component({
  selector: 'app-check-in',
  template: `
    <form class="checkin" (submit)="$event.preventDefault(); submit()" aria-labelledby="checkin-title">
      <div>
        <h3 id="checkin-title">Recibir cliente con código</h3>
        <p class="muted">Pide al cliente el código de su cita o turno. Al validarlo, el servicio queda en atención hasta que lo cierres.</p>
      </div>
      <div class="row">
        <label class="sr" for="checkin-code">Código del cliente</label>
        <input id="checkin-code" data-testid="check-in-code" [value]="code()" (input)="code.set($any($event.target).value)"
          maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Ej. K7M3XA" />
        <button type="submit" [disabled]="busy() || code().trim().length < 6">Validar y empezar</button>
      </div>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (done(); as d) { <p class="ok" role="status" data-testid="check-in-ok">{{ describe(d) }}</p> }
    </form>
  `,
  styles: `
    .checkin { display: grid; gap: .6rem; padding: 1rem 1.1rem; border: 1px solid var(--sm-line); border-radius: 1rem;
      background: var(--sm-paper); margin: .75rem 0 1.25rem; }
    h3 { margin: 0; } .muted { color: var(--sm-muted); margin: .2rem 0 0; }
    .row { display: flex; gap: .5rem; flex-wrap: wrap; }
    input { font: inherit; font-size: 1.25rem; letter-spacing: .25em; text-transform: uppercase; width: 11rem;
      padding: .5rem .7rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .error { color: var(--sm-danger); margin: 0; } .ok { color: var(--sm-success); font-weight: 600; margin: 0; }
  `,
})
export class CheckIn {
  private readonly api = inject(AttendanceApi);
  readonly accepted = output<CheckInResult>();
  protected readonly code = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly done = signal<CheckInResult | null>(null);

  async submit(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.done.set(null);
    try {
      const r = await firstValueFrom(this.api.checkIn(this.code().trim()));
      this.done.set(r);
      this.code.set('');
      this.accepted.emit(r);
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected describe(r: CheckInResult): string {
    if (r.ticket) {
      const who = r.ticket.customerName ? ` de ${r.ticket.customerName}` : '';
      return `Turno #${r.ticket.number}${who} validado: en atención (${r.ticket.services.map((s) => s.name).join(', ')}).`;
    }
    const a = r.appointment!;
    return `Cita de ${a.customerName} validada: en atención (${a.items.map((i) => i.serviceName).join(', ')}).`;
  }
}
