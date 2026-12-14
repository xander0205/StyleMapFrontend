import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CheckInResult, ServiceMetrics } from '../../core/api/api.models';

/** Código de llegada y métricas de atención (ADR-0022). */
@Injectable({ providedIn: 'root' })
export class AttendanceApi {
  private readonly http = inject(HttpClient);

  checkIn(code: string): Observable<CheckInResult> {
    return this.http.post<CheckInResult>('/api/v1/check-ins', { code });
  }

  branchMetrics(branchId: string, from?: string, to?: string): Observable<ServiceMetrics> {
    return this.http.get<ServiceMetrics>(`/api/v1/branches/${encodeURIComponent(branchId)}/service-metrics`, {
      params: range(from, to),
    });
  }

  myMetrics(from?: string, to?: string): Observable<ServiceMetrics> {
    return this.http.get<ServiceMetrics>('/api/v1/me/service-metrics', { params: range(from, to) });
  }
}

function range(from?: string, to?: string): Record<string, string> {
  const p: Record<string, string> = {};
  if (from) p['from'] = from;
  if (to) p['to'] = to;
  return p;
}
