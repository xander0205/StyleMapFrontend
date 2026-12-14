import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BookingNotice } from './booking-notice';

describe('BookingNotice', () => {
  it('ofrece 15, 30, 45 y 60 minutos y guarda una sola opción conservando el resto de la política', async () => {
    TestBed.configureTestingModule({ imports: [BookingNotice], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(BookingNotice);
    fixture.detectChanges();
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    const policy = { minNoticeMinutes: 60, cancellationCutoffMinutes: 120, holdMinutes: 10, noShowToleranceMinutes: 10, professionalCanMarkNoShow: false };
    http.expectOne('/api/v1/me/independent-workspace/booking-policy').flush(policy);
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const radios = Array.from(el.querySelectorAll<HTMLInputElement>('[data-testid="notice-option"]'));
    expect(radios.map((r) => r.parentElement!.textContent!.trim())).toEqual(['15 min', '30 min', '45 min', '60 min']);
    expect(radios[3]!.checked).toBe(true);

    radios[1]!.click();
    const put = http.expectOne('/api/v1/me/independent-workspace/booking-policy');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ ...policy, minNoticeMinutes: 30 });
    put.flush({ ...policy, minNoticeMinutes: 30 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('desde 30 minutos');
    http.verify();
  });
});
