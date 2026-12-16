/**
 * Preguntas frecuentes y canal de asesoría de la pantalla Ayuda. Son los mismos textos de la página principal de la
 * web (web/src/app/shared/support.ts): si cambias una respuesta aquí, cámbiala también allá.
 *
 * WhatsApp de asesoría: número con indicativo, solo dígitos. Por ahora el de Insertic (decisión de Alexander,
 * 2026-12-16). Vacío: la pantalla solo ofrece el correo de contacto que publica el backend (GET /api/v1/public/legal).
 */
export const SUPPORT_WHATSAPP = '573156041224';

export type FaqAudience = 'clientes' | 'profesionales' | 'negocios';

export interface FaqItem { q: string; a: string }

export const FAQ_AUDIENCES: { id: FaqAudience; label: string }[] = [
  { id: 'clientes', label: 'Clientes' },
  { id: 'profesionales', label: 'Profesionales' },
  { id: 'negocios', label: 'Negocios' },
];

export const FAQ: Record<FaqAudience, FaqItem[]> = {
  clientes: [
    { q: '¿Cuánto cuesta usar StyleMap como cliente?', a: 'Nada. Buscar, reservar, tomar turno, guardar favoritos y dejar reseñas es gratis. El servicio lo pagas en la sede o al profesional.' },
    { q: '¿Necesito una cuenta para reservar?', a: 'Sí. Con tu cuenta guardamos tus citas y turnos, te avisamos de cambios y solo tú ves tu código de llegada.' },
    { q: '¿Qué es «Llegar sin cita (fila de hoy)»?', a: 'Es la fila virtual de la sede. Tomas tu turno desde el celular, ves cuántas personas hay antes y una hora aproximada, y llegas cuando te toque.' },
    { q: '¿Para qué sirve el código de llegada?', a: 'Al llegar muestras tu código de 6 letras y el profesional recibe tu cita o turno sin buscarte en una lista.' },
    { q: '¿Cómo cancelo o cambio una cita?', a: 'En Mis turnos abre la cita y cancélala. Cada sede define con cuánta anticipación se puede; pasado ese plazo, comunícate con la sede.' },
    { q: '¿Quién puede dejar reseñas?', a: 'Solo quien fue atendido, hasta 90 días después de su cita o turno. Por eso todas las reseñas son verificadas.' },
  ],
  profesionales: [
    { q: '¿Puedo trabajar en varios negocios y también por mi cuenta?', a: 'Sí. Un solo perfil con una agenda por cada negocio y otra independiente. El sistema no deja reservar la misma hora dos veces.' },
    { q: '¿Puedo atender a domicilio?', a: 'Sí. Eliges qué horas son a domicilio y cuáles en tu lugar. Tu dirección solo la ven quienes ya reservaron.' },
    { q: '¿Qué incluye el plan gratis?', a: 'Perfil público, agenda independiente, reservas en línea, reseñas verificadas, hasta 5 servicios y 6 fotos de portafolio.' },
    { q: 'Si trabajo en un negocio, ¿tengo que pagar un plan?', a: 'No. Tu trabajo en el negocio lo cubre su plan. Tu plan solo aplica a tu agenda independiente.' },
    { q: '¿Qué es la experiencia laboral verificada?', a: 'Pides a un negocio donde trabajaste que confirme ese periodo. Si lo verifica, aparece en tu perfil y tú decides qué mostrar.' },
  ],
  negocios: [
    { q: '¿Necesito tarjeta de crédito para empezar?', a: 'No. El plan Free no tiene costo. Cuando quieras más sedes o profesionales cambias de plan y pagas por PSE.' },
    { q: '¿Hay contrato de permanencia?', a: 'No. El plan se paga mes a mes. Si no lo renuevas pasas al plan Free sin perder tus datos.' },
    { q: '¿Funciona para varias sedes?', a: 'Sí. Cada sede tiene su agenda, su fila, su enlace con QR y sus reseñas, administradas desde una sola cuenta.' },
    { q: '¿Cómo llegan los clientes a reservar?', a: 'Te encuentran en Explorar o escanean el QR de tu sede; puedes imprimir el afiche y compartir el enlace por redes y WhatsApp.' },
    { q: '¿Qué necesito para usar el sistema?', a: 'Un celular o computador con internet. Funciona en el navegador y en la app Android.' },
    { q: '¿Me ayudan a configurar mi negocio?', a: 'Sí. Escríbenos y te acompañamos a crear tus sedes, servicios, horarios y equipo.' },
  ],
};

/** Enlace de WhatsApp con un mensaje inicial, o null si no hay número. */
export function whatsappLink(number: string, message: string): string | null {
  const digits = number.replace(/\D/g, '');
  return digits.length >= 8 ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
}
