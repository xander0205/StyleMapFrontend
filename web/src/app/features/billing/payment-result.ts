import { Component, inject, input, OnDestroy, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { BillingApi, PAY_RETURN_KEY } from './billing-api';
import { Session } from '../../core/auth/session';
import { money, Payment, PAYMENT_STATUS_LABEL, problemMessage } from '../../core/api/api.models';

/**
 * Página a la que vuelve el pagador desde el banco (Wompi agrega ?id=<transacción>). La confirmación real llega por
 * el webhook firmado; aquí además se le pide al backend que consulte a la pasarela (respaldo) mientras siga en proceso.
 * Si no hay sesión en este navegador (p. ej. pagó desde la app), se indica cómo ver el resultado.
 */
@Component({
  selector: 'app-payment-result',
  imports: [RouterLink],
  template: `
    <section class="result" aria-live="polite">
      <h1>Resultado del pago</h1>
      @if (!session.isAuthenticated()) {
        <p>Si pagaste desde la <strong>app de StyleMap</strong>, vuelve a la app: allí verás el resultado en unos segundos.</p>
        <p>Si pagaste en la web, <a routerLink="/ingresar" [queryParams]="{ volver: '/pagos/resultado/' + paymentId() }">ingresa</a>
          para ver el estado de tu pago.</p>
      } @else if (payment(); as p) {
        <dl>
          <dt>Concepto</dt><dd>{{ p.description }}</dd>
          <dt>Valor</dt><dd><strong>{{ money(p.amount, p.currency) }}</strong></dd>
          @if (p.pseBankName) { <dt>Banco</dt><dd>{{ p.pseBankName }}</dd> }
          <dt>Estado</dt><dd data-testid="payment-status">{{ label[p.status] ?? p.status }}</dd>
        </dl>
        <p role="status">
          @switch (p.status) {
            @case ('APPROVED') { ¡Pago aprobado! Tu plan ya quedó activo. }
            @case ('DECLINED') { El pago fue rechazado ({{ p.failureReason ?? 'sin detalle' }}). No se cobró nada; puedes intentarlo de nuevo. }
            @case ('EXPIRED') { El pago venció sin completarse. Si el banco lo aprobó después, lo verás aplicado en unos minutos. }
            @case ('PENDING') { El banco aún está procesando el pago. Esta página se actualiza sola; también te avisaremos cuando termine. }
            @default { Estado: {{ label[p.status] ?? p.status }}. }
          }
        </p>
        @if (p.status === 'PENDING' && !polling()) {
          <button type="button" (click)="refresh()">Consultar de nuevo</button>
        }
      } @else if (!error()) {
        <p>Consultando el estado de tu pago…</p>
      }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      <p><a [href]="volver()" (click)="$event.preventDefault(); back()">Volver a StyleMap</a></p>
    </section>
  `,
  styles: `
    .result { max-width: 30rem; margin: 1rem auto; border: 1px solid var(--sm-line); border-radius: 1.25rem; box-shadow: var(--sm-shadow); background: var(--sm-paper); padding: 1rem 1.2rem; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: .3rem .8rem; }
    dt { font-weight: 600; } dd { margin: 0; }
    button { font: inherit; font-weight: 600; padding: .5rem .9rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    .error { color: var(--sm-danger); }
  `,
})
export class PaymentResult implements OnInit, OnDestroy {
  readonly paymentId = input.required<string>();
  protected readonly session = inject(Session);
  private readonly api = inject(BillingApi);
  private readonly router = inject(Router);
  protected readonly money = money;
  protected readonly label = PAYMENT_STATUS_LABEL;
  protected readonly payment = signal<Payment | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly polling = signal(false);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;

  ngOnInit(): void {
    if (this.session.isAuthenticated()) void this.refresh();
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  /** Consulta hasta 10 veces (cada 3 s) mientras el banco no termine. */
  async refresh(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.polling.set(true);
    this.error.set(null);
    try {
      const p = await firstValueFrom(this.api.check(this.paymentId()));
      this.payment.set(p);
      if (p.status === 'PENDING' && ++this.attempts < 10) {
        this.timer = setTimeout(() => void this.refresh(), 3000);
        return;
      }
    } catch (e) {
      this.error.set(problemMessage(e, 'No encontramos ese pago.'));
    }
    this.polling.set(false);
  }

  protected volver(): string {
    let v: string | null = null;
    try {
      v = sessionStorage.getItem(PAY_RETURN_KEY);
    } catch {
      v = null;
    }
    return v && v.startsWith('/') && !v.startsWith('//') ? v : '/';
  }

  protected back(): void {
    const v = this.volver();
    try {
      sessionStorage.removeItem(PAY_RETURN_KEY);
    } catch {
      /* nada */
    }
    void this.router.navigateByUrl(v);
  }
}
