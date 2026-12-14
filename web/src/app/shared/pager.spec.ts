import { TestBed } from '@angular/core/testing';
import { Pager, pageOf } from './pager';

describe('Pager', () => {
  it('pagina de a 5 y vuelve a la última página si la lista se achica', async () => {
    expect(pageOf([1, 2, 3, 4, 5, 6, 7], 1)).toEqual([6, 7]);
    expect(pageOf([1, 2, 3], 4)).toEqual([1, 2, 3]);
    const fixture = TestBed.createComponent(Pager);
    fixture.componentRef.setInput('total', 12);
    fixture.componentInstance.page.set(2);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Página 3 de 3');
    fixture.componentRef.setInput('total', 4);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.page()).toBe(0);
    expect(el.textContent).toContain('Página 1 de 1');
    fixture.componentRef.setInput('total', 0);
    fixture.detectChanges();
    expect(el.textContent).not.toContain('Página');
  });
});
