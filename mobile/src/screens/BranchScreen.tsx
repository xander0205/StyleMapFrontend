import { get } from '../api/client';
import { BranchDetail, canBook, money, PublicQueue, PublicService, cityLine, longDay } from '../api/types';
import { Linking } from 'react-native';
import { useSession } from '../session';
import { QueueLight } from '../queueLight';
import { useLoad } from '../hooks';
import { useNav } from '../nav';
import { Text, View } from 'react-native';
import { Button, Card, ErrorText, H2, Loading, P, Screen, Strong } from '../ui';
import { Avatar } from '../avatar';

export function BranchScreen({ id }: { id: string }) {
  const bookable = canBook(useSession().user);
  const nav = useNav();
  const detail = useLoad(() => get<BranchDetail>(`/public/branches/${id}`), [id]);
  const d = detail.data;
  // Cerrada: solo el aviso (no se piden servicios ni fila).
  const open = !!d && (!d.status || d.status === 'ACTIVE');
  const catalog = useLoad(async () => (open ? get<PublicService[]>(`/public/branches/${id}/catalog`) : []), [id, open]);
  const queue = useLoad(async () => (open && d?.queueEnabled ? get<PublicQueue>(`/public/branches/${id}/queue`) : null),
    [id, open, d?.queueEnabled]);
  const blocked = queue.data?.load === 'FULL' || queue.data?.load === 'CLOSED';
  return (
    <Screen title={d ? `${d.businessName} · ${d.name}` : 'Sede'} onBack={nav.back}>
      {detail.loading && <Loading />}
      <ErrorText text={detail.error} />
      {d && (
        <>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Avatar kind="logo" src={d.logoUrl} name={d.businessName} size={64} />
            <View style={{ flex: 1 }}>
              <P muted>{d.addressLine}, {cityLine(d.city, d.department)}</P>
            </View>
          </View>
          {d.phone ? (
            <P muted>Teléfono: <Text style={{ textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(`tel:${d.phone}`)}>{d.phone}</Text>
              {' · '}<Text style={{ textDecorationLine: 'underline' }}
                onPress={() => void Linking.openURL(`https://wa.me/${d.phone!.replace('+', '')}`)}>WhatsApp</Text></P>
          ) : null}
          {!open && (
            <Card>
              <Strong>{d.status === 'TEMPORARILY_CLOSED' ? 'Cerrada temporalmente' : 'Esta sede ya no está disponible'}</Strong>
              {d.status === 'TEMPORARILY_CLOSED' && (
                <P>{d.reopensOn ? `Reabre el ${longDay(d.reopensOn)}.` : 'Por ahora no recibe reservas ni turnos.'}{d.closureReason ? ` Motivo: ${d.closureReason}.` : ''}</P>
              )}
              <P muted>Si ya tenías una cita, sigue registrada: revísala en Mis turnos.</P>
              <Button label="Buscar otros lugares" kind="secondary" onPress={() => nav.goTab('explore')} />
            </Card>
          )}
          {open && (<>
          <P muted>{d.rating.average !== null ? `★ ${d.rating.average.toFixed(1)} (${d.rating.count} reseñas)` : 'Sin calificaciones'}</P>
          {!bookable && <P muted>Las cuentas de negocio no reservan citas ni toman turnos.</P>}
          {d.appointmentsEnabled && bookable && <Button label="Reservar cita" onPress={() => nav.push({ name: 'bookBranch', branchId: id })} />}
          {d.queueEnabled && (
            <>
              <QueueLight load={queue.data?.load} waiting={queue.data?.waiting} />
              {queue.data?.loadMessage ? <P muted>{queue.data.loadMessage}</P> : null}
              {bookable && <Button label={blocked ? 'Llegar sin cita (fila llena)' : 'Llegar sin cita (fila de hoy)'} kind="secondary" disabled={blocked}
                onPress={() => nav.push({ name: 'queue', branchId: id })} />}
            </>
          )}
          <H2>Servicios</H2>
          {catalog.data?.map((s) => (
            <Card key={s.serviceId}>
              <Strong>{s.name}</Strong>
              <P muted>{s.durationMinutes} min · desde {money(s.price, s.currency)}</P>
              {s.professionals.length > 0 && <P muted>Con {s.professionals.map((p) => p.displayName).join(', ')}</P>}
            </Card>
          ))}
          {catalog.data?.length === 0 && <P>Esta sede aún no publica servicios.</P>}
          {(d.team ?? []).length > 0 && (
            <>
              <H2>Equipo</H2>
              {d.team!.map((t) => (
                <Card key={t.professionalUserId}
                  onPress={t.publicProfile ? () => nav.push({ name: 'professional', userId: t.professionalUserId }) : undefined}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <Avatar src={t.photoUrl} name={t.displayName} size={44} />
                    <Strong>{t.displayName}</Strong>
                  </View>
                </Card>
              ))}
            </>
          )}
          </>)}
        </>
      )}
    </Screen>
  );
}
