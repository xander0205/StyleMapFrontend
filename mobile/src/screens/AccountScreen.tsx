import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { get } from '../api/client';
import { ContactEditor, NotificationSettings } from '../accountSettings';
import { router, useLocalSearchParams } from 'expo-router';
import { useSession } from '../session';
import { useAction, useLoad } from '../hooks';
import { isBusinessAccount, money, Plan } from '../api/types';
import { Button, Card, ErrorText, Field, H2, Loading, P, Screen, Strong } from '../ui';
import { fonts, palette, radius } from '../theme';
import { openWeb, PilotConsent, PrivacyConsent, useLegalInfo } from '../legal';
import { BranchLinksCard } from '../shareQr';
import { BranchesAdminCard } from '../branchAdmin';

/**
 * Ingresar y crear cuenta con el mismo estilo de la web: un panel visual arriba y un formulario simple. Tras crear la
 * cuenta se pregunta cómo quiere usar StyleMap (pantalla "Empezar"). Con sesión: datos de la cuenta y el camino para
 * volverse profesional o registrar un negocio.
 */
export function AccountScreen() {
  const session = useSession();
  // ?modo=registro (desde /registro o «Crear cuenta») abre directo el formulario para crear cuenta.
  const { modo } = useLocalSearchParams<{ modo?: string }>();
  const [mode, setMode] = useState<'login' | 'register'>(modo === 'registro' ? 'register' : 'login');
  useEffect(() => { if (modo === 'registro') setMode('register'); }, [modo]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [consent, setConsent] = useState(false);
  const [pilotConsent, setPilotConsent] = useState(false);
  const legal = useLegalInfo();
  const pilot = legal?.pilot?.enabled ? legal.pilot : null;
  const { busy, error, run } = useAction();

  if (session.restoring) {
    return (
      <Screen title="Mi cuenta">
        <Loading />
      </Screen>
    );
  }

  const u = session.user;
  if (u) {
    const business = isBusinessAccount(u);
    return (
      <Screen title="Mi cuenta" brand>
        <Card>
          <Strong>{u.fullName}</Strong>
          <P muted>{u.email}</P>
          <P muted>{business ? 'Cuenta de negocio (administradora)' : u.professional ? 'Profesional y cliente' : 'Cliente'}</P>
        </Card>
        {business && <BranchesAdminCard />}
        {business && <BranchLinksCard />}
        <ContactEditor />
        <NotificationSettings />
        {!business && <PlansCard professional={!!u.professional} />}
        {u.professional && <P muted>Tu área de trabajo está en la pestaña «Profesional». También puedes reservar como cliente.</P>}
        {business && <P muted>Las cuentas de negocio administran su negocio y no reservan citas ni toman turnos. La administración completa está en la web.</P>}
        <Option icon="i" title="Cómo usar StyleMap" text="Guía paso a paso para clientes, profesionales y negocios." testID="guide"
          onPress={() => router.push('/como-usar')} />
        <Option icon="?" title="Ayuda y preguntas frecuentes" text="Resuelve tus dudas o escríbenos por WhatsApp." testID="help"
          onPress={() => router.push('/ayuda')} />
        <Option icon="!" title="Reportar una falla o sugerencia" text="Cuéntanos qué falló o qué te gustaría; verás cuando lo corrijamos." testID="feedback"
          onPress={() => router.push('/comentarios')} />
        <P muted>Tu sesión queda guardada de forma segura en este teléfono hasta que la cierres.</P>
        <Button label="Cerrar sesión" kind="secondary" onPress={() => void session.logout()} />
        <P muted>Tus datos: <Text style={s.link} onPress={() => openWeb('/privacidad')}>Política de tratamiento de datos</Text> · <Text style={s.link} onPress={() => openWeb('/terminos')}>Términos y condiciones</Text> · <Text style={s.link} onPress={() => openWeb('/prueba-piloto')}>Términos de la prueba piloto</Text></P>
      </Screen>
    );
  }

  const register = mode === 'register';
  const valid = email.includes('@') && password.length >= (register ? 10 : 1) && (!register || (name.trim().length > 1 && consent && (!pilot || pilotConsent)));
  const submit = () =>
    run(async () => {
      if (register) {
        await session.register(name, email, password, consent, !!pilot && pilotConsent);
        router.push('/empezar');
      } else {
        await session.login(email, password);
      }
    });
  return (
    <Screen title="" brand>
      <View style={s.hero} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={s.kicker}>{register ? 'Crea tu cuenta gratis' : 'Bienvenido de nuevo'}</Text>
        <Text style={s.lead}>{register ? 'Reserva, atiende ' : 'Tu agenda y tus turnos, '}
          <Text style={s.accent}>{register ? 'o haz crecer tu negocio.' : 'en un solo lugar.'}</Text></Text>
        <View style={s.preview}>
          <View style={s.light}><View style={s.dot} /><Text style={s.lightText}>Fila de hoy: disponibilidad amplia</Text></View>
          <Text style={s.previewText}>✓ Turno #12 · 10:30</Text>
        </View>
      </View>
      <Text style={s.title} accessibilityRole="header">{register ? 'Crea tu cuenta en StyleMap' : 'Ingresa a tu cuenta'}</Text>
      <P muted>{register ? 'Es gratis. En el siguiente paso eliges cómo quieres usarla.' : 'Necesitas una cuenta para reservar o tomar turno.'}</P>
      {register && <Field label="Nombre completo" value={name} onChangeText={setName} autoComplete="name" placeholder="Tu nombre y apellido" />}
      <Field label="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email"
        placeholder="Ingresa tu correo electrónico" />
      <View style={{ gap: 6 }}>
        <Text style={s.label}>Contraseña</Text>
        <View style={s.pw}>
          <TextInput style={s.pwInput} value={password} onChangeText={setPassword} secureTextEntry={!show} accessibilityLabel="Contraseña"
            autoComplete={register ? 'new-password' : 'password'} placeholder={register ? 'Mínimo 10 caracteres' : 'Ingresa tu contraseña'}
            placeholderTextColor={palette.faint} autoCapitalize="none" />
          <Pressable onPress={() => setShow(!show)} accessibilityRole="button" accessibilityLabel={show ? 'Ocultar contraseña' : 'Ver contraseña'} hitSlop={8}>
            <Text style={s.eye}>{show ? 'Ocultar' : 'Ver'}</Text>
          </Pressable>
        </View>
      </View>
      {register && <PrivacyConsent checked={consent} onChange={setConsent} />}
      {register && pilot && <PilotConsent checked={pilotConsent} onChange={setPilotConsent} endDate={pilot.endDate} />}
      <ErrorText text={error} />
      <Button label={busy ? (register ? 'Creando…' : 'Ingresando…') : register ? 'Crear cuenta' : 'Ingresar'} disabled={busy || !valid} onPress={() => void submit()} />
      <Pressable onPress={() => setMode(register ? 'login' : 'register')} accessibilityRole="button" style={{ alignSelf: 'center', padding: 8 }}>
        <Text style={s.switch}>{register ? '¿Ya tienes una cuenta? ' : '¿Aún no tienes una cuenta? '}
          <Text style={s.link}>{register ? 'Inicia sesión' : 'Regístrate gratis'}</Text></Text>
      </Pressable>
      <Pressable onPress={() => router.push('/como-usar')} accessibilityRole="link" style={{ alignSelf: 'center', padding: 8 }}>
        <Text style={s.switch}>¿Primera vez? <Text style={s.link}>Cómo usar StyleMap</Text></Text>
      </Pressable>
      <Pressable onPress={() => router.push('/ayuda')} accessibilityRole="link" style={{ alignSelf: 'center', padding: 8 }}>
        <Text style={s.switch}>¿Tienes dudas? <Text style={s.link}>Ayuda y preguntas frecuentes</Text></Text>
      </Pressable>
    </Screen>
  );
}

/** Planes: el camino para ofrecer servicios como profesional o registrar un negocio. */
function PlansCard({ professional }: { professional: boolean }) {
  const plans = useLoad(() => get<Plan[]>('/public/plans'), []);
  const group = (a: Plan['audience']) => (plans.data ?? []).filter((p) => p.audience === a);
  const line = (p: Plan) => `${p.name} · ${p.monthlyPrice ? `${money(p.monthlyPrice, p.currency)} al mes` : 'Gratis'}`;
  return (
    <>
      <H2>Planes · ¿quieres ofrecer tus servicios?</H2>
      <P muted>Como cliente usas StyleMap gratis. Si eres profesional o tienes un negocio, activa un plan; tu cuenta de cliente sigue igual. Los planes con costo se pagan con PSE.</P>
      {!professional && (
        <>
          <Option icon="★" title="Ofrecer mis servicios" text={group('PROFESSIONAL').map(line).join(' · ') || 'Crea tu perfil profesional y elige tu plan.'}
            onPress={() => router.push('/empezar?como=profesional')} />
        </>
      )}
      <Option icon="▦" title="Registrar mi negocio" text={group('BUSINESS').map(line).join(' · ') || 'Tu cuenta quedará como administradora del negocio.'}
        onPress={() => router.push('/empezar?como=negocio')} />
    </>
  );
}

export function Option({ icon, title, text, onPress, testID }: { icon: string; title: string; text: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${text}`} testID={testID} style={s.option}>
      <View style={s.icon}><Text style={s.iconText}>{icon}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={s.optTitle}>{title}</Text>
        <Text style={s.optText}>{text}</Text>
      </View>
      <Text style={s.chev}>›</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: palette.haze, borderRadius: radius.card, padding: 20, gap: 8},
  kicker: { fontFamily: fonts.bold, color: palette.accentDark },
  lead: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, color: palette.ink, letterSpacing: -0.8 },
  accent: { color: palette.accent },
  preview: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  light: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: palette.okSoft, borderColor: palette.okLine, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.ok },
  lightText: { fontFamily: fonts.semibold, color: '#1d5a39', fontSize: 12 },
  previewText: { fontFamily: fonts.bold, color: palette.accentDark, backgroundColor: palette.paper, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5, fontSize: 12, overflow: 'hidden' },
  title: { fontFamily: fonts.display, fontSize: 24, color: palette.ink, letterSpacing: -0.5, marginTop: 8 },
  label: { fontFamily: fonts.semibold, color: palette.ink },
  pw: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: palette.mistStrong, borderRadius: radius.control, backgroundColor: palette.paper, paddingRight: 12 },
  pwInput: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: palette.ink, fontFamily: fonts.regular },
  eye: { fontFamily: fonts.bold, color: palette.ink2 },
  switch: { fontFamily: fonts.regular, color: palette.ink2 },
  link: { fontFamily: fonts.bold, color: palette.accentDark },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: palette.paper, borderRadius: 18, borderWidth: 1, borderColor: palette.mist, padding: 14 },
  icon: { width: 44, height: 44, borderRadius: 14, backgroundColor: palette.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 20, color: palette.accentDark },
  optTitle: { fontFamily: fonts.bold, color: palette.ink, fontSize: 16 },
  optText: { fontFamily: fonts.regular, color: palette.ink2, fontSize: 13, lineHeight: 18 },
  chev: { fontSize: 26, color: palette.ink2 },
});
