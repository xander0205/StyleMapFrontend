import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { EngagementRelationship, HistoryItem, MyEngagement, ProfessionalProfile, Specialty } from '../../core/api/api.models';

@Injectable({ providedIn: 'root' })
export class ProfessionalApi {
  private readonly http = inject(HttpClient);

  specialties(): Observable<Specialty[]> {
    return this.http.get<Specialty[]>('/api/v1/specialties');
  }

  myProfile(): Observable<ProfessionalProfile> {
    return this.http.get<ProfessionalProfile>('/api/v1/me/professional-profile');
  }

  saveProfile(req: {
    displayName: string;
    headline: string | null;
    bio: string | null;
    publicProfileEnabled: boolean;
    specialties: string[];
  }): Observable<ProfessionalProfile> {
    return this.http.put<ProfessionalProfile>('/api/v1/me/professional-profile', req);
  }

  setPhoto(image: Blob): Observable<ProfessionalProfile> {
    const form = new FormData();
    form.append('file', image, 'foto.jpg');
    return this.http.put<ProfessionalProfile>('/api/v1/me/professional-profile/photo', form);
  }

  removePhoto(): Observable<void> {
    return this.http.delete<void>('/api/v1/me/professional-profile/photo');
  }

  myEngagements(): Observable<MyEngagement[]> {
    return this.http.get<MyEngagement[]>('/api/v1/me/engagements');
  }

  relationship(engagementId: string): Observable<EngagementRelationship> {
    return this.http.get<EngagementRelationship>(`/api/v1/me/engagements/${encodeURIComponent(engagementId)}/relationship`);
  }

  history(independentOnly: boolean): Observable<HistoryItem[]> {
    return this.http.get<HistoryItem[]>('/api/v1/me/professional-history', { params: { independentOnly } });
  }

  respond(engagementId: string, action: 'accept' | 'decline' | 'leave'): Observable<unknown> {
    return this.http.post(`/api/v1/me/engagements/${encodeURIComponent(engagementId)}/${action}`, null);
  }
}
