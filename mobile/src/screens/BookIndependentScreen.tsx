import { useEffect, useRef, useState } from 'react';
import { get, newKey, post } from '../api/client';
import { Appointment, Availability, CalendarDay, day, hm, IndependentService, MODE_LABEL, money, ServiceMode } from '../api/types';
import { useAction, useLoad } from '../hooks';
import { useNav } from '../nav';
import { DayPicker, SlotPicker } from '../pickers';
import { confirmOverlaps, plusMinutes } from '../overlaps';
import { useSession } from '../session';
import { Button, Card, Chip, ErrorText, Field, H2, Loading, OkText, P, Row, Screen, Strong } from '../ui';

/** Cita en la agenda propia del profesional: a domicilio (con la dirección del cliente) o en su lugar. */
export function BookIndependentScreen({ userId, modes, area }: { userId: string; modes: ServiceMode[]; area: string | null }) {
  const nav = useNav();
  const { user } = useSession();
  const services = useLoad(() => get<IndependentService[]>(`/public/professionals/${userId}/independent-services`), [userId]);
  const [selected, setSelected] = useState<string[]>([]);
  const [mode, setMode] = useState<ServiceMode | null>(modes.length === 1 ? modes[0] : null);
  const [address, setAddress] = useState('');
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [done, setDone] = useState<Appointment | null>(null);
  const key = useRef(newKey());
  const { busy, error, run } = useAction();
  const ready = selected.length > 0 && (mode !== null || modes.length === 0);

  const calendar = useLoad(
    () => (ready ? get<CalendarDay[]>(`/public/professionals/${userId}/independent-calendar`, { serviceId: selected, mode }) : Promise.resolve(undefined)),
    [userId, selected.join(), mode, ready],
  );
  useEffect(() => {
    const days = calendar.data;
    if (!days) return;
    if (!days.find((d) => d.date === date)?.slotCount) setDate(days.find((d) => d.slotCount > 0)?.date ?? null);
  }, [calendar.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const availability = useLoad(
    () => (ready && date ? get<Availability>(`/public/professionals/${userId}/independent-availability`, { serviceId: selected, date, mode }) : Promise.resolve(undefined)),
    [userId, selected.join(), mode, date, ready],
  );

  const confirm = () =>
    run(async () => {
      if (!slot) return;
      const minutes = (services.data ?? []).filter((s) => selected.includes(s.id)).reduce((t, s) => t + s.durationMinutes, 0);
      if (!(await confirmOverlaps(slot, plusMinutes(slot, minutes)))) return;
      try {
        setDone(await post<Appointment>('/appointments', {
          independentProfessionalUserId: userId, serviceIds: selected, startsAt: slot, serviceMode: mode,
          serviceAddress: mode === 'AT_HOME' ? address.trim() : null,
        }, key.current));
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
        {done.serviceMode === 'AT_HOME' && <P>Te atenderá a domicilio en: {done.serviceAddress}</P>}
        {done.serviceMode === 'AT_PLACE' && <P>Dirección del lugar: <Strong>{done.placeAddress || 'el profesional te la compartirá'}</Strong></P>}
        <P>Total: {money(done.totalPrice, done.currency)}</P>
        <Button label="Ver mis turnos" onPress={() => nav.goTab('bookings')} />
      </Screen>
    );
  }

  return (
    <Screen title="Reservar (independiente)" onBack={nav.back}>
      {services.loading && <Loading />}
      <ErrorText text={services.error} />
      <H2>1. Servicios</H2>
      {services.data?.map((s) => (
        <Card key={s.id} selected={selected.includes(s.id)}
          onPress={() => { setSelected((x) => (x.includes(s.id) ? x.filter((y) => y !== s.id) : [...x, s.id])); setSlot(null); }}>
          <Strong>{selected.includes(s.id) ? '✓ ' : ''}{s.name}</Strong>
          <P muted>{s.durationMinutes} min · {money(s.price, s.currency)}</P>
        </Card>
      ))}
      {modes.length > 0 && (
        <>
          <H2>2. ¿Dónde te atiende?</H2>
          <Row>{modes.map((m) => <Chip key={m} label={MODE_LABEL[m]} selected={mode === m} onPress={() => { setMode(m); setSlot(null); }} />)}</Row>
          {mode === 'AT_HOME' && area && <P muted>Cubre: {area}</P>}
          {mode === 'AT_PLACE' && <P muted>La dirección del lugar se muestra al confirmar.</P>}
          {mode === 'AT_HOME' && <Field label="Tu dirección" value={address} onChangeText={setAddress} placeholder="Calle, número, barrio, indicaciones" maxLength={250} />}
        </>
      )}
      {ready && (
        <>
          <H2>3. Día</H2>
          {calendar.loading ? <Loading /> : calendar.data && <DayPicker days={calendar.data} selected={date} onPick={(d) => { setDate(d); setSlot(null); }} />}
          {date && (
            <>
              <H2>4. Hora del {date}</H2>
              {availability.loading ? <Loading /> : <SlotPicker slots={availability.data?.professionals[0]?.slots ?? []} selected={slot} onPick={setSlot} />}
            </>
          )}
          {slot && (user
            ? <Button label={`Confirmar ${date} a las ${hm(slot)}`} disabled={busy || (mode === 'AT_HOME' && address.trim().length < 5)} onPress={() => void confirm()} />
            : <Button label="Ingresa para reservar" kind="secondary" onPress={() => nav.goTab('account')} />)}
        </>
      )}
      <ErrorText text={error} />
    </Screen>
  );
}
