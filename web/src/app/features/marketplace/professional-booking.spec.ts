import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ProfessionalBooking } from './professional-booking';

async function settle(fixture: { detectChanges(): void }): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
  }
}

describe('ProfessionalBooking', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProfessionalBooking],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('muestra una pestaña por agenda y la del negocio reserva a cargo de ese negocio', async () => {
    const fixture = TestBed.createComponent(ProfessionalBooking);
    fixture.componentRef.setInput('userId', 'u1');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/public/professionals/u1/agendas').flush({
      professionalUserId: 'u1',
      displayName: 'Sofia',
      agendas: [
        { type: 'INDEPENDENT', branchId: null, businessName: null, name: 'Sofia a domicilio', city: null, appointments: true,
          queue: false, serviceModes: ['AT_HOME', 'AT_PLACE'], homeServiceArea: 'Chapinero' },
        { type: 'BUSINESS_BRANCH', branchId: 'b1', businessName: 'Estetica C', name: 'Usaquen', city: 'Bogota',
          appointments: true, queue: true, serviceModes: [], homeServiceArea: null },
      ],
    });
    await settle(fixture);
    http.expectOne('/api/v1/public/professionals/u1/independent-services')
      .flush([{ id: 's1', name: 'Uñas', durationMinutes: 60, price: 50000, currency: 'COP' }]);
    await settle(fixture);
    const el: HTMLElement = fixture.nativeElement;
    const tabs = [...el.querySelectorAll('[role=tab]')].map((t) => t.textContent?.trim());
    expect(tabs).toEqual(['Independiente', 'Estetica C · Usaquen']);
    expect(el.textContent).toContain('A domicilio');
    expect(el.textContent).toContain('cubre Chapinero');

    // Elegir a domicilio pide la dirección del cliente.
    (el.querySelectorAll('input[type=radio]')[0] as HTMLInputElement).click();
    await settle(fixture);
    expect(el.querySelector('[data-testid=home-address]')).not.toBeNull();

    (el.querySelectorAll('[role=tab]')[1] as HTMLButtonElement).click();
    await settle(fixture);
    const link = el.querySelector('a.button') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/reservar/b1?profesional=u1');
    expect(el.textContent).toContain('quedan a cargo de Estetica C');
    expect(el.textContent).toContain('Tomar turno en la fila de hoy');
  });
});
