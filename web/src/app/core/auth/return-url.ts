import { Me } from '../api/api.models';
import { homeFor } from './menu';

/**
 * A dónde volver tras ingresar o registrarse: a la página que la persona intentaba usar (solo rutas internas,
 * para evitar redirecciones abiertas). Sin destino, cada quien va a su área (negocio, profesional) y el cliente a
 * "Explorar".
 */
export function returnUrl(back: string | null, user: Me | null): string {
  if (back && back.startsWith('/') && !back.startsWith('//') && !back.startsWith('/ingresar') && !back.startsWith('/registro')) {
    return back;
  }
  return homeFor(user);
}
