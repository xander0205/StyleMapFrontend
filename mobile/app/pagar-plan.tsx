import { useLocalSearchParams } from 'expo-router';
import { PlanCheckoutScreen } from '../src/screens/PlanCheckoutScreen';

/** Misma dirección que la web: /pagar-plan?para=profesional|negocio&negocio=<id>&plan=<código>. */
export default function PayPlan() {
  const { para, negocio, plan } = useLocalSearchParams<{ para?: string; negocio?: string; plan?: string }>();
  return <PlanCheckoutScreen para={para === 'negocio' ? 'negocio' : 'profesional'} negocio={negocio} plan={plan} />;
}
