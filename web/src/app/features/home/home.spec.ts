import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Home } from './home';

describe('Home', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Home], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });

  it('muestra la API conectada cuando /api/v1/system/info responde', async () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/v1/system/info').flush({
      name: 'StyleMap API', version: '0.0.1', serverTimeUtc: '2026-12-10T20:00:00Z',
      defaultTimezone: 'America/Bogota', defaultCurrency: 'COP', defaultLocale: 'es-CO',
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid=api-status]').textContent).toContain('API conectada');
  });

  it('muestra un error claro si la API no responde', async () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/v1/system/info')
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid=api-status]').textContent).toContain('API no disponible');
  });
});
