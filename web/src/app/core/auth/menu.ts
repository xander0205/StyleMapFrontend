import { Me } from '../api/api.models';

export interface MenuItem {
  path: string;
  label: string;
}

const BUSINESS_ROLES = ['BUSINESS_OWNER', 'BUSINESS_ADMIN', 'BRANCH_ADMIN', 'BRANCH_RECEPTION'];

/**
 * Menú según lo que la persona es. Un cliente solo ve lo suyo; las demás áreas aparecen al tener el rol o el
 * perfil. Es solo navegación: el backend sigue decidiendo el acceso en cada petición.
 */
export function menuFor(user: Me | null): MenuItem[] {
  const items: MenuItem[] = [{ path: '/explorar', label: 'Explorar' }];
  // El instructivo va siempre al final, también sin sesión.
  const guide: MenuItem = { path: '/como-usar', label: 'Cómo usar' };
  if (!user) return [...items, guide];
  const roles = (user.roles ?? []).map((r) => r.role);
  // Las cuentas de negocio no reservan ni toman turnos: no tienen "Mis turnos".
  if (canBook(user)) items.push({ path: '/cliente', label: 'Mis turnos' });
  if (user.professional) items.push({ path: '/profesional', label: 'Profesional' });
  if (roles.some((r) => BUSINESS_ROLES.includes(r))) items.push({ path: '/negocio', label: 'Negocio' });
  if (roles.includes('ORGANIZATION_ADMIN')) items.push({ path: '/organizacion', label: 'Organización' });
  if (roles.includes('PLATFORM_ADMIN')) items.push({ path: '/plataforma', label: 'Plataforma' });
  return [...items, guide];
}

/** Página de inicio tras ingresar, según el rol. */
export function homeFor(user: Me | null): string {
  const roles = (user?.roles ?? []).map((r) => r.role);
  if (roles.some((r) => BUSINESS_ROLES.includes(r))) return '/negocio';
  if (user?.professional) return '/profesional';
  if (roles.includes('PLATFORM_ADMIN')) return '/plataforma';
  return '/explorar';
}

/**
 * Cuenta de negocio: dueña, administradora o recepción de un negocio, sin perfil profesional. Opera su negocio y no
 * reserva citas ni toma turnos (el backend responde BUSINESS_ACCOUNT_CANNOT_BOOK).
 */
export function isBusinessAccount(user: Me | null): boolean {
  if (!user) return false;
  return !user.professional && (user.roles ?? []).some((r) => BUSINESS_ROLES.includes(r.role));
}

/** Quién puede reservar o tomar turno: cualquiera sin sesión (se le pedirá ingresar), clientes y profesionales. */
export function canBook(user: Me | null): boolean {
  return !isBusinessAccount(user);
}
