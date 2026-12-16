import { useEffect } from 'react';
import { Href, router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
// Importes por peso: solo se incluyen en la app los archivos de fuente que se usan (una sola familia: Figtree).
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_600SemiBold_Italic } from '@expo-google-fonts/figtree/600SemiBold_Italic';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Figtree_800ExtraBold } from '@expo-google-fonts/figtree/800ExtraBold';
import { SessionProvider } from '../src/session';
import { LegalGate } from '../src/legalGate';
import { palette } from '../src/theme';
import { inAppLink } from '../src/nav';
import { onNotificationTap } from '../src/push';

export default function RootLayout() {
  // Fuentes del tema "Bruma azul" incluidas en la app (no se descargan de internet). Si fallan, se usa la del sistema.
  const [loaded, error] = useFonts({
    Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_600SemiBold_Italic, Figtree_700Bold, Figtree_800ExtraBold,
  });
  // Al tocar un push se abre su pantalla (como en la lista de avisos); si no tiene una, la pestaña Avisos.
  useEffect(() => onNotificationTap((link) => router.push((inAppLink(link) ?? '/notificaciones') as Href)), []);
  if (!loaded && !error) return null;
  return (
    <SessionProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.sky } }} />
      <StatusBar style="dark" />
      <LegalGate />
    </SessionProvider>
  );
}
