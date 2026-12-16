/**
 * Cliente HTTP de la app móvil. Envía X-Client-Type: mobile, por lo que el backend devuelve el refresh token en el
 * cuerpo (no en cookie). El access token vive en memoria; al recibir 401 se intenta UNA rotación del refresh token.
 * Persistencia del refresh token entre reinicios: PENDIENTE (requiere expo-secure-store; ver README).
 * EXPO_PUBLIC_API_URL debe apuntar a una IP alcanzable desde el teléfono (no "localhost"), p. ej. http://192.168.1.50:8085
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8085';
/** Web pública (páginas legales y resultado de pagos). En preproductivo es el mismo dominio de la API. */
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? API_URL;

export interface TokenResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  refreshToken: string | null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let accessToken: string | null = null;
let refreshToken: string | null = null;
let onSessionLost: (() => void) | null = null;

/** Dónde se guarda el refresh token entre reinicios. Por defecto, en ningún lado (solo memoria). */
export interface TokenStore {
  load(): Promise<string | null>;
  save(refreshToken: string | null): Promise<void>;
}
let store: TokenStore | null = null;

export function registerTokenStore(s: TokenStore): void {
  store = s;
}

export function setTokens(t: TokenResponse | null): void {
  accessToken = t?.accessToken ?? null;
  refreshToken = t?.refreshToken ?? null;
  void store?.save(refreshToken).catch(() => undefined);
}

/** Recupera la sesión guardada: rota el refresh token guardado. Devuelve true si quedó con sesión. */
export async function restoreSession(): Promise<boolean> {
  if (!store) return false;
  refreshToken = await store.load().catch(() => null);
  if (!refreshToken) return false;
  try {
    if (await refresh()) return true;
  } catch {
    // Sin red: no se borra el token guardado, se reintenta en el próximo arranque.
    return false;
  }
  setTokens(null);
  return false;
}

export function hasSession(): boolean {
  return accessToken !== null;
}

export function onSessionExpired(cb: () => void): void {
  onSessionLost = cb;
}

export function newKey(): string {
  // Suficiente para claves de idempotencia (no es material criptográfico).
  return 'm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

type Options = { body?: unknown; idempotencyKey?: string; ifMatch?: string;
  query?: Record<string, string | string[] | number | null | undefined> };

function url(path: string, query?: Options['query']): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v === null || v === undefined || v === '') continue;
    for (const item of Array.isArray(v) ? v : [v]) parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(item))}`);
  }
  return `${API_URL}/api/v1${path}${parts.length ? '?' + parts.join('&') : ''}`;
}

async function raw(method: string, path: string, opts: Options, withAuth: boolean): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json', 'X-Client-Type': 'mobile' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
  if (opts.ifMatch) headers['If-Match'] = opts.ifMatch;
  if (withAuth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return fetch(url(path, opts.query), {
    method,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}

async function refresh(): Promise<boolean> {
  if (!refreshToken) return false;
  const res = await raw('POST', '/auth/refresh', { body: { refreshToken } }, false);
  if (!res.ok) return false;
  setTokens((await res.json()) as TokenResponse);
  return true;
}

async function toError(res: Response): Promise<ApiError> {
  let code: string | null = null;
  let message = `Error ${res.status}`;
  try {
    const p = (await res.json()) as { code?: string; detail?: string; title?: string; errors?: { message: string }[] };
    code = p.code ?? null;
    message = p.detail ?? p.errors?.[0]?.message ?? p.title ?? message;
  } catch {
    /* sin cuerpo */
  }
  if (res.status === 404) message = 'No encontrado o sin acceso.';
  if (res.status === 429) message = 'Demasiados intentos. Espera unos minutos.';
  return new ApiError(res.status, code, message);
}

export async function api<T>(method: string, path: string, opts: Options = {}): Promise<T> {
  let res = await raw(method, path, opts, true);
  if (res.status === 401 && accessToken && (await refresh())) {
    res = await raw(method, path, opts, true);
  }
  if (res.status === 401 && accessToken) {
    setTokens(null);
    onSessionLost?.();
  }
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function message(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return 'No se pudo conectar con StyleMap. Revisa tu conexión.';
}

export const get = <T>(path: string, query?: Options['query']) => api<T>('GET', path, { query });
export const post = <T>(path: string, body?: unknown, idempotencyKey?: string) => api<T>('POST', path, { body, idempotencyKey });
export const put = <T>(path: string, body?: unknown) => api<T>('PUT', path, { body });
export const del = <T>(path: string, query?: Options['query']) => api<T>('DELETE', path, { query });
/** PATCH con la versión del recurso (If-Match) para no pisar cambios de otra persona. */
export const patch = <T>(path: string, body: unknown, version: number) => api<T>('PATCH', path, { body, ifMatch: `"${version}"` });

/** Revoca la familia de tokens en el servidor (sin esperar respuesta si no hay red). */
export async function logoutRemote(): Promise<void> {
  if (refreshToken) await raw('POST', '/auth/logout', { body: { refreshToken } }, false).catch(() => undefined);
  setTokens(null);
}
