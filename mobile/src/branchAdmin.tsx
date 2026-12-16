import { useState } from 'react';
import { Alert, View } from 'react-native';
import { get, patch, post, message as errorText } from './api/client';
import { longDay } from './api/types';
import { useLoad } from './hooks';
import { Button, Card, Chip, ErrorText, Field, H2, Loading, OkText, P, Row, Strong } from './ui';

interface Business { id: string; name: string }
interface Branch {
  id: string; businessId: string; name: string; addressLine: string; city: string; phone?: string | null;
  status: string; reopensOn?: string | null; closureReason?: string | null; version: number;
}
interface Impact { futureAppointments: number; activeTickets: number; customers: number }

const STATUS: Record<string, string> = {
  ACTIVE: 'Abierta', TEMPORARILY_CLOSED: 'Cerrada temporalmente', CLOSED: 'Cerrada definitivamente',
};

/**
 * "Mis sedes" para cuentas de negocio en el teléfono: editar los datos básicos y abrir o cerrar la sede. Cerrar no
 * cancela las citas ni los turnos tomados (se muestra cuántos hay y se puede avisar a esos clientes). La ciudad con
 * buscador, la ubicación en el mapa, el horario y el QR para imprimir están en la web.
 */
export function BranchesAdminCard() {
  const data = useLoad(async () => {
    const businesses = await get<Business[]>('/businesses');
    const all = await Promise.all(businesses.map(async (b) =>
      (await get<Branch[]>(`/businesses/${b.id}/branches`)).map((br) => ({ ...br, businessName: b.name }))));
    return all.flat();
  }, []);
  const [picked, setPicked] = useState<string | null>(null);
  const list = data.data ?? [];
  const branch = list.find((b) => b.id === picked) ?? list[0];
  return (
    <Card>
      <H2>Mis sedes</H2>
      {data.loading && <Loading />}
      <ErrorText text={data.error} />
      {data.data && list.length === 0 && <P muted>Aún no tienes sedes. Créalas desde la web, en Mis negocios.</P>}
      {list.length > 1 && (
        <Row>{list.map((b) => <Chip key={b.id} label={`${b.name} · ${STATUS[b.status] ?? b.status}`} selected={b.id === branch?.id}
          onPress={() => setPicked(b.id)} />)}</Row>
      )}
      {branch && <BranchAdmin key={`${branch.id}:${branch.version}`} branch={branch} onChanged={() => void data.reload()} />}
    </Card>
  );
}

