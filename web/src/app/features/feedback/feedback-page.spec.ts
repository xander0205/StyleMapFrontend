import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Session } from '../../core/auth/session';
import { FeedbackPage } from './feedback-page';

describe('FeedbackPage', () => {
  it('con sesión envía el reporte y muestra el estado y la respuesta de lo enviado', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(Session).user.set({ id: 'u1', email: 'ana@test.local', fullName: 'Ana' } as never);
    const fixture = TestBed.createComponent(FeedbackPage);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/public/legal').flush({ contactEmail: 'privacidad@test.local', pilot: { enabled: true } });
    http.expectOne('/api/v1/me/feedback').flush([
      { id: 'f0', kind: 'SUGGESTION', message: 'Modo oscuro', status: 'FIXED', platformNote: 'Ya está', createdAt: '2026-12-16T10:00:00Z' },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Corregido');
    expect(el.textContent).toContain('Ya está');
    const ta = el.querySelector('[data-testid="feedback-message"]') as HTMLTextAreaElement;
    ta.value = 'El botón de reservar no responde';
    ta.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (el.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    const req = http.expectOne((r) => r.method === 'POST' && r.url === '/api/v1/me/feedback');
    expect(req.request.body).toEqual({ kind: 'BUG', message: 'El botón de reservar no responde', page: null });
  });
});
