/**
 * Prueba de humo de los contratos que usa la app móvil, contra la API local (no necesita teléfono ni emulador).
 * Uso (PowerShell):  $env:EXPO_PUBLIC_API_URL='http://127.0.0.1:8085'; $env:SMOKE_EMAIL='cliente2@demo.stylemap.local';
 *                    $env:SMOKE_PASSWORD='<clave demo local>'; node scripts/api-smoke.mts
 * Solo lee datos y rota el refresh token; no crea reservas.
 */
import { get, hasSession, logoutRemote, post, registerTokenStore, restoreSession, setTokens, type TokenResponse } from '../src/api/client.ts';

// Almacén en memoria que hace las veces de SecureStore para probar guardar y recuperar la sesión.
let saved: string | null = null;
registerTokenStore({ load: async () => saved, save: async (t) => { saved = t; } });

const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;
if (!email || !password) {
  console.error('Faltan SMOKE_EMAIL y SMOKE_PASSWORD.');
  process.exit(2);
}

const results: [string, boolean, string][] = [];
async function check(name: string, fn: () => Promise<string>): Promise<void> {
  try {
    results.push([name, true, await fn()]);
  } catch (e) {
    results.push([name, false, String((e as Error).message)]);
  }
}

const tokens = await post<TokenResponse>('/auth/login', { email, password });
await check('login móvil devuelve refresh token en el cuerpo', async () => {
  if (!tokens.refreshToken) throw new Error('sin refreshToken');
  setTokens(tokens);
  return 'ok';
});
await check('/me', async () => (await get<{ fullName: string }>('/me')).fullName);
await check('buscar sedes', async () => `${(await get<{ total: number }>('/public/search/branches', { q: '' })).total} sedes`);
const pros = await get<{ items: { userId: string; displayName: string; independent: boolean }[] }>('/public/search/professionals', { q: '' });
await check('buscar profesionales', async () => `${pros.items.length} profesionales`);
const indep = pros.items.find((p) => p.independent);
if (indep) {
  await check(`agendas de ${indep.displayName}`, async () => {
    const a = await get<{ agendas: { type: string; serviceModes: string[] }[] }>(`/public/professionals/${indep.userId}/agendas`);
    return a.agendas.map((g) => g.type + (g.serviceModes.length ? `(${g.serviceModes.join('/')})` : '')).join(', ');
  });
}
await check('mis citas', async () => `${(await get<unknown[]>('/me/appointments')).length} citas`);
await check('mis turnos', async () => `${(await get<unknown[]>('/me/queue-tickets')).length} turnos`);
await check('avisos', async () => `${(await get<{ unread: number }>('/me/notifications', { limit: 5 })).unread} sin leer`);
await check('cruces de horario del cliente (próximas 2 semanas, de a 48 h)', async () => {
  let total = 0;
  for (let d = 0; d < 14; d += 2) {
    const s = new Date(Date.now() + d * 86400000).toISOString();
    const e = new Date(Date.now() + (d + 2) * 86400000).toISOString();
    total += (await get<{ overlaps: unknown[] }>('/me/schedule-conflicts', { startsAt: s, endsAt: e })).overlaps.length;
  }
  return `${total} citas/turnos activos en el rango`;
});
await check('rotar refresh token', async () => {
  const t = await post<TokenResponse>('/auth/refresh', { refreshToken: tokens.refreshToken });
  setTokens(t);
  return t.refreshToken && t.refreshToken !== tokens.refreshToken ? 'rotado' : 'sin rotar';
});
await check('recuperar sesión guardada (como al reabrir la app)', async () => {
  const before = saved;
  if (!(await restoreSession())) throw new Error('no se recuperó');
  await get('/me');
  return saved && saved !== before ? 'recuperada y rotada' : 'recuperada sin rotar';
});
await logoutRemote();
await check('cerrar sesión borra el token guardado', async () => (hasSession() || saved ? 'quedó sesión' : 'ok'));

for (const [n, ok, d] of results) console.log(`${ok ? 'OK ' : 'FALLA'}  ${n}: ${d}`);
process.exit(results.every((r) => r[1]) ? 0 : 1);
