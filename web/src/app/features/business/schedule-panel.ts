import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { BusinessApi } from './business-api';
import { ScheduleApi } from './schedule-api';
import { Pager, pageOf } from '../../shared/pager';
import {
  addDays,
  BranchView,
  localDate,
  localHm,
  mondayOf,
  problemMessage,
  SCHEDULE_LABEL,
  ScheduleItem,
  ScheduleKind,
  WEEKDAYS,
} from '../../core/api/api.models';

/**
 * Agenda de UNA sede (su contexto). Jornada y disponibilidad publicada son cosas distintas: solo la
 * disponibilidad dentro de la jornada se ofrece a clientes. Nada de otros negocios aparece aquí.
 */
@Component({
  selector: 'app-schedule-panel',
  imports: [ReactiveFormsModule, Pager],
  template: `
    <section aria-labelledby="agenda-title">
      <h2 id="agenda-title">Jornadas, bloqueos y cierres</h2>
      <div class="row">
        @if (branch() === null) {
        <label class="inline">Sede
          <select (change)="branchId.set($any($event.target).value)">
            <option value="">Elige una sede</option>
            @for (b of branches(); track b.id) { <option [value]="b.id">{{ b.name }}</option> }
          </select>
        </label>
        }
        @if (branchId()) {
          <div class="week" role="group" aria-label="Semana">
            <button type="button" class="secondary" (click)="week.set(addDays(week(), -7))">← Semana anterior</button>
            <span>Semana del {{ week() }}</span>
            <button type="button" class="secondary" (click)="week.set(addDays(week(), 7))">Semana siguiente →</button>
          </div>
        }
      </div>

      @if (branchId()) {
        <p class="muted">Una jornada no se publica sola: los clientes ven solo la disponibilidad publicada dentro de la jornada.</p>
        <h3>Jornadas y disponibilidad (semanal)</h3>
        @if (recurring().length) {
          <table>
            <thead><tr><th>Tipo</th><th>Profesional</th><th>Día</th><th>Horario</th><th></th></tr></thead>
            <tbody>
              @for (i of pageOf(recurring(), recPage()); track i.id) {
                <tr>
                  <td>{{ label(i.kind) }}</td><td>{{ i.professionalName }}</td><td>{{ weekdays[i.weekday ?? 0] }}</td>
                  <td>{{ i.startTime?.substring(0, 5) }}–{{ i.endTime?.substring(0, 5) }}</td>
                  <td><button type="button" class="secondary" (click)="remove(i)" [disabled]="busy()">Quitar</button></td>
                </tr>
              }
            </tbody>
          </table>
          <app-pager [total]="recurring().length" [(page)]="recPage" label="Páginas de jornadas" />
        } @else { <p>Sin jornadas ni disponibilidad.</p> }

        <h4>Agregar jornada o disponibilidad</h4>
        <form [formGroup]="recForm" (ngSubmit)="addRecurring()" class="fields" novalidate>
          <label>Tipo
            <select formControlName="kind">
              <option value="WORK_SHIFT">Jornada</option>
              <option value="AVAILABILITY_RULE">Disponibilidad publicada</option>
            </select>
          </label>
          <label>Profesional
            <select formControlName="professionalUserId" required>
              <option value="">—</option>
              @for (p of professionals(); track p.professionalUserId) { <option [value]="p.professionalUserId">{{ p.displayName }}</option> }
            </select>
          </label>
          <label>Día
            <select formControlName="weekday">
              @for (d of [1, 2, 3, 4, 5, 6, 7]; track d) { <option [value]="d">{{ weekdays[d] }}</option> }
            </select>
          </label>
          <label>Desde <input type="time" formControlName="startTime" required /></label>
          <label>Hasta <input type="time" formControlName="endTime" required /></label>
          <div class="actions"><button type="submit" [disabled]="recForm.invalid || busy()">Agregar</button></div>
        </form>

        <h3>Bloqueos, ausencias y cierres de la semana</h3>
        @if (intervals().length) {
          <table>
            <thead><tr><th>Tipo</th><th>Profesional</th><th>Fecha</th><th>Horario</th><th>Motivo</th><th></th></tr></thead>
            <tbody>
              @for (i of pageOf(intervals(), intPage()); track i.id) {
                <tr>
                  <td>{{ label(i.kind) }}</td><td>{{ i.professionalName ?? 'Toda la sede' }}</td>
                  <td>{{ localDate(i.startsAt!) }}</td><td>{{ localHm(i.startsAt!) }}–{{ localHm(i.endsAt!) }}</td>
                  <td>{{ i.reason ?? '' }}</td>
                  <td><button type="button" class="secondary" (click)="remove(i)" [disabled]="busy()">Quitar</button></td>
                </tr>
              }
            </tbody>
          </table>
          <app-pager [total]="intervals().length" [(page)]="intPage" label="Páginas de bloqueos y ausencias" />
        } @else { <p>Sin bloqueos, ausencias ni cierres esta semana.</p> }

        <h4>Agregar bloqueo, ausencia o cierre</h4>
        <form [formGroup]="intForm" (ngSubmit)="addInterval()" class="fields" novalidate>
          <label>Tipo
            <select formControlName="kind">
              <option value="BLOCK">Bloqueo</option>
              <option value="TIME_OFF">Ausencia</option>
              <option value="CLOSURE">Cierre de sede</option>
            </select>
          </label>
          @if (intForm.controls.kind.value !== 'CLOSURE') {
            <label>Profesional
              <select formControlName="professionalUserId">
                <option value="">—</option>
                @for (p of professionals(); track p.professionalUserId) { <option [value]="p.professionalUserId">{{ p.displayName }}</option> }
              </select>
            </label>
          }
          <label>Fecha <input type="date" formControlName="date" required /></label>
          <label>Desde <input type="time" formControlName="startTime" required /></label>
          <label>Hasta <input type="time" formControlName="endTime" required /></label>
          <label>Motivo <input formControlName="reason" maxlength="200" /></label>
          <div class="actions"><button type="submit" [disabled]="intForm.invalid || busy()">Agregar</button></div>
        </form>
      }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </section>
  `,
  styles: `
    .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: end; margin: .75rem 0; }
    .week { display: flex; gap: .5rem; align-items: center; }
    label { display: grid; gap: .2rem; font-weight: 600; } label.inline { display: inline-grid; }
    input, select { font: inherit; padding: .4rem .5rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    button { font: inherit; font-weight: 600; padding: .45rem .8rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    button.secondary { background: #fff; color: var(--sm-ink); border: 1px solid var(--sm-line-strong); }
    table { border-collapse: collapse; width: 100%; } th, td { text-align: left; padding: .35rem .5rem; border-bottom: 1px solid var(--sm-line); }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
  `,
})
export class SchedulePanel {
  readonly businessId = input.required<string>();
  readonly branches = input<BranchView[]>([]);
  /** Avisa al calendario de la sede que algo cambió. */
  readonly changed = output<void>();
  private readonly api = inject(ScheduleApi);
  private readonly business = inject(BusinessApi);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly weekdays = WEEKDAYS;
  protected readonly addDays = addDays;
  protected readonly localHm = localHm;
  protected readonly localDate = localDate;
  /** Sede elegida arriba en «Agenda y fila»: si llega, este panel no muestra su propio selector. */
  readonly branch = input<string | null>(null);
  protected readonly branchId = linkedSignal(() => this.branch() ?? '');
  protected readonly week = signal(mondayOf(new Date()));
  protected readonly recPage = signal(0);
  protected readonly intPage = signal(0);
  protected readonly pageOf = pageOf;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly schedule = rxResource({
    params: () => ({ branch: this.branchId(), week: this.week() }),
    stream: ({ params }) =>
      params.branch ? this.api.branchSchedule(params.branch, params.week, addDays(params.week, 6)) : of(null),
  });
  private readonly team = rxResource({ params: () => this.businessId(), stream: ({ params }) => this.business.professionals(params) });

