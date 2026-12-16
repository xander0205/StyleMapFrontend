import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AppLinks,
  BranchCard,
  BranchLink,
  BranchDetail,
  Favorites,
  Page,
  ProfessionalCard,
  ProfessionalOverview,
  PublicProfessional,
  RatingSummary,
  Reputation,
  Review,
  Reviewable,
  ReviewReport,
  ReviewTarget,
} from '../../core/api/api.models';

const enc = encodeURIComponent;

/** Solo envía los filtros con valor: el backend define los defaults y la lista de ordenamientos permitidos. */
function clean(params: Record<string, string | number | null | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== '') out[k] = String(v);
  }
  return out;
}

@Injectable({ providedIn: 'root' })
export class MarketApi {
  private readonly http = inject(HttpClient);

  searchBranches(f: {
    q?: string; city?: string | null; cityId?: string | null; lat?: number | null; lng?: number | null; radiusKm?: number | null;
    minRating?: number | null; sort?: string; page?: number; size?: number;
  }): Observable<Page<BranchCard>> {
    return this.http.get<Page<BranchCard>>('/api/v1/public/search/branches', { params: clean(f) });
  }

  searchProfessionals(f: { q?: string; specialty?: string; city?: string | null; cityId?: string | null; minRating?: number | null; sort?: string; page?: number }):
    Observable<Page<ProfessionalCard>> {
    return this.http.get<Page<ProfessionalCard>>('/api/v1/public/search/professionals', { params: clean(f) });
  }

  branch(id: string): Observable<BranchDetail> {
    return this.http.get<BranchDetail>(`/api/v1/public/branches/${enc(id)}`);
  }

  /** Enlace corto de los QR: /s/<slug> a la sede. */
  branchLink(slug: string): Observable<BranchLink> {
    return this.http.get<BranchLink>(`/api/v1/public/branch-links/${enc(slug)}`);
  }

  appLinks(): Observable<AppLinks> {
    return this.http.get<AppLinks>('/api/v1/public/app-links');
  }

  branchReviews(id: string, page = 0): Observable<Page<Review>> {
    return this.http.get<Page<Review>>(`/api/v1/public/branches/${enc(id)}/reviews`, { params: { page, size: 10 } });
  }

  professional(id: string): Observable<PublicProfessional> {
    return this.http.get<PublicProfessional>(`/api/v1/public/professionals/${enc(id)}`);
  }

  professionalOverview(id: string): Observable<ProfessionalOverview> {
    return this.http.get<ProfessionalOverview>(`/api/v1/public/professionals/${enc(id)}/overview`);
  }

  professionalReviews(id: string, branchId: string | null, page = 0): Observable<Page<Review>> {
    return this.http.get<Page<Review>>(`/api/v1/public/professionals/${enc(id)}/reviews`, {
      params: clean({ branchId, page, size: 10 }),
    });
  }

  favorites(): Observable<Favorites> {
    return this.http.get<Favorites>('/api/v1/me/favorites');
  }

  setFavorite(branchId: string, on: boolean): Observable<void> {
    const url = `/api/v1/me/favorites/branches/${enc(branchId)}`;
    return on ? this.http.put<void>(url, null) : this.http.delete<void>(url);
  }

  setFollow(userId: string, on: boolean): Observable<void> {
    const url = `/api/v1/me/follows/professionals/${enc(userId)}`;
    return on ? this.http.put<void>(url, null) : this.http.delete<void>(url);
  }

  reviewable(): Observable<Reviewable[]> {
    return this.http.get<Reviewable[]>('/api/v1/me/reviewable');
  }

  createReview(req: {
    sourceType: Reviewable['sourceType']; sourceId: string; targetType: ReviewTarget; professionalUserId: string | null;
    rating: number; comment: string | null;
  }): Observable<Review> {
    return this.http.post<Review>('/api/v1/reviews', req);
  }

  report(reviewId: string, reason: string, details: string | null): Observable<void> {
    return this.http.post<void>(`/api/v1/reviews/${enc(reviewId)}/reports`, { reason, details });
  }

  respond(reviewId: string, body: string): Observable<Review> {
    return this.http.put<Review>(`/api/v1/reviews/${enc(reviewId)}/response`, { body });
  }

  staffBranchReviews(branchId: string, page = 0): Observable<Page<Review>> {
    return this.http.get<Page<Review>>(`/api/v1/branches/${enc(branchId)}/reviews`, { params: { page, size: 20 } });
  }

  myProfessionalReviews(page = 0): Observable<Page<Review>> {
    return this.http.get<Page<Review>>('/api/v1/me/professional-reviews', { params: { page, size: 20 } });
  }

  myReputation(): Observable<Reputation> {
    return this.http.get<Reputation>('/api/v1/me/professional-reputation');
  }

  branchRating(branchId: string): Observable<RatingSummary> {
    return this.http.get<RatingSummary>(`/api/v1/public/branches/${enc(branchId)}/rating`);
  }

  reports(status: string): Observable<ReviewReport[]> {
    return this.http.get<ReviewReport[]>('/api/v1/platform/review-reports', { params: { status } });
  }

  moderate(reviewId: string, decision: 'KEEP' | 'HIDE' | 'RESTORE', note: string | null): Observable<Review> {
    return this.http.post<Review>(`/api/v1/platform/reviews/${enc(reviewId)}/moderation`, { decision, note });
  }
}
