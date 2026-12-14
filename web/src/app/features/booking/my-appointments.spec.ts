import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MyAppointments } from './my-appointments';
import { Appointment } from '../../core/api/api.models';

function appt(id: string, status: Appointment['status'], startsAt: string, cancellableUntil: string): Appointment {
  return {
    id, status, contextId: 'c', contextType: 'BUSINESS_BRANCH', contextName: 'Sede Centro', branchId: 'b',
    timezone: 'America/Bogota', startsAt, endsAt: startsAt, totalPrice: 25000, currency: 'COP', holdExpiresAt: null,
    cancellableUntil, notes: null, rescheduledFromId: null, customerName: 'Cliente', customerEmail: null,
    items: [{ id: 'i', sequence: 1, serviceId: 's', serviceName: 'Corte', professionalUserId: 'p', professionalName: 'Pablo',
      startsAt, endsAt: startsAt, durationMinutes: 30, price: 25000, currency: 'COP', assignmentMode: 'AUTOMATIC', assignmentReason: null }],
  };
}

async function render(part: string, appts: Appointment[], tickets: unknown[] = []) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const fixture = TestBed.createComponent(MyAppointments);
  fixture.componentRef.setInput('part', part);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/v1/me/appointments').flush(appts);
  http.expectOne('/api/v1/me/queue-tickets').flush(tickets);
  if (part === 'turnos') http.expectOne('/api/v1/me/waitlist').flush([]);
  if (part === 'historial') http.expectOne('/api/v1/me/reviewable').flush([]);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

describe('MyAppointments', () => {
  it('turnos: solo las próximas, de a 5, y cancelar solo dentro de la política', async () => {
    const list = [
      appt('a', 'CONFIRMED', '2099-01-10T09:00:00-05:00', '2099-01-10T07:00:00-05:00'),
      appt('b', 'CONFIRMED', '2099-01-11T09:00:00-05:00', '2000-01-01T07:00:00-05:00'),
      ...[12, 13, 14, 15].map((d) => appt('x' + d, 'CONFIRMED', `2099-01-${d}T09:00:00-05:00`, '2099-01-01T07:00:00-05:00')),
      appt('c', 'COMPLETED', '2020-01-10T09:00:00-05:00', '2020-01-10T07:00:00-05:00'),
    ];
    const { el, fixture, http } = await render('turnos', list);
    const upcoming = el.querySelectorAll('[data-testid="upcoming"]');
    expect(upcoming.length).toBe(5);
    expect(upcoming[0].querySelector('button')?.textContent).toContain('Cancelar');
    expect(upcoming[1].querySelector('button')).toBeNull();
    expect(el.textContent).not.toContain('Completada');
    expect(el.textContent).toContain('Página 1 de 2');
    (Array.from(el.querySelectorAll('nav.pager button')).find((b) => b.textContent?.includes('Siguiente')) as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('[data-testid="upcoming"]').length).toBe(1);
    http.verify();
  });

  it('historial: atendidas, vencidas (confirmadas que ya pasaron) y turnos de fila cerrados, lo más reciente primero', async () => {
    const { el, http } = await render('historial', [
      appt('a', 'CONFIRMED', '2099-01-10T09:00:00-05:00', '2099-01-10T07:00:00-05:00'),
      appt('c', 'COMPLETED', '2020-01-10T09:00:00-05:00', '2020-01-10T07:00:00-05:00'),
      appt('v', 'CONFIRMED', '2021-03-01T09:00:00-05:00', '2021-03-01T07:00:00-05:00'),
    ], [{ id: 't1', number: 7, status: 'COMPLETED', branchName: 'Sede Norte', joinedAt: '2022-05-05T10:00:00-05:00', services: [{ name: 'Barba' }] }]);
    const rows = Array.from(el.querySelectorAll('[data-testid="history"]')).map((r) => r.textContent ?? '');
    expect(rows.length).toBe(3);
    expect(rows[0]).toContain('Turno de fila #7');
    expect(rows[1]).toContain('Vencida');
    expect(rows[2]).toContain('Completada');
    http.verify();
  });
});
