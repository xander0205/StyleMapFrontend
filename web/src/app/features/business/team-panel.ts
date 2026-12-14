import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { BusinessApi } from './business-api';
import { BranchView, problemMessage } from '../../core/api/api.models';
import { ProfessionalServices } from './professional-services';
import { Pager, pageOf } from '../../shared/pager';

/** Profesionales vinculados a ESTE negocio. Nunca muestra vínculos con otros negocios. */
@Component({
  selector: 'app-team-panel',
  imports: [Pager, ReactiveFormsModule, ProfessionalServices],
  template: `
    <section aria-labelledby="team-title">
      <h2 id="team-title">Profesionales</h2>
      @if (team.value()?.length) {
        <table>
          <thead><tr><th>Profesional</th><th>Estado</th><th>Especialidades</th><th>Sedes</th></tr></thead>
          <tbody>
            @for (p of pageOf(team.value() ?? [], teamPage()); track p.engagementId) {
              <tr>
                <td>{{ p.displayName }} @if (p.managedByThisBusiness) { <small class="tag">cuenta corporativa</small> }</td>
                <td>{{ p.status === 'ACTIVE' ? 'Activo' : 'Invitación pendiente' }}</td>
                <td>{{ specialtyNames(p.specialties) }}</td>
                <td>
                  {{ branchNames(p.branchIds) || '—' }}
                  @if (p.status === 'ACTIVE') {
                    <select [attr.aria-label]="'Asignar ' + p.displayName + ' a una sede'"
                            (change)="assign(p.engagementId, $any($event.target).value); $any($event.target).value = ''">
                      <option value="">Asignar a sede…</option>
                      @for (b of branches(); track b.id) {
                        @if (!p.branchIds.includes(b.id)) { <option [value]="b.id">{{ b.name }}</option> }
                      }
                    </select>
                    <button type="button" class="link" (click)="open.set(open() === p.engagementId ? null : p.engagementId)"
                      [attr.aria-expanded]="open() === p.engagementId">Servicios y precios</button>
                  }
                </td>
              </tr>
              @if (open() === p.engagementId) {
                <tr><td colspan="4"><app-professional-services [engagementId]="p.engagementId" [name]="p.displayName" /></td></tr>
              }
            }
          </tbody>
        </table>
<app-pager [total]="(team.value() ?? []).length" [(page)]="teamPage" label="Páginas del equipo" />
      } @else if (!team.isLoading()) {
        <p>Sin profesionales vinculados.</p>
      }
      <form [formGroup]="form" (ngSubmit)="invite()" class="fields" novalidate>
        <label>Invitar por correo <input type="email" formControlName="email" required /></label>
        <div class="actions"><button type="submit" [disabled]="form.invalid || busy()">Invitar</button></div>
      </form>
      @if (info()) { <p class="info" role="status">{{ info() }}</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </section>
  `,
  styles: `
    form.row { display: flex; gap: .5rem; align-items: end; margin: 1rem 0; flex-wrap: wrap; }
    label { display: grid; gap: .2rem; font-weight: 600; }
    input, select { font: inherit; padding: .4rem .5rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    button { font: inherit; font-weight: 600; padding: .5rem .8rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    table { border-collapse: collapse; width: 100%; } th, td { text-align: left; padding: .35rem .5rem; border-bottom: 1px solid var(--sm-line); }
    .error { color: var(--sm-danger); } .info { color: var(--sm-success); }
    button.link { background: none; color: var(--sm-accent); padding: .2rem .4rem; text-decoration: underline; font-weight: 600; }
    .tag { font-size: .75rem; background: var(--sm-surface-soft); border-radius: 999px; padding: 0 .3rem; }
  `,
})
export class TeamPanel {
  protected readonly teamPage = signal(0);
  protected readonly pageOf = pageOf;
  readonly businessId = input.required<string>();
  readonly branches = input<BranchView[]>([]);
  private readonly api = inject(BusinessApi);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  protected readonly open = signal<string | null>(null);
  protected readonly team = rxResource({ params: () => this.businessId(), stream: ({ params }) => this.api.professionals(params) });
  protected readonly form = inject(FormBuilder).nonNullable.group({ email: ['', [Validators.required, Validators.email]] });

  specialtyNames(list: { name: string }[]): string {
    return list.map((s) => s.name).join(', ') || '—';
  }

  branchNames(ids: string[]): string {
    return this.branches().filter((b) => ids.includes(b.id)).map((b) => b.name).join(', ');
  }

  async invite(): Promise<void> {
    await this.run(async () => {
      const res = await firstValueFrom(this.api.invite(this.businessId(), this.form.getRawValue().email));
      this.info.set(res.message);
      this.form.reset();
      this.team.reload();
    });
  }

  async assign(engagementId: string, branchId: string): Promise<void> {
    if (!branchId) return;
    await this.run(async () => {
      await firstValueFrom(this.api.assign(engagementId, branchId));
      this.team.reload();
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
