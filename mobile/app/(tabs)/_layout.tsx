import { Tabs } from 'expo-router/tabs';
import { useSession } from '../../src/session';
import { colors } from '../../src/ui';
import { isBusinessAccount } from '../../src/api/types';
import { fonts, palette } from '../../src/theme';
import { TabIcon, TabIconName } from '../../src/tabIcons';

const icon = (name: TabIconName) => ({ color }: { color: unknown }) => <TabIcon name={name} color={typeof color === 'string' ? color : '#FFFFFF'} />;

/** Pestañas según el rol: Profesional solo aparece con perfil profesional. */
export default function TabsLayout() {
  const { user } = useSession();
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: '#FFFFFF', tabBarInactiveTintColor: 'rgba(255,255,255,0.6)',
      tabBarLabelStyle: { fontSize: 11, fontFamily: fonts.bold, marginTop: 2 },
      tabBarIconStyle: { marginTop: 4 },
      // overflow hidden: el fondo de la pestaña activa respeta la forma de píldora.
      tabBarItemStyle: { borderRadius: 999, overflow: 'hidden', marginVertical: 6, marginHorizontal: 2, paddingVertical: 2 },
      tabBarActiveBackgroundColor: 'rgba(255,255,255,0.14)',
      // Barra flotante oscura en forma de píldora, como en la referencia.
      tabBarStyle: {
        position: 'absolute', left: 16, right: 16, bottom: 24, height: 68, borderRadius: 999, borderTopWidth: 0,
        backgroundColor: palette.ink, paddingHorizontal: 6, paddingBottom: 0,
        shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 8,
      },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Explorar', tabBarIcon: icon('explore') }} />
      <Tabs.Screen name="cliente" options={{ title: 'Mis turnos', tabBarIcon: icon('bookings'), href: isBusinessAccount(user) ? null : undefined }} />
      <Tabs.Screen name="notificaciones" options={{ title: 'Avisos', tabBarIcon: icon('alerts') }} />
      <Tabs.Screen name="profesional" options={{ title: 'Profesional', tabBarIcon: icon('pro'), href: user?.professional ? undefined : null }} />
      <Tabs.Screen name="cuenta" options={{ title: user ? 'Cuenta' : 'Ingresar', tabBarIcon: icon('account') }} />
    </Tabs>
  );
}
