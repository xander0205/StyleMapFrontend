import { HttpClient, HttpHeaders } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Me, TokenResponse } from '../api/api.models';

/**
 * Sesión web (ADR-0007): el access token vive solo en memoria; el refresh token es una cookie HttpOnly
 * que el navegador envía a /api/v1/auth. Recargar la página restaura la sesión con un refresh.
 */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly token = signal<string | null>(null);
  private refreshing: Promise<boolean> | null = null;

  readonly user = signal<Me | null>(null);
  readonly isAuthenticated = computed(() => this.user() !== null);

  accessToken(): string | null {
    return this.token();
  }

  async login(email: string, password: string): Promise<void> {
    const res = await firstValueFrom(this.http.post<TokenResponse>('/api/v1/auth/login', { email, password }));
    this.token.set(res.accessToken);
    await this.loadMe();
  }

  /** Activa una cuenta creada por un negocio (enlace de un solo uso) y deja la sesión iniciada. */
  async activate(token: string, password: string): Promise<void> {
    const res = await firstValueFrom(this.http.post<TokenResponse>('/api/v1/auth/activate', { token, password }));
    this.token.set(res.accessToken);
    await this.loadMe();
  }

  register(email: string, password: string, fullName: string, acceptPrivacyPolicy = false, acceptPilotTerms = false): Promise<unknown> {
    return firstValueFrom(this.http.post('/api/v1/auth/register', { email, password, fullName, acceptPrivacyPolicy, acceptPilotTerms }));
  }

  /** Un solo refresh en vuelo aunque varias peticiones reciban 401 a la vez (la rotación es de un solo uso). */
  refresh(): Promise<boolean> {
    this.refreshing ??= firstValueFrom(
      this.http.post<TokenResponse>('/api/v1/auth/refresh', null, { headers: csrfHeaders() }),
    )
      .then((res) => {
        this.token.set(res.accessToken);
        return true;
      })
      .catch(() => {
        this.clear();
        return false;
      })
      .finally(() => (this.refreshing = null));
    return this.refreshing;
  }

  async restore(): Promise<void> {
    if (await this.refresh()) {
      await this.loadMe().catch(() => this.clear());
    }
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post('/api/v1/auth/logout', null, { headers: csrfHeaders() })).catch(() => undefined);
    this.clear();
  }

  async loadMe(): Promise<void> {
    this.user.set(await firstValueFrom(this.http.get<Me>('/api/v1/me')));
  }

  private clear(): void {
    this.token.set(null);
    this.user.set(null);
  }
}

function csrfHeaders(): HttpHeaders {
  return new HttpHeaders({ 'X-Requested-With': 'XMLHttpRequest' });
}
