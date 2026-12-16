import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { get, message, post } from './api/client';
import { CheckBox, LegalStatus, linkStyle, longDate, openWeb, useLegalInfo } from './legal';
import { useSession } from './session';
import { Button, ErrorText } from './ui';
import { fonts, palette } from './theme';

/**
 * Aviso que pide aceptar lo pendiente antes de seguir: la política de datos vigente y, durante la prueba piloto, sus
 * términos (cuentas creadas antes del piloto o con una versión anterior). Igual que en la web; cada aceptación queda
 * registrada en el backend con versión, fecha, canal (app) e IP.
 */
export function LegalGate() {
  const session = useSession();
  const info = useLegalInfo();
  const userId = session.user?.id ?? null;
  const [status, setStatus] = useState<LegalStatus | null>(null);
  const [privacy, setPrivacy] = useState(false);
  const [pilot, setPilot] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStatus(null);
    if (!userId) return;
    let alive = true;
    get<LegalStatus>('/me/legal-consents').then((s) => alive && setStatus(s)).catch(() => undefined);
    return () => { alive = false; };
  }, [userId]);

  const pending = userId && status && !status.allUpToDate ? status : null;
  if (!pending) return null;
  const needPrivacy = !pending.privacy.upToDate;
  const needPilot = !!pending.pilotTerms && !pending.pilotTerms.upToDate;
  const ready = (!needPrivacy || privacy) && (!needPilot || pilot);

  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      setStatus(await post<LegalStatus>('/me/legal-consents', { acceptPrivacyPolicy: needPrivacy && privacy, acceptPilotTerms: needPilot && pilot }));
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => undefined}>
      <View style={s.backdrop}>
        <View style={s.dialog} accessibilityViewIsModal testID="legal-gate">
          <Text style={s.title} accessibilityRole="header">Antes de seguir</Text>
          <Text style={s.text}>StyleMap está en <Text style={s.bold}>prueba piloto</Text>. Para continuar necesitamos que aceptes:</Text>
          {needPrivacy && (
            <CheckBox checked={privacy} onChange={setPrivacy} testID="gate-privacy">
              Autorizo el tratamiento de mis datos personales según la{' '}
              <Text style={linkStyle} onPress={() => openWeb('/privacidad')} accessibilityRole="link">Política de tratamiento de datos</Text>.
            </CheckBox>
          )}
          {needPilot && (
            <CheckBox checked={pilot} onChange={setPilot} testID="gate-pilot">
              Entiendo que es una prueba piloto gratuita hasta el {longDate(info?.pilot?.endDate)}, que puede tener fallas o cambios, y
              acepto los <Text style={linkStyle} onPress={() => openWeb('/prueba-piloto')} accessibilityRole="link">Términos de la prueba piloto</Text>.
            </CheckBox>
          )}
          <ErrorText text={error} />
          <Button label={busy ? 'Guardando…' : 'Aceptar y continuar'} disabled={busy || !ready} onPress={() => void accept()} />
          <Button label="Cerrar sesión" kind="secondary" onPress={() => void session.logout()} />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(16,32,42,0.55)', justifyContent: 'center', padding: 20 },
  dialog: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20, gap: 14 },
  title: { fontFamily: fonts.bold, fontSize: 20, color: palette.ink },
  text: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: palette.ink2 },
  bold: { fontFamily: fonts.bold },
});
