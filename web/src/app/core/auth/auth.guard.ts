import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Session } from './session';

/** Solo ayuda de UX: la autorización real la decide el backend en cada petición. */
export const authGuard: CanActivateFn = (_route, state) => {
  const session = inject(Session);
  return session.isAuthenticated()
    ? true
    : inject(Router).createUrlTree(['/ingresar'], { queryParams: { volver: state.url } });
};
