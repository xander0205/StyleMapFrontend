import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, of } from 'rxjs';
import { QueueApi } from '../queue/queue-api';
import { Session } from '../../core/auth/session';
import { ClientDialog } from '../../shared/client-dialog';
import { localHm, problemMessage, QueueTicket, TICKET_STATUS_LABEL } from '../../core/api/api.models';
import { Pager, pageOf } from '../../shared/pager';

/**
 * Fila de hoy de cada sede donde trabaja el profesional: ve los turnos que le corresponden (fijados a él o compartidos
 * para los que está habilitado) y llama al siguiente, empieza y termina. Solo ve SUS sedes.
 */
@Component({
  selector: 'app-branch-queue-work',
  imports: [Pager, ClientDialog],
  template: `
    @if (branches.value()?.length) {
      <section aria-labelledby="fila-sede-title">
        <h2 id="fila-sede-title">Fila de hoy en mis sedes</h2>
        <label>Sede
          <select (change)="branch.set($any($event.target).value)" data-testid="queue-branch">
            @for (b of branches.value()!; track b.branchId) {
              <option [value]="b.branchId" [selected]="b.branchId === current()">{{ b.businessName }} · {{ b.branchName }}</option>
            }
          </select>
        </label>
        @if (currentBranch()?.status && currentBranch()!.status !== 'OPEN') {
          <p class="muted">La fila de esta sede está {{ currentBranch()!.status === 'PAUSED' ? 'en pausa' : 'cerrada' }}.</p>
        }
        <button type="button" (click)="callNext()" [disabled]="busy() || !current()" data-testid="call-next-branch">Llamar al siguiente</button>
        <button type="button" class="secondary" (click)="client.openQueueList('Quién está en la fila · ' + (currentBranch()?.branchName ?? ''), work.value() ?? [])" data-testid="queue-people">Ver lista de la fila</button>
        <ul class="tickets">
          @for (t of pageOf(work.value() ?? [], tPage()); track t.id) {
            <li data-testid="work-ticket">#{{ t.number }} · <button type="button" class="who" (click)="client.openTicket(t.id, t)">{{ t.customerName }}</button> · {{ names(t) }} · {{ label[t.status] }}
              @if (t.status === 'WAITING' && t.etaFrom) { <span class="muted">(aprox. {{ localHm(t.etaFrom) }})</span> }
              @if (t.status === 'CALLED' && t.professionalUserId === me()) {
                <button type="button" class="secondary" (click)="act(t, 'start')" [disabled]="busy()" title="Úsalo solo si el cliente no tiene su código">Empezar sin código</button>
                <button type="button" class="secondary" (click)="act(t, 'no-show')" [disabled]="busy()">No llegó</button>
              }
              @if (t.status === 'IN_SERVICE' && t.professionalUserId === me()) {
                <button type="button" class="secondary" (click)="act(t, 'finish')" [disabled]="busy()">Terminar</button>
              }
            </li>
          } @empty { <li class="muted">No hay turnos para ti en esta sede ahora.</li> }
        </ul>
<app-pager [total]="(work.value() ?? []).length" [(page)]="tPage" label="Páginas de turnos" />
        @if (message()) { <p role="status">{{ message() }}</p> }
        @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
        <app-client-dialog #client />
      </section>
    }
  `,
  styles: `
    .who { font: inherit; font-weight: 600; color: var(--sm-primary); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 2px; box-shadow: none; }
    label { display: grid; gap: .2rem; font-weight: 600; max-width: 24rem; margin-bottom: .5rem; }
    select { font: inherit; padding: .4rem .5rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    button { font: inherit; font-weight: 600; padding: .45rem .8rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    button.secondary { background: #fff; color: var(--sm-ink); border: 1px solid var(--sm-line-strong); padding: .25rem .6rem; }
    .tickets { list-style: none; padding: 0; } .tickets li { padding: .3rem 0; border-bottom: 1px solid var(--sm-line); }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
  `,
})
export class BranchQueueWork {
  protected readonly tPage = signal(0);
  protected readonly pageOf = pageOf;
  private readonly api = inject(QueueApi);
  private readonly session = inject(Session);
  protected readonly label = TICKET_STATUS_LABEL;
  protected readonly localHm = localHm;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly branch = signal<string | null>(null);
  protected readonly me = computed(() => this.session.user()?.id ?? null);

  protected readonly branches = rxResource({ stream: () => this.api.myQueueBranches() });
  protected readonly current = computed(() => this.branch() ?? this.branches.value()?.[0]?.branchId ?? null);
  protected readonly currentBranch = computed(() => this.branches.value()?.find((b) => b.branchId === this.current()) ?? null);
  protected readonly work = rxResource({
    params: () => this.current(),
    stream: ({ params }) => (params ? this.api.myWork(params) : of([] as QueueTicket[])),
  });

  constructor() {
    const timer = setInterval(() => this.current() && this.work.reload(), 30000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected names(t: QueueTicket): string {
    return t.services.map((s) => s.name).join(' + ');
  }

  async callNext(): Promise<void> {
    const b = this.current();
    const me = this.me();
    if (!b || !me) return;
    await this.run(async () => {
      const t = await firstValueFrom(this.api.callNext(b, me));
      this.message.set(`Llamaste el turno #${t.number}.`);
    });
  }

  async act(t: QueueTicket, action: 'start' | 'finish' | 'no-show'): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.api.action(t.id, action));
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await action();
      this.work.reload();
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
