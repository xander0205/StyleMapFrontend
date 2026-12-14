import { Component, inject, input } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

export interface LegalInfo { policyVersion: string; controllerName: string; controllerId: string | null; contactEmail: string }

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
      @if (doc() === 'privacidad') {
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
  readonly doc = input<'privacidad' | 'terminos'>('privacidad');
  private readonly http = inject(HttpClient);
  protected readonly info = rxResource({ stream: () => this.http.get<LegalInfo>('/api/v1/public/legal') });
}
