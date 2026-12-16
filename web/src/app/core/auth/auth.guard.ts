import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Session } from './session';

/** Solo ayuda de UX: la autorización real la decide el backend en cada petición. */
export const authGuard: CanActivateFn = (route, state) => {
  const session = inject(Session);
  // Rutas para gente nueva (p. ej. /empezar: «Registrar mi negocio», «Soy profesional») mandan a crear cuenta, no a
  // ingresar (pedido de Alexander, 2026-12-16). Desde registro sigue el enlace «Inicia sesión» con el mismo regreso.
  const page = route.data?.['authPage'] === 'registro' ? '/registro' : '/ingresar';
  return session.isAuthenticated()
    ? true
    : inject(Router).createUrlTree([page], { queryParams: { volver: state.url } });
};
