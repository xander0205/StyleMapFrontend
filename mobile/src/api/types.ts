/** Tipos de los contratos de la API usados por la app (mismos nombres que la web y el OpenAPI del backend). */
export interface Me {
  id: string;
  email: string;
  fullName: string;
  professional?: boolean;
  independent?: boolean;
  roles?: { role: string }[];
}

const BUSINESS_ROLES = ['BUSINESS_OWNER', 'BUSINESS_ADMIN', 'BRANCH_ADMIN', 'BRANCH_RECEPTION'];

/** Cuenta de negocio sin perfil profesional: administra su negocio y no reserva ni toma turnos (igual que la web). */
export function isBusinessAccount(user: Me | null | undefined): boolean {
  return !!user && !user.professional && (user.roles ?? []).some((r) => BUSINESS_ROLES.includes(r.role));
}

/** Clientes, profesionales y visitantes (se les pedirá ingresar) pueden reservar o tomar turno. */
export const canBook = (user: Me | null | undefined) => !isBusinessAccount(user);

export interface Plan {
  code: string;
  name: string;
  description: string | null;
  monthlyPrice: number | null;
  currency: string;
  isDefault: boolean;
  purchasable: boolean;
  audience: 'BUSINESS' | 'PROFESSIONAL';
}

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
}

export interface BranchCard {
  id: string;
  businessName: string;
  name: string;
  addressLine: string;
  city: string;
  rating: number | null;
  reviewCount: number;
  priceFrom: number | null;
  currency: string | null;
  appointmentsEnabled?: boolean;
  queueEnabled?: boolean;
  department?: string | null;
  /** Ruta relativa de la API; ver Avatar. */
  logoUrl?: string | null;
}

/** Ciudad del catálogo (autocompletar). */
export interface City {
  id: string;
  name: string;
  department: string;
  label: string;
  branchCount: number;
}

export interface ProfessionalCard {
  userId: string;
  displayName: string;
  headline: string | null;
  specialties: string[];
  rating: number | null;
  reviewCount: number;
  independent: boolean;
  featured?: boolean;
  photoUrl?: string | null;
  places?: { branchId: string; businessName: string; branchName: string; city: string; logoUrl?: string | null }[];
}

export interface BranchDetail {
  id: string;
  businessName: string;
  name: string;
  addressLine: string;
  city: string;
  appointmentsEnabled: boolean;
  queueEnabled: boolean;
  rating: { average: number | null; count: number };
  department?: string | null;
  logoUrl?: string | null;
  team?: { professionalUserId: string; displayName: string; publicProfile: boolean; photoUrl?: string | null }[];
  /** ACTIVE, TEMPORARILY_CLOSED o CLOSED: cerrada no recibe reservas ni turnos. */
  status?: string;
  reopensOn?: string | null;
  closureReason?: string | null;
  phone?: string | null;
}

/** Fecha "2027-01-10" como "domingo 10 de enero". */
export function longDay(iso: string): string {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
}

export interface PublicService {
  serviceId: string;
  name: string;
  price: number;
  durationMinutes: number;
  currency: string;
  professionals: { professionalUserId: string; displayName: string; price: number; durationMinutes: number }[];
}

export interface CalendarDay {
  date: string;
  slotCount: number;
  firstSlot: string | null;
}

export interface Availability {
  date: string;
  notice: string;
  professionals: { professionalUserId: string; displayName: string; slots: string[] }[];
}

export type ServiceMode = 'AT_HOME' | 'AT_PLACE';

export interface AgendaOption {
  type: 'INDEPENDENT' | 'BUSINESS_BRANCH';
  branchId: string | null;
  businessName: string | null;
  name: string;
  city: string | null;
  appointments: boolean;
  queue: boolean;
  serviceModes: ServiceMode[];
  homeServiceArea: string | null;
}

export interface PublicProfessional {
  userId: string;
  displayName: string;
  headline: string | null;
  bio: string | null;
  specialties: { code: string; name: string }[];
  photoUrl?: string | null;
}

