import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { get } from '../../src/api/client';
import { BranchScreen } from '../../src/screens/BranchScreen';
import { Button, ErrorText, Loading, P, Screen } from '../../src/ui';

/**
 * Enlace corto de una sede (stylemap://s/<slug>, el mismo de los QR). Con ?accion=turno abre directo la fila de hoy.
 */
export default function ShortLinkRoute() {
  const { slug, accion } = useLocalSearchParams<{ slug: string; accion?: string }>();
  const [branchId, setBranchId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setBranchId(null);
    setError(null);
    get<{ branchId: string }>(`/public/branch-links/${encodeURIComponent(slug ?? '')}`)
      .then((l) => {
        if (!alive) return;
        if (accion === 'turno') router.replace(`/fila/${l.branchId}`);
        else setBranchId(l.branchId);
      })
      .catch(() => alive && setError('No encontramos esta sede. El enlace no existe o la sede ya no está activa.'));
    return () => { alive = false; };
  }, [slug, accion]);

  if (branchId) return <BranchScreen id={branchId} />;
  return (
    <Screen title="Sede">
      {!error && <Loading />}
      <ErrorText text={error} />
      {error && (
        <>
          <P muted>Revisa el código QR o busca el lugar en Explorar.</P>
          <Button label="Ir a Explorar" onPress={() => router.replace('/explorar')} />
        </>
      )}
    </Screen>
  );
}
