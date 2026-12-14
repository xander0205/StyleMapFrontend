import { Component, computed, effect, inject, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { BillingApi } from './billing-api';
import { PayWith } from '../../core/api/api.models';

/**
 * Datos para pagar la suscripción con PSE: banco, tipo de persona, documento y celular; el pago se termina en la página
 * del banco. Es el único medio de pago (ADR-0024). Los bancos vienen de la pasarela configurada (simulada o Wompi).
 * Con Wompi la persona debe aceptar su reglamento y su autorización de datos antes de pagar.
 * Emite null mientras los datos estén incompletos.
 */
@Component({
  selector: 'app-payment-method',
  template: `
    <fieldset class="pay">
      <legend>Paga con PSE (débito desde tu banco)</legend>
        <div class="grid">
          <label>Banco
            <select (change)="bank.set($any($event.target).value)" data-testid="pse-bank">
              <option value="">{{ banks.isLoading() ? 'Cargando bancos…' : 'Elige tu banco' }}</option>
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
          <label>Celular{{ phoneRequired() ? '' : ' (opcional)' }} <input type="tel" inputmode="tel" maxlength="16" autocomplete="tel"
            placeholder="300 123 4567" (input)="phone.set($any($event.target).value.trim())" data-testid="pse-phone" /></label>
        </div>
        @if (banks.error()) { <p class="error" role="alert">No pudimos cargar la lista de bancos. Intenta de nuevo en unos minutos.</p> }
        @if (info.value()?.termsRequired) {
          <label class="terms">
            <input type="checkbox" (change)="terms.set($any($event.target).checked)" data-testid="pse-terms" />
            <span>Acepto el <a [href]="info.value()?.termsUrl" target="_blank" rel="noopener">reglamento de uso</a> y la
              <a [href]="info.value()?.personalDataUrl" target="_blank" rel="noopener">autorización de tratamiento de datos</a>
              de Wompi, la pasarela que procesa el pago.</span>
          </label>
        }
        <p class="muted">Te llevamos a tu banco para autorizar el pago. Tu documento se envía a la pasarela y StyleMap no lo guarda.
          @if (info.value()?.simulatedBank) { En este entorno el banco es simulado y no se mueve dinero. }
          @else if (info.value()?.sandbox) { Ambiente de pruebas (sandbox): no se mueve dinero real. }</p>
    </fieldset>
  `,
  styles: `
    .pay { border: 1px solid var(--sm-line); border-radius: var(--sm-radius); padding: .5rem .8rem; margin: .5rem 0; }
    .grid { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .4rem; }
    .grid label { display: grid; gap: .2rem; }
    label.terms { display: flex; gap: .5rem; align-items: flex-start; margin-top: .6rem; font-size: .9rem; }
    label.terms input { margin-top: .2rem; }
    .muted { color: var(--sm-muted); } .error { color: var(--sm-danger); }
  `,
})
export class PaymentMethod {
  private readonly api = inject(BillingApi);
  readonly changed = output<PayWith | null>();
  protected readonly banks = rxResource({ stream: () => this.api.banks() });
  protected readonly info = rxResource({ stream: () => this.api.paymentsInfo() });
  protected readonly bank = signal('');
  protected readonly person = signal<'NATURAL' | 'JURIDICA'>('NATURAL');
  protected readonly docType = signal('CC');
  protected readonly docNumber = signal('');
  protected readonly phone = signal('');
  protected readonly terms = signal(false);
  protected readonly phoneRequired = computed(() => this.info.value()?.phoneRequired ?? false);

  readonly value = computed<PayWith | null>(() => {
    const info = this.info.value();
    if (!info || !this.bank() || !/^[0-9A-Za-z]{5,15}$/.test(this.docNumber())) return null;
    const phoneOk = /^\+?[0-9 ]{7,16}$/.test(this.phone());
    if ((info.phoneRequired && !phoneOk) || (this.phone() && !phoneOk)) return null;
    if (info.termsRequired && !this.terms()) return null;
    return { method: 'PSE', pse: { bankCode: this.bank(), personType: this.person(), documentType: this.docType(),
      documentNumber: this.docNumber(),
      ...(this.phone() ? { phone: this.phone() } : {}),
      ...(info.termsRequired ? { acceptProviderTerms: true } : {}) } };
  });

  constructor() {
    effect(() => this.changed.emit(this.value()));
  }
}
