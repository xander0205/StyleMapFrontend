import { Href, router } from 'expo-router';
import { ServiceMode } from './api/types';

/**
 * Rutas de la app (Expo Router). Usan las mismas direcciones que la web, así un aviso con enlace "/fila/…" o
 * "/reservar/…" abre la pantalla equivalente, y stylemap://turno/<id> abre un turno directamente.
 */
export type Route =
  | { name: 'branch'; id: string }
  | { name: 'bookBranch'; branchId: string; professionalUserId?: string | null }
  | { name: 'queue'; branchId?: string; userId?: string }
  | { name: 'ticket'; id: string }
  | { name: 'professional'; userId: string }
  | { name: 'bookIndependent'; userId: string; modes: ServiceMode[]; area: string | null };

export type Tab = 'explore' | 'bookings' | 'notifications' | 'proHome' | 'account';

const TAB_PATH: Record<Tab, string> = {
  explore: '/',
  bookings: '/cliente',
  notifications: '/notificaciones',
  proHome: '/profesional',
  account: '/cuenta',
};

export function hrefOf(r: Route): Href {
  switch (r.name) {
    case 'branch': return { pathname: '/sede/[id]', params: { id: r.id } };
    case 'bookBranch': return { pathname: '/reservar/[branchId]', params: { branchId: r.branchId, ...(r.professionalUserId ? { profesional: r.professionalUserId } : {}) } };
    case 'queue': return r.userId ? { pathname: '/fila-profesional/[userId]', params: { userId: r.userId } } : { pathname: '/fila/[branchId]', params: { branchId: r.branchId! } };
    case 'ticket': return { pathname: '/turno/[id]', params: { id: r.id } };
    case 'professional': return { pathname: '/p/[userId]', params: { userId: r.userId } };
    case 'bookIndependent': return { pathname: '/reservar-independiente/[userId]', params: { userId: r.userId, modos: r.modes.join(','), ...(r.area ? { zona: r.area } : {}) } };
  }
}

/** Rutas internas que la app sabe abrir desde el enlace de un aviso (las demás solo existen en la web). */
const IN_APP = [/^\/cliente$/, /^\/profesional$/, /^\/fila\/[0-9a-f-]{36}$/, /^\/fila-profesional\/[0-9a-f-]{36}$/, /^\/reservar\/[0-9a-f-]{36}$/];
export function inAppLink(link: string | null): string | null {
  if (!link) return null;
  const path = link.split('?')[0];
  return IN_APP.some((re) => re.test(path)) ? path : null;
}

export interface Nav {
  push(r: Route): void;
  back(): void;
  /** Vuelve al inicio de la pestaña indicada (p. ej. tras reservar, a "Mis turnos"). */
  goTab(tab: Tab): void;
  open(path: string): void;
}

const nav: Nav = {
  push: (r) => router.push(hrefOf(r)),
  back: () => (router.canGoBack() ? router.back() : router.replace('/')),
  goTab: (t) => {
    if (router.canDismiss()) router.dismissAll();
    router.navigate(TAB_PATH[t] as Href);
  },
  open: (path) => router.push(path as Href),
};

export function useNav(): Nav {
  return nav;
}
