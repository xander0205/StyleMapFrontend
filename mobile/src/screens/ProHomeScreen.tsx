import { useState } from 'react';
import { Href, router } from 'expo-router';
import { get, post, put } from '../api/client';
import { Pressable, View } from 'react-native';
import { ClientSheet, ClientTarget } from '../clientSheet';
import { ContactEditor, NotificationSettings } from '../accountSettings';
import { PAGE_SIZE, pageOf, addDays, AgendaEntry, Appointment, CheckInResult, day, HEADLINE_HINT, MAX_SPECIALTIES, ServiceMetrics, Specialty, hm, KIND_LABEL, Page, QueueBoard, QueueTicket, STATUS_LABEL, today } from '../api/types';
import { useNav } from '../nav';
import { Avatar } from '../avatar';
import { Option } from './AccountScreen';
import { ShareLink } from '../shareQr';
import { WEB_URL } from '../api/client';
import { useAction, useInterval, useLoad } from '../hooks';
import { useSession } from '../session';
import { Button, Card, Chip, ErrorText, Field, H2, Loading, OkText, P, Pager, Row, Screen, Strong } from '../ui';

type Section = 'home' | 'agenda' | 'clients' | 'profile' | 'businesses' | 'settings';

interface MyProfile {
  userId: string; displayName: string; headline: string | null; bio: string | null; publicProfileEnabled: boolean;
  specialties: { code: string; name: string }[]; photoUrl?: string | null; managedBy?: { businessName: string } | null;
}
interface MyEngagement { engagementId: string; businessName: string; status: 'INVITED' | 'ACTIVE' | 'DECLINED' | 'ENDED'; branchNames: string[] }
interface MyReview { id: string; rating: number; comment: string | null; authorName: string; contextName: string; visitDate: string }

const TITLES: Record<Section, string> = {
  home: 'Profesional', agenda: 'Agenda', clients: 'Clientes y reseñas', profile: 'Mi perfil', businesses: 'Negocios', settings: 'Ajustes y plan',
};

/**
 * Área del profesional en el teléfono, organizada como la web: Inicio (su perfil como lo ven los clientes y una lista
 * de opciones), Agenda (pestañas por negocio e Independiente), Clientes, Mi perfil, Negocios y Ajustes.
 */
export function ProHomeScreen() {
  const [section, setSection] = useState<Section>('home');
  const profile = useLoad(() => get<MyProfile>('/me/professional-profile'), []);
  const back = section === 'home' ? undefined : () => setSection('home');
  return (
    <Screen title={TITLES[section]} onBack={back}>
      {section === 'home' && <Home profile={profile.data} go={setSection} />}
      {section === 'agenda' && <AgendaSection />}
      {section === 'clients' && <Clients />}
      {section === 'profile' && <ProfileEditor profile={profile.data} onSaved={() => void profile.reload()} />}
      {section === 'businesses' && <Businesses />}
      {section === 'settings' && <Settings managed={!!profile.data?.managedBy} />}
    </Screen>
  );
}

function Home({ profile, go }: { profile: MyProfile | undefined; go: (s: Section) => void }) {
  const nav = useNav();
  return (
    <>
      {profile && (
        <Card>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Avatar src={profile.photoUrl} name={profile.displayName} size={64} />
            <View style={{ flex: 1 }}>
              <Strong>{profile.displayName}</Strong>
              {profile.headline ? <P muted>{profile.headline}</P> : null}
              <P muted>{profile.publicProfileEnabled ? 'Perfil público visible' : 'Perfil oculto para clientes'}</P>
            </View>
          </View>
          <Button label="Ver como cliente" kind="secondary" onPress={() => nav.push({ name: 'professional', userId: profile.userId })} />
        </Card>
      )}
      {profile?.publicProfileEnabled && (
        <Card>
          <ShareLink title="Mi enlace y QR" url={`${WEB_URL}/p/${profile.userId}`}
            message={`Reserva conmigo, ${profile.displayName}, en StyleMap:`} />
        </Card>
      )}
      <CheckInCard />
      <MyMetrics />
      <Option icon="▦" title="Agenda" text="Citas de hoy, tu fila y la de tus sedes, y tu semana." onPress={() => go('agenda')} />
      <Option icon="★" title="Clientes y reseñas" text="Lo que opinan tus clientes." onPress={() => go('clients')} />
      <Option icon="☺" title="Mi perfil" text="Nombre, título profesional, especialidades y biografía." onPress={() => go('profile')} />
      <Option icon="⌂" title="Negocios" text="Invitaciones y negocios donde trabajas." onPress={() => go('businesses')} />
      <Option icon="⚙" title="Ajustes y plan" text="Tu plan y lo que incluye." onPress={() => go('settings')} />
    </>
  );
}

