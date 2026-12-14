import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MyAgenda } from './my-agenda';
import { mondayOf } from '../../core/api/api.models';

describe('MyAgenda', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [MyAgenda], providers: [provideHttpClient(), provideHttpClientTesting()] });
  });

  it('muestra un calendario con una pestaña por agenda y los cruces privados', async () => {
    const monday = mondayOf(new Date());
    const fixture = TestBed.createComponent(MyAgenda);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/me/independent-workspace/schedule')
      .flush({ code: 'INDEPENDENT_WORKSPACE_REQUIRED' }, { status: 409, statusText: 'Conflict' });
    http.expectOne((r) => r.url === '/api/v1/me/agenda').flush({
      from: monday,
      to: monday,
      notice: 'Vista privada',
      entries: [
        { contextId: 'a', contextType: 'BUSINESS_BRANCH', contextName: 'Barberia A - Centro', kind: 'WORK_SHIFT',
          startsAt: `${monday}T07:00:00-05:00`, endsAt: `${monday}T11:00:00-05:00`, reason: null },
        { contextId: 'b', contextType: 'BUSINESS_BRANCH', contextName: 'Salon B - Chapinero', kind: 'WORK_SHIFT',
          startsAt: `${monday}T10:00:00-05:00`, endsAt: `${monday}T17:00:00-05:00`, reason: null },
        { contextId: 'b', contextType: 'BUSINESS_BRANCH', contextName: 'Salon B - Chapinero', kind: 'APPOINTMENT',
          startsAt: `${monday}T13:00:00-05:00`, endsAt: `${monday}T15:10:00-05:00`, reason: 'Tinte completo' },
      ],
      warnings: [{ firstContext: 'Barberia A - Centro', secondContext: 'Salon B - Chapinero',
        startsAt: `${monday}T10:00:00-05:00`, endsAt: `${monday}T11:00:00-05:00` }],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const tabs = [...el.querySelectorAll('[role=tab]')].map((t) => t.textContent?.trim());
    expect(tabs).toEqual(['Todas', 'Barberia A - Centro', 'Salon B - Chapinero']);
    expect(el.querySelector('[data-testid=overlap-warnings]')?.textContent).toContain('10:00–11:00');
    expect(el.querySelector('[data-kind=APPOINTMENT]')?.getAttribute('title')).toContain('Tinte completo 13:00–15:10 · Salon B - Chapinero');

    // Pestaña de un negocio: solo sus bloques y sin los cruces.
    (el.querySelectorAll('[role=tab]')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.blk').length).toBe(1);
    expect(el.querySelector('[data-testid=overlap-warnings]')).toBeNull();
    expect(el.textContent).toContain('Aún no tienes espacio independiente');
    http.verify();
  });
});
