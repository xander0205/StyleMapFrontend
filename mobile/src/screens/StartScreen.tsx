import { HEADLINE_HINT, MAX_SPECIALTIES } from '../api/types';
import { useEffect, useState } from 'react';
import { Href, router } from 'expo-router';
import { get, post, put } from '../api/client';
import { City, isBusinessAccount, money, Plan } from '../api/types';
import { useAction, useLoad } from '../hooks';
import { useSession } from '../session';
import { CityPicker } from '../cityPicker';
import { Button, Card, Chip, ErrorText, Field, P, Row, Screen, Strong } from '../ui';
import { Option } from './AccountScreen';

type Step = 'choose' | 'pro' | 'business' | 'plan';
type Kind = 'PROFESSIONAL' | 'BUSINESS';

/**
 * "¿Cómo planeas usar StyleMap?" en el teléfono: cliente, profesional o negocio, igual que la web (/empezar). Los
 * planes gratis se activan aquí; el pago de un plan con costo se hace por ahora desde la web.
 */
export function StartScreen({ initial }: { initial?: 'profesional' | 'negocio' }) {
  const { user, reload } = useSession();
  const [step, setStep] = useState<Step>('choose');
  const [bizId, setBizId] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>('PROFESSIONAL');
  const { busy, error, run } = useAction();

  const [proName, setProName] = useState(user?.fullName ?? '');
  const [headline, setHeadline] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [independent, setIndependent] = useState(true);
  const specialties = useLoad(() => get<{ code: string; name: string }[]>('/specialties'), []);

  const [bizName, setBizName] = useState('');
  const [branchName, setBranchName] = useState('Principal');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState<City | null>(null);

  const plans = useLoad(() => (step === 'plan' ? get<Plan[]>('/public/plans', { audience: kind }) : Promise.resolve([] as Plan[])), [step, kind]);
  const [plan, setPlan] = useState<Plan | null>(null);

  const startPro = () => {
    if (user?.professional) return router.replace('/profesional');
    setKind('PROFESSIONAL');
    setStep('pro');
  };
  const startBusiness = () => {
    if (isBusinessAccount(user)) return router.replace('/cuenta');
    setKind('BUSINESS');
    setStep('business');
  };
  useEffect(() => {
    if (initial === 'profesional') startPro();
    if (initial === 'negocio') startBusiness();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  const createPro = () =>
    run(async () => {
      await put('/me/professional-profile', { displayName: proName.trim(), headline: headline.trim() || null, bio: null, publicProfileEnabled: true, specialties: picked });
      if (independent) await post('/me/independent-workspace', { displayName: proName.trim() }).catch(() => undefined);
      await reload();
      setStep('plan');
    });
  const createBusiness = () =>
    run(async () => {
      const biz = await post<{ id: string }>('/businesses', { name: bizName.trim() });
      setBizId(biz.id);
      setBizId(biz.id);
      await post(`/businesses/${biz.id}/branches`, { name: branchName.trim(), addressLine: address.trim(), cityId: city!.id });
      await reload();
      setStep('plan');
    });
  const finish = () => router.replace(kind === 'PROFESSIONAL' ? '/profesional' : '/cuenta');

  if (!user) {
    return (
      <Screen title="Empezar" brand onBack={() => router.replace('/cuenta')}>
        <P>Primero crea tu cuenta gratis. Si ya tienes una, puedes ingresar desde ahí.</P>
        <Button label="Crear cuenta" onPress={() => router.replace('/cuenta?modo=registro')} />
      </Screen>
    );
  }

  if (step === 'pro') {
    return (
      <Screen title="Tu perfil profesional" onBack={() => setStep('choose')}>
        <P muted>Así te encontrarán los clientes. Podrás completarlo después.</P>
        <Field label="Nombre visible" value={proName} onChangeText={setProName} maxLength={120} />
        <Field label="Título profesional" value={headline} onChangeText={setHeadline} maxLength={160} placeholder="Ej. Barbero especialista en degradados y barba" />
        <P muted>{HEADLINE_HINT}</P>
        <Strong>Especialidades · elige hasta {MAX_SPECIALTIES} ({picked.length}/{MAX_SPECIALTIES})</Strong>
        <Row>
          {(specialties.data ?? []).map((sp) => (
            <Chip key={sp.code} label={sp.name} selected={picked.includes(sp.code)}
              disabled={!picked.includes(sp.code) && picked.length >= MAX_SPECIALTIES}
              onPress={() => setPicked(picked.includes(sp.code) ? picked.filter((c) => c !== sp.code)
                : picked.length >= MAX_SPECIALTIES ? picked : [...picked, sp.code])} />
          ))}
        </Row>
        <Chip label={independent ? '✓ También atiendo por mi cuenta' : 'También atiendo por mi cuenta'} selected={independent} onPress={() => setIndependent(!independent)} />
        <ErrorText text={error} />
        <Button label="Continuar" disabled={busy || !proName.trim()} onPress={() => void createPro()} />
      </Screen>
    );
  }

  if (step === 'business') {
    return (
      <Screen title="Tu negocio" onBack={() => setStep('choose')}>
        <P muted>Tu cuenta quedará como administradora del negocio.</P>
        <Field label="Nombre del negocio" value={bizName} onChangeText={setBizName} maxLength={150} placeholder="Ej. Barbería La Esquina" />
        <Field label="Nombre de la primera sede" value={branchName} onChangeText={setBranchName} maxLength={150} />
        <Field label="Dirección" value={address} onChangeText={setAddress} maxLength={250} placeholder="Ej. Cra 7 # 12-34" />
        <Strong>Ciudad</Strong>
        <CityPicker selected={city} onSelect={setCity} />
        {!user.professional && <P muted>Las cuentas de negocio no reservan citas ni toman turnos. Si también quieres reservar, usa otra cuenta de cliente.</P>}
        <ErrorText text={error} />
        <Button label="Continuar" disabled={busy || !bizName.trim() || !branchName.trim() || !address.trim() || !city} onPress={() => void createBusiness()} />
      </Screen>
    );
  }

  if (step === 'plan') {
    const paid = !!plan && !plan.isDefault && !!plan.monthlyPrice;
    return (
      <Screen title="Elige tu plan">
        <P muted>{kind === 'BUSINESS' ? 'Las opciones de tu negocio se habilitan según el plan.' : 'Las opciones de tu perfil se habilitan según el plan.'} Puedes cambiarlo cuando quieras.</P>
        {(plans.data ?? []).map((p) => (
          <Card key={p.code} selected={plan?.code === p.code} onPress={() => setPlan(p)}>
            <Strong>{p.name} · {p.isDefault || p.monthlyPrice === 0 ? 'Gratis' : p.monthlyPrice === null ? 'Precio por definir' : `${money(p.monthlyPrice, p.currency)} / mes`}</Strong>
            {p.description ? <P muted>{p.description}</P> : null}
          </Card>
        ))}
        {paid && <P muted>Los planes con costo se pagan con PSE (débito desde tu banco), aquí mismo o en la web. Si prefieres, empiezas con el plan gratis y pagas después.</P>}
        {paid && (kind === 'PROFESSIONAL' || bizId) && (
          <Button label="Pagar ahora con PSE" onPress={() => router.push(`/pagar-plan?para=${kind === 'PROFESSIONAL' ? 'profesional' : 'negocio'}&plan=${plan!.code}${bizId ? `&negocio=${bizId}` : ''}` as Href)} />
        )}
        <ErrorText text={plans.error} />
        <Button label={paid ? 'Empezar gratis y pagar después' : 'Empezar'} disabled={!plan} onPress={finish} />
      </Screen>
    );
  }

  return (
    <Screen title="¿Cómo planeas usar StyleMap?" brand>
      <P muted>Selecciona la opción que más se parece a lo que buscas.</P>
      <Option icon="✂" title="Para reservar" text="Busco barberías, salones y profesionales para tomar turno o reservar cita." onPress={() => router.replace('/')} testID="opt-customer" />
      <Option icon="★" title="Para ofrecer mis servicios" text="Soy profesional de la belleza: quiero mi perfil, mi agenda y recibir clientes." onPress={startPro} testID="opt-pro" />
      <Option icon="▦" title="Para mi negocio" text="Tengo una barbería, salón o spa y quiero gestionar sedes, equipo, citas y filas." onPress={startBusiness} testID="opt-business" />
      <P muted>Un profesional también puede reservar como cliente. Las cuentas de negocio administran su negocio y no reservan citas ni toman turnos.</P>
    </Screen>
  );
}
