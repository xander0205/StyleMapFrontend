import { useLocalSearchParams } from 'expo-router';
import { ServiceMode } from '../../src/api/types';
import { BookIndependentScreen } from '../../src/screens/BookIndependentScreen';

const MODES: ServiceMode[] = ['AT_HOME', 'AT_PLACE'];

export default function BookIndependentRoute() {
  const { userId, modos, zona } = useLocalSearchParams<{ userId: string; modos?: string; zona?: string }>();
  const modes = (modos ?? '').split(',').filter((m): m is ServiceMode => MODES.includes(m as ServiceMode));
  return <BookIndependentScreen userId={userId} modes={modes} area={zona ?? null} />;
}
