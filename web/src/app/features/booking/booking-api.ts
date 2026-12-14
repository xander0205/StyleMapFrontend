import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Appointment,
  AppointmentStatus,
  Availability,
  BranchHours,
  CalendarDay,
  ProfessionalAgendas,
  ServiceMode,
  PublicBranch,
  PublicService,
  ScheduleConflicts,
} from '../../core/api/api.models';

const enc = encodeURIComponent;

/** Cada operación crítica viaja con una Idempotency-Key: un reintento nunca duplica la cita. */
function idem(key: string): { headers: HttpHeaders } {
  return { headers: new HttpHeaders({ 'Idempotency-Key': key }) };
}

@Injectable({ providedIn: 'root' })
export class BookingApi {
  private readonly http = inject(HttpClient);

  branches(): Observable<PublicBranch[]> {
    return this.http.get<PublicBranch[]>('/api/v1/public/branches');
  }

  catalog(branchId: string): Observable<PublicService[]> {
    return this.http.get<PublicService[]>(`/api/v1/public/branches/${enc(branchId)}/catalog`);
  }

  availability(branchId: string, serviceIds: string[], date: string, professionalUserId: string | null): Observable<Availability> {
    const params: Record<string, string | string[]> = { serviceId: serviceIds, date };
    if (professionalUserId) params['professionalUserId'] = professionalUserId;
    return this.http.get<Availability>(`/api/v1/public/branches/${enc(branchId)}/availability`, { params });
  }

  calendar(branchId: string, serviceIds: string[], from: string, to: string, professionalUserId: string | null): Observable<CalendarDay[]> {
    const params: Record<string, string | string[]> = { serviceId: serviceIds, from, to };
    if (professionalUserId) params['professionalUserId'] = professionalUserId;
    return this.http.get<CalendarDay[]>(`/api/v1/public/branches/${enc(branchId)}/calendar`, { params });
  }

  hours(branchId: string): Observable<BranchHours> {
    return this.http.get<BranchHours>(`/api/v1/public/branches/${enc(branchId)}/hours`);
  }

  /** Agendas del profesional: su espacio independiente y cada sede donde trabaja. */
  professionalAgendas(userId: string): Observable<ProfessionalAgendas> {
    return this.http.get<ProfessionalAgendas>(`/api/v1/public/professionals/${enc(userId)}/agendas`);
  }

  independentServices(userId: string): Observable<{ id: string; name: string; durationMinutes: number; price: number; currency: string }[]> {
    return this.http.get<{ id: string; name: string; durationMinutes: number; price: number; currency: string }[]>(
      `/api/v1/public/professionals/${enc(userId)}/independent-services`,
    );
  }

  independentCalendar(userId: string, serviceIds: string[], mode: ServiceMode | null): Observable<CalendarDay[]> {
    const params: Record<string, string | string[]> = { serviceId: serviceIds };
    if (mode) params['mode'] = mode;
    return this.http.get<CalendarDay[]>(`/api/v1/public/professionals/${enc(userId)}/independent-calendar`, { params });
  }

  independentAvailability(userId: string, serviceIds: string[], date: string, mode: ServiceMode | null): Observable<Availability> {
    const params: Record<string, string | string[]> = { serviceId: serviceIds, date };
    if (mode) params['mode'] = mode;
    return this.http.get<Availability>(`/api/v1/public/professionals/${enc(userId)}/independent-availability`, { params });
  }

  /** Mis citas y turnos activos que se cruzan con [startsAt, endsAt): solo para avisar y reconfirmar, nunca bloquea. */
  scheduleConflicts(startsAt: string, endsAt: string): Observable<ScheduleConflicts> {
    return this.http.get<ScheduleConflicts>('/api/v1/me/schedule-conflicts', { params: { startsAt, endsAt } });
  }

  book(
    key: string,
    req: {
      branchId?: string | null;
      independentProfessionalUserId?: string | null;
      serviceIds: string[];
      professionalUserId?: string | null;
      startsAt: string;
      notes?: string | null;
      serviceMode?: ServiceMode | null;
      serviceAddress?: string | null;
    },
  ): Observable<Appointment> {
    return this.http.post<Appointment>('/api/v1/appointments', req, idem(key));
  }

  mine(): Observable<Appointment[]> {
    return this.http.get<Appointment[]>('/api/v1/me/appointments');
  }

  cancel(key: string, id: string, reason: string | null): Observable<Appointment> {
    return this.http.post<Appointment>(`/api/v1/appointments/${enc(id)}/cancel`, { reason }, idem(key));
  }

  forBranch(branchId: string, date: string): Observable<Appointment[]> {
    return this.http.get<Appointment[]>(`/api/v1/branches/${enc(branchId)}/appointments`, { params: { date } });
  }

  changeStatus(id: string, status: AppointmentStatus): Observable<Appointment> {
    return this.http.post<Appointment>(`/api/v1/appointments/${enc(id)}/status`, { status });
  }
}

export function newKey(): string {
  return crypto.randomUUID();
}
