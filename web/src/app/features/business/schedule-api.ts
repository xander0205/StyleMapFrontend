import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AgendaView, BranchAgendaView, SCHEDULE_PATH, ScheduleItem, ScheduleItemRequest, ScheduleKind, ScheduleView } from '../../core/api/api.models';

const enc = encodeURIComponent;

/** Agenda por contexto. Sede: la administra el negocio. Espacio independiente: solo su dueño. */
@Injectable({ providedIn: 'root' })
export class ScheduleApi {
  private readonly http = inject(HttpClient);

  branchSchedule(branchId: string, from: string, to: string): Observable<ScheduleView> {
    return this.http.get<ScheduleView>(`/api/v1/branches/${enc(branchId)}/schedule`, { params: { from, to } });
  }

  createInBranch(branchId: string, kind: ScheduleKind, req: ScheduleItemRequest): Observable<ScheduleItem> {
    return this.http.post<ScheduleItem>(`/api/v1/branches/${enc(branchId)}/${SCHEDULE_PATH[kind]}`, req);
  }

  deleteInBranch(branchId: string, kind: ScheduleKind, id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/branches/${enc(branchId)}/${SCHEDULE_PATH[kind]}/${enc(id)}`);
  }

  independentSchedule(from: string, to: string): Observable<ScheduleView> {
    return this.http.get<ScheduleView>('/api/v1/me/independent-workspace/schedule', { params: { from, to } });
  }

  createInIndependent(kind: ScheduleKind, req: ScheduleItemRequest): Observable<ScheduleItem> {
    return this.http.post<ScheduleItem>(`/api/v1/me/independent-workspace/${SCHEDULE_PATH[kind]}`, req);
  }

  deleteInIndependent(kind: ScheduleKind, id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/me/independent-workspace/${SCHEDULE_PATH[kind]}/${enc(id)}`);
  }

  branchAgenda(branchId: string, from: string, to: string): Observable<BranchAgendaView> {
    return this.http.get<BranchAgendaView>(`/api/v1/branches/${enc(branchId)}/agenda`, { params: { from, to } });
  }

  myAgenda(from: string, to: string): Observable<AgendaView> {
    return this.http.get<AgendaView>('/api/v1/me/agenda', { params: { from, to } });
  }
}
