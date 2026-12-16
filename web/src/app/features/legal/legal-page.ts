import { Component, inject, input } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { LegalInfo, longDate } from '../../core/legal/legal';
import { SUPPORT_WHATSAPP } from '../../shared/support';

/**
 * Política de tratamiento de datos (Ley 1581 de 2012 y Decreto 1377 de 2013) y Términos y condiciones.
 * BORRADOR pendiente de revisión legal: el texto definitivo lo debe validar un abogado antes de salir a producción.
 * La versión vigente, el responsable y el canal de contacto vienen del backend (GET /api/v1/public/legal).
 */
@Component({
  selector: 'app-legal-page',
  imports: [RouterLink],
  template: `
    <article class="legal">
      <p class="draft" role="note"><strong>Borrador pendiente de revisión legal.</strong> Este texto es una versión preliminar para
        el ambiente de pruebas y puede cambiar.</p>
      @let i = info.value();
      @if (doc() === 'piloto') {
        <h1>Términos de la prueba piloto</h1>
        <p class="meta">Versión {{ i?.pilot?.termsVersion ?? '…' }}</p>
        <p>Estos términos aplican durante la prueba piloto de StyleMap y se suman a los
          <a routerLink="/terminos">Términos y condiciones</a> y a la
          <a routerLink="/privacidad">Política de tratamiento de datos personales</a>. Para usar la plataforma durante el piloto
          debes aceptarlos de forma expresa; puedes leerlos con calma antes de hacerlo.</p>
        <h2>1. Quién ofrece el piloto</h2>
        <p>{{ i?.controllerName ?? 'StyleMap' }}@if (i?.controllerId) {, NIT {{ i!.controllerId }}}, opera StyleMap durante esta
          prueba. Contacto: <a [href]="'mailto:' + (i?.contactEmail ?? '')">{{ i?.contactEmail ?? '…' }}</a>.</p>
        <h2>2. Qué es la prueba piloto y cuánto dura</h2>
        <p>Es una etapa de prueba para validar la plataforma con clientes, profesionales y negocios reales. Va del
          {{ date(i?.pilot?.startDate) }} al {{ date(i?.pilot?.endDate) }} ({{ i?.pilot?.days ?? 60 }} días). Podemos extenderla o
          terminarla antes; en ambos casos te avisaremos por la plataforma o por correo con anticipación razonable.</p>
        <h2>3. Es gratuita</h2>
        <p>Durante el piloto no te cobramos por usar StyleMap. Los pagos de planes que veas funcionan en <strong>modo de prueba</strong>:
          no mueven dinero real y no debes ingresar datos de pago reales. Si al terminar el piloto la plataforma pasa a tener
          planes pagos, te informaremos los precios antes y solo pagarás si decides contratarlos.</p>
        <h2>4. Puede tener fallas, pausas y cambios</h2>
        <ul>
          <li>Es una versión en prueba: puede presentar errores, lentitud o interrupciones, y algunas funciones pueden cambiar,
            agregarse o retirarse.</li>
          <li>Podemos hacer mantenimientos sin aviso previo cuando sea necesario para corregir fallas.</li>
          <li>Las horas de espera y disponibilidad que muestra la plataforma son estimaciones, no garantías.</li>
          <li>Te recomendamos, en especial si tienes un negocio, conservar tu propio respaldo de las citas importantes
            (por ejemplo, tu agenda habitual) mientras dure el piloto.</li>
        </ul>
        <h2>5. Tu información durante el piloto</h2>
        <p>Hacemos copias de respaldo diarias, pero en una versión de prueba la información puede perderse o tener que
          reiniciarse. Al terminar el piloto podremos conservar tu cuenta y tus datos para seguir usando StyleMap o, si no
          continúa, eliminarlos; te avisaremos antes. Tus datos personales se tratan siempre según la
          <a routerLink="/privacidad">Política de tratamiento de datos personales</a> y puedes ejercer tus derechos en cualquier momento.</p>
        <h2>6. Servicios de belleza</h2>
        <p>StyleMap solo conecta a clientes con negocios y profesionales. La prestación, la calidad, el precio y la atención de
          cada servicio son responsabilidad del negocio o profesional que lo ofrece.</p>
        <h2>7. Comparte tu experiencia y reporta fallas</h2>
        <p>Cualquier persona que use StyleMap (clientes, profesionales y negocios) puede compartir su experiencia, dar
          sugerencias o reportar fallas por los canales oficiales:</p>
        <ul>
          <li>La opción <a routerLink="/comentarios">«Reportar una falla o sugerencia»</a> en la web y en la app, donde además ves el
            estado de lo que enviaste (recibido, en revisión, corregido).</li>
          <li>El correo <a [href]="'mailto:' + (i?.contactEmail ?? '')">{{ i?.contactEmail ?? '…' }}</a>@if (whatsapp) { y el
            <a [href]="'https://wa.me/' + whatsapp" target="_blank" rel="noopener">WhatsApp de ayuda</a>}.</li>
        </ul>
        <p>Revisamos cada reporte para corregir lo que haga falta. Si nos envías una idea o sugerencia, podemos usarla para mejorar
          la plataforma sin que eso genere pagos o derechos a tu favor. No incluyas en tus reportes datos sensibles ni datos de
          otras personas.</p>
        <h2>8. Responsabilidad</h2>
        <p>Por tratarse de una prueba gratuita, y en la medida en que la ley lo permite, {{ i?.controllerName ?? 'StyleMap' }} no
          responde por daños indirectos, lucro cesante o pérdidas de oportunidad que resulten de fallas, interrupciones o pérdida de
          información propias de una versión de prueba. Nada de lo anterior limita los derechos que la ley colombiana te reconoce y
          que no se pueden renunciar, en particular los del Estatuto del Consumidor (Ley 1480 de 2011) y los de protección de datos
          personales (Ley 1581 de 2012), ni la responsabilidad que corresponda por dolo o culpa grave.</p>
        <h2>9. Uso correcto y terminación</h2>
        <p>Puedes dejar de usar StyleMap y pedir que cerremos tu cuenta cuando quieras. Podemos suspender cuentas que usen la
          plataforma de forma fraudulenta, ofensiva o contraria a la ley o a estos términos.</p>
        <h2>10. Aceptación y cambios</h2>
        <p>Aceptas estos términos al marcar la casilla al crear tu cuenta o al ingresar. Guardamos como prueba la versión aceptada,
          la fecha, el canal (web o app) y la dirección IP. Si los cambiamos, te pediremos aceptarlos de nuevo antes de seguir.</p>
        <h2>11. Quejas y ley aplicable</h2>
        <p>Estos términos se rigen por la ley colombiana. Si tienes una queja, escríbenos primero a
          <a [href]="'mailto:' + (i?.contactEmail ?? '')">{{ i?.contactEmail ?? '…' }}</a> y te responderemos dentro de los plazos
          legales. También puedes acudir a la Superintendencia de Industria y Comercio.</p>
      } @else if (doc() === 'privacidad') {
        <h1>Política de tratamiento de datos personales</h1>
        <p class="meta">Versión {{ i?.policyVersion ?? '…' }}</p>
        <h2>1. Responsable del tratamiento</h2>
        <p>{{ i?.controllerName ?? 'StyleMap' }}@if (i?.controllerId) {, identificado con {{ i!.controllerId }}}, es responsable
          del tratamiento de los datos personales que recoge la plataforma StyleMap (web y aplicación móvil).
          Canal de atención para consultas y reclamos: <a [href]="'mailto:' + (i?.contactEmail ?? '')">{{ i?.contactEmail ?? '…' }}</a>.</p>
        <h2>2. Datos que tratamos</h2>
        <ul>
          <li>Datos de cuenta: nombre, correo electrónico, contraseña (guardada cifrada) y, si los das, celular, dirección y foto.</li>
          <li>Datos de uso del servicio: citas, turnos de fila, servicios, reseñas, favoritos y avisos.</li>
          <li>Datos de profesionales y negocios: perfil público, especialidades, horarios, sedes e historial laboral verificado.</li>
          <li>Datos técnicos: dirección IP, tipo de dispositivo y registros de seguridad.</li>
          <li>Pagos de planes: banco elegido y estado del pago. El número de documento se envía a la pasarela de pagos y StyleMap no lo guarda.</li>
        </ul>
        <h2>3. Finalidades</h2>
        <ul>
          <li>Crear y administrar tu cuenta y su seguridad.</li>
          <li>Agendar, reprogramar y cancelar citas con negocios y profesionales.</li>
          <li>Gestionar las filas del día (turnos sin cita) y estimar tiempos de espera.</li>
          <li>Publicar y moderar reseñas de servicios atendidos.</li>
          <li>Enviarte avisos y recordatorios por la aplicación, correo electrónico y notificaciones push, según tus preferencias.</li>
          <li>Cobrar la suscripción de los planes de negocios y profesionales.</li>
          <li>Atender consultas, reclamos y requerimientos de autoridades.</li>
        </ul>
        <p>Los negocios y profesionales con los que reservas ven solo los datos necesarios para atenderte (nombre, servicio, hora y,
          para servicios a domicilio, la dirección que indiques).</p>
        <h2>4. Derechos del titular</h2>
        <p>Como titular puedes, en cualquier momento y de forma gratuita:</p>
        <ul>
          <li>Conocer los datos que tenemos sobre ti.</li>
          <li>Actualizar y rectificar datos inexactos o incompletos.</li>
          <li>Solicitar prueba de la autorización que diste.</li>
          <li>Ser informado sobre el uso que se ha dado a tus datos.</li>
          <li>Revocar la autorización y solicitar la supresión de tus datos cuando no exista un deber legal o contractual de conservarlos.</li>
          <li>Presentar quejas ante la Superintendencia de Industria y Comercio (SIC) después de agotar el trámite con nosotros.</li>
        </ul>
        <h2>5. Cómo ejercer tus derechos</h2>
        <p>Escribe a <a [href]="'mailto:' + (i?.contactEmail ?? '')">{{ i?.contactEmail ?? '…' }}</a> desde el correo de tu cuenta,
          indicando tu solicitud. Las consultas se responden en máximo 10 días hábiles y los reclamos en máximo 15 días hábiles, según la ley.</p>
        <h2>6. Proveedores tecnológicos y transferencia internacional</h2>
        <p>Para operar usamos proveedores tecnológicos que actúan como encargados del tratamiento: alojamiento en la nube, envío de
          correos, notificaciones push de la aplicación y la pasarela de pagos. Algunos de ellos pueden almacenar o procesar datos fuera de
          Colombia. Les exigimos medidas de seguridad y confidencialidad y que usen los datos solo para prestarnos el servicio.</p>
        <h2>7. Seguridad y conservación</h2>
        <p>Aplicamos medidas técnicas y administrativas para proteger los datos (conexiones cifradas, contraseñas cifradas, control de
          acceso y registros de auditoría). Las reservas e historiales no se borran para conservar la trazabilidad; se conservan mientras
          la cuenta esté activa y por el tiempo que exijan las normas aplicables.</p>
        <h2>8. Autorización</h2>
        <p>Al crear tu cuenta marcas la casilla de autorización. Guardamos como prueba la versión de esta política, la fecha, el canal
          (web o app) y la dirección IP desde donde aceptaste.</p>
        <h2>9. Cambios</h2>
        <p>Si cambiamos esta política te avisaremos y, cuando el cambio lo requiera, te pediremos una nueva autorización.</p>
      } @else {
        <h1>Términos y condiciones de uso</h1>
        <p class="meta">Versión {{ i?.policyVersion ?? '…' }}</p>
        <h2>1. Qué es StyleMap</h2>
        <p>StyleMap es una plataforma que conecta a clientes con barberías, salones de belleza y profesionales independientes para
          reservar citas y tomar turnos en la fila del día. StyleMap no presta los servicios de belleza: los presta cada negocio o profesional.</p>
        <h2>2. Cuentas</h2>
        <p>Para reservar o tomar turno necesitas una cuenta. Debes dar datos verdaderos y cuidar tu contraseña. Puedes usar la misma cuenta
          como cliente, profesional o administrador de un negocio.</p>
        <h2>3. Reservas y filas</h2>
        <p>Cada negocio o profesional define sus horarios, servicios, precios y políticas de cancelación. Si no puedes asistir, cancela
          con anticipación. Las inasistencias repetidas pueden limitar nuevas reservas en ese negocio.</p>
        <h2>4. Pagos</h2>
        <p>StyleMap solo cobra la suscripción de los planes de negocios y profesionales, por PSE a través de una pasarela de pagos.
          Los servicios se pagan directamente al negocio o profesional. En el ambiente de pruebas los pagos son de prueba y no mueven dinero real.</p>
        <h2>5. Reseñas</h2>
        <p>Solo puedes reseñar servicios atendidos. No se permiten contenidos ofensivos, falsos o con datos de terceros; la plataforma puede
          ocultar reseñas que incumplan estas reglas.</p>
        <h2>6. Responsabilidad</h2>
        <p>StyleMap hace su mejor esfuerzo para que el servicio esté disponible, pero puede tener interrupciones. La calidad, el precio y
          la prestación de cada servicio son responsabilidad del negocio o profesional que lo ofrece.</p>
        <p>Durante la prueba piloto aplican además los <a routerLink="/prueba-piloto">Términos de la prueba piloto</a>.</p>
        <h2>7. Datos personales</h2>
        <p>El tratamiento de tus datos se rige por la <a routerLink="/privacidad">Política de tratamiento de datos personales</a>.</p>
        <h2>8. Contacto</h2>
        <p>Escríbenos a <a [href]="'mailto:' + (i?.contactEmail ?? '')">{{ i?.contactEmail ?? '…' }}</a>.</p>
      }
    </article>
  `,
  styles: `
    .legal { max-width: 46rem; margin: 1rem auto 2rem; line-height: 1.55; }
    .draft { background: var(--sm-gold-soft); color: #6b4b00; border-radius: .75rem; padding: .7rem .9rem; }
    .meta { color: var(--sm-muted); margin-top: -.4rem; }
    h2 { font-size: 1.1rem; margin-top: 1.4rem; }
  `,
})
export class LegalPage {
  readonly doc = input<'privacidad' | 'terminos' | 'piloto'>('privacidad');
  protected readonly whatsapp = SUPPORT_WHATSAPP;
  protected readonly date = longDate;
  private readonly http = inject(HttpClient);
  protected readonly info = rxResource({ stream: () => this.http.get<LegalInfo>('/api/v1/public/legal') });
}
