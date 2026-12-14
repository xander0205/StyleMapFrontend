import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PublicQueue, QueueLoad, QueueBoard, QueueSettings, QueueTicket, WaitlistEntry } from '../../core/api/api.models';

const enc = encodeURIComponent;

function idem(key: string): { headers: HttpHeaders } {
  return { headers: new HttpHeaders({ 'Idempotency-Key': key }) };
}

@Injectable({ providedIn: 'root' })
export class QueueApi {
  private readonly http = inject(HttpClient);

  publicQueue(branchId: string): Observable<PublicQueue> {
    return this.http.get<PublicQueue>(`/api/v1/public/branches/${enc(branchId)}/queue`);
  }

  /** Semáforo de la fila de hoy en varias sedes (tarjetas del buscador). */
  loads(branchIds: string[]): Observable<QueueLoad[]> {
    const q = branchIds.map((id) => 'branchId=' + enc(id)).join('&');
    return this.http.get<QueueLoad[]>(`/api/v1/public/queues/load?${q}`);
  }

  publicIndependentQueue(userId: string): Observable<PublicQueue> {
    return this.http.get<PublicQueue>(`/api/v1/public/professionals/${enc(userId)}/queue`);
  }

  independentBoard(): Observable<QueueBoard> {
    return this.http.get<QueueBoard>('/api/v1/me/independent-workspace/queue');
  }

  setIndependentStatus(status: 'OPEN' | 'PAUSED' | 'CLOSED'): Observable<QueueBoard> {
    return this.http.put<QueueBoard>('/api/v1/me/independent-workspace/queue/status', { status });
  }

  independentCallNext(): Observable<QueueTicket> {
    return this.http.post<QueueTicket>('/api/v1/me/independent-workspace/queue/call-next', {});
  }

  join(
    key: string,
    req: { branchId?: string | null; independentProfessionalUserId?: string | null; serviceIds: string[]; preferredProfessionalUserId?: string | null },
  ): Observable<QueueTicket> {
    return this.http.post<QueueTicket>('/api/v1/queue-tickets', req, idem(key));
  }

  ticket(id: string): Observable<QueueTicket> {
    return this.http.get<QueueTicket>(`/api/v1/queue-tickets/${enc(id)}`);
  }

  mine(): Observable<QueueTicket[]> {
    return this.http.get<QueueTicket[]>('/api/v1/me/queue-tickets');
  }

  cancel(key: string, id: string, reason: string | null): Observable<QueueTicket> {
    return this.http.post<QueueTicket>(`/api/v1/queue-tickets/${enc(id)}/cancel`, { reason }, idem(key));
  }

  board(branchId: string): Observable<QueueBoard> {
    return this.http.get<QueueBoard>(`/api/v1/branches/${enc(branchId)}/queue`);
  }

  updateSettings(branchId: string, s: QueueSettings): Observable<QueueBoard> {
    return this.http.put<QueueBoard>(`/api/v1/branches/${enc(branchId)}/queue`, s);
  }

  updateLines(branchId: string, lines: { id: string | null; name: string; serviceIds: string[] }[]): Observable<QueueBoard> {
    return this.http.put<QueueBoard>(`/api/v1/branches/${encodeURIComponent(branchId)}/queue/lines`, { lines });
  }

  callNext(branchId: string, professionalUserId: string): Observable<QueueTicket> {
    return this.http.post<QueueTicket>(`/api/v1/branches/${enc(branchId)}/queue/call-next`, { professionalUserId });
  }

  myQueueBranches(): Observable<{ branchId: string; businessName: string; branchName: string; status: string }[]> {
    return this.http.get<{ branchId: string; businessName: string; branchName: string; status: string }[]>('/api/v1/me/queue-branches');
  }

  myWork(branchId: string): Observable<QueueTicket[]> {
    return this.http.get<QueueTicket[]>('/api/v1/me/queue-work', { params: { branchId } });
  }

  action(id: string, action: 'start' | 'finish' | 'no-show'): Observable<QueueTicket> {
    return this.http.post<QueueTicket>(`/api/v1/queue-tickets/${enc(id)}/${action}`, {});
  }

  delay(id: string, minutes: number): Observable<QueueTicket> {
    return this.http.post<QueueTicket>(`/api/v1/queue-tickets/${enc(id)}/delay`, { minutes });
  }

  joinWaitlist(
    key: string,
    req: { branchId: string; serviceId: string; date: string; fromTime: string; toTime: string },
  ): Observable<WaitlistEntry> {
    return this.http.post<WaitlistEntry>('/api/v1/waitlist', req, idem(key));
  }

  myWaitlist(): Observable<WaitlistEntry[]> {
    return this.http.get<WaitlistEntry[]>('/api/v1/me/waitlist');
  }

  leaveWaitlist(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/waitlist/${enc(id)}`);
  }
}
