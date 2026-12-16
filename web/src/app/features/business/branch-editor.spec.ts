import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BranchEditor, parseLocation } from './branch-editor';
import { BranchView } from '../../core/api/api.models';

const branch: BranchView = {
  id: 'b1', businessId: 'n1', name: 'Centro', addressLine: 'Cl 1', city: 'Bogotá', countryCode: 'CO',
  timezone: 'America/Bogota', appointmentsEnabled: true, queueEnabled: false, onlineBookingEnabled: true,
  status: 'ACTIVE', operatingContextId: 'c1', version: 2, slug: 'centro', phone: null, latitude: null, longitude: null,
};

async function setup(b: BranchView) {
  TestBed.configureTestingModule({ imports: [BranchEditor], providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(BranchEditor);
  fixture.componentRef.setInput('branch', b);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
}

function type(el: HTMLElement, selector: string, value: string) {
  const input = el.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('BranchEditor', () => {
  it('envía solo lo que cambió, con la versión de la sede', async () => {
    const { fixture, el, http } = await setup(branch);
    type(el, '[data-testid="edit-name"]', 'Centro Histórico');
    type(el, 'input[name="phone"]', '300 123 4567');
    type(el, 'input[name="location"]', '10.4236, -75.5478');
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('[data-testid="edit-save"]')!.click();
    const req = http.expectOne('/api/v1/branches/b1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.headers.get('If-Match')).toBe('"2"');
    expect(req.request.body).toEqual({ name: 'Centro Histórico', phone: '300 123 4567', latitude: 10.4236, longitude: -75.5478 });
  });

  it('antes de cerrar muestra las citas y turnos pendientes y cierra sin cancelarlos', async () => {
    const { fixture, el, http } = await setup(branch);
    el.querySelector<HTMLButtonElement>('[data-testid="close-start"]')!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('[data-testid="close-review"]')!.click();
    http.expectOne('/api/v1/branches/b1/closure-impact').flush({ futureAppointments: 3, activeTickets: 1, customers: 4 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('3 cita(s) futura(s) y 1 turno(s) activo(s)');
    expect(el.textContent).toContain('No se cancelan');
    el.querySelector<HTMLButtonElement>('[data-testid="close-confirm"]')!.click();
    const req = http.expectOne('/api/v1/branches/b1/close');
    expect(req.request.body).toEqual({ permanent: false, reopensOn: null, reason: null, confirmation: undefined });
  });

  it('cerrada temporalmente: reabrir es un clic y ofrece avisar a los clientes', async () => {
    const { fixture, el, http } = await setup({ ...branch, status: 'TEMPORARILY_CLOSED', reopensOn: '2027-01-10',
      closureReason: 'Remodelación', closedAt: '2026-12-16T05:00:00Z' });
    http.expectOne('/api/v1/branches/b1/closure-impact').flush({ futureAppointments: 2, activeTickets: 0, customers: 2 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Remodelación');
    expect(el.querySelector('[data-testid="notify"]')!.textContent).toContain('Avisar a 2 cliente(s)');
    el.querySelector<HTMLButtonElement>('[data-testid="reopen"]')!.click();
    expect(http.expectOne('/api/v1/branches/b1/reopen').request.method).toBe('POST');
  });
});

describe('parseLocation', () => {
  it('lee "latitud, longitud" y rechaza valores fuera de rango', () => {
    expect(parseLocation('4.676, -74.048')).toEqual([4.676, -74.048]);
    expect(parseLocation('  ')).toBeNull();
    expect(parseLocation('91, 10')).toBe('invalid');
    expect(parseLocation('Bogotá')).toBe('invalid');
  });
});
