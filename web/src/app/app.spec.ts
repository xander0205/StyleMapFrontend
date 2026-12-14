import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
  });

  it('muestra la marca, las áreas y el acceso a ingresar', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand')?.textContent).toContain('StyleMap');
    // Sin sesión el menú solo ofrece Explorar; las demás áreas dependen del rol.
    expect(el.querySelectorAll('nav a').length).toBe(1);
    expect(el.querySelector('.account')?.textContent).toContain('Ingresar');
  });
});