/** Recibir al cliente con su código de llegada (ADR-0022): la cita o el turno llamado queda en atención. */
function CheckInCard() {
  const [code, setCode] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const submit = () => run(async () => {
    setDone(null);
    const r = await post<CheckInResult>('/check-ins', { code: code.trim() });
    setCode('');
    setDone(r.ticket
      ? `Turno #${r.ticket.number}${r.ticket.customerName ? ` de ${r.ticket.customerName}` : ''} validado: en atención.`
      : `Cita de ${r.appointment!.customerName} validada: en atención.`);
  });
  return (
    <Card>
      <Strong>Recibir cliente con código</Strong>
      <P muted>Pide el código de su cita o turno. Al validarlo, el servicio queda en atención hasta que lo cierres.</P>
      <Field label="Código del cliente" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={7} />
      <Button label="Validar y empezar" disabled={busy || code.trim().length < 6} onPress={() => void submit()} />
      <ErrorText text={error} />
      {done ? <OkText text={done} /> : null}
    </Card>
  );
}

/** Mis métricas de los últimos 30 días: atendidos, tiempos reales y ausencias. */
function MyMetrics() {
  const m = useLoad(() => get<ServiceMetrics>('/me/service-metrics'), []);
  const s = m.data?.summary;
  const min = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v} min`);
  const pct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v} %`);
  if (!s) return null;
  return (
    <Card>
      <Strong>Mis métricas · últimos 30 días</Strong>
      <P>Atendidos: <Strong>{String(s.attended)}</Strong> ({s.appointmentsAttended} citas · {s.queueAttended} de fila)</P>
      <P>Duración real: <Strong>{min(s.avgServiceMinutes)}</Strong> · planeada {min(s.avgPlannedMinutes)}</P>
      <P>Espera en fila: {min(s.avgQueueWaitMinutes)} · retraso de citas: {min(s.avgAppointmentDelayMinutes)}</P>
      <P>No se presentaron: {s.noShows} ({pct(s.noShowPercent)}) · con código: {pct(s.withCodePercent)}</P>
      {m.data!.byService.slice(0, 5).map((x) => (
        <P key={x.name} muted>{x.name}: {x.attended} · real {min(x.avgServiceMinutes)} · planeada {min(x.plannedMinutes)}</P>
      ))}
    </Card>
  );
}

const TONES = ['#1F6F78', '#7A4FB5', '#C4891C', '#2C7A4F', '#B8392A'];

