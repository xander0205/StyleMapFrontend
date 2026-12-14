import { useLocalSearchParams } from 'expo-router';
import { QueueScreen } from '../../src/screens/QueueScreen';

export default function BranchQueueRoute() {
  const { branchId } = useLocalSearchParams<{ branchId: string }>();
  return <QueueScreen branchId={branchId} />;
}
