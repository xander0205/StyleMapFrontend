import { HttpInterceptorFn } from '@angular/common/http';

/** Envía un X-Request-Id por petición para correlacionar logs web ↔ API. */
export const requestIdInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { 'X-Request-Id': crypto.randomUUID() } }));
};
