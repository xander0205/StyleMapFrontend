import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  BranchChanges,
  BranchOffering,
  BranchView,
  ClosureImpact,
  BusinessProfessional,
  ProfessionalServiceSetting,
  BusinessView,
  CategoryView,
  ContextView,
  NewBranchRequest,
  ServiceView,
} from '../../core/api/api.models';

const enc = encodeURIComponent;

@Injectable({ providedIn: 'root' })
export class BusinessApi {
  private readonly http = inject(HttpClient);

  myBusinesses(): Observable<BusinessView[]> {
    return this.http.get<BusinessView[]>('/api/v1/businesses');
  }

  createBusiness(name: string): Observable<BusinessView> {
    return this.http.post<BusinessView>('/api/v1/businesses', { name });
  }

  branches(businessId: string): Observable<BranchView[]> {
    return this.http.get<BranchView[]>(`/api/v1/businesses/${enc(businessId)}/branches`);
  }

  /** Cambia el enlace corto de la sede (/s/<slug>). Usa la version para no pisar cambios de otra persona. */
  updateBranchSlug(branch: BranchView, slug: string): Observable<BranchView> {
    return this.updateBranch(branch, { slug });
  }

  /** Edita la sede (lo que no se envía no cambia). Con la versión para no pisar cambios de otra persona. */
  updateBranch(branch: BranchView, changes: BranchChanges): Observable<BranchView> {
    return this.http.patch<BranchView>(`/api/v1/branches/${enc(branch.id)}`, changes,
      { headers: { 'If-Match': `"${branch.version}"` } });
  }

  closureImpact(branchId: string): Observable<ClosureImpact> {
    return this.http.get<ClosureImpact>(`/api/v1/branches/${enc(branchId)}/closure-impact`);
  }

  closeBranch(branchId: string, req: { permanent: boolean; reopensOn?: string | null; reason?: string | null;
    confirmation?: string }): Observable<{ branch: BranchView; impact: ClosureImpact }> {
    return this.http.post<{ branch: BranchView; impact: ClosureImpact }>(`/api/v1/branches/${enc(branchId)}/close`, req);
  }

  reopenBranch(branchId: string): Observable<BranchView> {
    return this.http.post<BranchView>(`/api/v1/branches/${enc(branchId)}/reopen`, {});
  }

  notifyClosure(branchId: string, message: string): Observable<{ notified: number }> {
    return this.http.post<{ notified: number }>(`/api/v1/branches/${enc(branchId)}/closure-notice`, { message });
  }

  /** Logo del negocio (multipart). La imagen ya viene reducida desde el navegador. */
  setLogo(businessId: string, image: Blob): Observable<BusinessView> {
    const form = new FormData();
    form.append('file', image, image.type === 'image/png' ? 'logo.png' : 'logo.jpg');
    return this.http.put<BusinessView>(`/api/v1/businesses/${enc(businessId)}/logo`, form);
  }

  removeLogo(businessId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/businesses/${enc(businessId)}/logo`);
  }

  createBranch(businessId: string, req: NewBranchRequest): Observable<BranchView> {
    return this.http.post<BranchView>(`/api/v1/businesses/${enc(businessId)}/branches`, req);
  }

  myContexts(): Observable<ContextView[]> {
    return this.http.get<ContextView[]>('/api/v1/me/contexts');
  }

  categories(businessId: string): Observable<CategoryView[]> {
    return this.http.get<CategoryView[]>(`/api/v1/businesses/${enc(businessId)}/service-categories`);
  }

  createCategory(businessId: string, name: string): Observable<CategoryView> {
    return this.http.post<CategoryView>(`/api/v1/businesses/${enc(businessId)}/service-categories`, { name });
  }

  services(businessId: string): Observable<ServiceView[]> {
    return this.http.get<ServiceView[]>(`/api/v1/businesses/${enc(businessId)}/services`);
  }

  createService(
    businessId: string,
    req: { name: string; durationMinutes: number; basePrice: number; categoryId: string | null },
  ): Observable<ServiceView> {
    return this.http.post<ServiceView>(`/api/v1/businesses/${enc(businessId)}/services`, req);
  }

  offerings(branchId: string): Observable<BranchOffering[]> {
    return this.http.get<BranchOffering[]>(`/api/v1/branches/${enc(branchId)}/services`);
  }

  setOffering(
    branchId: string,
    serviceId: string,
    active: boolean,
    priceOverride: number | null,
    durationOverride: number | null,
  ): Observable<BranchOffering> {
    return this.http.put<BranchOffering>(`/api/v1/branches/${enc(branchId)}/services/${enc(serviceId)}`, {
      active,
      priceOverride,
      durationOverride,
    });
  }

  professionalServices(engagementId: string): Observable<ProfessionalServiceSetting[]> {
    return this.http.get<ProfessionalServiceSetting[]>(`/api/v1/business-professionals/${enc(engagementId)}/services`);
  }

  setProfessionalService(engagementId: string, serviceId: string, priceOverride: number | null, durationOverride: number | null): Observable<void> {
    return this.http.put<void>(`/api/v1/business-professionals/${enc(engagementId)}/services/${enc(serviceId)}`, { priceOverride, durationOverride });
  }

  removeProfessionalService(engagementId: string, serviceId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/business-professionals/${enc(engagementId)}/services/${enc(serviceId)}`);
  }

  professionals(businessId: string): Observable<BusinessProfessional[]> {
    return this.http.get<BusinessProfessional[]>(`/api/v1/businesses/${enc(businessId)}/professionals`);
  }

  invite(businessId: string, email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`/api/v1/businesses/${enc(businessId)}/professionals`, { email });
  }

  assign(engagementId: string, branchId: string): Observable<void> {
    return this.http.put<void>(`/api/v1/business-professionals/${enc(engagementId)}/branches/${enc(branchId)}`, null);
  }
}
