import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { catchError, filter, map, of } from 'rxjs';
import { SystemApi } from './core/api/system-api';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Session } from './core/auth/session';
import { menuFor } from './core/auth/menu';
import { NotificationBell } from './features/notifications/notification-bell';
import { Legal, LegalStatus, longDate } from './core/legal/legal';
import { problemMessage } from './core/api/api.models';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NotificationBell],
  template: `
    <a class="skip" href="#contenido">Saltar al contenido</a>
    @if (!bare()) {
    @if (pilot(); as p) {
      <p class="pilot-bar" role="note" data-testid="pilot-banner">
        <strong>Prueba piloto</strong> gratuita hasta el {{ pilotEnd() }}: puede haber fallas o cambios.
        <a routerLink="/prueba-piloto">Ver términos</a> · <a routerLink="/comentarios" [queryParams]="{ desde: currentUrl() }">Reportar una falla o sugerencia</a>
      </p>
    }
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
    @if (legalPending(); as st) {
      <div class="legal-backdrop">
        <section class="legal-dialog" role="dialog" aria-modal="true" aria-labelledby="legal-title" data-testid="legal-gate">
          <h2 id="legal-title">Antes de seguir</h2>
          <p>StyleMap está en <strong>prueba piloto</strong>. Para continuar necesitamos que aceptes:</p>
          @if (!st.privacy.upToDate) {
            <label class="consent"><input type="checkbox" [checked]="gatePrivacy()" (change)="gatePrivacy.set($any($event.target).checked)" data-testid="gate-privacy" />
              <span>Autorizo el tratamiento de mis datos personales según la
                <a routerLink="/privacidad" target="_blank">Política de tratamiento de datos</a>.</span></label>
          }
          @if (st.pilotTerms && !st.pilotTerms.upToDate) {
            <label class="consent"><input type="checkbox" [checked]="gatePilot()" (change)="gatePilot.set($any($event.target).checked)" data-testid="gate-pilot" />
              <span>Entiendo que es una prueba piloto gratuita hasta el {{ pilotEnd() }}, que puede tener fallas o cambios, y acepto los
                <a routerLink="/prueba-piloto" target="_blank">Términos de la prueba piloto</a>.</span></label>
          }
          @if (gateError()) { <p class="error" role="alert">{{ gateError() }}</p> }
          <div class="legal-actions">
            <button type="button" (click)="acceptLegal(st)" [disabled]="gateBusy() || !gateReady(st)">Aceptar y continuar</button>
            <button type="button" class="secondary" (click)="logout()">Salir</button>
          </div>
        </section>
      </div>
    }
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
            <a routerLink="/como-usar">Cómo usar StyleMap</a>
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
            <a routerLink="/prueba-piloto">Términos de la prueba piloto</a>
            <a routerLink="/comentarios">Reportar una falla o sugerencia</a>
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
    // Aceptaciones pendientes (términos del piloto o nueva versión de la política) de la cuenta con sesión.
    effect(() => {
      const id = this.session.user()?.id;
      untracked(() => (id ? void this.legal.refresh() : this.legal.clear()));
    });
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

  // ---- Prueba piloto: aviso visible y aceptación pendiente de términos ----
  private readonly legal = inject(Legal);
  private readonly legalInfo = toSignal(this.legal.info$.pipe(catchError(() => of(null))), { initialValue: null });
  protected readonly pilot = computed(() => (this.legalInfo()?.pilot?.enabled ? this.legalInfo()!.pilot : null));
  protected readonly pilotEnd = computed(() => longDate(this.pilot()?.endDate));
  protected readonly currentUrl = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map((e) => (e as NavigationEnd).urlAfterRedirects.split('?')[0]!)),
    { initialValue: '/' },
  );
  /** Cuenta con sesión a la que le falta aceptar la política vigente o los términos del piloto. */
  protected readonly legalPending = computed(() => {
    const st = this.legal.status();
    return this.session.user() && st && !st.allUpToDate ? st : null;
  });
  protected readonly gatePrivacy = signal(false);
  protected readonly gatePilot = signal(false);
  protected readonly gateBusy = signal(false);
  protected readonly gateError = signal<string | null>(null);

  protected gateReady(st: LegalStatus): boolean {
    return (st.privacy.upToDate || this.gatePrivacy()) && (!st.pilotTerms || st.pilotTerms.upToDate || this.gatePilot());
  }

  protected async acceptLegal(st: LegalStatus): Promise<void> {
    this.gateBusy.set(true);
    this.gateError.set(null);
    try {
      await this.legal.accept(!st.privacy.upToDate && this.gatePrivacy(), !!st.pilotTerms && !st.pilotTerms.upToDate && this.gatePilot());
    } catch (e) {
      this.gateError.set(problemMessage(e, 'No se pudo guardar tu aceptación. Intenta de nuevo.'));
    } finally {
      this.gateBusy.set(false);
    }
  }
}
