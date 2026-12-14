import { useEffect, useMemo, useRef, useState } from 'react';
import { get, newKey, post } from '../api/client';
import { addDays, Appointment, Availability, CalendarDay, day, hm, money, PublicService, today } from '../api/types';
import { useAction, useLoad } from '../hooks';
import { useNav } from '../nav';
import { DayPicker, SlotPicker } from '../pickers';
import { confirmOverlaps, plusMinutes } from '../overlaps';
import { useSession } from '../session';
import { Button, Card, Chip, ErrorText, H2, Loading, OkText, P, Row, Screen, Strong } from '../ui';

/**
 * Reserva en una sede (servicios en secuencia, profesional o "cualquiera", día y hora). Si se llega desde el perfil
 * del profesional, ya viene elegido y la cita queda a cargo de este negocio.
 */
export function BookBranchScreen({ branchId, professionalUserId }: { branchId: string; professionalUserId?: string | null }) {
  const nav = useNav();
  const { user } = useSession();
  const catalog = useLoad(() => get<PublicService[]>(`/public/branches/${branchId}/catalog`), [branchId]);
  const [selected, setSelected] = useState<string[]>([]);
  const [pro, setPro] = useState<string | null>(professionalUserId ?? null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<{ start: string; name: string } | null>(null);
  const [done, setDone] = useState<Appointment | null>(null);
  const key = useRef(newKey());
  const { busy, error, run } = useAction();

  const eligible = useMemo(() => {
    const services = (catalog.data ?? []).filter((s) => selected.includes(s.serviceId));
    if (!services.length) return [];
    const [first, ...rest] = services;
    return first.professionals.filter((p) => rest.every((s) => s.professionals.some((q) => q.professionalUserId === p.professionalUserId)));
  }, [catalog.data, selected]);

  const from = today();
  const calendar = useLoad(
    () => (selected.length
      ? get<CalendarDay[]>(`/public/branches/${branchId}/calendar`, { serviceId: selected, from, to: addDays(from, 27), professionalUserId: pro })
      : Promise.resolve(undefined)),
    [branchId, selected.join(), pro],
  );
  useEffect(() => {
    const days = calendar.data;
    if (!days) return;
    if (!days.find((d) => d.date === date)?.slotCount) setDate(days.find((d) => d.slotCount > 0)?.date ?? null);
  }, [calendar.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const availability = useLoad(
    () => (selected.length && date
      ? get<Availability>(`/public/branches/${branchId}/availability`, { serviceId: selected, date, professionalUserId: pro })
      : Promise.resolve(undefined)),
    [branchId, selected.join(), date, pro],
  );
  const slots = useMemo(() => {
    const byTime = new Map<string, string>();
    for (const p of availability.data?.professionals ?? []) for (const s of p.slots) if (!byTime.has(s)) byTime.set(s, p.displayName);
    return [...byTime.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [availability.data]);

  const toggle = (id: string) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setSlot(null);
  };

  const confirm = () =>
    run(async () => {
      if (!slot) return;
      const minutes = (catalog.data ?? []).filter((s) => selected.includes(s.serviceId))
        .reduce((t, s) => t + (s.professionals.find((p) => p.professionalUserId === pro)?.durationMinutes ?? s.durationMinutes), 0);
      if (!(await confirmOverlaps(slot.start, plusMinutes(slot.start, minutes)))) return;
      try {
        setDone(await post<Appointment>('/appointments', { branchId, serviceIds: selected, professionalUserId: pro, startsAt: slot.start }, key.current));
      } catch (e) {
        key.current = newKey();
        setSlot(null);
        void availability.reload();
        throw e;
      }
    });

  if (done) {
    return (
      <Screen title="¡Cita confirmada!" onBack={nav.back}>
        <OkText text={`${done.contextName} · ${day(done.startsAt)} a las ${hm(done.startsAt)}`} />
        {done.items.map((i) => <P key={i.id}>{hm(i.startsAt)} {i.serviceName} con {i.professionalName}</P>)}
        <P>Total: {money(done.totalPrice, done.currency)}. Cancelación en línea hasta {day(done.cancellableUntil)} {hm(done.cancellableUntil)}.</P>
        <Button label="Ver mis turnos" onPress={() => nav.goTab('bookings')} />
      </Screen>
    );
  }

  return (
    <Screen title="Reservar cita" onBack={nav.back}>
      {catalog.loading && <Loading />}
      <ErrorText text={catalog.error} />
      <H2>1. Servicios</H2>
      {catalog.data?.map((s) => (
        <Card key={s.serviceId} selected={selected.includes(s.serviceId)} onPress={() => toggle(s.serviceId)}>
          <Strong>{selected.includes(s.serviceId) ? '✓ ' : ''}{s.name}</Strong>
          <P muted>{s.durationMinutes} min · desde {money(s.price, s.currency)}</P>
        </Card>
      ))}
      {selected.length > 0 && (
        <>
          <H2>2. Profesional</H2>
          <Row>
            {!professionalUserId && <Chip label="Cualquiera" selected={pro === null} onPress={() => { setPro(null); setSlot(null); }} />}
            {eligible.map((p) => (
              <Chip key={p.professionalUserId} label={p.displayName} selected={pro === p.professionalUserId}
                onPress={() => { setPro(p.professionalUserId); setSlot(null); }} />
            ))}
          </Row>
          {professionalUserId && !eligible.some((p) => p.professionalUserId === professionalUserId) && (
            <P muted>Ese profesional no realiza todos los servicios elegidos en esta sede.</P>
          )}
          <H2>3. Día</H2>
          {calendar.loading ? <Loading /> : calendar.data && <DayPicker days={calendar.data} selected={date} onPick={(d) => { setDate(d); setSlot(null); }} />}
          {date && (
            <>
              <H2>4. Hora del {date}</H2>
              {availability.loading ? <Loading /> : (
                <SlotPicker slots={slots.map((s) => s[0])} selected={slot?.start ?? null}
                  onPick={(s) => setSlot({ start: s, name: slots.find((x) => x[0] === s)![1] })} />
              )}
            </>
          )}
          {slot && (
            <>
              <P>Reservarás el <Strong>{date}</Strong> a las <Strong>{hm(slot.start)}</Strong>{pro ? ` con ${slot.name}` : ' (se asigna al profesional con menor carga)'}.</P>
              {user ? <Button label="Confirmar reserva" disabled={busy} onPress={() => void confirm()} />
                : <Button label="Ingresa para reservar" kind="secondary" onPress={() => nav.goTab('account')} />}
            </>
          )}
        </>
      )}
      <ErrorText text={error} />
    </Screen>
  );
}