export interface IndependentService {
  id: string;
  name: string;
  durationMinutes: number;
  price: number;
  currency: string;
}

export interface Appointment {
  id: string;
  status: string;
  contextType: 'BUSINESS_BRANCH' | 'INDEPENDENT';
  contextName: string;
  branchId: string | null;
  startsAt: string;
  endsAt: string;
  totalPrice: number;
  currency: string;
  cancellableUntil: string;
  serviceMode?: ServiceMode | null;
  serviceAddress?: string | null;
  placeAddress?: string | null;
  customerName: string;
  customerEmail?: string | null;
  notes?: string | null;
  checkInMethod?: 'CODE' | 'MANUAL' | null;
  items: { id: string; serviceName: string; professionalName: string; startsAt: string }[];
  /** Código de llegada: solo lo recibe el cliente; lo entrega al llegar (ADR-0022). */
  checkInCode?: string | null;
}

export interface CheckInResult {
  kind: 'QUEUE_TICKET' | 'APPOINTMENT';
  ticket: QueueTicket | null;
  appointment: Appointment | null;
}

export interface ServiceMetrics {
  from: string;
  to: string;
  summary: {
    attended: number; noShows: number; cancelled: number; noShowPercent: number | null; withCodePercent: number | null;
    avgQueueWaitMinutes: number | null; avgAppointmentDelayMinutes: number | null; avgServiceMinutes: number | null;
    avgPlannedMinutes: number | null; queueAttended: number; appointmentsAttended: number;
  };
  byService: { name: string; attended: number; avgServiceMinutes: number | null; plannedMinutes: number | null }[];
  notice: string;
}

export interface QueueTicket {
  lineName?: string | null;
  joinedAt?: string;
  checkInMethod?: 'CODE' | 'MANUAL' | null;
  checkInCode?: string | null;
  id: string;
  number: number;
  status: string;
  branchId: string | null;
  branchName: string;
  services: { serviceId: string; name: string; minutes: number }[];
  position: number | null;
  etaFrom: string | null;
  etaTo: string | null;
  professionalUserId: string | null;
  professionalName: string | null;
  customerName: string | null;
  notice: string;
  independentProfessionalUserId?: string | null;
  placeAddress?: string | null;
}

export interface PublicQueue {
  branchId: string | null;
  branchName: string;
  accepting: boolean;
  status: string;
  waiting: number;
  notice: string;
  /** Semáforo de hoy: LOW verde, MEDIUM amarillo, FULL rojo (ya no cabe nadie), CLOSED sin recibir turnos. */
  load?: QueueLoadLevel;
  loadMessage?: string;
  services?: { serviceId: string; name: string; minutes: number; available: boolean }[];
  /** Filas por grupo de servicios de la sede (igual que la web). */
  lines?: QueueLineStatus[];
}

export interface QueueLineStatus {
  lineId: string | null;
  name: string;
  serviceNames: string[];
  load: QueueLoadLevel;
  waiting: number;
  avgWaitMinutes: number | null;
}

export type QueueLoadLevel = 'LOW' | 'MEDIUM' | 'FULL' | 'CLOSED';

export interface QueueLoad {
  branchId: string;
  load: QueueLoadLevel;
  loadMessage: string;
  waiting: number;
}

export interface QueueBoard {
  settings: { status: string };
  tickets: QueueTicket[];
}

export const CATEGORY_LABEL: Record<string, string> = {
  BOOKING: 'Turnos (confirmación, cambios, cancelación)',
  REMINDER: 'Recordatorios de turnos',
  QUEUE: 'Fila sin cita (te llaman, se acerca tu turno)',
  REVIEW: 'Reseñas',
  BILLING: 'Pagos y plan',
  WORK: 'Experiencia laboral (solicitudes y reseñas de negocios)',
  ACCOUNT: 'Seguridad de la cuenta',
};

export interface NotificationPreference { category: string; channel: 'IN_APP' | 'EMAIL' | 'PUSH'; enabled: boolean; locked: boolean; available: boolean }

