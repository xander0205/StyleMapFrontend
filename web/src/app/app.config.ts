import { ApplicationConfig, inject, LOCALE_ID, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { registerLocaleData } from '@angular/common';
import localeEsCo from '@angular/common/locales/es-CO';
import { routes } from './app.routes';
import { requestIdInterceptor } from './core/api/request-id.interceptor';
import { authInterceptor } from './core/auth/auth.interceptor';
import { Session } from './core/auth/session';

registerLocaleData(localeEsCo);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Enlaces con #ancla (p. ej. /#ayuda desde el pie de página) bajan a esa sección.
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ anchorScrolling: 'enabled' })),
    provideHttpClient(withFetch(), withInterceptors([requestIdInterceptor, authInterceptor])),
    { provide: LOCALE_ID, useValue: 'es-CO' },
    // Restaura la sesión desde la cookie HttpOnly de refresh (si existe) antes de la primera navegación.
    provideAppInitializer(() => inject(Session).restore()),
  ],
};
