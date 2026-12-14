import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { QueueLines } from './queue-lines';
import { QueueBoard } from '../../core/api/api.models';

describe('QueueLines', () => {
  it('muestra cada fila con semáforo, espera, nombres y promedio, y guarda los grupos de servicios', async () => {
    TestBed.configureTestingModule({ imports: [QueueLines], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(QueueLines);
    const board = {
      branchId: 'b1', branchName: 'Centro', queueEnabled: true, date: '2026-12-14', professionals: [], tickets: [],
      settings: {} as QueueBoard['settings'],
      lines: [
        { lineId: 'l1', name: 'Corte', serviceIds: ['s1', 's2'], serviceNames: ['Corte', 'Corte + Barba'], load: 'MEDIUM',
          loadMessage: '', waiting: 2, waitingNames: ['Ana', 'Luis'], avgWaitMinutes: 12 },
        { lineId: null, name: 'Fila general', serviceIds: ['s3'], serviceNames: ['Cepillado'], load: 'LOW',
          loadMessage: '', waiting: 0, waitingNames: [], avgWaitMinutes: null },
      ],
    } as QueueBoard;
    fixture.componentRef.setInput('branchId', 'b1');
    fixture.componentRef.setInput('board', board);
    fixture.detectChanges();
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/public/branches/b1/queue').flush({
      services: [
        { serviceId: 's1', name: 'Corte', minutes: 30, available: true },
        { serviceId: 's2', name: 'Corte + Barba', minutes: 60, available: true },
        { serviceId: 's3', name: 'Cepillado', minutes: 40, available: true },
      ],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const cards = el.querySelectorAll('[data-testid="queue-line"]');
    expect(cards.length).toBe(2);
    expect(cards[0]!.textContent).toContain('2 en espera');
    expect(cards[0]!.textContent).toContain('12 min');
    expect(cards[0]!.textContent).toContain('Luis');

    (el.querySelector('details') as HTMLDetailsElement).open = true;
    fixture.detectChanges();
    const save = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Guardar filas'))!;
    save.click();
    const put = http.expectOne('/api/v1/branches/b1/queue/lines');
    expect(put.request.body).toEqual({ lines: [{ id: 'l1', name: 'Corte', serviceIds: ['s1', 's2'] }] });
    put.flush(board);
    http.verify();
  });
});
