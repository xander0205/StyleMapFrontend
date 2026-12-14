import { Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { BillingApi } from './billing-api';
import { money, PAYMENT_STATUS_LABEL, problemMessage } from '../../core/api/api.models';

/**
 * "Banco" de la pasarela SIMULADA (solo entorno local): hace las veces de la página del banco en PSE.
 * Con un proveedor real el usuario va a la página de su banco y la confirmación llega por webhook.
 */
@Component({
  selector: 'app-simulated-bank',
  imports: [],
  template: `
    <section class="bank">
      <p class="sim">Simulación local · no es un banco real y no se mueve dinero</p>
      @if (payment.value(); as p) {
        <h1>{{ p.pseBankName ?? 'Banco' }}</h1>
        <p>Pago PSE a StyleMap</p>
        <dl>
          <dt>Concepto</dt><dd>{{ p.description }}</dd>
          <dt>Valor</dt><dd><strong>{{ money(p.amount, p.currency) }}</strong></dd>
          <dt>Referencia</dt><dd>{{ p.providerRef }}</dd>
          <dt>Estado</dt><dd data-testid="bank-status">{{ label[p.status] ?? p.status }}</dd>
        </dl>
        @if (p.status === 'PENDING') {
          <div class="actions">
            <button type="button" (click)="decide(true)" [disabled]="busy()">Autorizar pago</button>
            <button type="button" class="secondary" (click)="decide(false)" [disabled]="busy()">Rechazar</button>
          </div>
        } @else {
          <p role="status">
            @switch (p.status) {
              @case ('APPROVED') { Pago aprobado. Ya quedó aplicado en StyleMap. }
              @case ('DECLINED') { El pago fue rechazado. No se cobró nada; puedes intentarlo de nuevo. }
              @case ('EXPIRED') { El pago venció sin completarse. Puedes intentarlo de nuevo. }
              @default { Estado: {{ label[p.status] ?? p.status }}. }
            }
          </p>
          <a [href]="volver()" (click)="$event.preventDefault(); back()" class="back">Volver a StyleMap</a>
        }
      } @else if (payment.error()) {
        <p role="alert" class="error">No encontramos ese pago.</p>
      }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
    </section>
  `,
  styles: `
    .bank { max-width: 28rem; margin: 1rem auto; border: 1px solid var(--sm-line); border-radius: 1.25rem; box-shadow: var(--sm-shadow); background: var(--sm-paper); padding: 1rem 1.2rem; }
    .sim { background: var(--sm-gold-soft); color: #6b4b00; padding: .3rem .6rem; border-radius: 999px; font-size: .9rem; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: .3rem .8rem; }
    dt { font-weight: 600; } dd { margin: 0; }
    .actions { display: flex; gap: .5rem; }
    button { font: inherit; font-weight: 600; padding: .5rem .9rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    button.secondary { background: #fff; color: var(--sm-ink); border: 1px solid var(--sm-line-strong); }
    .error { color: var(--sm-danger); }
  `,
})
export class SimulatedBank {
  readonly paymentId = input.required<string>();
  readonly volverParam = input<string | undefined>(undefined, { alias: 'volver' });
  private readonly api = inject(BillingApi);
  private readonly router = inject(Router);
  protected readonly money = money;
  protected readonly label = PAYMENT_STATUS_LABEL;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly payment = rxResource({ params: () => this.paymentId(), stream: ({ params }) => this.api.payment(params) });

  /** Solo rutas internas: evita redirecciones abiertas. */
  protected volver(): string {
    const v = this.volverParam();
    return v && v.startsWith('/') && !v.startsWith('//') ? v : '/';
  }

  /** volver puede traer query (?s=ajustes): navigateByUrl la respeta, routerLink la escaparía. */
  protected back(): void {
    void this.router.navigateByUrl(this.volver());
  }

  async decide(approve: boolean): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      this.payment.set(await firstValueFrom(this.api.simulatedBank(this.paymentId(), approve)));
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
