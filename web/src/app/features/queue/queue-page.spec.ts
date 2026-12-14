import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { QueuePage } from './queue-page';

describe('QueuePage', () => {
  it('toma turno con Idempotency-Key y muestra posición y rango estimado', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(QueuePage);
    fixture.componentRef.setInput('branchId', 'b1');
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/v1/public/branches/b1/queue').flush({
      branchId: 'b1', branchName: 'Centro', accepting: true, status: 'OPEN', strategy: 'SHARED',
      allowProfessionalChoice: true, waiting: 2, notice: 'Tiempo estimado',
    });
    http.expectOne('/api/v1/public/branches/b1/catalog').flush([
      { serviceId: 's1', category: null, name: 'Corte', description: null, price: 25000, durationMinutes: 30, currency: 'COP', professionals: [] },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('input[type=checkbox]') as HTMLInputElement).click();
    fixture.detectChanges();
    (el.querySelector('[data-testid="join-queue"]') as HTMLButtonElement).click();
    http.expectOne((r) => r.url === '/api/v1/me/schedule-conflicts').flush({ overlaps: [], notice: '' });
    await new Promise((r) => setTimeout(r));
    const req = http.expectOne('/api/v1/queue-tickets');
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(req.request.body).toEqual({ branchId: 'b1', serviceIds: ['s1'], preferredProfessionalUserId: null });
    req.flush({
      id: 't1', number: 7, status: 'WAITING', branchId: 'b1', branchName: 'Centro', strategy: 'SHARED',
      services: [{ serviceId: 's1', name: 'Corte', minutes: 30 }], position: 3,
      etaFrom: '2026-12-14T09:30:00-05:00', etaTo: '2026-12-14T09:40:00-05:00', professionalUserId: null,
      professionalName: null, assignmentReason: null, priority: 0, priorityReason: null, extraMinutes: 0,
      joinedAt: '2026-12-14T09:00:00-05:00', calledAt: null, startedAt: null, finishedAt: null, customerName: null,
      notice: 'Tiempo estimado: no es una hora garantizada.',
    });
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    const live = el.querySelector('[data-testid="live-ticket"]')?.textContent ?? '';
    expect(live).toContain('#7');
    expect(live).toContain('09:30');
    expect(live).toContain('09:40');
    http.verify();
  });

  it('si hoy tiene otra cita, avisa y pide reconfirmar antes de entrar a la fila (no la bloquea)', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(QueuePage);
    fixture.componentRef.setInput('branchId', 'b1');
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/v1/public/branches/b1/queue').flush({
      branchId: 'b1', branchName: 'Centro', accepting: true, status: 'OPEN', strategy: 'SHARED',
      allowProfessionalChoice: false, waiting: 0, notice: 'Tiempo estimado',
    });
    http.expectOne('/api/v1/public/branches/b1/catalog').flush([
      { serviceId: 's1', category: null, name: 'Corte', description: null, price: 25000, durationMinutes: 30, currency: 'COP', professionals: [] },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('input[type=checkbox]') as HTMLInputElement).click();
    fixture.detectChanges();
    (el.querySelector('[data-testid="join-queue"]') as HTMLButtonElement).click();
    http.expectOne((r) => r.url === '/api/v1/me/schedule-conflicts').flush({
      overlaps: [{ kind: 'APPOINTMENT', id: 'a1', place: 'Laura Libre', startsAt: '2026-12-14T11:00:00-05:00',
        endsAt: '2026-12-14T12:00:00-05:00', estimated: false, services: 'Uñas' }],
      notice: '',
    });
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    const warning = el.querySelector('[data-testid="overlap-warning"]')?.textContent ?? '';
    expect(warning).toContain('Laura Libre');
    expect(warning).toContain('11:00');
    expect(warning).toContain('no cancela nada');
    http.expectNone('/api/v1/queue-tickets');

    (el.querySelector('[data-testid="overlap-proceed"]') as HTMLButtonElement).click();
    const req = http.expectOne('/api/v1/queue-tickets');
    expect(req.request.body.serviceIds).toEqual(['s1']);
    http.verify();
  });

  it('con la fila llena muestra el semáforo en rojo y no deja entrar', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(QueuePage);
    fixture.componentRef.setInput('branchId', 'b1');
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/v1/public/branches/b1/queue').flush({
      branchId: 'b1', branchName: 'Kennedy', accepting: true, status: 'OPEN', strategy: 'SHARED',
      allowProfessionalChoice: false, waiting: 5, notice: 'Tiempo estimado', load: 'FULL',
      loadMessage: 'La fila de hoy esta llena: los turnos en espera cubren el horario que queda.',
      services: [{ serviceId: 's1', name: 'Corte y color', minutes: 120, available: false }],
    });
    http.expectOne('/api/v1/public/branches/b1/catalog').flush([
      { serviceId: 's1', category: null, name: 'Corte y color', description: null, price: 90000, durationMinutes: 120, currency: 'COP', professionals: [] },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="queue-light"]')?.className).toContain('ql-FULL');
    expect(el.querySelector('[data-testid="queue-light"]')?.textContent).toContain('fila llena por hoy');
    expect(el.querySelector('[data-testid="queue-full"]')?.textContent).toContain('ya no quedan cupos');
    expect(el.querySelector('[data-testid="join-queue"]')).toBeNull();
    http.verify();
  });
});
