import { useState } from 'react';
import { get, post } from '../api/client';
import { day, hm, InboxItem, PAGE_SIZE } from '../api/types';
import { useAction, useLoad } from '../hooks';
import { inAppLink, useNav } from '../nav';
import { useSession } from '../session';
import { Button, Card, Chip, ErrorText, Loading, P, Pager, Row, Screen, Strong } from '../ui';

/**
 * Avisos en dos vistas, igual que la web: «Nuevos» (sin leer) y «Leídos» (historial), de a 5. Al abrir uno queda
 * leído y pasa al historial. Qué avisos recibir se elige en Mi cuenta › Ajustes. Push nativo: PENDIENTE (sin proveedor).
 */
export function NotificationsScreen() {
  const nav = useNav();
  const { user, restoring } = useSession();
  const [state, setState] = useState<'UNREAD' | 'READ'>('UNREAD');
  const [page, setPage] = useState(0);
  const inbox = useLoad(
    () => (user ? get<{ items: InboxItem[]; unread: number; total: number }>('/me/notifications', { limit: PAGE_SIZE, offset: page * PAGE_SIZE, state }) : Promise.resolve(undefined)),
    [user?.id, state, page],
  );
  const { error, run } = useAction();
  const go = (s: 'UNREAD' | 'READ') => { setState(s); setPage(0); };

  if (restoring) return <Screen title="Cargando…"><Loading /></Screen>;
  if (!user) {
    return (
      <Screen title="Avisos">
        <P>Ingresa para ver tus avisos.</P>
        <Button label="Ingresar" onPress={() => nav.goTab('account')} />
      </Screen>
    );
  }
  return (
    <Screen title={`Avisos${inbox.data?.unread ? ` (${inbox.data.unread})` : ''}`}>
      <Row>
        <Chip label={`Nuevos${inbox.data ? ` (${inbox.data.unread})` : ''}`} selected={state === 'UNREAD'} onPress={() => go('UNREAD')} />
        <Chip label="Leídos (historial)" selected={state === 'READ'} onPress={() => go('READ')} />
      </Row>
      {state === 'UNREAD' && !!inbox.data?.unread && (
        <Button label="Marcar todo como leído" kind="secondary"
          onPress={() => void run(async () => { await post('/me/notifications/read-all'); setPage(0); await inbox.reload(); })} />
      )}
      {inbox.loading && <Loading />}
      <ErrorText text={inbox.error ?? error} />
      {inbox.data?.items.map((n) => {
        const target = inAppLink(n.link);
        return (
          <Card key={n.id} selected={!n.readAt}
            onPress={() => void run(async () => {
              if (!n.readAt) await post(`/me/notifications/${n.id}/read`);
              if (target) nav.open(target);
              else await inbox.reload();
            })}>
            <Strong>{n.title}</Strong>
            <P>{n.body}</P>
            <P muted>{day(n.createdAt)} {hm(n.createdAt)}{n.readAt ? ` · leído ${day(n.readAt)}` : ' · nuevo'}{target ? ' · tocar para abrir' : ''}</P>
          </Card>
        );
      })}
      {inbox.data?.items.length === 0 && <P muted>{state === 'UNREAD' ? 'No tienes avisos nuevos.' : 'Aún no has leído avisos.'}</P>}
      <Pager total={inbox.data?.total ?? 0} page={page} onPage={setPage} />
    </Screen>
  );
}
