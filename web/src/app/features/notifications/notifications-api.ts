import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Inbox, NotificationPreference, OutboxStats } from '../../core/api/api.models';

@Injectable({ providedIn: 'root' })
export class NotificationsApi {
  private readonly http = inject(HttpClient);

  /** state: ALL, UNREAD (nuevas) o READ (historial); paginada con limit y offset. */
  inbox(limit = 30, offset = 0, state: 'ALL' | 'UNREAD' | 'READ' = 'ALL'): Observable<Inbox> {
    return this.http.get<Inbox>('/api/v1/me/notifications', { params: { limit, offset, state } });
  }

  unread(): Observable<{ unread: number }> {
    return this.http.get<{ unread: number }>('/api/v1/me/notifications/unread-count');
  }

  markRead(id: string): Observable<void> {
    return this.http.post<void>(`/api/v1/me/notifications/${encodeURIComponent(id)}/read`, null);
  }

  markAllRead(): Observable<{ updated: number }> {
    return this.http.post<{ updated: number }>('/api/v1/me/notifications/read-all', null);
  }

  preferences(): Observable<NotificationPreference[]> {
    return this.http.get<NotificationPreference[]>('/api/v1/me/notification-preferences');
  }

  updatePreferences(changes: { category: string; channel: string; enabled: boolean }[]): Observable<NotificationPreference[]> {
    return this.http.put<NotificationPreference[]>('/api/v1/me/notification-preferences', changes);
  }

  outbox(): Observable<OutboxStats> {
    return this.http.get<OutboxStats>('/api/v1/platform/outbox');
  }

  retry(id: string): Observable<void> {
    return this.http.post<void>(`/api/v1/platform/outbox/${encodeURIComponent(id)}/retry`, null);
  }
}
