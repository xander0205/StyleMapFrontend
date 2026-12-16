import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { problemMessage } from '../../core/api/api.models';
import { returnUrl } from '../../core/auth/return-url';
import { AuthLayout } from '../../shared/auth-layout';
import { Legal, longDate, PilotInfo } from '../../core/legal/legal';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout],
  template: `
    <app-auth-layout kicker="Crea tu cuenta gratis" lead="Reserva, atiende" accent="o haz crecer tu negocio."
      sub="Una sola cuenta: después eliges si la usas como cliente, como profesional o para tu negocio.">
      <h1>Crea tu cuenta en StyleMap</h1>
      <p class="lead">Es gratis. En el siguiente paso eliges cómo quieres usarla.</p>
      @if (done()) {
        <p class="info" role="status">{{ done() }}</p>
        <p><a routerLink="/ingresar" [queryParams]="volverParams">Ir a ingresar</a></p>
      } @else {
        @if (volverParams.volver) {
          <p class="note">Crea tu cuenta y te llevamos de vuelta a donde estabas.</p>
        }
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label>Nombre completo <input formControlName="fullName" autocomplete="name" placeholder="Tu nombre y apellido" required /></label>
          <label>Correo electrónico <input type="email" formControlName="email" autocomplete="email" placeholder="Ingresa tu correo electrónico" required /></label>
          <label>Contraseña
            <span class="pw">
              <input [type]="show() ? 'text' : 'password'" formControlName="password" autocomplete="new-password" placeholder="Crea una contraseña" required minlength="10" />
              <button type="button" class="eye" (click)="show.set(!show())" [attr.aria-pressed]="show()">{{ show() ? 'Ocultar' : 'Ver' }}</button>
            </span>
            <span class="hint">Mínimo 10 caracteres.</span>
          </label>
          <label class="consent">
            <input type="checkbox" formControlName="acceptPrivacyPolicy" data-testid="privacy-consent" />
            <span>Autorizo a StyleMap a tratar mis datos personales según la
              <a routerLink="/privacidad" target="_blank">Política de tratamiento de datos</a> y acepto los
              <a routerLink="/terminos" target="_blank">Términos y condiciones</a>.</span>
          </label>
          @if (pilot()) {
            <label class="consent">
              <input type="checkbox" formControlName="acceptPilotTerms" data-testid="pilot-consent" />
              <span>Entiendo que StyleMap está en <strong>prueba piloto</strong> gratuita hasta el {{ endDate() }}, que puede tener
                fallas o cambios, y acepto los <a routerLink="/prueba-piloto" target="_blank">Términos de la prueba piloto</a>.</span>
            </label>
          }
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button type="submit" class="main" [disabled]="busy() || form.invalid">{{ busy() ? 'Creando…' : 'Crear cuenta' }}</button>
        </form>
      }
      <p foot>¿Ya tienes una cuenta? <a routerLink="/ingresar" [queryParams]="volverParams">Inicia sesión</a></p>
    </app-auth-layout>
  `,
  styleUrl: './auth.scss',
})
export class Register {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly volverParams = { volver: this.route.snapshot.queryParamMap.get('volver') };
  protected readonly busy = signal(false);
  protected readonly show = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly done = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(128)]],
    // Habeas Data (Ley 1581 de 2012): autorización expresa; la casilla NO viene marcada.
    acceptPrivacyPolicy: [false, Validators.requiredTrue],
    // Prueba piloto: aceptación aparte y obligatoria mientras el piloto esté activo (la casilla NO viene marcada).
    acceptPilotTerms: [false],
  });

  /** Prueba piloto vigente (null si no hay piloto o aún no se consulta). */
  protected readonly pilot = signal<PilotInfo | null>(null);
  protected readonly endDate = computed(() => longDate(this.pilot()?.endDate));

  constructor() {
    inject(Legal).info().then((i) => {
      if (!i.pilot?.enabled) return;
      this.pilot.set(i.pilot);
      const c = this.form.controls.acceptPilotTerms;
      c.setValidators(Validators.requiredTrue);
      c.updateValueAndValidity();
    }).catch(() => undefined);
  }

  async submit(): Promise<void> {
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const { email, password, fullName, acceptPrivacyPolicy, acceptPilotTerms } = this.form.getRawValue();
      const res = (await this.session.register(email, password, fullName, acceptPrivacyPolicy, acceptPilotTerms)) as { message?: string };
      // Se ingresa de una vez y se vuelve a lo que la persona estaba haciendo (reservar, tomar turno…).
      // Si el correo ya existía con otra clave, el ingreso falla y solo se muestra el mensaje genérico.
      try {
        await this.session.login(email, password);
        // Si venía de reservar, vuelve allá como cliente; si no, elige cómo quiere usar StyleMap.
        await this.router.navigateByUrl(this.volverParams.volver ? returnUrl(this.volverParams.volver, this.session.user()) : '/empezar');
        return;
      } catch {
        this.done.set(res?.message ?? 'Registro recibido. Ya puedes ingresar.');
      }
    } catch (e) {
      this.error.set(problemMessage(e, 'No fue posible registrarte.'));
    } finally {
      this.busy.set(false);
    }
  }
}
