import { useState } from 'react';
import { get } from '../api/client';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { fonts, palette } from '../theme';
import { BranchCard, City, money, Page, ProfessionalCard, QueueLoad, cityLine } from '../api/types';
import { QueueLight } from '../queueLight';
import { Avatar } from '../avatar';
import { CityPicker } from '../cityPicker';
import { useLoad } from '../hooks';
import { useNav } from '../nav';
import { Card, Chip, ErrorText, Field, Loading, P, Row, Screen, Strong } from '../ui';

/** Buscar sedes o profesionales. Los profesionales con perfil destacado salen primero. */
export function ExploreScreen() {
  const nav = useNav();
  const [kind, setKind] = useState<'branches' | 'professionals'>('branches');
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [city, setCity] = useState<City | null>(null);
  const cityId = city?.id ?? null;
  const branches = useLoad(
    () => (kind === 'branches' ? get<Page<BranchCard>>('/public/search/branches', { q: term, cityId }) : Promise.resolve(undefined)),
    [kind, term, cityId],
  );
  const pros = useLoad(
    () => (kind === 'professionals' ? get<Page<ProfessionalCard>>('/public/search/professionals', { q: term, cityId })
      : Promise.resolve(undefined)),
    [kind, term, cityId],
  );
  const queueIds = (branches.data?.items ?? []).filter((b) => b.queueEnabled).map((b) => b.id);
  const loads = useLoad(
    () => (queueIds.length ? get<QueueLoad[]>('/public/queues/load', { branchId: queueIds }).catch(() => []) : Promise.resolve([])),
    [queueIds.join(',')],
  );
  const loading = kind === 'branches' ? branches.loading : pros.loading;

  return (
    <Screen title="Explorar" brand>
      <Pressable onPress={() => router.push('/como-usar')} accessibilityRole="link" style={{ alignSelf: 'flex-start', paddingVertical: 4 }} testID="guide-link">
        <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: palette.accent }}>¿Primera vez? Cómo usar StyleMap ›</Text>
      </Pressable>
      <Row>
        <Chip label="Sedes" selected={kind === 'branches'} onPress={() => setKind('branches')} />
        <Chip label="Profesionales" selected={kind === 'professionals'} onPress={() => setKind('professionals')} />
      </Row>
      <Field label="Buscar" value={q} onChangeText={setQ} placeholder="Corte, uñas, barbería, nombre…" returnKeyType="search"
        onSubmitEditing={() => setTerm(q.trim())} />
      <CityPicker selected={city} onSelect={setCity} />
      {loading && <Loading />}
      <ErrorText text={kind === 'branches' ? branches.error : pros.error} />
      {kind === 'branches' &&
        branches.data?.items.map((b) => (
          <Card key={b.id} onPress={() => nav.push({ name: 'branch', id: b.id })}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Avatar kind="logo" src={b.logoUrl} name={b.businessName} size={52} />
              <View style={{ flex: 1, gap: 2 }}>
                <Strong>{b.businessName} · {b.name}</Strong>
                <P muted>{b.addressLine}, {cityLine(b.city, b.department)}</P>
              </View>
            </View>
            <P muted>
              {b.rating !== null ? `★ ${b.rating.toFixed(1)} (${b.reviewCount})` : 'Sin calificaciones'}
              {b.priceFrom !== null ? ` · desde ${money(b.priceFrom, b.currency)}` : ''}
            </P>
            {b.queueEnabled && (() => {
              const l = loads.data?.find((x) => x.branchId === b.id);
              return l ? <QueueLight load={l.load} waiting={l.waiting} /> : null;
            })()}
          </Card>
        ))}
      {kind === 'professionals' &&
        pros.data?.items.map((p) => (
          <Card key={p.userId} onPress={() => nav.push({ name: 'professional', userId: p.userId })}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Avatar src={p.photoUrl} name={p.displayName} size={56} />
              <View style={{ flex: 1, gap: 2 }}>
                <Strong>{p.displayName}{p.featured ? '  · Destacado' : ''}</Strong>
                {p.headline && <P muted>{p.headline}</P>}
              </View>
            </View>
            {(p.places ?? []).length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                {p.places!.map((pl) => (
                  <View key={pl.branchId} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <Avatar kind="logo" src={pl.logoUrl} name={pl.businessName} size={22} />
                    <P muted>{pl.businessName}</P>
                  </View>
                ))}
              </View>
            )}
            <P muted>
              {p.rating !== null ? `★ ${p.rating.toFixed(1)} (${p.reviewCount})` : 'Sin calificaciones'}
              {p.independent ? ' · también atiende por su cuenta' : ''}
            </P>
          </Card>
        ))}
      {!loading && (kind === 'branches' ? branches.data?.items.length === 0 : pros.data?.items.length === 0) && <P>Sin resultados.</P>}
    </Screen>
  );
}
