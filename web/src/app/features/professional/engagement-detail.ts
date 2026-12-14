import { Component, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ProfessionalApi } from './professional-api';
import { APPOINTMENT_STATUS_LABEL, localDate, localHm, WEEKDAY_NAME } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

function money(v: number, c: string): string {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: c || 'COP', maximumFractionDigits: 0 }).format(v);
}

/** Relación comercial y laboral del profesional con UN negocio. Vista privada del profesional. */
@Component({
  selector: 'app-engagement-detail',
  imports: [Pager],
  template: `
    @if (rel.isLoading()) { <p>Cargando relación…</p> }
    @if (rel.error()) { <p role="alert">No fue posible cargar la relación con este negocio.</p> }
    @if (rel.value(); as r) {
      <article class="rel" data-testid="engagement-detail">
        <h3>{{ r.businessName }}</h3>
        <p>
          Vínculo desde {{ r.respondedAt ? localDate(r.respondedAt) : localDate(r.invitedAt) }}
          @if (r.endedAt) { hasta {{ localDate(r.endedAt) }} }
          · Sedes: {{ r.branches.join(', ') || '—' }}
        </p>
        <div class="stats">
          <span><strong>{{ r.stats.completed }}</strong> atenciones completadas</span>
          <span><strong>{{ r.stats.upcoming }}</strong> próximas</span>
          <span><strong>{{ r.stats.noShows }}</strong> no-show</span>
          <span><strong>{{ r.stats.cancelled }}</strong> canceladas</span>
          <span>Valor atendido: <strong>{{ money(r.stats.completedValue, r.stats.currency) }}</strong></span>
        </div>
        <h4>Servicios que realizas aquí</h4>
        <ul>
          @for (s of r.services; track s.name) {
            <li>{{ s.name }} · {{ s.durationMinutes }} min · {{ money(s.price, s.currency) }}@if (s.ownPrice) { (precio propio) }</li>
          } @empty { <li>El negocio aún no te habilita servicios.</li> }
        </ul>
        <h4>Tus jornadas</h4>
        <ul>
          @for (s of r.shifts; track $index) { <li>{{ day[s.weekday] }} {{ s.from }}–{{ s.to }} · {{ s.branchName }}</li> }
          @empty { <li>Sin jornadas asignadas.</li> }
        </ul>
        <h4>Últimas citas</h4>
        <ul>
          @for (h of pageOf(r.recent, recPage()); track h.appointmentId) {
            <li>{{ localDate(h.startsAt) }} {{ localHm(h.startsAt) }} · {{ h.services }} · {{ h.customerFirstName }} · {{ status[h.status] }}</li>
          } @empty { <li>Aún no hay citas.</li> }
        </ul>
<app-pager [total]="(r.recent).length" [(page)]="recPage" label="Páginas de atenciones" />
        <p class="muted">{{ r.notice }}</p>
      </article>
    }
  `,
  styles: `
    .rel { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .8rem 1rem; margin: .5rem 0 1rem; }
    .stats { display: flex; flex-wrap: wrap; gap: .4rem 1.2rem; margin: .5rem 0; }
    h4 { margin: .8rem 0 .3rem; }
  `,
})
export class EngagementDetail {
  protected readonly recPage = signal(0);
  protected readonly pageOf = pageOf;
  readonly engagementId = input.required<string>();
  private readonly api = inject(ProfessionalApi);
  protected readonly rel = rxResource({ params: () => this.engagementId(), stream: ({ params }) => this.api.relationship(params) });
  protected readonly localDate = localDate;
  protected readonly localHm = localHm;
  protected readonly money = money;
  protected readonly day = WEEKDAY_NAME;
  protected readonly status = APPOINTMENT_STATUS_LABEL;
}
