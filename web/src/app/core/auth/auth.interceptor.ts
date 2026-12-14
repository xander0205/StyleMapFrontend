import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { Session } from './session';

/** Añade el Bearer a /api (salvo /api/v1/auth) y, ante un 401, intenta un único refresh y reintenta. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/') || req.url.startsWith('/api/v1/auth/')) {
    return next(req);
  }
  const session = inject(Session);
  const withToken = (r: HttpRequest<unknown>) => {
    const token = session.accessToken();
    return token ? r.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : r;
  };
  return next(withToken(req)).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401 || !session.accessToken()) {
        return throwError(() => err);
      }
      return from(session.refresh()).pipe(
        switchMap((ok) => (ok ? next(withToken(req)) : throwError(() => err))),
      );
    }),
  );
};
