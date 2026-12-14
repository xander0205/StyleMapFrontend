import { Redirect } from 'expo-router';
import { useSession } from '../../src/session';
import { ProHomeScreen } from '../../src/screens/ProHomeScreen';
import { Loading } from '../../src/ui';

export default function ProfessionalTab() {
  const { user, restoring } = useSession();
  if (restoring) return <Loading />;
  if (!user) return <Redirect href="/cuenta" />;
  if (!user.professional) return <Redirect href="/" />;
  return <ProHomeScreen />;
}
