import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { NotificationInbox } from './notification-inbox';
import { NotificationPrefs } from './notification-prefs';

const item = (id: string, readAt: string | null) => ({ id, eventType: 'APPOINTMENT_CONFIRMED', category: 'BOOKING', title: 'Turno ' + id,
  body: 'Tu turno quedó confirmado', link: null, createdAt: '2026-12-11T09:00:00Z', readAt });

describe('Notificaciones', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  it('muestra las nuevas de a 5; al leer una pasa a las leídas (historial) y se pagina', async () => {
    const fixture = TestBed.createComponent(NotificationInbox);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    let req = http.expectOne((r) => r.url === '/api/v1/me/notifications');
    expect(req.request.params.get('state')).toBe('UNREAD');
    expect(req.request.params.get('limit')).toBe('5');
    req.flush({ unread: 6, total: 6, items: [1, 2, 3, 4, 5].map((n) => item('n' + n, null)) });
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('[data-testid="notification"]').length).toBe(5);
    expect(el.textContent).toContain('Página 1 de 2');

    // Abrir una la marca como leída y recarga la vista.
    (el.querySelector('[data-testid="notification"] button') as HTMLButtonElement).click();
    http.expectOne('/api/v1/me/notifications/n1/read').flush(null);
    for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/me/notifications').flush({ unread: 5, total: 5, items: [2, 3, 4, 5, 6].map((n) => item('n' + n, null)) });

    // Historial de leídas.
    (el.querySelector('[data-testid="tab-read"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    req = http.expectOne((r) => r.url === '/api/v1/me/notifications');
    expect(req.request.params.get('state')).toBe('READ');
    expect(req.request.params.get('offset')).toBe('0');
    req.flush({ unread: 5, total: 1, items: [item('n1', '2026-12-11T10:00:00Z')] });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Turno n1');
    expect(el.textContent).toContain('leída');
    http.verify();
  });

  it('las preferencias: seguridad y push no se pueden cambiar', async () => {
    const fixture = TestBed.createComponent(NotificationPrefs);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/me/notification-preferences').flush([
      { category: 'BOOKING', channel: 'IN_APP', enabled: true, locked: false, available: true },
      { category: 'BOOKING', channel: 'EMAIL', enabled: true, locked: false, available: true },
      { category: 'BOOKING', channel: 'PUSH', enabled: false, locked: false, available: false },
      { category: 'ACCOUNT', channel: 'IN_APP', enabled: true, locked: true, available: true },
      { category: 'ACCOUNT', channel: 'EMAIL', enabled: true, locked: true, available: true },
      { category: 'ACCOUNT', channel: 'PUSH', enabled: true, locked: true, available: false },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    const boxes = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('table input[type=checkbox]'));
    expect(boxes).toHaveLength(6);
    expect(boxes[2].disabled).toBe(true);
    expect(boxes[3].disabled).toBe(true);
    boxes[1].click();
    const req = http.expectOne('/api/v1/me/notification-preferences');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual([{ category: 'BOOKING', channel: 'EMAIL', enabled: false }]);
    req.flush([]);
    http.verify();
  });
});
