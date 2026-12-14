import { Alert } from 'react-native';
import { get, newKey, post } from '../api/client';
import { hm, QueueTicket, STATUS_LABEL } from '../api/types';
import { useAction, useInterval, useLoad } from '../hooks';
import { useNav } from '../nav';
import { Button, ErrorText, Loading, OkText, P, Screen, Strong, Card } from '../ui';

/** Turno en vivo: se actualiza cada 15 s mientras siga activo. */
export function TicketScreen({ id }: { id: string }) {
  const nav = useNav();
  const ticket = useLoad(() => get<QueueTicket>(`/queue-tickets/${id}`), [id]);
  const { busy, error, run } = useAction();
  const t = ticket.data;
  const active = !!t && ['WAITING', 'CALLED', 'IN_SERVICE'].includes(t.status);
  useInterval(() => active && void ticket.reload(), 15000);

  const cancel = () =>
    Alert.alert('Cancelar turno', '¿Seguro que quieres cancelar tu turno?', [
      { text: 'No', style: 'cancel' },
      { text: 'Sí, cancelar', style: 'destructive', onPress: () => void run(async () => ticket.setData(await post<QueueTicket>(`/queue-tickets/${id}/cancel`, { reason: null }, newKey()))) },
    ]);

  return (
    <Screen title={t ? `Turno #${t.number}` : 'Turno'} onBack={nav.back}>
      {!t && ticket.loading && <Loading />}
      <ErrorText text={ticket.error} />
      {t && (
        <>
          <P>{t.branchName}</P>
          <P><Strong>{STATUS_LABEL[t.status] ?? t.status}</Strong></P>
          {t.checkInCode && (t.status === 'WAITING' || t.status === 'CALLED') ? (
            <Card>
              <P muted>Tu código de llegada</P>
              <Strong>{t.checkInCode.split('').join(' ')}</Strong>
              <P muted>Entrégalo cuando te llamen; con él empieza tu servicio.</P>
            </Card>
          ) : null}
          {t.status === 'WAITING' && (
            <>
              <P>Posición: <Strong>{String(t.position ?? '—')}</Strong>{t.lineName ? <> en la fila <Strong>{t.lineName}</Strong></> : null}</P>
              {t.etaFrom && t.etaTo ? <P>Te atenderían aproximadamente entre <Strong>{hm(t.etaFrom)}</Strong> y <Strong>{hm(t.etaTo)}</Strong>.</P>
                : <P>Hoy no alcanza el tiempo disponible para tu turno; te avisaremos si se libera.</P>}
            </>
          )}
          {t.status === 'CALLED' && <OkText text={`¡Es tu turno! Acércate ahora${t.professionalName ? ' con ' + t.professionalName : ''}.`} />}
          {t.placeAddress && active && <P>Dirección: <Strong>{t.placeAddress}</Strong></P>}
          <P muted>{t.notice}</P>
          {(t.status === 'WAITING' || t.status === 'CALLED') && <Button label="Cancelar turno" kind="secondary" disabled={busy} onPress={cancel} />}
        </>
      )}
      <ErrorText text={error} />
    </Screen>
  );
}
