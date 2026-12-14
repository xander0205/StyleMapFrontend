import { returnUrl } from './return-url';
import { Me } from '../api/api.models';

describe('returnUrl', () => {
  const customer = { roles: [] } as unknown as Me;
  const owner = { roles: [{ role: 'BUSINESS_OWNER' }] } as unknown as Me;

  it('vuelve a la página que la persona intentaba usar', () => {
    expect(returnUrl('/fila/b1', customer)).toBe('/fila/b1');
    expect(returnUrl('/reservar/b1', owner)).toBe('/reservar/b1');
  });

  it('sin destino, el cliente va a Explorar y quien tiene negocio a Mis negocios', () => {
    expect(returnUrl(null, customer)).toBe('/explorar');
    expect(returnUrl(null, owner)).toBe('/negocio');
  });

  it('nunca redirige fuera del sitio ni de vuelta a ingresar', () => {
    expect(returnUrl('//evil.example', customer)).toBe('/explorar');
    expect(returnUrl('https://evil.example', customer)).toBe('/explorar');
    expect(returnUrl('/ingresar?volver=/x', customer)).toBe('/explorar');
  });
});
