import { useLocalSearchParams } from 'expo-router';
import { ProfessionalScreen } from '../../src/screens/ProfessionalScreen';

export default function ProfessionalRoute() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  return <ProfessionalScreen userId={userId} />;
}
