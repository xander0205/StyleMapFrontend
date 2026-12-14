import { Component, computed, effect, inject, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { BillingApi } from './billing-api';
import { PayWith } from '../../core/api/api.models';

/**
 * Datos para pagar la suscripción con PSE: banco, tipo de persona y documento; el pago se termina en la página del
 * banco. Es el único medio de pago (ADR-0024). Emite null mientras los datos estén incompletos.
 */
@Component({
  selector: 'app-payment-method',
  template: `
    <fieldset class="pay">
      <legend>Paga con PSE (débito desde tu banco)</legend>
        <div class="grid">
          <label>Banco
            <select (change)="bank.set($any($event.target).value)" data-testid="pse-bank">
              <option value="">Elige tu banco</option>
              @for (b of banks.value() ?? []; track b.code) { <option [value]="b.code">{{ b.name }}</option> }
            </select>
          </label>
          <label>Tipo de persona
            <select (change)="person.set($any($event.target).value)">
              <option value="NATURAL">Natural</option>
              <option value="JURIDICA">Jurídica</option>
            </select>
          </label>
          <label>Documento
            <select (change)="docType.set($any($event.target).value)">
              <option value="CC">Cédula de ciudadanía</option>
              <option value="CE">Cédula de extranjería</option>
              <option value="NIT">NIT</option>
              <option value="PP">Pasaporte</option>
              <option value="TI">Tarjeta de identidad</option>
            </select>
          </label>
          <label>Número <input type="text" inputmode="numeric" maxlength="15" autocomplete="off"
            (input)="docNumber.set($any($event.target).value.trim())" data-testid="pse-doc" /></label>
        </div>
        <p class="muted">Te llevamos a tu banco para autorizar el pago. Tu documento se envía a la pasarela y StyleMap no lo guarda.
          En este entorno el banco es simulado y no se mueve dinero.</p>
    </fieldset>
  `,
  styles: `
    .pay { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .5rem .8rem; margin: .5rem 0; }
    .grid { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .4rem; }
    .grid label { display: grid; gap: .2rem; }
    label.inline { margin-right: 1rem; }
  `,
})
export class PaymentMethod {
  private readonly api = inject(BillingApi);
  readonly changed = output<PayWith | null>();
  protected readonly banks = rxResource({ stream: () => this.api.banks() });
  protected readonly bank = signal('');
  protected readonly person = signal<'NATURAL' | 'JURIDICA'>('NATURAL');
  protected readonly docType = signal('CC');
  protected readonly docNumber = signal('');

  readonly value = computed<PayWith | null>(() => {
    if (!this.bank() || !/^[0-9A-Za-z]{5,15}$/.test(this.docNumber())) return null;
    return { method: 'PSE', pse: { bankCode: this.bank(), personType: this.person(), documentType: this.docType(),
      documentNumber: this.docNumber() } };
  });

  constructor() {
    effect(() => this.changed.emit(this.value()));
  }
}
