import { useLocalSearchParams } from 'expo-router';
import { BranchScreen } from '../../src/screens/BranchScreen';

export default function BranchRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BranchScreen id={id} />;
}
