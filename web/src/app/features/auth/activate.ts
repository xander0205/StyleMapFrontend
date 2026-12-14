import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Session } from '../../core/auth/session';
import { problemMessage } from '../../core/api/api.models';

/** Activación de una cuenta que creó un negocio con el correo corporativo de la persona. */
@Component({
  selector: 'app-activate',
  imports: [ReactiveFormsModule],
  template: `
    <h1>Activa tu cuenta</h1>
    @if (!token) {
      <p class="error" role="alert">Falta el enlace de activación. Usa el enlace del correo que te envió tu negocio.</p>
    } @else {
      <p>Tu negocio creó tu perfil profesional en StyleMap. Elige tu clave para entrar.</p>
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <label>Contraseña
          <input type="password" formControlName="password" autocomplete="new-password" required minlength="10" />
          <span class="hint">Mínimo 10 caracteres.</span>
        </label>
        <label>Repite la contraseña
          <input type="password" formControlName="repeat" autocomplete="new-password" required />
        </label>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <button type="submit" [disabled]="busy() || form.invalid">Activar y entrar</button>
      </form>
    }
  `,
  styleUrl: './auth.scss',
})
export class Activate {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    password: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(128)]],
    repeat: ['', Validators.required],
  });

  async submit(): Promise<void> {
    const { password, repeat } = this.form.getRawValue();
    if (password !== repeat) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.session.activate(this.token!, password);
      await this.router.navigateByUrl('/profesional');
    } catch (e) {
      this.error.set(problemMessage(e, 'No fue posible activar la cuenta.'));
    } finally {
      this.busy.set(false);
    }
  }
}
