import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import { ScheduleApi } from '../business/schedule-api';
import { AgendaCalendar } from './agenda-calendar';
import {
  addDays,
  mondayOf,
  problemMessage,
  SERVICE_MODE_LABEL,
  ScheduleItem,
  ServiceMode,
  WEEKDAYS,
} from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/**
 * Vista consolidada PRIVADA del profesional: todos sus contextos juntos, con advertencias de cruce que no
 * bloquean nada. Ningún negocio puede ver esta vista.
 */
@Component({
  selector: 'app-my-agenda',
  imports: [Pager, ReactiveFormsModule, AgendaCalendar],
  template: `
    <section aria-labelledby="mi-agenda-title">
      <h2 id="mi-agenda-title">Mi agenda</h2>
      <p class="muted">Una pestaña por cada negocio donde trabajas y otra para tu espacio independiente. Solo tú ves esta vista.</p>
      <app-agenda-calendar #cal />

      <h3>Disponibilidad de mi espacio independiente</h3>
      @if (independentMissing()) {
        <p>Aún no tienes espacio independiente.</p>
      } @else {
        @if (myRules().length) {
          <ul class="entries">
            @for (r of pageOf(myRules(), rulePage()); track r.id) {
              <li>
                {{ weekdays[r.weekday ?? 0] }} {{ r.startTime?.substring(0, 5) }}–{{ r.endTime?.substring(0, 5) }}
                · <span data-testid="rule-mode">{{ r.serviceMode === 'AT_HOME' ? 'A domicilio' : r.serviceMode === 'AT_PLACE' ? 'En mi lugar' : 'A domicilio o en mi lugar' }}</span>
                <button type="button" class="secondary" (click)="remove(r)" [disabled]="busy()">Quitar</button>
              </li>
            }
          </ul>
<app-pager [total]="(myRules()).length" [(page)]="rulePage" label="Páginas de disponibilidad" />
        }
        <form [formGroup]="form" (ngSubmit)="publish()" class="fields" novalidate>
          <label>Día
            <select formControlName="weekday">
              @for (d of [1, 2, 3, 4, 5, 6, 7]; track d) { <option [value]="d">{{ weekdays[d] }}</option> }
            </select>
          </label>
          <label>Desde <input type="time" formControlName="startTime" required /></label>
          <label>Hasta <input type="time" formControlName="endTime" required /></label>
          <label>Atiendo
            <select formControlName="serviceMode">
              <option value="">A domicilio o en mi lugar</option>
              <option value="AT_HOME">Solo a domicilio</option>
              <option value="AT_PLACE">Solo en mi lugar</option>
            </select>
          </label>
          <div class="actions"><button type="submit" [disabled]="form.invalid || busy()">Publicar disponibilidad</button></div>
        </form>
        <p class="muted">Lo que publiques aquí no bloquea ni se comparte con los negocios donde trabajas. Eso sí: a un cliente nunca se le ofrece una hora en la que ya tienes una cita o un turno en otra de tus agendas.</p>
      }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </section>
  `,
  styles: `
    .week, .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: end; margin: .5rem 0; }
    label { display: grid; gap: .2rem; font-weight: 600; }
    input, select { font: inherit; padding: .4rem .5rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    button { font: inherit; font-weight: 600; padding: .4rem .75rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    button.secondary { background: #fff; color: var(--sm-ink); border: 1px solid var(--sm-line-strong); }
    .entries { list-style: none; padding: 0; margin: 0 0 .5rem; } .entries li { padding: .25rem 0; }
    .time { font-variant-numeric: tabular-nums; font-weight: 600; }
    .warn { background: var(--sm-gold-soft); border: 1px solid #e7c873; border-radius: var(--sm-radius); padding: .5rem .8rem; }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
  `,
})
export class MyAgenda {
  protected readonly rulePage = signal(0);
  protected readonly pageOf = pageOf;
  private readonly api = inject(ScheduleApi);
  protected readonly weekdays = WEEKDAYS;
  protected readonly modeLabel = SERVICE_MODE_LABEL;
  protected readonly addDays = addDays;
  protected readonly week = signal(mondayOf(new Date()));
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly calendar = viewChild<AgendaCalendar>('cal');
  /** 409 INDEPENDENT_WORKSPACE_REQUIRED = no tiene espacio independiente. */
  protected readonly independent = rxResource({
    params: () => this.week(),
    stream: ({ params }) =>
      this.api.independentSchedule(params, addDays(params, 6)).pipe(
        catchError((e: unknown) => (e instanceof HttpErrorResponse && e.status === 409 ? of(null) : throwError(() => e))),
      ),
  });
  protected readonly independentMissing = computed(() => !this.independent.isLoading() && this.independent.value() === null);
  protected readonly myRules = computed(() =>
    (this.independent.value()?.items ?? []).filter((i) => i.kind === 'AVAILABILITY_RULE'),
  );

  protected readonly form = inject(FormBuilder).nonNullable.group({
    weekday: [6],
    startTime: ['14:00', Validators.required],
    endTime: ['18:00', Validators.required],
    serviceMode: [''],
  });

  async publish(): Promise<void> {
    const v = this.form.getRawValue();
    await this.run(() =>
      firstValueFrom(
        this.api.createInIndependent('AVAILABILITY_RULE', {
          weekday: Number(v.weekday),
          startTime: v.startTime,
          endTime: v.endTime,
          serviceMode: (v.serviceMode || null) as ServiceMode | null,
        }),
      ),
    );
  }

  async remove(r: ScheduleItem): Promise<void> {
    await this.run(() => firstValueFrom(this.api.deleteInIndependent(r.kind, r.id)));
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
      this.calendar()?.reload();
      this.independent.reload();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
