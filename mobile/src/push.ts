import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { del, post } from './api/client';

/**
 * Notificaciones push con Expo (Fase 11). Se pide permiso después de iniciar sesión, se registra el token del teléfono
 * en el backend y se borra al cerrar sesión. Todo falla en silencio: sin permiso, sin proyecto de EAS, en simulador o
 * en Expo Go (que en Android no recibe push remotos desde el SDK 53) la app sigue igual, con los avisos in-app.
 * El push real se prueba con la APK (perfil preview de EAS) y con Firebase configurado (google-services.json).
 */

let currentToken: string | null = null;

// Avisos con la app abierta: se muestran igual (banner y lista), sin sonido extra.
if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** true en Expo Go: allí no hay push remoto en Android y el registro se omite. */
export function isExpoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? undefined;
}

/** Pide permiso (si hace falta) y registra el token. Devuelve el token o null si no fue posible. Nunca lanza. */
export async function registerForPush(): Promise<string | null> {
  try {
    if (Platform.OS === 'web' || !Device.isDevice || isExpoGo()) return null;
    const id = projectId();
    if (!id) return null;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Avisos de StyleMap',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
    await post('/me/push-tokens', { token, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID' });
    currentToken = token;
    return token;
  } catch {
    return null;
  }
}

/** Quita el token de este teléfono (antes de cerrar sesión, mientras aún hay sesión). Nunca lanza. */
export async function unregisterPush(): Promise<void> {
  const token = currentToken;
  currentToken = null;
  if (!token) return;
  try {
    await del('/me/push-tokens', { token });
  } catch {
    /* sin red: el backend lo limpia cuando Expo diga que ya no sirve o al iniciar otra sesión en este teléfono */
  }
}

/** Al tocar un aviso: devuelve el link guardado en el push (p. ej. /cliente) para abrir esa pantalla. */
export function onNotificationTap(open: (link: string | null) => void): () => void {
  if (Platform.OS === 'web') return () => undefined;
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const data = r.notification.request.content.data as { link?: unknown } | undefined;
    open(typeof data?.link === 'string' ? data.link : null);
  });
  // La app estaba cerrada y se abrió desde el aviso.
  void Notifications.getLastNotificationResponseAsync().then((r) => {
    const data = r?.notification.request.content.data as { link?: unknown } | undefined;
    // Se espera a que la navegación esté montada (arranque en frío desde el aviso).
    if (r) setTimeout(() => open(typeof data?.link === 'string' ? data.link : null), 800);
  }).catch(() => undefined);
  return () => sub.remove();
}
