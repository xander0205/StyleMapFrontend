import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';

export type FeedbackKind = 'BUG' | 'SUGGESTION' | 'EXPERIENCE' | 'OTHER';
export type FeedbackStatus = 'OPEN' | 'IN_REVIEW' | 'FIXED' | 'DISMISSED';

export interface Feedback {
  id: string; kind: FeedbackKind; message: string; page: string | null; channel: 'WEB' | 'MOBILE'; appVersion: string | null;
  status: FeedbackStatus; platformNote: string | null; createdAt: string; resolvedAt: string | null;
  authorName: string | null; authorEmail: string | null;
}

export const FEEDBACK_KINDS: { id: FeedbackKind; label: string }[] = [
  { id: 'BUG', label: 'Algo no funciona (falla)' },
  { id: 'SUGGESTION', label: 'Una idea o sugerencia' },
  { id: 'EXPERIENCE', label: 'Mi experiencia usando StyleMap' },
  { id: 'OTHER', label: 'Otro tema' },
];

export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = {
  OPEN: 'Recibido', IN_REVIEW: 'En revisión', FIXED: 'Corregido', DISMISSED: 'Cerrado sin cambios',
};

export function kindLabel(k: FeedbackKind): string {
  return FEEDBACK_KINDS.find((x) => x.id === k)?.label ?? k;
}

/** Comentarios y reportes de fallas de la prueba piloto. */
@Injectable({ providedIn: 'root' })
export class FeedbackApi {
  private readonly http = inject(HttpClient);

  send(kind: FeedbackKind, message: string, page: string | null): Promise<Feedback> {
    return firstValueFrom(this.http.post<Feedback>('/api/v1/me/feedback', { kind, message, page }));
  }

  mine(): Observable<Feedback[]> {
    return this.http.get<Feedback[]>('/api/v1/me/feedback');
  }

  platformList(status: string): Observable<Feedback[]> {
    return this.http.get<Feedback[]>('/api/v1/platform/feedback', { params: { status } });
  }

  review(id: string, status: FeedbackStatus, note: string | null): Promise<Feedback> {
    return firstValueFrom(this.http.put<Feedback>(`/api/v1/platform/feedback/${encodeURIComponent(id)}`, { status, note }));
  }
}
