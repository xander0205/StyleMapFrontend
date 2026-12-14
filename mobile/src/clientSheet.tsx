import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { get } from './api/client';
import { Appointment, hm, MODE_LABEL, QueueTicket, STATUS_LABEL } from './api/types';
import { colors, ErrorText, Loading, P, Strong } from './ui';

/** Qué mostrar: una cita, un turno de fila o la lista de quienes están en la fila. */
export type ClientTarget =
  | { kind: 'appointment'; id: string; known?: Appointment }
  | { kind: 'ticket'; id: string; known?: QueueTicket }
  | { kind: 'list'; title: string; tickets: QueueTicket[] };

const ACTIVE = ['WAITING', 'CALLED', 'IN_SERVICE'];
const names = (t: QueueTicket) => t.services.map((s) => s.name).join(' + ');

/**
 * Ventana con quién está en una reserva o en una fila (igual que la web). Solo muestra lo que el servidor ya entrega
 * a quien la abre: el profesional ve el cliente de SU cita o de SU fila.
 */
export function ClientSheet({ target, onClose }: { target: ClientTarget | null; onClose: () => void }) {
  const [appt, setAppt] = useState<Appointment | null>(null);
  const [ticket, setTicket] = useState<QueueTicket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setAppt(null); setTicket(null); setError(null);
    if (!target || target.kind === 'list') return;
    if (target.known) {
      if (target.kind === 'appointment') setAppt(target.known as Appointment); else setTicket(target.known as QueueTicket);
      return;
    }
    setLoading(true);
    const path = target.kind === 'appointment' ? `/appointments/${target.id}` : `/queue-tickets/${target.id}`;
    get<Appointment | QueueTicket>(path)
      .then((x) => (target.kind === 'appointment' ? setAppt(x as Appointment) : setTicket(x as QueueTicket)))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'No se pudo cargar.'))
      .finally(() => setLoading(false));
  }, [target]);

  const groups = new Map<string, QueueTicket[]>();
  if (target?.kind === 'list') {
    const order = (t: QueueTicket) => ACTIVE.indexOf(t.status) * -1000 + (t.position ?? 0);
    for (const t of target.tickets.filter((x) => ACTIVE.includes(x.status)).sort((a, b) => order(a) - order(b) || a.number - b.number)) {
      const g = t.lineName ?? 'Fila general';
      groups.set(g, [...(groups.get(g) ?? []), t]);
    }
  }

  return (
    <Modal visible={!!target} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={s.sheet} accessibilityViewIsModal>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Cerrar" style={s.close}><Text style={s.closeText}>✕</Text></Pressable>
        <ScrollView>
          {loading && <Loading />}
          <ErrorText text={error} />
          {appt && (
            <>
              <P muted>Cita · {appt.contextName}</P>
              <Text style={s.name} accessibilityRole="header">{appt.customerName}</Text>
              {!!appt.customerEmail && <P muted>{appt.customerEmail}</P>}
              <P><Strong>Cuándo: </Strong>{appt.startsAt.substring(0, 10)} {hm(appt.startsAt)}–{hm(appt.endsAt)}</P>
              <P><Strong>Estado: </Strong>{STATUS_LABEL[appt.status] ?? appt.status}{appt.checkInMethod === 'CODE' ? ' · recibido con código' : ''}</P>
              <Strong>Servicios</Strong>
              {appt.items.map((i) => <P key={i.id}>{hm(i.startsAt)} {i.serviceName} · {i.professionalName}</P>)}
              {!!appt.serviceMode && <P><Strong>Dónde: </Strong>{MODE_LABEL[appt.serviceMode]}{appt.serviceAddress ? ` · ${appt.serviceAddress}` : ''}</P>}
              {!!appt.notes && <P><Strong>Nota del cliente: </Strong>{appt.notes}</P>}
            </>
          )}
          {ticket && (
            <>
              <P muted>Turno #{ticket.number} · {ticket.lineName ?? 'Fila general'}</P>
              <Text style={s.name} accessibilityRole="header">{ticket.customerName ?? 'Cliente'}</Text>
              <P><Strong>Estado: </Strong>{STATUS_LABEL[ticket.status] ?? ticket.status}{ticket.position ? ` · posición ${ticket.position}` : ''}{ticket.checkInMethod === 'CODE' ? ' · recibido con código' : ''}</P>
              <P><Strong>Servicios: </Strong>{names(ticket)}</P>
              <P><Strong>Profesional: </Strong>{ticket.professionalName ?? 'El primero disponible'}</P>
              {!!ticket.joinedAt && <P><Strong>Llegó a la fila: </Strong>{hm(ticket.joinedAt)}</P>}
              {ticket.status === 'WAITING' && !!ticket.etaFrom && <P><Strong>Hora aproximada: </Strong>{hm(ticket.etaFrom)}</P>}
            </>
          )}
          {target?.kind === 'list' && (
            <>
              <Text style={s.name} accessibilityRole="header">{target.title}</Text>
              {groups.size === 0 && <P muted>No hay nadie en la fila ahora.</P>}
              {[...groups].map(([g, list]) => (
                <View key={g} style={{ marginTop: 10 }}>
                  <Strong>{g} · {list.length} {list.length === 1 ? 'cliente' : 'clientes'}</Strong>
                  {list.map((t) => (
                    <View key={t.id} style={s.person}>
                      <Strong>#{t.number} {t.customerName ?? 'Cliente'}</Strong>
                      <P muted>{names(t)} · {STATUS_LABEL[t.status] ?? t.status}{t.status === 'WAITING' && t.etaFrom ? ` · aprox. ${hm(t.etaFrom)}` : ''}{t.professionalName ? ` · ${t.professionalName}` : ''}</P>
                    </View>
                  ))}
                </View>
              ))}
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(16,32,42,0.45)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 36, maxHeight: '75%' },
  close: { position: 'absolute', right: 12, top: 10, padding: 8, zIndex: 2 },
  closeText: { fontSize: 18, color: colors.ink },
  name: { fontSize: 22, fontWeight: '700', color: colors.ink, marginVertical: 4 },
  person: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 10, marginTop: 6 },
});
