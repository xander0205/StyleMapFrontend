import { useLocalSearchParams } from 'expo-router';
import { StartScreen } from '../src/screens/StartScreen';

/** Misma dirección que la web: /empezar (y /empezar?como=profesional|negocio desde la cuenta). */
export default function Start() {
  const { como } = useLocalSearchParams<{ como?: string }>();
  return <StartScreen initial={como === 'profesional' || como === 'negocio' ? como : undefined} />;
}
