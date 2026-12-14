import { Component } from '@angular/core';
import { NotificationInbox } from './notification-inbox';
import { NotificationPrefs } from './notification-prefs';

/**
 * Avisos para cuentas sin área de cliente (las de negocio): nuevas, leídas y preferencias. Clientes y profesionales
 * los ven en su área de cliente (Notificaciones y Ajustes).
 */
@Component({
  selector: 'app-notifications-page',
  imports: [NotificationInbox, NotificationPrefs],
  template: `
    <h1>Notificaciones</h1>
    <app-notification-inbox />
    <app-notification-prefs />
  `,
})
export class NotificationsPage {}
