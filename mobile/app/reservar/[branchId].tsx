import { useLocalSearchParams } from 'expo-router';
import { BookBranchScreen } from '../../src/screens/BookBranchScreen';

export default function BookBranchRoute() {
  const { branchId, profesional } = useLocalSearchParams<{ branchId: string; profesional?: string }>();
  return <BookBranchScreen branchId={branchId} professionalUserId={profesional ?? null} />;
}
