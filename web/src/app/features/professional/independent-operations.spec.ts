import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { IndependentOperations } from './independent-operations';

describe('IndependentOperations', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));

  it('en Agenda muestra solo la fila del día y no pide el lugar', async () => {
    const fixture = TestBed.createComponent(IndependentOperations);
    fixture.componentRef.setInput('show', 'queue');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectNone('/api/v1/me/independent-workspace/place');
    http.expectOne((r) => r.url.includes('/me/independent-workspace/queue')).flush({ settings: { status: 'CLOSED' }, tickets: [] });
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Mi fila de hoy');
    expect(text).not.toContain('Dónde atiendo');
  });

  it('en Ajustes muestra solo el lugar y avisa que la fila está en Agenda', async () => {
    const fixture = TestBed.createComponent(IndependentOperations);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectNone((r) => r.url.includes('/queue'));
    http.expectOne('/api/v1/me/independent-workspace/place').flush({ placeAddress: null, placeReference: null, homeServiceArea: null });
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Dónde atiendo');
    expect(text).not.toContain('Mi fila de hoy');
    expect(text).toContain('se maneja en Agenda');
  });
});
