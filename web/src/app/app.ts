import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { catchError, filter, map, of } from 'rxjs';
import { SystemApi } from './core/api/system-api';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Session } from './core/auth/session';
import { menuFor } from './core/auth/menu';
import { NotificationBell } from './features/notifications/notification-bell';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NotificationBell],
  template: `
    <a class="skip" href="#contenido">Saltar al contenido</a>
    @if (!bare()) {
    <header class="topbar">
      <a routerLink="/" class="brand" aria-label="StyleMap, inicio"><svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3c-12.7 0-23 10-23 22.6C9 41 32 61 32 61s23-20 23-35.4C55 13 44.7 3 32 3Z" fill="var(--sm-accent)"/><path d="M32 12c1.3 7.2 4.2 10.3 11.5 11.8-7.3 1.5-10.2 4.6-11.5 11.8-1.3-7.2-4.2-10.3-11.5-11.8C27.8 22.3 30.7 19.2 32 12Z" fill="#fff"/><circle cx="44" cy="12" r="3" fill="#fff" opacity=".9"/></svg>StyleMap</a>
      <nav aria-label="Áreas">
        @for (area of areas(); track area.path) {
          <a [routerLink]="area.path" routerLinkActive="active">{{ area.label }}</a>
        }
      </nav>
      <div class="account">
        @if (session.user(); as u) {
          <app-notification-bell />
          <span class="avatar" aria-hidden="true">{{ initials(u.fullName) }}</span>
          <span class="name" data-testid="user-name">{{ u.fullName }}</span>
          <button type="button" (click)="logout()">Salir</button>
        } @else {
          <a routerLink="/ingresar">Ingresar</a>
          <a routerLink="/registro" class="cta">Crear cuenta</a>
        }
      </div>
    </header>
    }
    <main id="contenido" [class.bare]="bare()"><router-outlet /></main>
    @if (!bare()) {
      <footer class="site-footer">
        <div class="cols">
          <div>
            <p class="f-brand">StyleMap</p>
            <p>Reservas y fila virtual para belleza en Colombia.</p>
            <a routerLink="/" fragment="ayuda" class="f-cta">Hablar con un asesor</a>
          </div>
          <div>
            <p class="f-title">Producto</p>
            <a routerLink="/explorar">Explorar</a>
            <a routerLink="/" fragment="planes">Planes</a>
            <a routerLink="/" fragment="ayuda">Preguntas frecuentes</a>
          </div>
          <div>
            <p class="f-title">Para ti</p>
            <a routerLink="/empezar">Registrar mi negocio</a>
            <a routerLink="/empezar">Crear perfil profesional</a>
            <a routerLink="/cliente">Mis turnos</a>
          </div>
          <div>
            <p class="f-title">Legal</p>
            <a routerLink="/privacidad">Tratamiento de datos</a>
            <a routerLink="/terminos">Términos y condiciones</a>
          </div>
        </div>
        <p class="f-bottom">
          © {{ year }} StyleMap
          <!-- Punto discreto de estado del sistema (para el equipo): verde si la API responde, rojo si falla. -->
          <span class="status-dot" [class.up]="apiUp() === true" [class.down]="apiUp() === false"
            role="img" [attr.aria-label]="apiLabel()" [attr.title]="apiLabel()" data-testid="api-status"></span>
        </p>
      </footer>
    }
  `,
  styleUrl: './app.scss',
})
export class App {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  /** Ingresar, crear cuenta y empezar van a pantalla completa (panel visual + formulario), sin la barra superior. */
  protected readonly bare = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => /^\/(ingresar|registro|empezar)(\?|$|\/)/.test((e as NavigationEnd).urlAfterRedirects)),
    ),
    { initialValue: false },
  );

  protected readonly year = new Date().getFullYear();
  private readonly systemApi = inject(SystemApi);
  /** null = consultando; se vuelve a consultar en cada cambio de página (sin temporizadores). */
  protected readonly apiUp = signal<boolean | null>(null);
  protected readonly apiLabel = computed(() =>
    this.apiUp() === null ? 'Consultando el estado del sistema' : this.apiUp() ? 'Sistema en línea' : 'El sistema no responde');

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => this.checkApi());
  }

  private checkApi(): void {
    this.systemApi.info().pipe(map(() => true), catchError(() => of(false))).subscribe((up) => this.apiUp.set(up));
  }

  async logout(): Promise<void> {
    await this.session.logout();
    await this.router.navigateByUrl('/');
  }

  protected initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  }

  protected readonly areas = computed(() => menuFor(this.session.user()));
}
