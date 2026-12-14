import { useLocalSearchParams } from 'expo-router';
import { QueueScreen } from '../../src/screens/QueueScreen';

export default function ProfessionalQueueRoute() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  return <QueueScreen userId={userId} />;
}
