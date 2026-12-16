import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] }));

  function run(data: Record<string, unknown>, url: string): string {
    const route = { data } as unknown as ActivatedRouteSnapshot;
    const tree = TestBed.runInInjectionContext(() => authGuard(route, { url } as RouterStateSnapshot)) as UrlTree;
    return TestBed.inject(Router).serializeUrl(tree);
  }

  it('sin sesión, /empezar manda a crear cuenta y vuelve a /empezar', () => {
    expect(run({ authPage: 'registro' }, '/empezar')).toBe('/registro?volver=%2Fempezar');
  });

  it('sin sesión, las demás áreas siguen mandando a ingresar', () => {
    expect(run({}, '/cliente')).toBe('/ingresar?volver=%2Fcliente');
  });
});