  /** Solo profesionales activos y asignados a la sede elegida. */
  protected readonly professionals = computed(() =>
    (this.team.value() ?? []).filter((p) => p.status === 'ACTIVE' && p.branchIds.includes(this.branchId())),
  );
  protected readonly recurring = computed(() => (this.schedule.value()?.items ?? []).filter((i) => i.weekday !== null));
  protected readonly intervals = computed(() => (this.schedule.value()?.items ?? []).filter((i) => i.startsAt !== null));

  protected readonly recForm = this.fb.group({
    kind: ['WORK_SHIFT' as ScheduleKind],
    professionalUserId: ['', Validators.required],
    weekday: [1],
    startTime: ['08:00', Validators.required],
    endTime: ['17:00', Validators.required],
  });
  protected readonly intForm = this.fb.group({
    kind: ['BLOCK' as ScheduleKind],
    professionalUserId: [''],
    date: [this.week(), Validators.required],
    startTime: ['12:00', Validators.required],
    endTime: ['13:00', Validators.required],
    reason: [''],
  });

  label(kind: ScheduleKind): string {
    return SCHEDULE_LABEL[kind];
  }

  async addRecurring(): Promise<void> {
    const v = this.recForm.getRawValue();
    await this.run(() =>
      firstValueFrom(
        this.api.createInBranch(this.branchId(), v.kind, {
          professionalUserId: v.professionalUserId,
          weekday: Number(v.weekday),
          startTime: v.startTime,
          endTime: v.endTime,
        }),
      ),
    );
  }

  async addInterval(): Promise<void> {
    const v = this.intForm.getRawValue();
    await this.run(() =>
      firstValueFrom(
        this.api.createInBranch(this.branchId(), v.kind, {
          professionalUserId: v.kind === 'CLOSURE' ? null : v.professionalUserId || null,
          startsAt: `${v.date}T${v.startTime}`,
          endsAt: `${v.date}T${v.endTime}`,
          reason: v.reason || null,
        }),
      ),
    );
  }

  async remove(item: ScheduleItem): Promise<void> {
    await this.run(() => firstValueFrom(this.api.deleteInBranch(this.branchId(), item.kind, item.id)));
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
      this.schedule.reload();
      this.changed.emit();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
