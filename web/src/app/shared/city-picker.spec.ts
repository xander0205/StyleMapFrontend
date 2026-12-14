import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CityPicker } from './city-picker';
import { BranchDirectory } from '../features/booking/branch-directory';

const CARTAGENA = { id: 'cartagena-bolivar', name: 'Cartagena', department: 'Bolívar', label: 'Cartagena, Bolívar', branchCount: 2 };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('CityPicker (autocompletar de ciudades)', () => {
  it('sugiere ciudades con departamento y se elige con el teclado', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(CityPicker);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('input[role=combobox]') as HTMLInputElement;

    input.value = 'cart';
    input.dispatchEvent(new Event('input'));
    await wait(250);
    const req = http.expectOne((r) => r.url === '/api/v1/public/cities');
    expect(req.request.params.get('q')).toBe('cart');
    req.flush([CARTAGENA]);
    fixture.detectChanges();

    expect(input.getAttribute('aria-expanded')).toBe('true');
    const option = el.querySelector('[role=option]') as HTMLElement;
    expect(option.textContent).toContain('Cartagena');
    expect(option.textContent).toContain('Bolívar');
    expect(option.textContent).toContain('2 sedes');

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.selected()).toEqual(CARTAGENA);
    expect(input.value).toBe('Cartagena, Bolívar');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    http.verify();
  });

  it('en Explorar, elegir la ciudad filtra la búsqueda por su id', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(BranchDirectory);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/specialties').flush([]);
    http.expectOne((r) => r.url === '/api/v1/public/search/branches').flush({ items: [], page: 0, size: 20, total: 0 });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('input[role=combobox]') as HTMLInputElement;
    input.value = 'cart';
    input.dispatchEvent(new Event('input'));
    await wait(250);
    http.expectOne((r) => r.url === '/api/v1/public/cities').flush([CARTAGENA]);
    fixture.detectChanges();
    (el.querySelector('[role=option]') as HTMLElement).dispatchEvent(new MouseEvent('mousedown'));
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === '/api/v1/public/search/branches');
    expect(req.request.params.get('cityId')).toBe('cartagena-bolivar');
    expect(req.request.params.has('city')).toBe(false);
    req.flush({ items: [{ id: 'b9', businessName: 'Spa D', name: 'Bocagrande', addressLine: 'Av San Martin', city: 'Cartagena',
      department: 'Bolívar', logoUrl: '/api/v1/public/media/x', latitude: null, longitude: null, distanceKm: null, rating: null,
      reviewCount: 0, priceFrom: null, currency: null, matchedServices: [], appointmentsEnabled: true, queueEnabled: false }],
      page: 0, size: 20, total: 1 });
    await fixture.whenStable();
    fixture.detectChanges();
    const card = el.querySelector('[data-testid="branch-card"]') as HTMLElement;
    expect(card.textContent).toContain('Cartagena, Bolívar');
    expect((card.querySelector('app-avatar img') as HTMLImageElement).getAttribute('src')).toBe('/api/v1/public/media/x');
    http.verify();
  });
});
