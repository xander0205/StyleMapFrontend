/**
 * Instructivo «Cómo usar StyleMap»: pasos cortos por tipo de cuenta, con los nombres reales de los botones y secciones.
 * Son los mismos textos de la web (web/src/app/shared/guide.ts): si cambias un paso aquí, cámbialo también allá.
 *
 * `where` dice dónde está la opción en la web; `app` (opcional) la dice para la app cuando cambia, y `webOnly`
 * marca lo que por ahora solo se hace en la web.
 */
export type GuideAudience = 'clientes' | 'profesionales' | 'negocios';

export interface GuideStep {
  title: string;
  text: string;
  where?: string;
  app?: string;
  webOnly?: boolean;
}

export const GUIDE_AUDIENCES: { id: GuideAudience; label: string; intro: string }[] = [
  { id: 'clientes', label: 'Clientes', intro: 'Encuentra dónde ir, reserva tu cita o toma turno sin cita. Usar StyleMap como cliente es gratis.' },
  { id: 'profesionales', label: 'Profesionales', intro: 'Muestra tu trabajo, recibe reservas en tu agenda y atiende en uno o varios negocios, o por tu cuenta.' },
  { id: 'negocios', label: 'Negocios', intro: 'Publica tus sedes, organiza a tu equipo y recibe citas y fila virtual desde un solo lugar.' },
];

export const GUIDE: Record<GuideAudience, GuideStep[]> = {
  clientes: [
    { title: 'Crea tu cuenta', text: 'Toca «Crear cuenta», escribe tu nombre, correo y una contraseña, y acepta el tratamiento de datos y los términos de la prueba piloto.', where: 'Arriba a la derecha', app: 'Pestaña Ingresar' },
    { title: 'Busca dónde ir', text: 'Busca por nombre, servicio o ciudad. Abre una sede o un profesional para ver servicios, precios, horarios, fotos y reseñas.', where: 'Menú › Explorar', app: 'Pestaña Explorar' },
    { title: 'Reserva una cita', text: 'En la sede o el perfil del profesional toca «Tomar turno» (en la app, «Reservar cita»): elige el servicio, el profesional, el día y la hora. Solo verás horas libres.' },
    { title: 'O llega sin cita', text: 'Con «Llegar sin cita (fila de hoy)» tomas un turno en la fila virtual. El semáforo te dice qué tan llena está y ves cuántas personas hay antes y una hora aproximada.' },
    { title: 'Muestra tu código al llegar', text: 'Cada cita y turno tiene un código de 6 letras que solo ves tú. Muéstralo al llegar y te reciben sin buscarte en una lista.', where: 'Menú › Mis turnos', app: 'Pestaña Mis turnos' },
    { title: 'Cancela si no puedes ir', text: 'Abre la cita y cancélala dentro del plazo que define la sede. Si dos citas o turnos se cruzan, te avisamos para que decidas.', where: 'Menú › Mis turnos', app: 'Pestaña Mis turnos' },
    { title: 'Califica y guarda favoritos', text: 'Después de ser atendido puedes dejar una reseña (hasta 90 días). Guarda tus sedes favoritas y sigue a tus profesionales.', where: 'Mis turnos › Por calificar', webOnly: true },
  ],
  profesionales: [
    { title: 'Activa tu perfil profesional', text: 'Con tu cuenta elige «Ofrecer mis servicios»: escribe tu nombre visible, tu título profesional y hasta 5 especialidades. Marca si también atiendes por tu cuenta.', where: 'Pie de página › Crear perfil profesional', app: 'Cuenta › Ofrecer mis servicios' },
    { title: 'Completa tu perfil', text: 'Agrega tu foto, una biografía corta y fotos de tu trabajo. Un perfil completo genera más confianza y más reservas.', where: 'Profesional › Mi perfil', app: 'Profesional › Mi perfil' },
    { title: 'Únete a un negocio', text: 'El negocio te invita con tu correo y tú aceptas la invitación. Allí trabajas con los servicios, precios y jornadas que define ese negocio.', where: 'Profesional › Negocios', app: 'Profesional › Negocios' },
    { title: 'Abre tu agenda independiente', text: 'Si atiendes por tu cuenta, crea tus servicios con duración y precio, define tu horario y elige qué horas son en tu lugar y cuáles a domicilio.', where: 'Profesional › Ajustes y plan', webOnly: true },
    { title: 'Atiende tu día', text: 'Revisa tus citas de hoy y tu semana. Cuando llegue el cliente, recíbelo con su código; si tienes fila, toca «Llamar al siguiente».', where: 'Profesional › Agenda', app: 'Profesional › Agenda' },
    { title: 'Haz crecer tu reputación', text: 'Lee las reseñas de tus clientes y pide a los negocios donde trabajaste que verifiquen tu experiencia laboral.', where: 'Profesional › Clientes y reseñas · Mi perfil', app: 'Profesional › Clientes y reseñas' },
    { title: 'Elige tu plan', text: 'Tu plan aplica solo a tu agenda independiente; el trabajo en un negocio lo cubre el plan del negocio. Los planes con costo se pagan por PSE.', where: 'Profesional › Ajustes y plan', app: 'Profesional › Ajustes y plan' },
  ],
  negocios: [
    { title: 'Registra tu negocio', text: 'Con tu cuenta elige «Registrar mi negocio»: escribe el nombre, la primera sede con su dirección y ciudad, y el plan. Tu cuenta queda como administradora.', where: 'Pie de página › Registrar mi negocio', app: 'Cuenta › Registrar mi negocio' },
    { title: 'Configura tus sedes', text: 'Sube tu logo y completa cada sede: fotos, horario y dirección. Puedes crear más sedes según tu plan.', where: 'Negocio › Perfil y sedes', webOnly: true },
    { title: 'Arma tu catálogo', text: 'Crea tus servicios con duración y precio. Si una sede cobra distinto, ajusta el precio o los minutos de esa sede.', where: 'Negocio › Catálogo', webOnly: true },
    { title: 'Suma a tu equipo', text: 'Invita a tus profesionales por correo y asígnales sedes y servicios. Luego define sus jornadas, bloqueos y cierres.', where: 'Negocio › Equipo · Agenda y fila', webOnly: true },
    { title: 'Comparte tu QR', text: 'Cada sede tiene un enlace corto y dos QR, uno para reservar y otro para la fila. Descárgalos o imprime el afiche para tu local.', where: 'Negocio › Perfil y sedes › Mi QR', app: 'Cuenta › enlaces de tus sedes' },
    { title: 'Atiende el día', text: 'Mira las citas y la fila de hoy, llama al siguiente y recibe a cada cliente con su código. Si no lo tiene, usa «Iniciar sin código».', where: 'Negocio › Agenda y fila', webOnly: true },
    { title: 'Mide y mejora', text: 'Revisa los tiempos reales de atención, responde las reseñas y cambia de plan cuando necesites más sedes o profesionales.', where: 'Negocio › Inicio · Clientes y reseñas · Ajustes y plan', webOnly: true },
  ],
};

/** Pestaña que se abre primero según la cuenta: negocio, profesional o cliente (también sin sesión). */
export function defaultGuideAudience(opts: { business: boolean; professional: boolean }): GuideAudience {
  return opts.business ? 'negocios' : opts.professional ? 'profesionales' : 'clientes';
}
