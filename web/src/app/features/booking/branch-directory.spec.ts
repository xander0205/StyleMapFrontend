import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { BranchDirectory } from './branch-directory';

describe('BranchDirectory (buscador)', () => {
  it('busca sedes con el texto escrito y muestra calificación y precio', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(BranchDirectory);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/specialties').flush([]);
    http.expectOne((r) => r.url === '/api/v1/public/search/branches').flush({ items: [], page: 0, size: 20, total: 0 });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('input[type=search]') as HTMLInputElement;
    input.value = 'corte';
    input.dispatchEvent(new Event('input'));
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === '/api/v1/public/search/branches');
    expect(req.request.params.get('q')).toBe('corte');
    expect(req.request.params.get('sort')).toBe('relevance');
    expect(req.request.params.has('lat')).toBe(false);
    req.flush({ items: [{ id: 'b1', businessName: 'Barberia A', name: 'Centro', addressLine: 'Cra 7', city: 'Bogota',
      latitude: null, longitude: null, distanceKm: null, rating: 4.5, reviewCount: 2, priceFrom: 25000, currency: 'COP',
      matchedServices: ['Corte clasico'], appointmentsEnabled: true, queueEnabled: false }], page: 0, size: 20, total: 1 });
    await fixture.whenStable();
    fixture.detectChanges();
    const card = el.querySelector('[data-testid="branch-card"]')?.textContent ?? '';
    expect(card).toContain('Barberia A · Centro');
    expect(card).toContain('4.5');
    expect(card).toContain('Corte clasico');
    expect(card).toContain('25.000');
    http.verify();
  });
});
