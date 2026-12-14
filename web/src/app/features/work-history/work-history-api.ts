import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

const enc = encodeURIComponent;

export interface WorkClaim {
  id: string;
  businessId: string;
  businessName: string;
  roleTitle: string;
  startedOn: string;
  endedOn: string | null;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'WITHDRAWN';
  rejectReason: string | null;
  businessRating: number | null;
  businessComment: string | null;
  showBusiness: boolean;
  showReview: boolean;
}

export interface BusinessWorkClaim {
  id: string;
  professionalUserId: string;
  professionalName: string;
  roleTitle: string;
  startedOn: string;
  endedOn: string | null;
  status: 'PENDING' | 'VERIFIED';
  businessRating: number | null;
  businessComment: string | null;
}

export interface PublicExperience {
  businessName: string;
  roleTitle: string;
  startedOn: string;
  endedOn: string | null;
  months: number;
  ratingInBusiness: number | null;
  reviewsInBusiness: number;
  businessRating: number | null;
  businessComment: string | null;
}

export const WORK_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Esperando verificación del negocio',
  VERIFIED: 'Verificada',
  REJECTED: 'No verificada',
};

@Injectable({ providedIn: 'root' })
export class WorkHistoryApi {
  private readonly http = inject(HttpClient);

  searchBusinesses(q: string): Observable<{ id: string; name: string }[]> {
    return this.http.get<{ id: string; name: string }[]>('/api/v1/public/businesses', { params: { q } });
  }

  mine(): Observable<WorkClaim[]> {
    return this.http.get<WorkClaim[]>('/api/v1/me/work-history');
  }

  request(body: { businessId: string; roleTitle: string; startedOn: string; endedOn: string | null }): Observable<WorkClaim> {
    return this.http.post<WorkClaim>('/api/v1/me/work-history', body);
  }

  visibility(id: string, showBusiness: boolean, showReview: boolean): Observable<WorkClaim> {
    return this.http.put<WorkClaim>(`/api/v1/me/work-history/${enc(id)}/visibility`, { showBusiness, showReview });
  }

  withdraw(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/me/work-history/${enc(id)}`);
  }

  forBusiness(businessId: string): Observable<BusinessWorkClaim[]> {
    return this.http.get<BusinessWorkClaim[]>(`/api/v1/businesses/${enc(businessId)}/work-history-claims`);
  }

  verify(businessId: string, id: string, body: { rating?: number | null; comment?: string | null }): Observable<BusinessWorkClaim> {
    return this.http.post<BusinessWorkClaim>(`/api/v1/businesses/${enc(businessId)}/work-history-claims/${enc(id)}/verify`, body);
  }

  reject(businessId: string, id: string, reason: string | null): Observable<BusinessWorkClaim> {
    return this.http.post<BusinessWorkClaim>(`/api/v1/businesses/${enc(businessId)}/work-history-claims/${enc(id)}/reject`, { reason });
  }

  review(businessId: string, id: string, rating: number, comment: string | null): Observable<BusinessWorkClaim> {
    return this.http.put<BusinessWorkClaim>(`/api/v1/businesses/${enc(businessId)}/work-history-claims/${enc(id)}/review`, { rating, comment });
  }

  publicFor(userId: string): Observable<PublicExperience[]> {
    return this.http.get<PublicExperience[]>(`/api/v1/public/professionals/${enc(userId)}/experience`);
  }
}
