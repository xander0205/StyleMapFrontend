import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../core/api/api.models';

export interface Contact { email: string; fullName: string; phone: string | null; address: string | null; altEmail: string | null }

/**
 * Mis datos de contacto: teléfono, dirección y correo alterno. El correo principal es el de la cuenta y no se cambia.
 * Solo los ve la propia persona. Se usa en Ajustes del cliente, del profesional y del negocio.
 */
@Component({
  selector: 'app-contact-details',
  template: `
    <h2>Mis datos de contacto</h2>
    @if (contact.value(); as c) {
      <form class="fields two" (submit)="$event.preventDefault(); save(c)" novalidate>
        <label>Correo de la cuenta
          <input type="email" [value]="c.email" readonly aria-describedby="mail-hint" />
          <small id="mail-hint" class="muted">Es tu usuario para ingresar y no se puede cambiar.</small></label>
        <label>Correo alterno
          <input type="email" maxlength="254" autocomplete="email" placeholder="otro@correo.com" [value]="c.altEmail ?? ''"
            (input)="altEmail.set($any($event.target).value)" data-testid="contact-alt" /></label>
        <label>Teléfono
          <input type="tel" inputmode="tel" maxlength="24" autocomplete="tel" placeholder="+57 300 123 4567" [value]="c.phone ?? ''"
            (input)="phone.set($any($event.target).value)" data-testid="contact-phone" /></label>
        <label>Dirección
          <input type="text" maxlength="250" autocomplete="street-address" placeholder="Calle 45 # 12-30, Bogotá" [value]="c.address ?? ''"
            (input)="address.set($any($event.target).value)" data-testid="contact-address" /></label>
        <div class="actions"><button type="submit" [disabled]="busy()">Guardar datos</button>
          <p class="muted small">Solo tú ves estos datos.</p></div>
      </form>
    }
    @if (saved()) { <p role="status" class="ok">Datos guardados.</p> }
    @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
  `,
  styles: `
    label { display: grid; gap: .25rem; font-weight: 600; }
    input { font: inherit; padding: .5rem .6rem; border: 1px solid var(--sm-line-strong); border-radius: var(--sm-radius); }
    input[readonly] { background: var(--sm-surface-soft); color: var(--sm-muted); }
    small { font-weight: 400; }
    button { font: inherit; font-weight: 600; padding: .5rem 1rem; border: 0; border-radius: 999px; background: var(--sm-primary); color: var(--sm-on-primary); cursor: pointer; }
    .muted { color: var(--sm-muted); } .small { font-size: .9rem; } .error { color: var(--sm-danger); } .ok { color: var(--sm-success); }
  `,
})
export class ContactDetails {
  private readonly http = inject(HttpClient);
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly phone = signal<string | null>(null);
  protected readonly address = signal<string | null>(null);
  protected readonly altEmail = signal<string | null>(null);
  protected readonly contact = rxResource({ stream: () => this.http.get<Contact>('/api/v1/me/contact') });

  async save(c: Contact): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.saved.set(false);
    try {
      this.contact.set(await firstValueFrom(this.http.put<Contact>('/api/v1/me/contact', {
        phone: this.phone() ?? c.phone,
        address: this.address() ?? c.address,
        altEmail: this.altEmail() ?? c.altEmail,
      })));
      this.saved.set(true);
    } catch (e) {
      this.error.set(problemMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
