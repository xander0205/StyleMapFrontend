import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BranchQr, posterHtml } from './branch-qr';
import { BranchView } from '../../core/api/api.models';

const branch: BranchView = {
  id: 'b1', businessId: 'n1', name: 'Centro', addressLine: 'Cl 1', city: 'Bogotá', countryCode: 'CO',
  timezone: 'America/Bogota', appointmentsEnabled: true, queueEnabled: true, onlineBookingEnabled: true,
  status: 'ACTIVE', operatingContextId: 'c1', version: 3, slug: 'barberia-centro',
};

describe('BranchQr', () => {
  it('muestra los dos QR (reservas y fila) con el enlace corto y guarda un enlace nuevo con la versión', async () => {
    TestBed.configureTestingModule({ imports: [BranchQr], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(BranchQr);
    fixture.componentRef.setInput('branch', branch);
    fixture.componentRef.setInput('businessName', 'Barbería');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const captions = Array.from(el.querySelectorAll('figcaption')).map((c) => c.textContent ?? '');
    expect(captions.length).toBe(2);
    expect(captions[0]).toContain('/s/barberia-centro');
    expect(captions[1]).toContain('/s/barberia-centro?accion=turno');

    const input = el.querySelector<HTMLInputElement>('[data-testid="slug-input"]')!;
    input.value = 'barberia-la-70';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('[data-testid="slug-save"]')!.click();

    const req = TestBed.inject(HttpTestingController).expectOne('/api/v1/branches/b1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.headers.get('If-Match')).toBe('"3"');
    expect(req.request.body).toEqual({ slug: 'barberia-la-70' });
  });

  it('solo ofrece el QR de reservas si la sede no tiene fila', () => {
    TestBed.configureTestingModule({ imports: [BranchQr], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(BranchQr);
    fixture.componentRef.setInput('branch', { ...branch, queueEnabled: false });
    fixture.componentRef.setInput('businessName', 'Barbería');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('figcaption').length).toBe(1);
  });
});

describe('posterHtml', () => {
  it('arma el afiche con el texto según el QR, el tamaño de hoja y escapa los nombres', () => {
    const fila = posterHtml({ business: 'Spa <Rosa>', branch: 'Norte', logoUrl: null, qr: 'data:image/png;base64,x',
      url: 'stylemap.inserticsas.com/s/spa-norte?accion=turno', kind: 'fila', size: 'media-carta' });
    expect(fila).toContain('Escanea para tomar tu turno');
    expect(fila).toContain('size: 5.5in 8.5in');
    expect(fila).toContain('Spa &lt;Rosa&gt;');
    expect(fila).not.toContain('class="logo"');

    const reservas = posterHtml({ business: 'Spa', branch: 'Norte', logoUrl: '/api/v1/images/1', qr: 'data:x',
      url: 'stylemap.inserticsas.com/s/spa-norte', kind: 'reservas', size: 'carta' });
    expect(reservas).toContain('Reserva o toma tu turno aquí');
    expect(reservas).toContain('size: letter');
    expect(reservas).toContain('class="logo"');
  });
});