/** Calendario por pestañas: Todas, cada negocio e Independiente; una tarjeta por día con bloques de color. */
function AgendaTabs() {
  const [from, setFrom] = useState(today());
  const [tab, setTab] = useState<string>('ALL');
  const agenda = useLoad(() => get<{ entries: AgendaEntry[]; notice: string; warnings?: { firstContext: string; secondContext: string; startsAt: string; endsAt: string }[] }>('/me/agenda', { from, to: addDays(from, 6) }), [from]);
  const entries = agenda.data?.entries ?? [];
  const contexts = [...new Map(entries.map((e) => [e.contextId ?? e.contextName, e])).values()]
    .sort((a, b) => (a.contextType === 'INDEPENDENT' ? 1 : 0) - (b.contextType === 'INDEPENDENT' ? 1 : 0) || a.contextName.localeCompare(b.contextName));
  const toneOf = (e: AgendaEntry) => TONES[Math.max(0, contexts.findIndex((c) => (c.contextId ?? c.contextName) === (e.contextId ?? e.contextName))) % TONES.length];
  const shown = entries.filter((e) => tab === 'ALL' || (e.contextId ?? e.contextName) === tab)
    .filter((e) => e.kind !== 'AVAILABILITY_RULE' || e.contextType === 'INDEPENDENT');
  const byDay = new Map<string, AgendaEntry[]>();
  for (const e of shown) byDay.set(day(e.startsAt), [...(byDay.get(day(e.startsAt)) ?? []), e]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const [client, setClient] = useState<ClientTarget | null>(null);
  const open = (e: AgendaEntry) => {
    if (!e.sourceId) return;
    setClient(e.kind === 'APPOINTMENT' ? { kind: 'appointment', id: e.sourceId } : { kind: 'ticket', id: e.sourceId });
  };
  return (
    <>
      <ClientSheet target={client} onClose={() => setClient(null)} />
      <Row>
        <Chip label="Todas" selected={tab === 'ALL'} onPress={() => setTab('ALL')} />
        {contexts.map((c) => (
          <Chip key={c.contextId ?? c.contextName} label={c.contextType === 'INDEPENDENT' ? 'Independiente' : c.contextName}
            selected={tab === (c.contextId ?? c.contextName)} onPress={() => setTab(c.contextId ?? c.contextName)} />
        ))}
      </Row>
      <Row>
        <Chip label="←" onPress={() => setFrom(addDays(from, -7))} />
        <Chip label="Hoy" onPress={() => setFrom(today())} />
        <Chip label="→" onPress={() => setFrom(addDays(from, 7))} />
      </Row>
      <P muted>Del {from} al {addDays(from, 6)}. Vista privada: ningún negocio la ve. Toca una cita o un turno para ver quién es el cliente.</P>
      {tab === 'ALL' && (agenda.data?.warnings ?? []).map((w, i) => <P key={i}>⚠ Cruce {day(w.startsAt)} {hm(w.startsAt)}–{hm(w.endsAt)}: {w.firstContext} y {w.secondContext}</P>)}
      {agenda.loading && <Loading />}
      <ErrorText text={agenda.error} />
      {days.map((d) => {
        const list = (byDay.get(d) ?? []).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
        return (
          <Card key={d}>
            <Strong>{d}</Strong>
            {list.length === 0 && <P muted>Libre</P>}
            {list.map((e, i) => {
              const solid = e.kind === 'APPOINTMENT' || e.kind === 'QUEUE_TICKET';
              const tone = e.kind === 'QUEUE_TICKET' ? '#C4891C' : toneOf(e);
              const text = `${hm(e.startsAt)}–${hm(e.endsAt)} ${e.reason ?? KIND_LABEL[e.kind] ?? e.kind}${tab === 'ALL' ? ` · ${e.contextName}` : ''}`;
              return (
                <Pressable key={i} disabled={!e.sourceId} onPress={() => open(e)} accessibilityRole={e.sourceId ? 'button' : undefined}
                  accessibilityLabel={e.sourceId ? `${text}. Ver cliente` : undefined}
                  style={{ flexDirection: 'row', gap: 8, alignItems: 'center', borderLeftWidth: 4, borderLeftColor: tone,
                  backgroundColor: solid ? tone + '22' : 'transparent', paddingLeft: 8, paddingVertical: 4, borderRadius: 6 }}>
                  <P>{text}{e.sourceId ? ' ›' : ''}</P>
                </Pressable>
              );
            })}
          </Card>
        );
      })}
    </>
  );
}

/** Agenda: la operación del día (citas de hoy, mi fila y la fila de mis sedes) y luego el calendario. Igual que en la web. */
function AgendaSection() {
  const { user } = useSession();
  return (
    <>
      {user?.independent && <TodayIndependent />}
      {user?.independent && <MyQueue />}
      <BranchQueue />
      <H2>Mi calendario</H2>
      <AgendaTabs />
    </>
  );
}

function Clients() {
  const rep = useLoad(() => get<{ global: { average: number | null; count: number } }>('/me/professional-reputation'), []);
  const [rp, setRp] = useState(0);
  const reviews = useLoad(() => get<Page<MyReview>>('/me/professional-reviews', { page: String(rp), size: String(PAGE_SIZE) }), [rp]);
  return (
    <>
      <H2>Reseñas</H2>
      {rep.data && <P>{rep.data.global.average !== null ? `★ ${rep.data.global.average.toFixed(1)} (${rep.data.global.count} reseñas)` : 'Aún sin calificaciones'}</P>}
      <ErrorText text={reviews.error} />
      {reviews.data?.items.map((r) => (
        <Card key={r.id}>
          <Strong>{'★'.repeat(r.rating)} · {r.authorName}</Strong>
          {r.comment ? <P>{r.comment}</P> : null}
          <P muted>{r.contextName} · {r.visitDate}</P>
        </Card>
      ))}
      <Pager total={reviews.data?.total ?? 0} page={rp} onPage={setRp} />
    </>
  );
}

function ProfileEditor({ profile, onSaved }: { profile: MyProfile | undefined; onSaved: () => void }) {
  const nav = useNav();
  const [name, setName] = useState(profile?.displayName ?? '');
  const [headline, setHeadline] = useState(profile?.headline ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [visible, setVisible] = useState(profile?.publicProfileEnabled ?? true);
  const [picked, setPicked] = useState<string[]>(profile?.specialties.map((x) => x.code) ?? []);
  const catalog = useLoad(() => get<Specialty[]>('/specialties'), []);
  const [ok, setOk] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  if (!profile) return <Loading />;
  if (profile.managedBy) return <P muted>Tu perfil lo gestiona {profile.managedBy.businessName}. Pídele a ese negocio los cambios.</P>;
  return (
    <>
      <Avatar src={profile.photoUrl} name={profile.displayName} size={80} />
      <P muted>La foto y el portafolio se cambian por ahora desde la web.</P>
      <Field label="Nombre visible" value={name} onChangeText={setName} maxLength={120} />
      <Field label="Título profesional" value={headline} onChangeText={setHeadline} maxLength={160}
        placeholder="Ej. Barbero especialista en degradados y barba" />
      <P muted>{HEADLINE_HINT}</P>
      <Strong>Especialidades · elige hasta {MAX_SPECIALTIES} ({picked.length}/{MAX_SPECIALTIES})</Strong>
      <Row>
        {(catalog.data ?? []).map((sp) => (
          <Chip key={sp.code} label={sp.name} selected={picked.includes(sp.code)}
            disabled={!picked.includes(sp.code) && picked.length >= MAX_SPECIALTIES}
            onPress={() => setPicked(picked.includes(sp.code) ? picked.filter((c) => c !== sp.code)
              : picked.length >= MAX_SPECIALTIES ? picked : [...picked, sp.code])} />
        ))}
      </Row>
      <Field label="Biografía" value={bio} onChangeText={setBio} maxLength={2000} multiline />
      <Chip label={visible ? '✓ Perfil público visible' : 'Perfil oculto para clientes'} selected={visible} onPress={() => setVisible(!visible)} />
      <ErrorText text={error} />
      <OkText text={ok} />
      <Button label="Guardar cambios" disabled={busy || !name.trim()} onPress={() => void run(async () => {
        await put('/me/professional-profile', { displayName: name.trim(), headline: headline.trim() || null, bio: bio.trim() || null,
          publicProfileEnabled: visible, specialties: picked });
        setOk('Perfil guardado.');
        onSaved();
      })} />
      <Button label="Ver como cliente" kind="secondary" onPress={() => nav.push({ name: 'professional', userId: profile.userId })} />
    </>
  );
}

const ENG_STATUS: Record<MyEngagement['status'], string> = { INVITED: 'Invitación pendiente', ACTIVE: 'Activo', DECLINED: 'Rechazada', ENDED: 'Terminado' };

function Businesses() {
  const list = useLoad(() => get<MyEngagement[]>('/me/engagements'), []);
  const { busy, error, run } = useAction();
  const act = (e: MyEngagement, a: 'accept' | 'decline' | 'leave') => run(async () => {
    await post(`/me/engagements/${e.engagementId}/${a}`);
    await list.reload();
  });
  const [bp, setBp] = useState(0);
  return (
    <>
      {list.loading && <Loading />}
      <ErrorText text={list.error ?? error} />
      {list.data?.length === 0 && <P>No tienes vínculos con negocios.</P>}
      {pageOf(list.data ?? [], bp).map((e) => (
        <Card key={e.engagementId}>
          <Strong>{e.businessName}</Strong>
          <P muted>{ENG_STATUS[e.status]}{e.branchNames.length ? ` · ${e.branchNames.join(', ')}` : ''}</P>
          <Row>
            {e.status === 'INVITED' && <Chip label="Aceptar" disabled={busy} onPress={() => void act(e, 'accept')} />}
            {e.status === 'INVITED' && <Chip label="Rechazar" disabled={busy} onPress={() => void act(e, 'decline')} />}
            {e.status === 'ACTIVE' && <Chip label="Dejar negocio" disabled={busy} onPress={() => void act(e, 'leave')} />}
          </Row>
        </Card>
      ))}
      <Pager total={list.data?.length ?? 0} page={bp} onPage={setBp} />
    </>
  );
}

function Settings({ managed }: { managed: boolean }) {
  const independent = !!useSession().user?.independent;
  const billing = useLoad(() => (managed ? Promise.resolve(null) : get<{ plan: { name: string }; status: string; usage: { label: string; used: number; limit: number | null }[] }>('/me/professional-billing')), [managed]);
  if (managed) return <><ContactEditor /><NotificationSettings /><P muted>Tu cuenta es corporativa: el plan y la agenda los define el negocio que la gestiona.</P></>;
  return (
    <>
      <ContactEditor />
      <NotificationSettings />
      <H2>Plan</H2>
      {billing.loading && <Loading />}
      <ErrorText text={billing.error} />
      {billing.data && (
        <Card>
          <Strong>Plan {billing.data.plan.name}</Strong>
          {billing.data.usage.map((u, i) => <P key={i} muted>{u.label}: {u.used}{u.limit !== null ? ` de ${u.limit}` : ''}</P>)}
        </Card>
      )}
      {independent && <BookingNotice />}
      <Button label="Cambiar o pagar mi plan (PSE)" kind="secondary" onPress={() => router.push('/pagar-plan?para=profesional' as Href)} />
      <P muted>Servicios, precios y lugar de atención se ajustan por ahora desde la web (Profesional › Ajustes y plan). Los planes con costo se pagan con PSE, aquí o en la web. StyleMap solo cobra tu suscripción: tus servicios los cobras tú directamente.</P>
    </>
  );
}

function TodayIndependent() {
  const date = today();
  const list = useLoad(() => get<Appointment[]>('/me/independent-workspace/appointments', { date }), [date]);
  const { busy, error, run } = useAction();
  const change = (a: Appointment, status: string) =>
    run(async () => {
      await post(`/appointments/${a.id}/status`, { status });
      await list.reload();
    });
  const [tp, setTp] = useState(0);
  const [client, setClient] = useState<ClientTarget | null>(null);
  return (
    <>
      <ClientSheet target={client} onClose={() => setClient(null)} />
      <H2>Citas de hoy en mi espacio</H2>
      {list.loading && <Loading />}
      <ErrorText text={list.error ?? error} />
      {pageOf(list.data ?? [], tp).map((a) => (
        <Card key={a.id} onPress={() => setClient({ kind: 'appointment', id: a.id, known: a })}>
          <Strong>{hm(a.startsAt)}–{hm(a.endsAt)} · {a.customerName} ›</Strong>
          <P muted>{a.items.map((i) => i.serviceName).join(' + ')} · {STATUS_LABEL[a.status] ?? a.status}</P>
          {a.serviceMode === 'AT_HOME' && <P>A domicilio: {a.serviceAddress}</P>}
          {a.serviceMode === 'AT_PLACE' && <P muted>En tu lugar</P>}
          <Row>
            {a.status === 'CONFIRMED' && <Chip label="Llegó" disabled={busy} onPress={() => void change(a, 'CHECKED_IN')} />}
            {(a.status === 'CONFIRMED' || a.status === 'CHECKED_IN') && <Chip label="Empezar sin código" disabled={busy} onPress={() => void change(a, 'IN_PROGRESS')} />}
            {a.status === 'IN_PROGRESS' && <Chip label="Terminar" disabled={busy} onPress={() => void change(a, 'COMPLETED')} />}
            {(a.status === 'CONFIRMED' || a.status === 'CHECKED_IN') && <Chip label="No asistió" disabled={busy} onPress={() => void change(a, 'NO_SHOW')} />}
          </Row>
        </Card>
      ))}
      <Pager total={list.data?.length ?? 0} page={tp} onPage={setTp} />
      {list.data?.length === 0 && <P muted>No tienes citas hoy.</P>}
    </>
  );
}

function TicketActions({ t, busy, act, me, onOpen }: { t: QueueTicket; busy: boolean; act: (t: QueueTicket, a: string) => void; me: string | undefined;
  onOpen: (t: QueueTicket) => void }) {
  const mine = !t.professionalUserId || t.professionalUserId === me;
  return (
    <Card onPress={() => onOpen(t)}>
      <Strong>#{t.number} · {t.customerName}</Strong>
      <P muted>{t.services.map((s) => s.name).join(' + ')} · {STATUS_LABEL[t.status] ?? t.status}{t.status === 'WAITING' && t.etaFrom ? ` · aprox. ${hm(t.etaFrom)}` : ''}</P>
      {mine && (
        <Row>
          {t.status === 'CALLED' && <Chip label="Empezar sin código" disabled={busy} onPress={() => act(t, 'start')} />}
          {t.status === 'CALLED' && <Chip label="No llegó" disabled={busy} onPress={() => act(t, 'no-show')} />}
          {t.status === 'IN_SERVICE' && <Chip label="Terminar" disabled={busy} onPress={() => act(t, 'finish')} />}
        </Row>
      )}
    </Card>
  );
}

function MyQueue() {
  const { user } = useSession();
  const board = useLoad(() => get<QueueBoard>('/me/independent-workspace/queue'), []);
  const { busy, error, run } = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  useInterval(() => board.data?.settings.status === 'OPEN' && void board.reload(), 30000);
  const status = board.data?.settings.status;
  const setStatus = (s: string) => run(async () => board.setData(await put<QueueBoard>('/me/independent-workspace/queue/status', { status: s })));
  const act = (t: QueueTicket, a: string) => void run(async () => { await post(`/queue-tickets/${t.id}/${a}`, {}); await board.reload(); });
  const [client, setClient] = useState<ClientTarget | null>(null);
  const openTicket = (t: QueueTicket) => setClient({ kind: 'ticket', id: t.id, known: t });
  const [qp, setQp] = useState(0);
  return (
    <>
      <ClientSheet target={client} onClose={() => setClient(null)} />
      <H2>Mi fila de hoy</H2>
      <P muted>Ábrela el día que atiendas por orden de llegada en tu lugar. Se cierra sola al terminar el día.</P>
      {board.loading && !board.data && <Loading />}
      {status && <P>Estado: <Strong>{status === 'OPEN' ? 'Abierta hoy' : status === 'PAUSED' ? 'En pausa' : 'Cerrada'}</Strong></P>}
      <Row>
        {status !== 'OPEN' && <Chip label="Abrir por hoy" disabled={busy} onPress={() => void setStatus('OPEN')} />}
        {status === 'OPEN' && <Chip label="Pausar" disabled={busy} onPress={() => void setStatus('PAUSED')} />}
        {status !== 'CLOSED' && <Chip label="Cerrar" disabled={busy} onPress={() => void setStatus('CLOSED')} />}
        <Chip label="Ver lista de la fila" onPress={() => setClient({ kind: 'list', title: 'Quién está en mi fila', tickets: board.data?.tickets ?? [] })} />
      </Row>
      {status === 'OPEN' && (
        <Button label="Llamar al siguiente" disabled={busy} onPress={() => void run(async () => {
          const t = await post<QueueTicket>('/me/independent-workspace/queue/call-next', {});
          setMsg(`Llamaste el turno #${t.number}.`);
          await board.reload();
        })} />
      )}
      <OkText text={msg} />
      <ErrorText text={board.error ?? error} />
      {pageOf(board.data?.tickets ?? [], qp).map((t) => <TicketActions key={t.id} t={t} busy={busy} act={act} me={user?.id} onOpen={openTicket} />)}
      <Pager total={board.data?.tickets.length ?? 0} page={qp} onPage={setQp} />
      {board.data?.tickets.length === 0 && <P muted>Aún no hay turnos hoy.</P>}
    </>
  );
}

function BranchQueue() {
  const { user } = useSession();
  const branches = useLoad(() => get<{ branchId: string; businessName: string; branchName: string; status: string }[]>('/me/queue-branches'), []);
  const [picked, setPicked] = useState<string | null>(null);
  const current = picked ?? branches.data?.[0]?.branchId ?? null;
  const work = useLoad(() => (current ? get<QueueTicket[]>('/me/queue-work', { branchId: current }) : Promise.resolve([])), [current]);
  const { busy, error, run } = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  useInterval(() => current && void work.reload(), 30000);
  const act = (t: QueueTicket, a: string) => void run(async () => { await post(`/queue-tickets/${t.id}/${a}`, {}); await work.reload(); });
  const [client, setClient] = useState<ClientTarget | null>(null);
  const openTicket = (t: QueueTicket) => setClient({ kind: 'ticket', id: t.id, known: t });
  const branchName = branches.data?.find((b) => b.branchId === current)?.branchName ?? '';
  const [wp, setWp] = useState(0);
  return (
    <>
      <ClientSheet target={client} onClose={() => setClient(null)} />
      <H2>Fila de hoy en mis sedes</H2>
      {branches.loading && <Loading />}
      {branches.data?.length === 0 && <P muted>No atiendes en sedes con fila.</P>}
      <Row>
        {branches.data?.map((b) => <Chip key={b.branchId} label={`${b.businessName} · ${b.branchName}`} selected={b.branchId === current} onPress={() => setPicked(b.branchId)} />)}
      </Row>
      {current && user && (
        <Button label="Llamar al siguiente" disabled={busy} onPress={() => void run(async () => {
          const t = await post<QueueTicket>(`/branches/${current}/queue/call-next`, { professionalUserId: user.id });
          setMsg(`Llamaste el turno #${t.number}.`);
          await work.reload();
        })} />
      )}
      <OkText text={msg} />
      <ErrorText text={branches.error ?? work.error ?? error} />
      {current && <Chip label="Ver lista de la fila" onPress={() => setClient({ kind: 'list', title: `Quién está en la fila · ${branchName}`, tickets: work.data ?? [] })} />}
      {pageOf(work.data ?? [], wp).map((t) => <TicketActions key={t.id} t={t} busy={busy} act={act} me={user?.id} onOpen={openTicket} />)}
      <Pager total={work.data?.length ?? 0} page={wp} onPage={setWp} />
      {current && work.data?.length === 0 && <P muted>No hay turnos para ti en esta sede ahora.</P>}
    </>
  );
}

interface BookingPolicy {
  minNoticeMinutes: number; cancellationCutoffMinutes: number; holdMinutes: number; noShowToleranceMinutes: number;
  professionalCanMarkNoShow: boolean;
}

/** Anticipación mínima de la agenda independiente: una sola opción entre 15, 30, 45 y 60 minutos (igual que la web). */
function BookingNotice() {
  const url = '/me/independent-workspace/booking-policy';
  const policy = useLoad(() => get<BookingPolicy>(url), []);
  const [ok, setOk] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const p = policy.data;
  return (
    <Card>
      <Strong>Anticipación mínima para reservar</Strong>
      <P muted>Tus clientes solo ven horas que empiezan al menos este tiempo después de ahora.</P>
      <Row>
        {[15, 30, 45, 60].map((m) => (
          <Chip key={m} label={`${m} min`} selected={p?.minNoticeMinutes === m} disabled={busy || !p}
            onPress={() => void run(async () => {
              await put(url, { ...p!, minNoticeMinutes: m });
              await policy.reload();
              setOk(`Listo: se reserva desde ${m} minutos después de la hora actual.`);
            })} />
        ))}
      </Row>
      <ErrorText text={policy.error ?? error} />
      <OkText text={ok} />
    </Card>
  );
}