function BranchAdmin({ branch, onChanged }: { branch: Branch; onChanged: () => void }) {
  const [name, setName] = useState(branch.name);
  const [address, setAddress] = useState(branch.addressLine);
  const [city, setCity] = useState(branch.city);
  const [phone, setPhone] = useState(branch.phone ?? '');
  const [reopens, setReopens] = useState(branch.reopensOn ?? '');
  const [reason, setReason] = useState(branch.closureReason ?? '');
  const [confirmName, setConfirmName] = useState('');
  const [closing, setClosing] = useState<'none' | 'temporary' | 'permanent'>('none');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<string | null>) => {
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const done = await fn();
      if (done) setOk(done);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const save = () => run(async () => {
    const changes: Record<string, string> = {};
    if (name.trim() !== branch.name) changes.name = name.trim();
    if (address.trim() !== branch.addressLine) changes.addressLine = address.trim();
    if (city.trim() !== branch.city) changes.city = city.trim();
    if (phone.trim() !== (branch.phone ?? '')) changes.phone = phone.trim();
    if (Object.keys(changes).length === 0) return 'No hay cambios para guardar.';
    await patch(`/branches/${branch.id}`, changes, branch.version);
    onChanged();
    return 'Cambios guardados.';
  });

  const doClose = (permanent: boolean) => run(async () => {
    if (!permanent && reopens && !/^\d{4}-\d{2}-\d{2}$/.test(reopens.trim())) {
      throw new Error('Escribe la fecha de reapertura como AAAA-MM-DD, por ejemplo 2027-01-15.');
    }
    const impact = await get<Impact>(`/branches/${branch.id}/closure-impact`);
    const pending = impact.futureAppointments + impact.activeTickets > 0
      ? `Tiene ${impact.futureAppointments} cita(s) futura(s) y ${impact.activeTickets} turno(s) activo(s). No se cancelan: siguen registrados y luego podrás avisar a esos clientes.`
      : 'No tiene citas futuras ni turnos activos.';
    const confirmed = await new Promise<boolean>((resolve) => Alert.alert(
      permanent ? '¿Cerrar definitivamente?' : '¿Cerrar temporalmente?',
      `${pending}${permanent ? '\n\nSolo el equipo de StyleMap podrá reabrirla.' : ''}`,
      [{ text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: permanent ? 'Cerrar definitivamente' : 'Cerrar', style: 'destructive', onPress: () => resolve(true) }],
    ));
    if (!confirmed) return null;
    await post(`/branches/${branch.id}/close`, {
      permanent, reopensOn: permanent || !reopens.trim() ? null : reopens.trim(), reason: reason.trim() || null,
      confirmation: permanent ? confirmName.trim() : undefined,
    });
    setClosing('none');
    onChanged();
    return permanent ? 'Sede cerrada definitivamente.' : 'Sede cerrada temporalmente.';
  });

  const reopen = () => run(async () => {
    await post(`/branches/${branch.id}/reopen`, {});
    onChanged();
    return 'Sede abierta de nuevo.';
  });

  const notify = () => run(async () => {
    const r = await post<{ notified: number }>(`/branches/${branch.id}/closure-notice`, { message: notice.trim() });
    return r.notified > 0 ? `Aviso enviado a ${r.notified} cliente(s).` : 'No hay clientes con citas o turnos pendientes en esta sede.';
  });

  return (
    <View style={{ gap: 6, marginTop: 8 }}>
      <Strong>{branch.name} · {STATUS[branch.status] ?? branch.status}</Strong>
      {branch.status === 'TEMPORARILY_CLOSED' && (
        <P muted>{branch.reopensOn ? `Reapertura prevista: ${longDay(branch.reopensOn)}. ` : ''}No se reabre sola: cuando llegue la fecha te lo recordamos.</P>
      )}
      <Field label="Nombre" value={name} onChangeText={setName} maxLength={150} />
      <Field label="Dirección" value={address} onChangeText={setAddress} maxLength={250} />
      <Field label="Ciudad" value={city} onChangeText={setCity} maxLength={100} />
      <Field label="Teléfono o WhatsApp" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={30} />
      <Button label="Guardar cambios" onPress={() => void save()} disabled={busy || !name.trim() || !address.trim() || !city.trim()} />
      <P muted>La ubicación en el mapa, el horario y el afiche con QR se editan en la web (Mis negocios).</P>

      {branch.status === 'ACTIVE' && closing === 'none' && (
        <Button label="Cerrar sede" kind="secondary" onPress={() => setClosing('temporary')} />
      )}
      {branch.status === 'TEMPORARILY_CLOSED' && (
        <>
          <Button label="Reabrir sede" onPress={() => void reopen()} disabled={busy} />
          {closing === 'none' && <Button label="Cambiar fecha o cerrar definitivamente" kind="secondary" onPress={() => setClosing('temporary')} />}
        </>
      )}
      {branch.status === 'CLOSED' && <P muted>Cerrada definitivamente. Para reabrirla escribe al equipo de StyleMap.</P>}

      {closing !== 'none' && (
        <View style={{ gap: 6 }}>
          <Row>
            <Chip label="Temporalmente" selected={closing === 'temporary'} onPress={() => setClosing('temporary')} />
            <Chip label="Definitivamente" selected={closing === 'permanent'} onPress={() => setClosing('permanent')} />
          </Row>
          {closing === 'temporary' ? (
            <>
              <Field label="Fecha de reapertura (opcional, AAAA-MM-DD)" value={reopens} onChangeText={setReopens} maxLength={10} />
              <Field label="Motivo corto (opcional)" value={reason} onChangeText={setReason} maxLength={140} />
              <Button label="Cerrar temporalmente" onPress={() => void doClose(false)} disabled={busy} />
            </>
          ) : (
            <>
              <P>La sede dejará de estar disponible y solo el equipo de StyleMap podrá reabrirla. El historial se conserva.</P>
              <Field label={`Escribe el nombre de la sede para confirmar: ${branch.name}`} value={confirmName} onChangeText={setConfirmName} />
              <Button label="Cerrar definitivamente" onPress={() => void doClose(true)}
                disabled={busy || confirmName.trim().toLowerCase() !== branch.name.trim().toLowerCase()} />
            </>
          )}
          <Button label="Cancelar" kind="secondary" onPress={() => setClosing('none')} />
        </View>
      )}

      {branch.status !== 'ACTIVE' && (
        <>
          <Field label="Mensaje para tus clientes con citas o turnos (opcional)" value={notice} onChangeText={setNotice} maxLength={300} multiline />
          <Button label="Avisar a mis clientes" kind="secondary" onPress={() => void notify()} disabled={busy} />
        </>
      )}
      <OkText text={ok} />
      <ErrorText text={error} />
    </View>
  );
}
