import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Text } from 'react-native';
import { router } from 'expo-router';
import { get, newKey, post } from '../api/client';
import { money, PAYMENT_STATUS_LABEL, PaymentsInfo, PaymentView, Plan, PseBank } from '../api/types';
import { useAction, useLoad } from '../hooks';
import { CheckBox, linkStyle } from '../legal';
import { useSession } from '../session';
import { Button, Card, Chip, ErrorText, Field, Loading, OkText, P, Row, Screen, Strong } from '../ui';

const DOCS: [string, string][] = [['CC', 'Cédula'], ['CE', 'C. extranjería'], ['NIT', 'NIT'], ['PP', 'Pasaporte'], ['TI', 'T. identidad']];

/**
 * Pagar la suscripción por PSE desde la app (igual que la web /pagar-plan): banco de la pasarela, documento, celular y,
 * con Wompi, aceptar sus términos. El banco se abre en el navegador; al volver a la app se consulta el resultado
 * (POST /payments/{id}/check, respaldo del webhook). Con la pasarela simulada el "banco" se responde aquí mismo.
 * para: profesional | negocio (con negocio=<id>). plan: código opcional preseleccionado.
 */
export function PlanCheckoutScreen({ para, negocio, plan: initialPlan }: { para: 'profesional' | 'negocio'; negocio?: string; plan?: string }) {
  const { user } = useSession();
  const audience = para === 'negocio' ? 'BUSINESS' : 'PROFESSIONAL';
  const plans = useLoad(() => get<Plan[]>('/public/plans', { audience }), [audience]);
  const banks = useLoad(() => get<PseBank[]>('/payments/pse/banks'), []);
  const info = useLoad(() => get<PaymentsInfo>('/public/payments/info'), []);
  const [code, setCode] = useState<string | undefined>(initialPlan);
  const [bank, setBank] = useState('');
  const [person, setPerson] = useState<'NATURAL' | 'JURIDICA'>('NATURAL');
  const [docType, setDocType] = useState('CC');
  const [doc, setDoc] = useState('');
  const [phone, setPhone] = useState('');
  const [terms, setTerms] = useState(false);
  const [payment, setPayment] = useState<PaymentView | null>(null);
  const key = useRef<string | null>(null);
  const { busy, error, run } = useAction();

  const paid = (plans.data ?? []).filter((p) => p.purchasable && !!p.monthlyPrice);
  const plan = paid.find((p) => p.code === code) ?? null;
  const i = info.data;
  const phoneOk = /^\+?[0-9 ]{7,16}$/.test(phone.trim());
  const valid = !!plan && !!i && !!bank && /^[0-9A-Za-z]{5,15}$/.test(doc.trim())
    && (i.phoneRequired ? phoneOk : !phone.trim() || phoneOk) && (!i.termsRequired || terms);

  const check = () => run(async () => {
    if (payment) setPayment(await post<PaymentView>(`/payments/${payment.id}/check`));
  });
  // Al volver del navegador del banco a la app, consultar el estado.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && payment?.status === 'PENDING') void check();
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payment?.id, payment?.status]);

  const pay = () => run(async () => {
    if (!plan || !i) return;
    key.current ??= newKey();
    const body = { planCode: plan.code, method: 'PSE', pse: { bankCode: bank, personType: person, documentType: docType,
      documentNumber: doc.trim(), ...(phone.trim() ? { phone: phone.trim() } : {}), ...(i.termsRequired ? { acceptProviderTerms: true } : {}) } };
    const path = para === 'negocio' ? `/businesses/${negocio}/subscription` : '/me/professional-subscription';
    const r = await post<{ payment: PaymentView | null }>(path, body, key.current);
    key.current = null;
    setPayment(r.payment);
    if (r.payment?.status === 'PENDING' && r.payment.redirectUrl && !r.payment.redirectUrl.startsWith('/')) {
      await Linking.openURL(r.payment.redirectUrl);
    }
  });

  const simulated = (approve: boolean) => run(async () => {
    if (payment) setPayment(await post<PaymentView>(`/payments/${payment.id}/simulated-bank`, { approve }));
  });

  const back = () => router.replace(para === 'negocio' ? '/cuenta' : '/profesional');

  if (!user) return <Screen title="Pagar plan" onBack={back}><P>Ingresa para pagar tu plan.</P></Screen>;
  if (para === 'negocio' && !negocio) return <Screen title="Pagar plan" onBack={back}><P>Falta el negocio.</P></Screen>;

  if (payment) {
    return (
      <Screen title="Resultado del pago" onBack={back}>
        <Card>
          <Strong>{payment.description}</Strong>
          <P>{money(payment.amount, payment.currency)}{payment.pseBankName ? ` · ${payment.pseBankName}` : ''}</P>
          <P>Estado: {PAYMENT_STATUS_LABEL[payment.status] ?? payment.status}</P>
        </Card>
        {payment.status === 'APPROVED' && <OkText text="¡Pago aprobado! Tu plan ya quedó activo." />}
        {payment.status === 'DECLINED' && <P>El pago fue rechazado ({payment.failureReason ?? 'sin detalle'}). No se cobró nada; puedes intentarlo de nuevo.</P>}
        {payment.status === 'EXPIRED' && <P>El pago venció sin completarse. Si el banco lo aprobó después, lo verás aplicado en unos minutos.</P>}
        {payment.status === 'PENDING' && (i?.simulatedBank && payment.redirectUrl?.startsWith('/') ? (
          <>
            <P muted>Banco simulado (ambiente local): no se mueve dinero.</P>
            <Row>
              <Button label="Autorizar pago" disabled={busy} onPress={() => void simulated(true)} />
              <Button label="Rechazar" kind="secondary" disabled={busy} onPress={() => void simulated(false)} />
            </Row>
          </>
        ) : (
          <>
            <P muted>Termina el pago en la página de tu banco. Al volver a la app consultamos el resultado; también te avisaremos cuando termine.</P>
            {payment.redirectUrl && !payment.redirectUrl.startsWith('/') &&
              <Button label="Abrir de nuevo la página del banco" kind="secondary" onPress={() => void Linking.openURL(payment.redirectUrl!)} />}
            <Button label={busy ? 'Consultando…' : 'Ya pagué: consultar el resultado'} disabled={busy} onPress={() => void check()} />
          </>
        ))}
        <ErrorText text={error} />
        {payment.status !== 'PENDING' && <Button label="Volver" kind="secondary" onPress={back} />}
      </Screen>
    );
  }

  return (
    <Screen title="Pagar plan" onBack={back}>
      <P muted>StyleMap solo cobra la suscripción a la plataforma, por PSE (débito desde tu banco). Los servicios los cobra cada negocio o profesional directamente.</P>
      {(plans.loading || info.loading) && <Loading />}
      <ErrorText text={plans.error ?? info.error} />
      {paid.map((p) => (
        <Card key={p.code} selected={code === p.code} onPress={() => setCode(p.code)}>
          <Strong>{p.name} · {money(p.monthlyPrice, p.currency)} / mes</Strong>
          {p.description ? <P muted>{p.description}</P> : null}
        </Card>
      ))}
      {plans.data && !paid.length && <P muted>Todavía no hay planes con precio para pagar en línea.</P>}
      {plan && (
        <>
          <Strong>Banco</Strong>
          {banks.loading && <Loading />}
          <ErrorText text={banks.error ? 'No pudimos cargar la lista de bancos. Intenta de nuevo en unos minutos.' : null} />
          <Row>{(banks.data ?? []).map((b) => <Chip key={b.code} label={b.name} selected={bank === b.code} onPress={() => setBank(b.code)} />)}</Row>
          <Strong>Tipo de persona</Strong>
          <Row>
            <Chip label="Natural" selected={person === 'NATURAL'} onPress={() => setPerson('NATURAL')} />
            <Chip label="Jurídica" selected={person === 'JURIDICA'} onPress={() => setPerson('JURIDICA')} />
          </Row>
          <Strong>Documento</Strong>
          <Row>{DOCS.map(([c, l]) => <Chip key={c} label={l} selected={docType === c} onPress={() => setDocType(c)} />)}</Row>
          <Field label="Número de documento" value={doc} onChangeText={setDoc} keyboardType="number-pad" maxLength={15} />
          <Field label={i?.phoneRequired ? 'Celular' : 'Celular (opcional)'} value={phone} onChangeText={setPhone} keyboardType="phone-pad"
            maxLength={16} placeholder="300 123 4567" autoComplete="tel" />
          {i?.termsRequired && (
            <CheckBox checked={terms} onChange={setTerms} testID="pse-terms">
              Acepto el{' '}
              <Text style={linkStyle} onPress={() => i.termsUrl && void Linking.openURL(i.termsUrl)}>reglamento de uso</Text>
              {' '}y la{' '}
              <Text style={linkStyle} onPress={() => i.personalDataUrl && void Linking.openURL(i.personalDataUrl)}>autorización de tratamiento de datos</Text>
              {' '}de Wompi, la pasarela que procesa el pago.
            </CheckBox>
          )}
          <P muted>Tu documento se envía a la pasarela y StyleMap no lo guarda.
            {i?.simulatedBank ? ' En este entorno el banco es simulado y no se mueve dinero.' : i?.sandbox ? ' Ambiente de pruebas (sandbox): no se mueve dinero real.' : ''}</P>
          <ErrorText text={error} />
          <Button label={busy ? 'Enviando…' : `Pagar ${money(plan.monthlyPrice, plan.currency)} con PSE`} disabled={busy || !valid} onPress={() => void pay()} />
        </>
      )}
    </Screen>
  );
}
