import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { get, put } from './api/client';
import { CATEGORY_LABEL, NotificationPreference } from './api/types';
import { useAction, useLoad } from './hooks';
import { Button, Card, ErrorText, Field, H2, Loading, OkText, P, Strong } from './ui';
import { fonts, palette } from './theme';

interface Contact { email: string; fullName: string; phone: string | null; address: string | null; altEmail: string | null }

/** Mis datos de contacto (igual que la web): teléfono, dirección y correo alterno. El correo de la cuenta no cambia. */
export function ContactEditor() {
  const contact = useLoad(() => get<Contact>('/me/contact'), []);
  const [phone, setPhone] = useState<string | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [alt, setAlt] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const c = contact.data;
  return (
    <>
      <H2>Mis datos de contacto</H2>
      {contact.loading && <Loading />}
      <ErrorText text={contact.error ?? error} />
      {c && (
        <Card>
          <P muted>Correo de la cuenta: {c.email} (es tu usuario y no se puede cambiar)</P>
          <Field label="Correo alterno" value={alt ?? c.altEmail ?? ''} onChangeText={setAlt} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="otro@correo.com" maxLength={254} />
          <Field label="Teléfono" value={phone ?? c.phone ?? ''} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="+57 300 123 4567" maxLength={24} />
          <Field label="Dirección" value={address ?? c.address ?? ''} onChangeText={setAddress} autoComplete="street-address" placeholder="Calle 45 # 12-30, Bogotá" maxLength={250} />
          <Button label="Guardar datos" disabled={busy} onPress={() => void run(async () => {
            setOk(null);
            contact.setData(await put<Contact>('/me/contact', { phone: phone ?? c.phone, address: address ?? c.address, altEmail: alt ?? c.altEmail }));
            setPhone(null); setAddress(null); setAlt(null);
            setOk('Datos guardados.');
          })} />
          <OkText text={ok} />
          <P muted>Solo tú ves estos datos.</P>
        </Card>
      )}
    </>
  );
}

/** Ajustes: qué avisos recibir y por qué canal (igual que la web, Ajustes y planes). */
export function NotificationSettings() {
  const prefs = useLoad(() => get<NotificationPreference[]>('/me/notification-preferences'), []);
  const { busy, error, run } = useAction();
  const list = prefs.data ?? [];
  const cats = [...new Set(list.map((p) => p.category))];
  const CH: { id: NotificationPreference['channel']; label: string }[] = [{ id: 'IN_APP', label: 'App' }, { id: 'EMAIL', label: 'Correo' }, { id: 'PUSH', label: 'Push' }];
  const toggle = (p: NotificationPreference, enabled: boolean) =>
    run(async () => prefs.setData(await put<NotificationPreference[]>('/me/notification-preferences', [{ category: p.category, channel: p.channel, enabled }])));
  return (
    <>
      <H2>Ajustes · cómo recibir tus avisos</H2>
      <P muted>En la app siempre ves tus avisos. El correo llega a tu cuenta. Push: aún sin proveedor, no se envía.</P>
      {prefs.loading && <Loading />}
      <ErrorText text={prefs.error ?? error} />
      {cats.map((c) => (
        <Card key={c}>
          <Strong>{CATEGORY_LABEL[c] ?? c}</Strong>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 6 }}>
            {CH.map((ch) => {
              const p = list.find((x) => x.category === c && x.channel === ch.id);
              if (!p) return null;
              return (
                <View key={ch.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Switch value={p.enabled && p.available} disabled={p.locked || !p.available || busy}
                    onValueChange={(v) => void toggle(p, v)} accessibilityLabel={`${CATEGORY_LABEL[c] ?? c} por ${ch.label}`} />
                  <Text style={st.label}>{ch.label}</Text>
                </View>
              );
            })}
          </View>
        </Card>
      ))}
      {cats.length > 0 && <P muted>Los avisos de seguridad de la cuenta no se pueden desactivar.</P>}
    </>
  );
}


const st = StyleSheet.create({ label: { fontFamily: fonts.regular, color: palette.ink2, fontSize: 13 } });
