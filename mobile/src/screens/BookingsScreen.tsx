import { useState } from 'react';
import { Alert } from 'react-native';
import { get, newKey, post } from '../api/client';
import { Appointment, day, hm, pageOf, QueueTicket, STATUS_LABEL } from '../api/types';
import { useAction, useLoad } from '../hooks';
import { useNav } from '../nav';
import { useSession } from '../session';
import { Button, Card, Chip, ErrorText, H2, Loading, P, Pager, Row, Screen, Strong } from '../ui';

const ACTIVE = ['HELD', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS'];
const IN_LINE = ['WAITING', 'CALLED', 'IN_SERVICE'];

/**
 * Mis turnos en dos vistas, igual que la web: «Próximos» (fila de hoy y citas, de a 5) e «Historial» (citas atendidas,
 * canceladas o vencidas y turnos de fila cerrados, de a 5, lo más reciente primero).
 */
export function BookingsScreen() {
  const nav = useNav();
  const { user, restoring } = useSession();
  const appts = useLoad(() => (user ? get<Appointment[]>('/me/appointments') : Promise.resolve([])), [user?.id]);
  const tickets = useLoad(() => (user ? get<QueueTicket[]>('/me/queue-tickets') : Promise.resolve([])), [user?.id]);
  const { busy, error, run } = useAction();
  const [view, setView] = useState<'next' | 'history'>('next');
  const [upPage, setUpPage] = useState(0);
  const [histPage, setHistPage] = useState(0);

  if (restoring) return <Screen title="Cargando…"><Loading /></Screen>;
  if (!user) {
    return (
      <Screen title="Mis turnos">
        <P>Ingresa para ver tus citas y turnos.</P>
        <Button label="Ingresar" onPress={() => nav.goTab('account')} />
      </Screen>
    );
  }

  const now = Date.now();
  const isUpcoming = (a: Appointment) => ACTIVE.includes(a.status) && new Date(a.endsAt).getTime() > now;
  const upcoming = (appts.data ?? []).filter(isUpcoming).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const activeTickets = (tickets.data ?? []).filter((t) => IN_LINE.includes(t.status));
  // Lo que ya pasó aunque siga "confirmado" se considera vencido.
  const history = [
    ...(appts.data ?? []).filter((a) => !isUpcoming(a)).map((a) => ({ id: 'a' + a.id, at: a.startsAt, where: a.contextName,
      what: a.items.map((i) => i.serviceName).join(' + '), status: ACTIVE.includes(a.status) ? 'Vencida' : STATUS_LABEL[a.status] ?? a.status })),
    ...(tickets.data ?? []).filter((t) => !IN_LINE.includes(t.status)).map((t) => ({ id: 't' + t.id, at: t.joinedAt ?? '', where: t.branchName,
      what: `Turno de fila #${t.number} · ${t.services.map((x) => x.name).join(' + ')}`, status: STATUS_LABEL[t.status] ?? t.status })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const cancel = (a: Appointment) =>
    Alert.alert('Cancelar cita', `¿Cancelar tu cita del ${day(a.startsAt)} a las ${hm(a.startsAt)}?`, [
      { text: 'No', style: 'cancel' },
      { text: 'Sí, cancelar', style: 'destructive', onPress: () => void run(async () => {
        await post(`/appointments/${a.id}/cancel`, { reason: null }, newKey());
        await appts.reload();
      }) },
    ]);

  return (
    <Screen title="Mis turnos">
      <Button label="Actualizar" kind="secondary" onPress={() => { void appts.reload(); void tickets.reload(); }} />
      {(appts.loading || tickets.loading) && <Loading />}
      <ErrorText text={appts.error ?? tickets.error ?? error} />
      <Row>
        <Chip label={`Próximos (${upcoming.length + activeTickets.length})`} selected={view === 'next'} onPress={() => setView('next')} />
        <Chip label="Historial" selected={view === 'history'} onPress={() => setView('history')} />
      </Row>
      {view === 'history' && (
        <>
          <H2>Historial de turnos</H2>
          {pageOf(history, histPage).map((h) => (
            <Card key={h.id}>
              <Strong>{day(h.at)} {hm(h.at)} · {h.where}</Strong>
              <P muted>{h.what} · {h.status}</P>
            </Card>
          ))}
          {!history.length && <P muted>Sin historial.</P>}
          <Pager total={history.length} page={histPage} onPage={setHistPage} />
        </>
      )}
      {view === 'next' && <>
      <H2>Fila de hoy</H2>
      {activeTickets.map((t) => (
        <Card key={t.id} onPress={() => nav.push({ name: 'ticket', id: t.id })}>
          <Strong>Turno #{t.number} · {t.branchName}</Strong>
          <P muted>{STATUS_LABEL[t.status] ?? t.status}{t.position ? ` · posición ${t.position}` : ''} · ver en vivo</P>
          {t.checkInCode && (t.status === 'WAITING' || t.status === 'CALLED') ? <P>Código de llegada: <Strong>{t.checkInCode}</Strong></P> : null}
        </Card>
      ))}
      {!activeTickets.length && <P muted>No tienes turnos activos.</P>}
      <H2>Próximas citas</H2>
      {pageOf(upcoming, upPage).map((a) => (
        <Card key={a.id}>
          <Strong>{day(a.startsAt)} {hm(a.startsAt)}–{hm(a.endsAt)} · {a.contextName}</Strong>
          <P muted>{STATUS_LABEL[a.status] ?? a.status} · {a.items.map((i) => i.serviceName).join(' + ')}</P>
          {a.checkInCode && (a.status === 'CONFIRMED' || a.status === 'CHECKED_IN') ? (
            <P>Código de llegada: <Strong>{a.checkInCode}</Strong> · entrégalo al llegar</P>
          ) : null}
          {a.serviceMode === 'AT_HOME' && <P muted>A domicilio: {a.serviceAddress}</P>}
          {a.serviceMode === 'AT_PLACE' && <P muted>En el lugar del profesional: {a.placeAddress || 'te compartirá la dirección'}</P>}
          {a.status === 'CONFIRMED' && new Date(a.cancellableUntil).getTime() > now && (
            <Button label="Cancelar" kind="secondary" disabled={busy} onPress={() => cancel(a)} />
          )}
        </Card>
      ))}
      {!upcoming.length && <P muted>No tienes citas próximas.</P>}
      <Pager total={upcoming.length} page={upPage} onPage={setUpPage} />
      </>}
    </Screen>
  );
}
