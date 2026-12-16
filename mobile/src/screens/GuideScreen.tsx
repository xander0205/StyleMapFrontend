import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Href, router, useLocalSearchParams } from 'expo-router';
import { useSession } from '../session';
import { isBusinessAccount } from '../api/types';
import { openWeb } from '../legal';
import { Button, Chip, Row, Screen } from '../ui';
import { fonts, palette, radius } from '../theme';
import { defaultGuideAudience, GUIDE, GUIDE_AUDIENCES, GuideAudience } from '../guide';

/**
 * «Cómo usar StyleMap»: el mismo instructivo de la web (/como-usar), por tipo de cuenta. Abre la pestaña de la cuenta
 * con sesión, o la que pida ?para=clientes|profesionales|negocios. Los pasos que por ahora solo se hacen en la web lo
 * dicen y ofrecen abrirla.
 */
export function GuideScreen() {
  const { user } = useSession();
  const { para } = useLocalSearchParams<{ para?: string }>();
  const asked = para && para in GUIDE ? (para as GuideAudience) : null;
  const business = isBusinessAccount(user);
  const fallback = defaultGuideAudience({ business, professional: !!user?.professional });
  const [tab, setTab] = useState<GuideAudience>(asked ?? fallback);
  useEffect(() => { if (!asked) setTab(fallback); }, [asked, fallback]);
  const audience = GUIDE_AUDIENCES.find((a) => a.id === tab)!;

  const next: { label: string; href: Href } | null =
    tab === 'clientes' ? (user ? { label: 'Explorar sedes y profesionales', href: '/' } : { label: 'Crear mi cuenta', href: '/registro' })
    : tab === 'profesionales' ? (user?.professional ? { label: 'Ir a mi área profesional', href: '/profesional' }
      : { label: 'Crear mi perfil profesional', href: user ? '/empezar?como=profesional' : '/registro' })
    : business ? null : { label: 'Registrar mi negocio', href: user ? '/empezar?como=negocio' : '/registro' };

  return (
    <Screen title="Cómo usar StyleMap" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
      <Text style={s.lead}>Una guía corta para empezar. Elige cómo vas a usar StyleMap y sigue los pasos en orden.</Text>
      <Row>
        {GUIDE_AUDIENCES.map((a) => <Chip key={a.id} label={a.label} selected={tab === a.id} onPress={() => setTab(a.id)} />)}
      </Row>
      <Text style={s.intro}>{audience.intro}</Text>
      <View style={s.list} testID="guide-steps">
        {GUIDE[tab].map((step, i) => {
          const where = step.webOnly ? `En la web: ${step.where}` : step.app ?? step.where;
          return (
            <View key={step.title} style={s.step}>
              <View style={s.num} accessibilityElementsHidden importantForAccessibility="no"><Text style={s.numText}>{i + 1}</Text></View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.title} accessibilityRole="header" accessibilityLabel={`Paso ${i + 1}: ${step.title}`}>{step.title}</Text>
                <Text style={s.text}>{step.text}</Text>
                {where ? <Text style={s.where}>{step.webOnly ? where : `Dónde: ${where}`}</Text> : null}
              </View>
            </View>
          );
        })}
      </View>
      {next && <Button label={next.label} onPress={() => router.push(next.href)} />}
      {tab === 'negocios' && business && (
        <Button label="Abrir mi negocio en la web" kind="secondary" onPress={() => openWeb('/negocio')} />
      )}
      <Pressable onPress={() => router.push('/ayuda')} accessibilityRole="link" style={{ alignSelf: 'center', padding: 8 }}>
        <Text style={s.help}>¿Te quedó alguna duda? <Text style={s.link}>Ayuda y preguntas frecuentes</Text></Text>
      </Pressable>
    </Screen>
  );
}

const s = StyleSheet.create({
  lead: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: palette.ink2 },
  intro: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, color: palette.ink },
  list: { gap: 10 },
  step: { flexDirection: 'row', gap: 12, backgroundColor: palette.paper, borderRadius: 20, padding: 14 },
  num: { width: 30, height: 30, borderRadius: radius.pill, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: fonts.bold, color: '#fff', fontSize: 15 },
  title: { fontFamily: fonts.bold, fontSize: 16, color: palette.ink },
  text: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: palette.ink2 },
  where: { fontFamily: fonts.medium, fontSize: 13, color: palette.accentDark },
  help: { fontFamily: fonts.regular, fontSize: 14, color: palette.ink2, textAlign: 'center' },
  link: { fontFamily: fonts.bold, color: palette.accent },
});
