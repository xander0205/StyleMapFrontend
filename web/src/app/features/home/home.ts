import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { SystemApi } from '../../core/api/system-api';

@Component({
  selector: 'app-home',
  imports: [DatePipe, RouterLink],
  template: `
    <section class="hero">
      <p class="eyebrow">Barberías · Salones · Spas · A domicilio</p>
      <h1>Tu look. Tu hora.<br><em>Cerca de ti.</em></h1>
      <p>Encuentra y reserva tu próximo servicio de belleza en Bogotá: con hora o llegando sin cita a la fila de hoy.</p>
      <div class="cta">
        <a routerLink="/explorar" class="button accent">Explorar sedes y profesionales</a>
        <a routerLink="/cliente" class="button secondary">Mis turnos</a>
      </div>
    </section>

    <section class="status" aria-live="polite">
      <h2>Estado del sistema</h2>
      @if (info.isLoading()) {
        <p>Consultando la API…</p>
      } @else if (info.error()) {
        <p class="error" data-testid="api-status">API no disponible. Verifica que el backend esté en ejecución.</p>
      } @else if (info.value(); as v) {
        <p class="ok" data-testid="api-status">API conectada: {{ v.name }} {{ v.version }}</p>
        <dl>
          <dt>Hora del servidor</dt><dd>{{ v.serverTimeUtc | date: 'medium' : v.defaultTimezone === 'America/Bogota' ? '-0500' : undefined }}</dd>
          <dt>Zona horaria por defecto</dt><dd>{{ v.defaultTimezone }}</dd>
          <dt>Moneda</dt><dd>{{ v.defaultCurrency }}</dd>
        </dl>
      }
    </section>
  `,
  styles: `
    .hero { padding: 2.5rem 0 3rem; max-width: 52rem;
      h1 { font-size: clamp(2.2rem, 1.4rem + 3.4vw, 3.6rem); margin: 0 0 .75rem; }
      h1 { line-height: 1.02; } h1 em { color: var(--sm-accent); font-style: italic; }
      p { color: var(--sm-muted); font-size: 1.1rem; } }
    .eyebrow { font-size: .78rem !important; font-weight: 700; text-transform: uppercase; letter-spacing: .1em; color: var(--sm-muted) !important; letter-spacing: .14em; margin-bottom: .6rem; }
    .cta { display: flex; flex-wrap: wrap; gap: .6rem; margin-top: 1.5rem; }
    .status { background: rgb(255 255 255 / .85); border: 1px solid rgb(255 255 255 / .9); border-radius: 1.6rem; padding: 1.25rem 1.5rem; box-shadow: var(--sm-shadow); }
    .status h2 { margin-top: 0; font-size: 1.15rem; }
    .ok { color: var(--sm-success); font-weight: 600; }
    .error { color: var(--sm-danger); font-weight: 600; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: .25rem 1rem; }
    dt { font-weight: 600; }
  `,
})
export class Home {
  private readonly api = inject(SystemApi);
  protected readonly info = rxResource({ stream: () => this.api.info() });
}
