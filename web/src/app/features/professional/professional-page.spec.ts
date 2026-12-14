import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ProfessionalPage } from './professional-page';

describe('ProfessionalPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ProfessionalPage], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });

  it('sin perfil (404) ofrece crearlo y permite aceptar una invitación', async () => {
    const fixture = TestBed.createComponent(ProfessionalPage);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/specialties').flush([{ code: 'BARBERIA', name: 'Barbería' }]);
    http.expectOne('/api/v1/me/professional-profile').flush({ code: 'NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    http.expectOne('/api/v1/me/engagements').flush([
      { engagementId: 'e1', businessId: 'b1', businessName: 'Barbería A', status: 'INVITED', branchNames: [] },
    ]);
    // La agenda embebida tiene su propia prueba; aquí solo se responden sus peticiones.
    http.match((r) => r.url === '/api/v1/me/agenda').forEach((r) => r.flush({ from: '', to: '', entries: [], warnings: [], notice: '' }));
    http.match((r) => r.url === '/api/v1/me/independent-workspace/schedule').forEach((r) => r.flush({ code: 'X' }, { status: 409, statusText: 'Conflict' }));
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('button[type=submit]')?.textContent).toContain('Crear perfil');
    expect(el.textContent).toContain('Invitación pendiente');

    const accept = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Aceptar'))!;
    accept.click();
    const req = http.expectOne('/api/v1/me/engagements/e1/accept');
    expect(req.request.method).toBe('POST');
    req.flush({});
    // La recarga queda pendiente en HttpClient: esperar solo a que el await interno avance.
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    http.expectOne('/api/v1/me/engagements').flush([
      { engagementId: 'e1', businessId: 'b1', businessName: 'Barbería A', status: 'ACTIVE', branchNames: ['Centro'] },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Activo');
    const show = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Ver relación'))!;
    show.click();
    fixture.detectChanges();
    http.expectOne('/api/v1/me/engagements/e1/relationship').flush({
      engagementId: 'e1', businessId: 'b1', businessName: 'Barbería A', status: 'ACTIVE', invitedAt: '2026-12-01T10:00:00-05:00',
      respondedAt: '2026-12-02T10:00:00-05:00', endedAt: null, branches: ['Centro'],
      services: [{ name: 'Corte', durationMinutes: 30, price: 25000, currency: 'COP', ownPrice: false }],
      shifts: [{ branchName: 'Centro', weekday: 1, from: '08:00', to: '12:00' }],
      stats: { completed: 3, upcoming: 1, noShows: 0, cancelled: 1, completedValue: 75000, currency: 'COP' },
      recent: [], notice: 'Vista privada',
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const detail = el.querySelector('[data-testid="engagement-detail"]')?.textContent ?? '';
    expect(detail).toContain('3 atenciones completadas');
    expect(detail).toContain('Lunes 08:00–12:00');
    expect(el.textContent).toContain('Centro');
    http.verify();
  });
});