/** Elementos de una página (de a 5, igual que la web). */
export const PAGE_SIZE = 5;
export function pageOf<T>(list: T[], page: number, size = PAGE_SIZE): T[] {
  return list.slice(page * size, page * size + size);
}

export interface InboxItem {
  id: string;
  link: string | null;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface AgendaEntry {
  contextId?: string;
  contextType?: 'BUSINESS_BRANCH' | 'INDEPENDENT';
  contextName: string;
  reason?: string | null;
  kind: string;
  startsAt: string;
  endsAt: string;
  /** Cita o turno de fila: abre el detalle del cliente. */
  sourceId?: string | null;
}

export const STATUS_LABEL: Record<string, string> = {
  HELD: 'Retenida', CONFIRMED: 'Confirmada', CHECKED_IN: 'Llegó', IN_PROGRESS: 'En atención', COMPLETED: 'Atendida',
  CANCELLED_BY_CUSTOMER: 'Cancelada por ti', CANCELLED_BY_BUSINESS: 'Cancelada por el negocio',
  CANCELLED_BY_PROFESSIONAL: 'Cancelada por el profesional', NO_SHOW: 'No asistió', EXPIRED: 'Vencida', RESCHEDULED: 'Reprogramada',
  WAITING: 'En espera', CALLED: 'Llamado', IN_SERVICE: 'En atención',
};

export const KIND_LABEL: Record<string, string> = {
  WORK_SHIFT: 'Jornada', AVAILABILITY_RULE: 'Disponible', AVAILABILITY_EXTRA: 'Disponible (extra)', BLOCK: 'Bloqueo',
  TIME_OFF: 'Ausencia', CLOSURE: 'Cierre', APPOINTMENT: 'Cita', QUEUE_TICKET: 'Turno de fila',
};

export const MODE_LABEL: Record<ServiceMode, string> = { AT_HOME: 'A domicilio', AT_PLACE: 'En su lugar' };

/** "HH:mm" tal como lo envía el backend (ya con el offset de la zona del contexto). */
export const hm = (iso: string) => iso.substring(11, 16);
export const day = (iso: string) => iso.substring(0, 10);

export function money(v: number | null | undefined, currency: string | null | undefined): string {
  if (v === null || v === undefined) return '';
  return `$${Math.round(v).toLocaleString('es-CO')} ${currency ?? 'COP'}`;
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().substring(0, 10);
}

export function today(): string {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().substring(0, 10);
}

/** "Cartagena, Bolívar"; sin repetir cuando el departamento ya nombra la ciudad ("Bogota" + "Bogotá, D.C." → "Bogotá, D.C."). */
export function cityLine(city: string, department?: string | null): string {
  if (!department) return city;
  const key = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  return key(department).startsWith(key(city)) ? department : `${city}, ${department}`;
}

/** Un profesional elige como máximo 5 especialidades del catálogo (ADR-0023; el servidor también lo valida). */
export const MAX_SPECIALTIES = 5;
export interface Specialty { code: string; name: string; description?: string | null }
export const HEADLINE_HINT = 'Una frase corta que diga a qué te dedicas y en qué te destacas.';

/** Banco de la lista PSE (de la pasarela configurada: simulada o Wompi). */
export interface PseBank { code: string; name: string }

/** Pasarela configurada en el backend (GET /public/payments/info). */
export interface PaymentsInfo {
  provider: string; sandbox: boolean; simulatedBank: boolean; termsRequired: boolean;
  termsUrl: string | null; personalDataUrl: string | null; phoneRequired: boolean;
}

export interface PaymentView {
  id: string; purpose: string; description: string; amount: number; currency: string; status: string;
  failureReason: string | null; method: string | null; pseBankName: string | null; redirectUrl: string | null;
}

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: 'En proceso en el banco', APPROVED: 'Aprobado', DECLINED: 'Rechazado', EXPIRED: 'Vencido sin completar',
};
