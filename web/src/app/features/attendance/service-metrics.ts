import { Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { AttendanceApi } from './attendance-api';
import { ServiceMetrics } from '../../core/api/api.models';

/**
 * Métricas de atención (ADR-0022), a partir de los tiempos reales: atendidos, ausencias, espera en fila, retraso de
 * las citas, duración real contra la planeada y cuántos se recibieron con código. Con `branchId` muestra la sede
 * (y cada profesional); sin él, las del profesional que inició sesión.
 */
@Component({
  selector: 'app-service-metrics',
  template: `
    <section class="metrics" aria-labelledby="metrics-title">
      <div class="head">
        <h3 id="metrics-title">{{ title() }}</h3>
        <label>Periodo
          <select (change)="days.set(+$any($event.target).value)" data-testid="metrics-range">
            <option value="7">Últimos 7 días</option>
            <option value="30" selected>Últimos 30 días</option>
            <option value="90">Últimos 90 días</option>
          </select>
        </label>
      </div>
      @if (data.error()) { <p class="error" role="alert">No se pudieron cargar las métricas.</p> }
      @if (data.value(); as m) {
        <div class="tiles">
          <div class="tile"><span>Atendidos</span><b data-testid="metric-attended">{{ m.summary.attended }}</b>
            <small>{{ m.summary.appointmentsAttended }} citas · {{ m.summary.queueAttended }} de fila</small></div>
          <div class="tile"><span>Espera en fila</span><b>{{ min(m.summary.avgQueueWaitMinutes) }}</b><small>de la llegada al inicio</small></div>
          <div class="tile"><span>Retraso de citas</span><b>{{ min(m.summary.avgAppointmentDelayMinutes) }}</b><small>de la hora reservada al inicio</small></div>
          <div class="tile"><span>Duración real</span><b>{{ min(m.summary.avgServiceMinutes) }}</b><small>planeada {{ min(m.summary.avgPlannedMinutes) }}</small></div>
          <div class="tile"><span>No se presentaron</span><b>{{ m.summary.noShows }}</b><small>{{ pct(m.summary.noShowPercent) }} · {{ m.summary.cancelled }} cancelados</small></div>
          <div class="tile"><span>Recibidos con código</span><b>{{ pct(m.summary.withCodePercent) }}</b><small>del total atendido</small></div>
        </div>

        @if (maxDay() > 0) {
          <div class="days" role="img" [attr.aria-label]="'Atendidos por día: ' + daysLabel(m)">
            @for (d of series(); track d.date) {
              <span class="bar" [style.height.%]="100 * d.attended / maxDay()" [title]="d.date + ': ' + d.attended + ' atendidos'"></span>
            }
          </div>
        }

        @if (m.byService.length) {
          <table>
            <caption>Por servicio</caption>
            <thead><tr><th scope="col">Servicio</th><th scope="col">Atendidos</th><th scope="col">Duración real</th><th scope="col">Planeada</th></tr></thead>
            <tbody>
              @for (s of m.byService; track s.name) {
                <tr><td>{{ s.name }}</td><td>{{ s.attended }}</td><td>{{ min(s.avgServiceMinutes) }}</td><td>{{ min(s.plannedMinutes) }}</td></tr>
              }
            </tbody>
          </table>
        }
        @if (m.byProfessional.length) {
          <table>
            <caption>Por profesional</caption>
            <thead><tr><th scope="col">Profesional</th><th scope="col">Atendidos</th><th scope="col">No se presentaron</th><th scope="col">Duración real</th><th scope="col">Con código</th></tr></thead>
            <tbody>
              @for (p of m.byProfessional; track p.professionalUserId) {
                <tr><td>{{ p.name }}</td><td>{{ p.attended }}</td><td>{{ p.noShows }}</td><td>{{ min(p.avgServiceMinutes) }}</td><td>{{ pct(p.withCodePercent) }}</td></tr>
              }
            </tbody>
          </table>
        }
        @if (!m.summary.attended && !m.summary.noShows) { <p class="muted">Aún no hay servicios cerrados en este periodo.</p> }
        <p class="muted small">{{ m.notice }}</p>
      }
    </section>
  `,
  styles: `
    .metrics { margin: 1rem 0 1.5rem; }
    .head { display: flex; justify-content: space-between; align-items: end; gap: 1rem; flex-wrap: wrap; }
    h3 { margin: 0; }
    label { display: grid; gap: .25rem; font-weight: 600; }
    select { font: inherit; padding: .4rem .6rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr)); gap: .6rem; margin: .8rem 0; }
    .tile { border: 1px solid var(--sm-line); border-radius: 1rem; padding: .7rem .85rem; background: var(--sm-paper); display: grid; gap: .1rem; }
    .tile span { color: var(--sm-muted); font-size: .85rem; } .tile b { font-size: 1.5rem; } .tile small { color: var(--sm-muted); }
    .days { display: flex; align-items: end; gap: 3px; height: 4rem; padding: .3rem 0; border-bottom: 1px solid var(--sm-line); }
    .bar { flex: 1; max-width: 1.4rem; min-height: 2px; background: var(--sm-accent); border-radius: 3px 3px 0 0; }
    table { width: 100%; border-collapse: collapse; margin: .8rem 0; }
    caption { text-align: left; font-weight: 700; padding: .3rem 0; }
    th, td { text-align: left; padding: .35rem .5rem; border-bottom: 1px solid var(--sm-line); }
    .muted { color: var(--sm-muted); } .small { font-size: .82rem; } .error { color: var(--sm-danger); }
  `,
})
export class ServiceMetricsPanel {
  private readonly api = inject(AttendanceApi);
  /** Sede a medir; vacío = mis métricas como profesional. */
  readonly branchId = input<string | null>(null);
  readonly title = input('Métricas de atención');
  protected readonly days = signal(30);

  protected readonly data = rxResource({
    params: () => ({ branch: this.branchId(), days: this.days(), mine: this.branchId() === null }),
    stream: ({ params }) => {
      const to = new Date();
      const from = new Date(to.getTime() - (params.days - 1) * 86400000);
      const iso = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
      if (params.mine) return this.api.myMetrics(iso(from), iso(to));
      return params.branch ? this.api.branchMetrics(params.branch, iso(from), iso(to)) : of(undefined);
    },
  });

  protected readonly maxDay = computed(() => Math.max(0, ...(this.data.value()?.byDay ?? []).map((d) => d.attended)));
  /** Todos los días del periodo (los que no tuvieron servicios van en cero). */
  protected readonly series = computed(() => {
    const m = this.data.value();
    if (!m) return [];
    const byDate = new Map(m.byDay.map((d) => [d.date, d.attended]));
    const out: { date: string; attended: number }[] = [];
    for (let d = new Date(m.from + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= m.to; d = new Date(d.getTime() + 86400000)) {
      const k = d.toISOString().slice(0, 10);
      out.push({ date: k, attended: byDate.get(k) ?? 0 });
    }
    return out;
  });

  protected min(v: number | null): string {
    return v === null ? '—' : `${v} min`;
  }

  protected pct(v: number | null): string {
    return v === null ? '—' : `${v} %`;
  }

  protected daysLabel(m: ServiceMetrics): string {
    return m.byDay.map((d) => `${d.date} ${d.attended}`).join(', ');
  }
}
