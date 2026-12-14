import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ContactDetails } from './contact-details';

describe('ContactDetails', () => {
  it('muestra el correo de la cuenta sin poder cambiarlo y guarda teléfono, dirección y correo alterno', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(ContactDetails);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/me/contact').flush({ email: 'ana@demo.test', fullName: 'Ana', phone: null, address: 'Calle 1', altEmail: null });
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const inputs = el.querySelectorAll<HTMLInputElement>('input');
    expect(inputs[0].value).toBe('ana@demo.test');
    expect(inputs[0].readOnly).toBe(true);
    const phone = el.querySelector<HTMLInputElement>('[data-testid="contact-phone"]')!;
    phone.value = '+57 300 123 4567';
    phone.dispatchEvent(new Event('input'));
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const req = http.expectOne('/api/v1/me/contact');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ phone: '+57 300 123 4567', address: 'Calle 1', altEmail: null });
    expect(req.request.body.email).toBeUndefined();
    req.flush({ email: 'ana@demo.test', fullName: 'Ana', phone: '+57 300 123 4567', address: 'Calle 1', altEmail: null });
    http.verify();
  });
});
