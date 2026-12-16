import { canBook, homeFor, menuFor } from './menu';
import { Me } from '../api/api.models';

const me = (over: Partial<Me>): Me => ({ id: 'u', email: 'a@b.co', fullName: 'Ana', roles: [], ...over }) as Me;

describe('menú y quién reserva', () => {
  it('una cuenta de negocio sin perfil profesional no reserva ni ve "Mis turnos"', () => {
    const owner = me({ roles: [{ role: 'BUSINESS_OWNER' }] as Me['roles'] });
    expect(canBook(owner)).toBe(false);
    expect(menuFor(owner).map((i) => i.path)).toEqual(['/explorar', '/negocio', '/como-usar']);
    expect(homeFor(owner)).toBe('/negocio');
  });

  it('cliente y profesional sí reservan; el profesional ve también su área', () => {
    expect(canBook(null)).toBe(true);
    expect(canBook(me({}))).toBe(true);
    const pro = me({ professional: true });
    expect(canBook(pro)).toBe(true);
    expect(menuFor(pro).map((i) => i.path)).toEqual(['/explorar', '/cliente', '/profesional', '/como-usar']);
  });
});
