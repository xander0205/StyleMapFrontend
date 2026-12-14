import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { BranchView, problemMessage } from '../../core/api/api.models';

interface BookingPolicy {
  minNoticeMinutes: number;
  cancellationCutoffMinutes: number;
  holdMinutes: number;
  noShowToleranceMinutes: number;
  professionalCanMarkNoShow: boolean;
}

/** Las únicas opciones de anticipación mínima (decisión 2026-12-13). El backend valida lo mismo. */
export const NOTICE_OPTIONS = [15, 30, 45, 60] as const;

/**
 * Política de reserva: anticipación mínima para reservar. El calendario de los clientes solo muestra horas que la
 * cumplen. Con `branches` es la de cada sede (negocio); sin ellas, la del espacio independiente del profesional.
 */
@Component({
  selector: 'app-booking-notice',
  template: `
    <section class="notice" aria-labelledby="notice-title">
      <h3 id="notice-title">Anticipación mínima para reservar</h3>
      <p class="muted">Los clientes solo ven horas que empiezan al menos este tiempo después de ahora.</p>
      @if (branches(); as list) {
        <label>Sede
          <select (change)="branchId.set($any($event.target).value)" [value]="branchId() ?? ''">
            <option value="" disabled>Elige una sede</option>
            @for (b of list; track b.id) { <option [value]="b.id">{{ b.name }}</option> }
          </select>
        </label>
      }
      @if (policy(); as p) {
        <div class="opts" role="radiogroup" aria-label="Anticipación mínima">
          @for (m of options; track m) {
            <label class="opt" [class.on]="p.minNoticeMinutes === m">
              <input type="radio" name="notice" [checked]="p.minNoticeMinutes === m" [disabled]="busy()" (change)="save(m)" data-testid="notice-option" />
              {{ m }} min
            </label>
          }
        </div>
        @if (!isOption()) { <p class="muted">Hoy está en {{ p.minNoticeMinutes }} min; elige una de las opciones.</p> }
      }
      @if (message()) { <p class="info" role="status">{{ message() }}</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </section>
  `,
  styles: `
    .notice { margin: 0 0 1.5rem; } .muted { color: var(--sm-muted); }
    label { display: grid; gap: .25rem; font-weight: 600; max-width: 20rem; }
    select { font: inherit; padding: .5rem .6rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    .opts { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .6rem; }
    .opt { display: inline-flex; align-items: center; gap: .4rem; font-weight: 600; border: 1px solid var(--sm-line-strong); border-radius: 999px; padding: .4rem .9rem; cursor: pointer; }
    .opt.on { background: var(--sm-ink); color: #fff; border-color: var(--sm-ink); }
    .opt input { margin: 0; }
    .info { color: var(--sm-success); } .error { color: var(--sm-danger); }
  `,
})
export class BookingNotice {
  private readonly http = inject(HttpClient);
  readonly branches = input<BranchView[] | null>(null);
  protected readonly options = NOTICE_OPTIONS;
  protected readonly branchId = signal<string | null>(null);
  protected readonly policy = signal<BookingPolicy | null>(null);
  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly isOption = computed(() => (NOTICE_OPTIONS as readonly number[]).includes(this.policy()?.minNoticeMinutes ?? -1));

  constructor() {
    effect(() => {
      const list = this.branches();
      if (list?.length && !this.branchId()) this.branchId.set(list[0]!.id);
    });
    effect(() => {
      const url = this.url();
      this.policy.set(null);
      this.message.set(null);
      if (url) firstValueFrom(this.http.get<BookingPolicy>(url)).then((p) => this.policy.set(p), (e) => this.error.set(problemMessage(e)));
    });
  }

  private url(): string | null {
    if (this.branches() === null) return '/api/v1/me/independent-workspace/booking-policy';
    const id = this.branchId();
    return id ? `/api/v1/branches/${encodeURIComponent(id)}/booking-policy` : null;
  }

  async save(minutes: number): Promise<void> {
    const p = this.policy();
    const url = this.url();
    if (!p || !url) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.policy.set(await firstValueFrom(this.http.put<BookingPolicy>(url, { ...p, minNoticeMinutes: minutes })));
      this.message.set(`Listo: se puede reservar desde ${minutes} minutos después de la hora actual.`);
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
