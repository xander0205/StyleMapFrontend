import { provideRouter, Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Home } from './home';

describe('Home', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Home], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });

  async function render() {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/v1/public/legal').flush({
      policyVersion: '2026-12-14', controllerName: 'StyleMap', controllerId: null, contactEmail: 'hola@stylemap.test',
    });
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('ofrece asesoría por WhatsApp y por el correo de contacto del backend', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    const wa = el.querySelector<HTMLAnchorElement>('[data-testid=whatsapp]')!;
    expect(wa.href).toContain('https://wa.me/573156041224');
    expect(el.querySelector('a[href="mailto:hola@stylemap.test"]')).not.toBeNull();
  });

  it('cambia las preguntas frecuentes según el tipo de cuenta', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.faq-list')!.textContent).toContain('código de llegada');
    const tabs = el.querySelectorAll<HTMLButtonElement>('[role=tab]');
    tabs[2].click();
    fixture.detectChanges();
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');
    expect(el.querySelector('.faq-list')!.textContent).toContain('permanencia');
  });

  it('el buscador lleva a Explorar con el texto escrito', async () => {
    const fixture = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#home-q')!;
    input.value = 'barba';
    input.dispatchEvent(new Event('input'));
    (fixture.nativeElement as HTMLElement).querySelector<HTMLFormElement>('form[role=search]')!.dispatchEvent(new Event('submit'));
    expect(navigate).toHaveBeenCalledWith(['/explorar'], { queryParams: { q: 'barba' } });
  });
});
