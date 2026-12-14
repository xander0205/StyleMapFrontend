import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { problemMessage } from '../../core/api/api.models';
import { returnUrl } from '../../core/auth/return-url';
import { AuthLayout } from '../../shared/auth-layout';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout],
  template: `
    <app-auth-layout kicker="Bienvenido de nuevo" lead="Tu agenda y tus turnos," accent="en un solo lugar."
      sub="Reserva, toma turno sin cita o atiende a tus clientes desde la web o el celular.">
      <h1>Ingresa a tu cuenta</h1>
      <p class="lead">Sigue reservando y atendiendo sin filas largas.</p>
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <label>Correo electrónico <input type="email" formControlName="email" autocomplete="username" placeholder="Ingresa tu correo electrónico" required /></label>
        <label>Contraseña
          <span class="pw">
            <input [type]="show() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" placeholder="Ingresa tu contraseña" required />
            <button type="button" class="eye" (click)="show.set(!show())" [attr.aria-pressed]="show()">{{ show() ? 'Ocultar' : 'Ver' }}</button>
          </span>
        </label>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <button type="submit" class="main" [disabled]="busy() || form.invalid">{{ busy() ? 'Ingresando…' : 'Ingresar' }}</button>
      </form>
      <p foot>¿Aún no tienes una cuenta? <a routerLink="/registro" [queryParams]="volverParams">Regístrate gratis</a></p>
    </app-auth-layout>
  `,
  styleUrl: './auth.scss',
})
export class Login {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  /** Se conserva el destino si la persona decide registrarse en vez de ingresar. */
  protected readonly volverParams = { volver: this.route.snapshot.queryParamMap.get('volver') };
  protected readonly busy = signal(false);
  protected readonly show = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  async submit(): Promise<void> {
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const { email, password } = this.form.getRawValue();
      await this.session.login(email, password);
      await this.router.navigateByUrl(returnUrl(this.route.snapshot.queryParamMap.get('volver'), this.session.user()));
    } catch (e) {
      this.error.set(problemMessage(e, 'No fue posible iniciar sesión.'));
    } finally {
      this.busy.set(false);
    }
  }
}
