import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CheckIn } from './check-in';

describe('CheckIn', () => {
  it('envía el código y muestra el turno que quedó en atención', async () => {
    TestBed.configureTestingModule({ imports: [CheckIn], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(CheckIn);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const input = el.querySelector('[data-testid="check-in-code"]') as HTMLInputElement;
    input.value = 'k7m3xa';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const done = fixture.componentInstance.submit();
    const req = TestBed.inject(HttpTestingController).expectOne('/api/v1/check-ins');
    expect(req.request.body).toEqual({ code: 'k7m3xa' });
    req.flush({ kind: 'QUEUE_TICKET', appointment: null,
      ticket: { number: 7, customerName: 'Ana', services: [{ serviceId: 's', name: 'Corte', minutes: 30 }] } });
    await done;
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="check-in-ok"]')!.textContent).toContain('Turno #7 de Ana validado');
  });
});
