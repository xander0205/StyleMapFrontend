import { useState } from 'react';
import { get } from '../api/client';
import { AgendaOption, canBook, MODE_LABEL, PublicProfessional } from '../api/types';
import { useLoad } from '../hooks';
import { useNav } from '../nav';
import { Button, Chip, ErrorText, H2, Loading, P, Row, Screen } from '../ui';
import { Avatar } from '../avatar';
import { useSession } from '../session';

/**
 * Perfil público del profesional con "Reservar cita o tomar turno": una pestaña por agenda (Independiente y cada
 * negocio). Lo reservado en la pestaña de un negocio queda a cargo de ese negocio.
 */
export function ProfessionalScreen({ userId }: { userId: string }) {
  const nav = useNav();
  const { user } = useSession();
  const own = user?.id === userId;
  const bookable = canBook(user);
  const profile = useLoad(() => get<PublicProfessional>(`/public/professionals/${userId}`), [userId]);
  const agendas = useLoad(() => get<{ agendas: AgendaOption[] }>(`/public/professionals/${userId}/agendas`), [userId]);
  const [tab, setTab] = useState(0);
  const p = profile.data;
  const list = agendas.data?.agendas ?? [];
  const g = list[Math.min(tab, list.length - 1)];

  return (
    <Screen title={p?.displayName ?? 'Profesional'} onBack={nav.back}>
      {profile.loading && <Loading />}
      <ErrorText text={profile.error} />
      {p && <Avatar src={p.photoUrl} name={p.displayName} size={96} />}
      {p?.headline && <P>{p.headline}</P>}
      {p && p.specialties.length > 0 && <P muted>{p.specialties.map((s) => s.name).join(' · ')}</P>}
      {p?.bio && <P>{p.bio}</P>}
      {own && <P muted>Así ven tu perfil los clientes. No puedes reservarte a ti mismo: tus citas y tu agenda están en las pestañas Turnos y Profesional.</P>}
      {!own && !bookable && <P muted>Las cuentas de negocio no reservan citas ni toman turnos.</P>}
      {!own && bookable && list.length > 0 && (
        <>
          <H2>Reservar cita o tomar turno</H2>
          <Row>
            {list.map((a, i) => (
              <Chip key={a.branchId ?? 'independent'} label={a.type === 'INDEPENDENT' ? 'Independiente' : `${a.businessName} · ${a.name}`}
                selected={i === tab} onPress={() => setTab(i)} />
            ))}
          </Row>
          {g?.type === 'BUSINESS_BRANCH' && (
            <>
              <P muted>La cita o el turno quedan a cargo de {g.businessName}, en su horario con este negocio, con sus servicios y precios.</P>
              {g.appointments && <Button label="Reservar cita aquí" onPress={() => nav.push({ name: 'bookBranch', branchId: g.branchId!, professionalUserId: userId })} />}
              {g.queue && <Button label="Tomar turno en la fila de hoy" kind="secondary" onPress={() => nav.push({ name: 'queue', branchId: g.branchId! })} />}
            </>
          )}
          {g?.type === 'INDEPENDENT' && (
            <>
              <P muted>Agenda propia del profesional: no depende de ningún negocio.</P>
              {g.serviceModes.length > 0 && <P muted>Atiende: {g.serviceModes.map((m) => MODE_LABEL[m]).join(' o ')}{g.homeServiceArea ? ` · domicilios en ${g.homeServiceArea}` : ''}</P>}
              {g.appointments && <Button label="Reservar cita" onPress={() => nav.push({ name: 'bookIndependent', userId, modes: g.serviceModes, area: g.homeServiceArea })} />}
              {g.queue && <Button label="Tomar turno en su fila de hoy" kind="secondary" onPress={() => nav.push({ name: 'queue', userId })} />}
            </>
          )}
        </>
      )}
      {!own && agendas.data && list.length === 0 && <P muted>Por ahora no recibe reservas en línea.</P>}
    </Screen>
  );
}
