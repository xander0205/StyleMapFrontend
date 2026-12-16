import { useMemo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import QRCode from 'qrcode';
import { get } from './api/client';
import { WEB_URL } from './api/client';
import { useLoad } from './hooks';
import { Button, Card, Chip, ErrorText, H2, Loading, P, Row, Strong } from './ui';

/** Código QR dibujado en el teléfono (sin servicios externos). */
export function QrCode({ value, size = 200 }: { value: string; size?: number }) {
  const path = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    let d = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (qr.modules.get(x, y)) d += `M${x + 2} ${y + 2}h1v1h-1z`;
      }
    }
    return { d, n: n + 4 };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${path.n} ${path.n}`} accessibilityLabel={`Código QR de ${value}`}>
      <Rect x={0} y={0} width={path.n} height={path.n} fill="#ffffff" />
      <Path d={path.d} fill="#000000" />
    </Svg>
  );
}

/** Enlace con su QR y el botón para compartirlo (WhatsApp, Instagram, correo...). */
export function ShareLink({ title, url, message }: { title: string; url: string; message: string }) {
  return (
    <View style={s.item}>
      <Strong>{title}</Strong>
      <P muted>{url.replace(/^https?:\/\//, '')}</P>
      <View style={s.qr}><QrCode value={url} /></View>
      <Button label="Compartir enlace" kind="secondary"
        onPress={() => void Share.share({ message: `${message} ${url}`, url }).catch(() => undefined)} />
    </View>
  );
}

interface BusinessLite { id: string; name: string }
interface BranchLite { id: string; name: string; slug: string; appointmentsEnabled: boolean; queueEnabled: boolean }

/**
 * "Mis enlaces y QR" para cuentas de negocio: el enlace corto de cada sede (/s/<slug>) con su QR de reservas y de fila.
 * El afiche para imprimir y el cambio del enlace están en la web (Mis negocios, botón "Mi QR").
 */
export function BranchLinksCard() {
  const data = useLoad(async () => {
    const businesses = await get<BusinessLite[]>('/businesses');
    const all = await Promise.all(businesses.map(async (b) =>
      (await get<BranchLite[]>(`/businesses/${b.id}/branches`)).map((br) => ({ ...br, businessName: b.name }))));
    return all.flat();
  }, []);
  const [picked, setPicked] = useState<string | null>(null);
  const list = data.data ?? [];
  const branch = list.find((b) => b.id === picked) ?? list[0];
  return (
    <Card>
      <H2>Mis enlaces y QR</H2>
      <P muted>Comparte el enlace de tu sede o muestra el QR: tus clientes reservan o toman turno desde el navegador, sin instalar nada.</P>
      {data.loading && <Loading />}
      <ErrorText text={data.error} />
      {data.data && list.length === 0 && <P muted>Aún no tienes sedes. Créalas desde la web, en Mis negocios.</P>}
      {list.length > 1 && (
        <Row>{list.map((b) => <Chip key={b.id} label={`${b.businessName} · ${b.name}`} selected={b.id === branch?.id} onPress={() => setPicked(b.id)} />)}</Row>
      )}
      {branch && (
        <>
          {(branch.appointmentsEnabled || !branch.queueEnabled) && (
            <ShareLink title={`Reservas · ${branch.name}`} url={`${WEB_URL}/s/${branch.slug}`}
              message={`Reserva tu cita en ${branch.businessName} · ${branch.name}:`} />
          )}
          {branch.queueEnabled && (
            <ShareLink title={`Fila (llegar sin cita) · ${branch.name}`} url={`${WEB_URL}/s/${branch.slug}?accion=turno`}
              message={`Toma tu turno en ${branch.businessName} · ${branch.name}:`} />
          )}
          <P muted>Para imprimir el afiche o cambiar el enlace, entra a la web: Mis negocios, botón «Mi QR».</P>
        </>
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  item: { marginTop: 12, gap: 4 },
  qr: { alignItems: 'center', marginVertical: 8 },
});
