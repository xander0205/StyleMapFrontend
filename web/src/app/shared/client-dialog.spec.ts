import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ClientDialog } from './client-dialog';

const ticket = (n: number, name: string, status: string, line: string | null, position: number | null) => ({
  id: 't' + n, number: n, status, branchId: 'b1', branchName: 'Centro', strategy: 'SHARED',
  services: [{ serviceId: 's1', name: 'Corte', minutes: 30 }], position, etaFrom: '2026-12-14T10:00:00-05:00', etaTo: null,
  professionalUserId: null, professionalName: null, assignmentReason: null, priority: 0, priorityReason: null, extraMinutes: 0,
  joinedAt: '2026-12-14T09:00:00-05:00', calledAt: null, startedAt: null, finishedAt: null, customerName: name, notice: '',
  lineId: line, lineName: line,
});

async function settle(fixture: { detectChanges(): void }) {
  for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r));
  fixture.detectChanges();
}

describe('ClientDialog', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));

  it('lista quién está en la fila, agrupado por fila y sin los turnos ya cerrados', () => {
    const fixture = TestBed.createComponent(ClientDialog);
    fixture.detectChanges();
    fixture.componentInstance.openQueueList('Quién está en la fila', [
      ticket(1, 'Ana Ruiz', 'WAITING', null, 2), ticket(2, 'Luis Gil', 'IN_SERVICE', null, null),
      ticket(3, 'Eva Paz', 'WAITING', 'Corte rápido', 1), ticket(4, 'Ya Atendido', 'DONE', null, null),
    ] as never);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const people = Array.from(el.querySelectorAll('[data-testid="cd-person"]')).map((li) => li.textContent ?? '');
    expect(people.length).toBe(3);
    expect(people[0]).toContain('Luis Gil'); // en atención primero
    expect(el.textContent).toContain('Corte rápido');
    expect(el.textContent).not.toContain('Ya Atendido');
  });

  it('abre la cita pidiéndola al servidor y muestra el cliente', async () => {
    const fixture = TestBed.createComponent(ClientDialog);
    fixture.detectChanges();
    const done = fixture.componentInstance.openAppointment('a1');
    TestBed.inject(HttpTestingController).expectOne('/api/v1/appointments/a1').flush({
      id: 'a1', status: 'CONFIRMED', contextName: 'Barberia Centro', startsAt: '2026-12-14T10:00:00-05:00',
      endsAt: '2026-12-14T10:30:00-05:00', customerName: 'Ana Ruiz', customerEmail: 'ana@ejemplo.test', notes: 'Llego en bici',
      items: [{ id: 'i1', serviceName: 'Corte', professionalName: 'Nico', startsAt: '2026-12-14T10:00:00-05:00' }],
    });
    await done;
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="cd-name"]')?.textContent).toContain('Ana Ruiz');
    expect(el.textContent).toContain('Llego en bici');
    expect(el.textContent).toContain('Corte · Nico');
  });
});
