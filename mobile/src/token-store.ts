import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { TokenStore } from './api/client';

const KEY = 'stylemap.refreshToken';

/**
 * Refresh token en el almacén seguro del sistema (Keychain en iOS, Keystore en Android), solo accesible con el
 * teléfono desbloqueado. En la versión web de Expo no hay almacén seguro: la sesión queda en memoria.
 */
export const secureTokenStore: TokenStore = {
  async load() {
    if (Platform.OS === 'web') return null;
    return SecureStore.getItemAsync(KEY);
  },
  async save(token) {
    if (Platform.OS === 'web') return;
    if (token) await SecureStore.setItemAsync(KEY, token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    else await SecureStore.deleteItemAsync(KEY);
  },
};
