import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AgendaCalendar } from './agenda-calendar';
import { mondayOf } from '../../core/api/api.models';

async function settle(fixture: { detectChanges(): void }): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
  }
}

describe('AgendaCalendar (sede)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AgendaCalendar], providers: [provideHttpClient(), provideHttpClientTesting()] });
  });

  it('con sede muestra «Toda la sede» y una pestaña por profesional; los cierres se ven en todas', async () => {
    const fixture = TestBed.createComponent(AgendaCalendar);
    fixture.componentRef.setInput('branch', 'b1');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const monday = mondayOf(new Date());
    const at = (hm: string) => `${monday}T${hm}:00-05:00`;
    http.expectOne((r) => r.url === '/api/v1/branches/b1/agenda').flush({
      branchId: 'b1', branchName: 'Centro', from: monday, to: monday, notice: 'Solo esta sede.',
      professionals: [{ userId: 'p1', name: 'Pablo' }, { userId: 'p2', name: 'Nico' }],
      entries: [
        { professionalUserId: 'p1', professionalName: 'Pablo', kind: 'WORK_SHIFT', startsAt: at('08:00'), endsAt: at('12:00'), reason: null, sourceId: null },
        { professionalUserId: 'p1', professionalName: 'Pablo', kind: 'APPOINTMENT', startsAt: at('09:00'), endsAt: at('09:30'), reason: 'Corte · Tomas', sourceId: 'a1' },
        { professionalUserId: null, professionalName: null, kind: 'CLOSURE', startsAt: at('14:00'), endsAt: at('15:00'), reason: 'Inventario', sourceId: null },
      ],
    });
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const tabs = [...el.querySelectorAll('[role=tab]')].map((t) => t.textContent!.trim());
    expect(tabs).toEqual(['Toda la sede', 'Nico', 'Pablo']);
    expect(el.textContent).toContain('Corte · Tomas');
    (el.querySelectorAll('[role=tab]')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.textContent).not.toContain('Corte · Tomas');
    expect(el.textContent).toContain('Inventario');
  });
});
