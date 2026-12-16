import { Redirect } from 'expo-router';

/** Enlaces de la web ("/registro") llevan a la pestaña Cuenta abierta en «Crear cuenta». */
export default function RegisterRedirect() {
  return <Redirect href="/cuenta?modo=registro" />;
}
