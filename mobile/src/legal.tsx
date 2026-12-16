import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { get, WEB_URL } from './api/client';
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


// ---- Prueba piloto ----

export interface PilotInfo { enabled: boolean; termsVersion: string; startDate: string; endDate: string; days: number }
export interface LegalInfo { policyVersion: string; controllerName: string; controllerId: string | null; contactEmail: string; pilot: PilotInfo }
export interface ConsentStatus { currentVersion: string; acceptedVersion: string | null; acceptedAt: string | null; upToDate: boolean }
export interface LegalStatus { privacy: ConsentStatus; pilotTerms: ConsentStatus | null; allUpToDate: boolean }

let legalInfo: Promise<LegalInfo> | null = null;

/** Documentos vigentes (GET /public/legal), una vez por apertura de la app. */
export function loadLegalInfo(): Promise<LegalInfo> {
  legalInfo ??= get<LegalInfo>('/public/legal').catch((e) => {
    legalInfo = null;
    throw e;
  });
  return legalInfo;
}

export function useLegalInfo(): LegalInfo | null {
  const [info, setInfo] = useState<LegalInfo | null>(null);
  useEffect(() => {
    let alive = true;
    loadLegalInfo().then((i) => alive && setInfo(i)).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return info;
}

/** 'AAAA-MM-DD' → «14 de febrero de 2027». */
export function longDate(iso: string | null | undefined): string {
  if (!iso) return '…';
  const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} de ${months[(m ?? 1) - 1]} de ${y}`;
}

/** Aceptación de los términos de la prueba piloto, aparte de la política de datos (NO marcada por defecto). */
export function PilotConsent({ checked, onChange, endDate }: { checked: boolean; onChange: (v: boolean) => void; endDate: string }) {
  return (
    <CheckBox checked={checked} onChange={onChange} testID="pilot-consent">
      Entiendo que StyleMap está en <Text style={s.bold}>prueba piloto</Text> gratuita hasta el {longDate(endDate)}, que puede
      tener fallas o cambios, y acepto los{' '}
      <Text style={s.link} onPress={() => openWeb('/prueba-piloto')} accessibilityRole="link">Términos de la prueba piloto</Text>.
    </CheckBox>
  );
}

/** Franja visible «Prueba piloto» con enlaces a los términos y a reportar una falla. */
export function PilotBanner() {
  const info = useLegalInfo();
  if (!info?.pilot?.enabled) return null;
  return (
    <View style={s.banner} accessibilityRole="text" testID="pilot-banner">
      <Text style={s.bannerText}>
        <Text style={s.bold}>Prueba piloto</Text> gratuita hasta el {longDate(info.pilot.endDate)}: puede haber fallas.{' '}
        <Text style={s.bannerLink} onPress={() => openWeb('/prueba-piloto')} accessibilityRole="link">Términos</Text>
        {' · '}
        <Text style={s.bannerLink} onPress={() => router.push('/comentarios')} accessibilityRole="link">Reportar una falla</Text>
      </Text>
    </View>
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
  bold: { fontFamily: fonts.bold },
  banner: { backgroundColor: '#FFF1C2', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  bannerText: { fontFamily: fonts.regular, color: '#5A3F00', fontSize: 13, lineHeight: 18 },
  bannerLink: { fontFamily: fonts.bold, color: '#5A3F00', textDecorationLine: 'underline' },
});
