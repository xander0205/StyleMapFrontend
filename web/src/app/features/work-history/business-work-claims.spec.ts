import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BusinessWorkClaims } from './business-work-claims';

async function settle(fixture: { detectChanges(): void }) {
  for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r));
  fixture.detectChanges();
}

describe('BusinessWorkClaims', () => {
  it('verifica la experiencia con una reseña opcional', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(BusinessWorkClaims);
    fixture.componentRef.setInput('businessId', 'b1');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/businesses/b1/work-history-claims').flush([{ id: 'c1', professionalUserId: 'u1',
      professionalName: 'Ana', roleTitle: 'Colorista', startedOn: '2022-03-01', endedOn: null, status: 'PENDING',
      businessRating: null, businessComment: null }]);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Ana · Colorista');
    const select = el.querySelector('select') as HTMLSelectElement;
    select.value = '5';
    select.dispatchEvent(new Event('change'));
    const input = el.querySelector('input[type="text"]') as HTMLInputElement;
    input.value = 'Muy puntual';
    input.dispatchEvent(new Event('input'));
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Verificar'))!.click();
    const req = http.expectOne('/api/v1/businesses/b1/work-history-claims/c1/verify');
    expect(req.request.body).toEqual({ rating: 5, comment: 'Muy puntual' });
    req.flush({});
    await settle(fixture);
    http.expectOne('/api/v1/businesses/b1/work-history-claims').flush([]);
    await settle(fixture);
    expect(el.textContent).toContain('verificada');
    http.verify();
  });
});
