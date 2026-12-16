import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

/**
 * Routing por áreas (doc 04/07). Los guards son solo ayuda de UX: la autorización real la decide el backend.
 */
export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/home/home').then((m) => m.Home), title: 'StyleMap' },
  { path: 'ingresar', loadComponent: () => import('./features/auth/login').then((m) => m.Login), title: 'Ingresar · StyleMap' },
  { path: 'activar', loadComponent: () => import('./features/auth/activate').then((m) => m.Activate), title: 'Activar cuenta · StyleMap' },
  {
    path: 'empezar',
    canActivate: [authGuard],
    data: { authPage: 'registro' },
    loadComponent: () => import('./features/onboarding/onboarding').then((m) => m.Onboarding),
    title: 'Cómo quieres usar StyleMap · StyleMap',
  },
  { path: 'registro', loadComponent: () => import('./features/auth/register').then((m) => m.Register), title: 'Crear cuenta · StyleMap' },
  {
    path: 'negocio',
    canActivate: [authGuard],
    loadComponent: () => import('./features/business/business-page').then((m) => m.BusinessPage),
    title: 'Mis negocios · StyleMap',
  },
  {
    path: 'profesional',
    canActivate: [authGuard],
    loadComponent: () => import('./features/professional/professional-page').then((m) => m.ProfessionalPage),
    title: 'Profesional · StyleMap',
  },
  {
    path: 'explorar',
    loadComponent: () => import('./features/booking/branch-directory').then((m) => m.BranchDirectory),
    title: 'Explorar · StyleMap',
  },
  {
    // Instructivo práctico para clientes, profesionales y negocios (en el menú superior para todos).
    path: 'como-usar',
    loadComponent: () => import('./features/guide/guide-page').then((m) => m.GuidePage),
    title: 'Cómo usar StyleMap · StyleMap',
  },
  {
    path: 'sede/:branchId',
    loadComponent: () => import('./features/marketplace/branch-page').then((m) => m.BranchPage),
    title: 'Sede · StyleMap',
  },
  {
    path: 's/:slug',
    loadComponent: () => import('./features/marketplace/short-link-page').then((m) => m.ShortLinkPage),
    title: 'Sede · StyleMap',
  },
  {
    path: 'p/:userId',
    loadComponent: () => import('./features/marketplace/professional-public-page').then((m) => m.ProfessionalPublicPage),
    title: 'Profesional · StyleMap',
  },
  {
    path: 'plataforma',
    canActivate: [authGuard],
    loadComponent: () => import('./features/platform/platform-page').then((m) => m.PlatformPage),
    title: 'Plataforma · StyleMap',
  },
  {
    path: 'notificaciones',
    canActivate: [authGuard],
    loadComponent: () => import('./features/notifications/notifications-page').then((m) => m.NotificationsPage),
    title: 'Notificaciones · StyleMap',
  },
  {
    path: 'reservar/:branchId',
    canActivate: [authGuard],
    loadComponent: () => import('./features/booking/booking-page').then((m) => m.BookingPage),
    title: 'Tomar turno · StyleMap',
  },
  {
    path: 'fila/:branchId',
    canActivate: [authGuard],
    loadComponent: () => import('./features/queue/queue-page').then((m) => m.QueuePage),
    title: 'Llegar sin cita · StyleMap',
  },
  {
    path: 'fila-profesional/:userId',
    canActivate: [authGuard],
    loadComponent: () => import('./features/queue/queue-page').then((m) => m.QueuePage),
    title: 'Fila del profesional · StyleMap',
  },
  {
    path: 'pagar-plan',
    canActivate: [authGuard],
    loadComponent: () => import('./features/billing/plan-checkout').then((m) => m.PlanCheckout),
    title: 'Pagar plan · StyleMap',
  },
  {
    path: 'pagos/banco-simulado/:paymentId',
    canActivate: [authGuard],
    loadComponent: () => import('./features/billing/simulated-bank').then((m) => m.SimulatedBank),
    title: 'Banco (simulación) · StyleMap',
  },
  {
    // Sin guard: Wompi devuelve aquí al pagador (?id=<transacción>); si no hay sesión (p. ej. pagó desde la app) se
    // muestra cómo volver. El estado real lo confirma el backend (webhook o consulta a la pasarela).
    path: 'pagos/resultado/:paymentId',
    loadComponent: () => import('./features/billing/payment-result').then((m) => m.PaymentResult),
    title: 'Resultado del pago · StyleMap',
  },
  {
    path: 'privacidad',
    loadComponent: () => import('./features/legal/legal-page').then((m) => m.LegalPage),
    data: { doc: 'privacidad' },
    title: 'Tratamiento de datos personales · StyleMap',
  },
  {
    path: 'prueba-piloto',
    loadComponent: () => import('./features/legal/legal-page').then((m) => m.LegalPage),
    data: { doc: 'piloto' },
    title: 'Términos de la prueba piloto · StyleMap',
  },
  {
    // Comentarios y reportes de fallas (piloto). Sin sesión muestra los canales de ayuda y el enlace para ingresar.
    path: 'comentarios',
    loadComponent: () => import('./features/feedback/feedback-page').then((m) => m.FeedbackPage),
    title: 'Reportar una falla o sugerencia · StyleMap',
  },
  {
    path: 'terminos',
    loadComponent: () => import('./features/legal/legal-page').then((m) => m.LegalPage),
    data: { doc: 'terminos' },
    title: 'Términos y condiciones · StyleMap',
  },
  {
    path: 'cliente',
    canActivate: [authGuard],
    loadComponent: () => import('./features/client/client-area').then((m) => m.ClientArea),
    title: 'Mi cuenta de cliente · StyleMap',
  },
  ...(
    [
      ['organizacion', 'Organización', 'Marcas, sedes, miembros y reportes consolidados.', 'Fase 9'],
    ] as const
  ).map(([path, title, description, phase]) => ({
    path,
    title: `${title} · StyleMap`,
    loadComponent: () => import('./features/area/area').then((m) => m.Area),
    data: { title, description, phase },
  })),
  { path: '**', redirectTo: '' },
];
