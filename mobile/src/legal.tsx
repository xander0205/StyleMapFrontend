import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { WEB_URL } from './api/client';
import { fonts, palette } from './theme';

/** Abre una página de la web de StyleMap (p. ej. /privacidad) en el navegador del teléfono. */
export function openWeb(path: string): void {
  void Linking.openURL(`${WEB_URL}${path}`).catch(() => undefined);
}

/** Casilla de autorización (NO marcada por defecto). children: el texto, con enlaces. */
export function CheckBox({ checked, onChange, children, testID }: {
  checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; testID?: string;
}) {
  return (
    <View style={s.row}>
      <Pressable onPress={() => onChange(!checked)} accessibilityRole="checkbox" accessibilityState={{ checked }} hitSlop={8}
        testID={testID} style={[s.box, checked && s.boxOn]}>
        {checked ? <Text style={s.tick}>✓</Text> : null}
      </Pressable>
      <Text style={s.text}>{children}</Text>
    </View>
  );
}

/** Autorización de tratamiento de datos (Ley 1581 de 2012) con enlaces a la política y a los términos. */
export function PrivacyConsent({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <CheckBox checked={checked} onChange={onChange} testID="privacy-consent">
      Autorizo a StyleMap a tratar mis datos personales según la{' '}
      <Text style={s.link} onPress={() => openWeb('/privacidad')} accessibilityRole="link">Política de tratamiento de datos</Text>
      {' '}y acepto los{' '}
      <Text style={s.link} onPress={() => openWeb('/terminos')} accessibilityRole="link">Términos y condiciones</Text>.
    </CheckBox>
  );
}

export const linkStyle = { fontFamily: fonts.bold, color: palette.accentDark };

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: palette.ink2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: palette.accentDark, borderColor: palette.accentDark },
  tick: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 15, lineHeight: 18 },
  text: { flex: 1, fontFamily: fonts.regular, color: palette.ink2, fontSize: 14, lineHeight: 20 },
  link: linkStyle,
});
