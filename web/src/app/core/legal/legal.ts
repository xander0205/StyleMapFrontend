import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, shareReplay } from 'rxjs';

export interface PilotInfo { enabled: boolean; termsVersion: string; startDate: string; endDate: string; days: number }
export interface LegalInfo {
  policyVersion: string; controllerName: string; controllerId: string | null; contactEmail: string; pilot: PilotInfo;
}
export interface ConsentStatus {
  currentVersion: string; acceptedVersion: string | null; acceptedAt: string | null; channel: string | null; upToDate: boolean;
}
export interface LegalStatus { privacy: ConsentStatus; pilotTerms: ConsentStatus | null; allUpToDate: boolean }

/**
 * Documentos legales: política de datos (Ley 1581) y términos de la prueba piloto. GET /public/legal dice qué está
 * vigente; GET /me/legal-consents dice si la cuenta los aceptó. Si falta alguno, la app muestra el aviso para
 * aceptarlo antes de seguir (cuentas creadas antes del piloto o con una versión anterior).
 */
@Injectable({ providedIn: 'root' })
export class Legal {
  private readonly http = inject(HttpClient);
  readonly info$ = this.http.get<LegalInfo>('/api/v1/public/legal').pipe(shareReplay({ bufferSize: 1, refCount: false }));
  /** null: sin sesión o sin consultar. */
  readonly status = signal<LegalStatus | null>(null);

  info(): Promise<LegalInfo> {
    return firstValueFrom(this.info$);
  }

  async refresh(): Promise<void> {
    this.status.set(await firstValueFrom(this.http.get<LegalStatus>('/api/v1/me/legal-consents')).catch(() => null));
  }

  async accept(acceptPrivacyPolicy: boolean, acceptPilotTerms: boolean): Promise<void> {
    this.status.set(await firstValueFrom(
      this.http.post<LegalStatus>('/api/v1/me/legal-consents', { acceptPrivacyPolicy, acceptPilotTerms })));
  }

  clear(): void {
    this.status.set(null);
  }
}

/** Fecha 'AAAA-MM-DD' en texto: «14 de febrero de 2027». */
export function longDate(iso: string | null | undefined): string {
  if (!iso) return '…';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}
