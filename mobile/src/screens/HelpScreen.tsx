import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { get } from '../api/client';
import { useLoad } from '../hooks';
import { Chip, Row, Screen } from '../ui';
import { fonts, palette, radius } from '../theme';
import { FAQ, FAQ_AUDIENCES, FaqAudience, SUPPORT_WHATSAPP, whatsappLink } from '../support';

/**
 * Ayuda: asesoría por WhatsApp o correo y preguntas frecuentes por tipo de cuenta (clientes, profesionales, negocios).
 * Es la misma sección "Resolvemos tus dudas" de la página principal de la web.
 */
export function HelpScreen() {
  const [tab, setTab] = useState<FaqAudience>('clientes');
  const [open, setOpen] = useState<string | null>(null);
  const legal = useLoad(() => get<{ contactEmail: string | null }>('/public/legal').catch(() => null), []);
  const email = legal.data?.contactEmail ?? null;
  const wa = whatsappLink(SUPPORT_WHATSAPP, 'Hola, quiero información sobre StyleMap.');
  const openUrl = (url: string) => void Linking.openURL(url).catch(() => undefined);

  return (
    <Screen title="Ayuda" onBack={() => (router.canGoBack() ? router.back() : router.replace('/cuenta'))}>
      <View style={s.contact}>
        <Text style={s.contactTitle} accessibilityRole="header">¿Tienes dudas?</Text>
        <Text style={s.contactText}>Una persona te asesora para reservar, abrir tu agenda o configurar tu negocio.</Text>
        <View style={s.contactRow}>
          {wa && (
            <Pressable onPress={() => openUrl(wa)} accessibilityRole="link" style={[s.pill, s.wa]} testID="help-whatsapp">
              <Text style={s.waText}>WhatsApp</Text>
            </Pressable>
          )}
          {email && (
            <Pressable onPress={() => openUrl(`mailto:${email}`)} accessibilityRole="link" accessibilityLabel={`Escribir a ${email}`}
              style={[s.pill, s.mail]}>
              <Text style={s.mailText}>Correo</Text>
            </Pressable>
          )}
        </View>
        {email && <Text style={s.contactSmall}>{email}</Text>}
      </View>

      <Pressable onPress={() => router.push('/como-usar')} accessibilityRole="link" style={{ paddingVertical: 4 }} testID="help-guide">
        <Text style={s.guide}>¿Primera vez? Mira la guía «Cómo usar StyleMap» ›</Text>
      </Pressable>

      <Row>
        {FAQ_AUDIENCES.map((a) => (
          <Chip key={a.id} label={a.label} selected={tab === a.id} onPress={() => { setTab(a.id); setOpen(null); }} />
        ))}
      </Row>

      <View style={s.list}>
        {FAQ[tab].map((f, i) => {
          const isOpen = open === f.q;
          return (
            <View key={f.q} style={[s.item, i === FAQ[tab].length - 1 && { borderBottomWidth: 0 }]}>
              <Pressable onPress={() => setOpen(isOpen ? null : f.q)} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
                style={s.q} hitSlop={4}>
                <Text style={s.qText}>{f.q}</Text>
                <Text style={s.plus} accessibilityElementsHidden>{isOpen ? '–' : '+'}</Text>
              </Pressable>
              {isOpen && <Text style={s.a}>{f.a}</Text>}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  contact: { backgroundColor: palette.ink, borderRadius: radius.card, padding: 18, gap: 8 },
  contactTitle: { fontFamily: fonts.display, fontSize: 19, color: '#fff' },
  contactText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: palette.mistStrong },
  contactRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  contactSmall: { fontFamily: fonts.regular, fontSize: 13, color: palette.faint },
  pill: { flex: 1, minHeight: 46, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  wa: { backgroundColor: '#1F7A4A' },
  waText: { fontFamily: fonts.bold, color: '#fff', fontSize: 15 },
  mail: { backgroundColor: '#fff' },
  mailText: { fontFamily: fonts.bold, color: palette.ink, fontSize: 15 },
  guide: { fontFamily: fonts.bold, fontSize: 15, color: palette.accent },
  list: { backgroundColor: palette.paper, borderRadius: 20, paddingHorizontal: 16 },
  item: { borderBottomWidth: 1, borderBottomColor: palette.mist },
  q: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 15, minHeight: 44 },
  qText: { flex: 1, fontFamily: fonts.bold, fontSize: 15, color: palette.ink },
  plus: { fontFamily: fonts.bold, fontSize: 20, color: palette.accent },
  a: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: palette.ink2, paddingBottom: 14 },
});
