import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProfessionalServices } from './professional-services';

async function settle(fixture: { detectChanges(): void }): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
  }
}

describe('ProfessionalServices', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ProfessionalServices], providers: [provideHttpClient(), provideHttpClientTesting()] });
  });

  it('guarda precio y duración propios del profesional en este negocio', async () => {
    const fixture = TestBed.createComponent(ProfessionalServices);
    fixture.componentRef.setInput('engagementId', 'e1');
    fixture.componentRef.setInput('name', 'Ana');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/business-professionals/e1/services').flush([
      { serviceId: 's1', name: 'Corte', basePrice: 30000, baseDurationMinutes: 30, currency: 'COP', enabled: true, priceOverride: null, durationOverride: null },
      { serviceId: 's2', name: 'Barba', basePrice: 20000, baseDurationMinutes: 20, currency: 'COP', enabled: false, priceOverride: null, durationOverride: null },
    ]);
    await settle(fixture);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('[data-testid="pro-service"]').length).toBe(2);

    const [price, minutes] = Array.from(el.querySelectorAll<HTMLInputElement>('[data-testid="pro-service"]:first-child input[type="number"]'));
    price.value = '32000';
    price.dispatchEvent(new Event('input'));
    minutes.value = '40';
    minutes.dispatchEvent(new Event('input'));
    (el.querySelector('[data-testid="pro-service"] button') as HTMLButtonElement).click();
    const put = http.expectOne('/api/v1/business-professionals/e1/services/s1');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ priceOverride: 32000, durationOverride: 40 });
    put.flush(null);
    await settle(fixture);
    http.expectOne('/api/v1/business-professionals/e1/services').flush([]);
    await settle(fixture);
    expect(el.textContent).toContain('Guardado: Corte.');

    http.verify();
  });

  it('desmarcar un servicio lo quita del profesional', async () => {
    const fixture = TestBed.createComponent(ProfessionalServices);
    fixture.componentRef.setInput('engagementId', 'e1');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/business-professionals/e1/services').flush([
      { serviceId: 's1', name: 'Corte', basePrice: 30000, baseDurationMinutes: 30, currency: 'COP', enabled: true, priceOverride: 35000, durationOverride: null },
    ]);
    await settle(fixture);
    const box = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
    box.checked = false;
    box.dispatchEvent(new Event('change'));
    const del = http.expectOne('/api/v1/business-professionals/e1/services/s1');
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
    await settle(fixture);
    http.expectOne('/api/v1/business-professionals/e1/services').flush([]);
    http.verify();
  });
});
