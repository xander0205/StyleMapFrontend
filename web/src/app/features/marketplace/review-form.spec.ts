import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ReviewForm } from './review-form';

describe('ReviewForm', () => {
  it('califica la sede de una atención completada y no permite enviar sin estrellas', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(ReviewForm);
    fixture.componentRef.setInput('item', {
      sourceType: 'APPOINTMENT', sourceId: 'a1', contextName: 'Barberia A - Centro', branchId: 'b1',
      attendedAt: '2026-12-11T09:00:00-05:00', services: 'Corte',
      targets: [{ targetType: 'BRANCH', professionalUserId: null, name: 'Centro', reviewId: null, rating: null }],
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const send = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Enviar'))!;
    expect(send.disabled).toBe(true);
    (el.querySelectorAll('button.star')[3] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(send.disabled).toBe(false);
    send.click();
    const http = TestBed.inject(HttpTestingController);
    const req = http.expectOne('/api/v1/reviews');
    expect(req.request.body).toEqual({
      sourceType: 'APPOINTMENT', sourceId: 'a1', targetType: 'BRANCH', professionalUserId: null, rating: 4, comment: null,
    });
    req.flush({});
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    expect(el.textContent).toContain('Calificaste con 4');
    http.verify();
  });
});
