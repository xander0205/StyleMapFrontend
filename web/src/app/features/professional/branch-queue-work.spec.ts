import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BranchQueueWork } from './branch-queue-work';
import { Session } from '../../core/auth/session';

async function settle(fixture: { detectChanges(): void }): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
  }
}

const ticket = (o: object) => ({ id: 't1', number: 7, status: 'CALLED', branchId: 'b1', branchName: 'Centro', customerName: 'Tomas',
  services: [{ serviceId: 's1', name: 'Corte', minutes: 30 }], position: null, etaFrom: null, etaTo: null,
  professionalUserId: 'p1', professionalName: 'Pablo', notice: '', ...o });

describe('BranchQueueWork', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [BranchQueueWork], providers: [provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(Session).user.set({ id: 'p1', email: 'p@x', fullName: 'Pablo', locale: 'es-CO', timezone: 'America/Bogota', roles: [] });
  });

  it('el profesional llama al siguiente en su sede y empieza su turno', async () => {
    const fixture = TestBed.createComponent(BranchQueueWork);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/me/queue-branches').flush([{ branchId: 'b1', businessName: 'Barberia A', branchName: 'Centro', status: 'OPEN' }]);
    await settle(fixture);
    http.expectOne((r) => r.url === '/api/v1/me/queue-work' && r.params.get('branchId') === 'b1').flush([]);
    await settle(fixture);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Barberia A · Centro');

    (el.querySelector('[data-testid="call-next-branch"]') as HTMLButtonElement).click();
    const call = http.expectOne('/api/v1/branches/b1/queue/call-next');
    expect(call.request.body).toEqual({ professionalUserId: 'p1' });
    call.flush(ticket({}));
    await settle(fixture);
    http.expectOne((r) => r.url === '/api/v1/me/queue-work').flush([ticket({})]);
    await settle(fixture);
    expect(el.textContent).toContain('Llamaste el turno #7.');

    const start = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Empezar'))!;
    start.click();
    http.expectOne('/api/v1/queue-tickets/t1/start').flush(ticket({ status: 'IN_SERVICE' }));
    await settle(fixture);
    http.expectOne((r) => r.url === '/api/v1/me/queue-work').flush([ticket({ status: 'IN_SERVICE' })]);
    await settle(fixture);
    expect(Array.from(el.querySelectorAll('button')).some((b) => b.textContent?.includes('Terminar'))).toBe(true);
    http.verify();
  });

  it('no muestra nada si no trabaja en sedes con fila', async () => {
    const fixture = TestBed.createComponent(BranchQueueWork);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/me/queue-branches').flush([]);
    await settle(fixture);
    http.match(() => true);
    expect(fixture.nativeElement.textContent.trim()).toBe('');
  });
});
