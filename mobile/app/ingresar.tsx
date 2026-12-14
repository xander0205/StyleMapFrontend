import { Redirect } from 'expo-router';

/** Enlaces de la web ("/ingresar") llevan a la pestaña Cuenta. */
export default function LoginRedirect() {
  return <Redirect href="/cuenta" />;
}
