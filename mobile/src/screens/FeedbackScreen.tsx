import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { get, post } from '../api/client';
import { useAction, useLoad } from '../hooks';
import { useSession } from '../session';
import { Button, Card, Chip, ErrorText, H2, Loading, OkText, P, Row, Screen, Strong } from '../ui';
import { fonts, palette, radius } from '../theme';

type Kind = 'BUG' | 'SUGGESTION' | 'EXPERIENCE' | 'OTHER';
type Status = 'OPEN' | 'IN_REVIEW' | 'FIXED' | 'DISMISSED';
interface Feedback { id: string; kind: Kind; message: string; status: Status; platformNote: string | null; createdAt: string }

const KINDS: { id: Kind; label: string }[] = [
  { id: 'BUG', label: 'Algo no funciona' },
  { id: 'SUGGESTION', label: 'Idea o sugerencia' },
  { id: 'EXPERIENCE', label: 'Mi experiencia' },
  { id: 'OTHER', label: 'Otro tema' },
];
const STATUS: Record<Status, string> = { OPEN: 'Recibido', IN_REVIEW: 'En revisión', FIXED: 'Corregido', DISMISSED: 'Cerrado sin cambios' };

/**
 * «Reportar una falla o sugerencia» (prueba piloto): cualquier cuenta envía su comentario desde la app y ve el estado
 * de los que ya envió. La plataforma los revisa en la web (Plataforma › Comentarios y fallas).
 */
export function FeedbackScreen() {
  const session = useSession();
  const [kind, setKind] = useState<Kind>('BUG');
  const [text, setText] = useState('');
  const [ok, setOk] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const logged = !!session.user;
  const mine = useLoad(() => (logged ? get<Feedback[]>('/me/feedback') : Promise.resolve([])), [logged]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/cuenta'));

  const send = () => run(async () => {
    setOk(null);
    await post('/me/feedback', { kind, message: text.trim(), appVersion: Constants.expoConfig?.version ?? null });
    setText('');
    setOk('¡Gracias! Recibimos tu mensaje. Aquí abajo verás su estado.');
    await mine.reload();
  });

  return (
    <Screen title="Reportar una falla o sugerencia" onBack={back}>
      <P muted>StyleMap está en prueba piloto. Cuéntanos qué falló, qué te gustaría o cómo te fue: revisamos cada mensaje y aquí verás cuando lo corrijamos.</P>
      {!logged ? (
        <>
          <P>Para enviar un reporte desde la app ingresa a tu cuenta. También puedes escribirnos desde Ayuda por WhatsApp o correo.</P>
          <Button label="Ingresar" onPress={() => router.push('/cuenta')} />
          <Button label="Ayuda" kind="secondary" onPress={() => router.push('/ayuda')} />
        </>
      ) : (
        <>
          <Strong>¿Sobre qué nos escribes?</Strong>
          <Row>{KINDS.map((k) => <Chip key={k.id} label={k.label} selected={kind === k.id} onPress={() => setKind(k.id)} />)}</Row>
          <View style={{ gap: 6 }}>
            <Text style={s.label}>Cuéntanos</Text>
            <TextInput style={s.input} value={text} onChangeText={setText} multiline maxLength={2000} accessibilityLabel="Cuéntanos" testID="feedback-message"
              placeholder="Qué estabas haciendo, qué esperabas y qué pasó." placeholderTextColor={palette.faint} />
            <P muted>No incluyas contraseñas, datos de pago ni datos de otras personas.</P>
          </View>
          <ErrorText text={error} />
          <OkText text={ok} />
          <Button label={busy ? 'Enviando…' : 'Enviar'} disabled={busy || text.trim().length < 5} onPress={() => void send()} />
          <H2>Lo que has enviado</H2>
          {mine.loading && <Loading />}
          <ErrorText text={mine.error} />
          {(mine.data ?? []).map((f) => (
            <Card key={f.id}>
              <Strong>{KINDS.find((k) => k.id === f.kind)?.label ?? f.kind} · {STATUS[f.status]}</Strong>
              <P muted>{f.createdAt.slice(0, 10)}</P>
              <P>{f.message}</P>
              {f.platformNote ? <P>Respuesta de StyleMap: {f.platformNote}</P> : null}
            </Card>
          ))}
          {!mine.loading && (mine.data ?? []).length === 0 && <P muted>Aún no has enviado comentarios.</P>}
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: fonts.semibold, color: palette.ink, fontSize: 14 },
  input: { minHeight: 120, textAlignVertical: 'top', borderWidth: 1, borderColor: palette.mistStrong, borderRadius: radius.control, padding: 12,
    fontFamily: fonts.regular, fontSize: 15, color: palette.ink, backgroundColor: '#FFFFFF' },
});
