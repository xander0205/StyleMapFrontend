import { useRef, useState } from 'react';
import { get, newKey, post } from '../api/client';
import { IndependentService, PublicQueue, PublicService, QueueTicket } from '../api/types';
import { useAction, useLoad } from '../hooks';
import { useNav } from '../nav';
import { useSession } from '../session';
import { Button, Card, ErrorText, Loading, P, Screen, Strong } from '../ui';
import { confirmOverlaps, endOfToday } from '../overlaps';
import { QueueLight } from '../queueLight';

/** Tomar turno en la fila de hoy de una sede o en la fila propia de un profesional independiente. */
export function QueueScreen({ branchId, userId }: { branchId?: string; userId?: string }) {
  const nav = useNav();
  const { user } = useSession();
  const queue = useLoad(
    () => get<PublicQueue>(userId ? `/public/professionals/${userId}/queue` : `/public/branches/${branchId}/queue`),
    [branchId, userId],
  );
  const services = useLoad(async () => {
    if (userId) {
      const list = await get<IndependentService[]>(`/public/professionals/${userId}/independent-services`);
      return list.map((s) => ({ id: s.id, name: s.name, minutes: s.durationMinutes }));
    }
    const list = await get<PublicService[]>(`/public/branches/${branchId}/catalog`);
    return list.map((s) => ({ id: s.serviceId, name: s.name, minutes: s.durationMinutes }));
  }, [branchId, userId]);
  // Si ya tiene un turno activo en esta fila (p. ej. llegó desde un aviso), se le muestra en vez de pedir otro.
  const mine = useLoad(
    async () => (user ? (await get<QueueTicket[]>('/me/queue-tickets')).find((t) =>
      ['WAITING', 'CALLED', 'IN_SERVICE'].includes(t.status) &&
      (userId ? t.independentProfessionalUserId === userId : t.branchId === branchId)) ?? null : null),
    [user?.id, branchId, userId],
  );
  const [selected, setSelected] = useState<string[]>([]);
  const key = useRef(newKey());
  const { busy, error, run } = useAction();
  const q = queue.data;

  const join = () =>
    run(async () => {
      if (!(await confirmOverlaps(new Date().toISOString(), endOfToday(), true))) return;
      try {
        const body = userId ? { independentProfessionalUserId: userId, serviceIds: selected } : { branchId, serviceIds: selected };
        const t = await post<QueueTicket>('/queue-tickets', body, key.current);
        nav.push({ name: 'ticket', id: t.id });
      } catch (e) {
        key.current = newKey();
        throw e;
      }
    });

  return (
    <Screen title="Fila de hoy" onBack={nav.back}>
      <P muted>Por orden de llegada, sin hora fija: te mostramos una hora aproximada que puede cambiar.</P>
      {mine.data && (
        <Card onPress={() => nav.push({ name: 'ticket', id: mine.data!.id })}>
          <Strong>Ya tienes el turno #{mine.data.number} en esta fila</Strong>
          <P muted>Toca para verlo en vivo.</P>
        </Card>
      )}
      {queue.loading && <Loading />}
      <ErrorText text={queue.error} />
      {q && (
        <>
          <P><Strong>{q.branchName}</Strong> · {q.waiting} persona(s) en espera</P>
          <QueueLight load={q.load} />
          {q.loadMessage ? <P muted>{q.loadMessage}</P> : null}
          {(q.lines?.length ?? 0) > 1 && (
            <>
              {q.lines!.map((l) => (
                <Card key={l.lineId ?? 'general'}>
                  <Strong>{l.name}</Strong>
                  <QueueLight load={l.load} waiting={l.waiting} />
                  <P muted>{l.serviceNames.join(' · ')}{l.avgWaitMinutes !== null ? ` · espera promedio ${l.avgWaitMinutes} min` : ''}</P>
                </Card>
              ))}
              <P muted>Entras a la fila del servicio que elijas.</P>
            </>
          )}
          {q.accepting && q.load === 'FULL' ? (
            <P>Por hoy ya no quedan cupos en la fila. Prueba mañana o reserva una cita con hora.</P>
          ) : q.accepting && q.load === 'CLOSED' ? (
            <P>Cerrado por hoy: ya terminó el horario de atención. Vuelve mañana o reserva una cita con hora.</P>
          ) : !q.accepting ? (
            <P>La fila no está recibiendo turnos ahora{q.status === 'PAUSED' ? ' (en pausa)' : ''}.{userId ? ' El profesional la abre el día que atiende en su lugar.' : ''}</P>
          ) : (
            <>
              {services.data?.map((s) => {
                const full = q.services?.find((x) => x.serviceId === s.id)?.available === false;
                return (
                  <Card key={s.id} selected={selected.includes(s.id)}
                    onPress={() => !full && setSelected((x) => (x.includes(s.id) ? x.filter((y) => y !== s.id) : [...x, s.id]))}>
                    <Strong>{selected.includes(s.id) ? '✓ ' : ''}{s.name}</Strong>
                    <P muted>{s.minutes} min{full ? ' · sin cupo hoy' : ''}</P>
                  </Card>
                );
              })}
              <P muted>{q.notice}</P>
              {user ? <Button label="Entrar a la fila" disabled={busy || !selected.length || !!mine.data} onPress={() => void join()} />
                : <Button label="Ingresa para tomar turno" kind="secondary" onPress={() => nav.goTab('account')} />}
            </>
          )}
        </>
      )}
      <ErrorText text={error} />
    </Screen>
  );
}
