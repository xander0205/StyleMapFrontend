/**
 * Tipos del contrato OpenAPI del backend (`/v3/api-docs`).
 * Fase 1: escritos a mano para el único endpoint público. Desde Fase 2 se generan desde el OpenAPI
 * (ver docs/architecture/api-client.md) y este archivo se reemplaza.
 */
export interface SystemInfo {
  name: string;
  version: string;
  serverTimeUtc: string;
  defaultTimezone: string;
  defaultCurrency: string;
  defaultLocale: string;
}

/** Error estable del backend (RFC 9457 + code + traceId). */
export interface ApiProblem {
  status: number;
  title?: string;
  detail?: string;
  code: string;
  traceId?: string;
  errors?: { field: string; message: string }[];
}

// ---- Fase 2: tipos alineados con /v3/api-docs (schemas *View / *Request del backend) ----

export interface TokenResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  refreshToken?: string | null;
}

export interface RoleAssignment {
  role: string;
  scopeType: 'PLATFORM' | 'ORGANIZATION' | 'BUSINESS' | 'BRANCH';
  tenantId: string | null;
  scopeId: string | null;
}

export interface Me {
  id: string;
  email: string;
  fullName: string;
  locale: string;
  timezone: string;
  roles: RoleAssignment[];
  /** Solo para armar el menú; la autorización real la decide el backend. */
  professional?: boolean;
  independent?: boolean;
}

export interface BusinessView {
  id: string;
  brandId: string | null;
  name: string;
  legalName: string | null;
  taxId: string | null;
  status: string;
  /** Ruta relativa de la API (/api/v1/public/media/...); null si el negocio no ha subido logo. */
  logoUrl?: string | null;
}

export interface BranchView {
  id: string;
  businessId: string;
  name: string;
  addressLine: string;
  city: string;
  cityId?: string | null;
  department?: string | null;
  countryCode: string;
  timezone: string;
  appointmentsEnabled: boolean;
  queueEnabled: boolean;
  onlineBookingEnabled: boolean;
  status: string;
  operatingContextId: string;
  version: number;
  /** Enlace corto publico: https://<dominio>/s/<slug> (el de los QR). */
  slug: string;
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  /** Solo si status = TEMPORARILY_CLOSED (opcional). */
  reopensOn?: string | null;
  closureReason?: string | null;
  closedAt?: string | null;
}

/** Estados de una sede: abierta, cerrada temporalmente o cerrada definitivamente (solo Plataforma la reabre). */
export type BranchStatus = 'ACTIVE' | 'TEMPORARILY_CLOSED' | 'CLOSED';

export const BRANCH_STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Abierta', TEMPORARILY_CLOSED: 'Cerrada temporalmente', CLOSED: 'Cerrada definitivamente',
};

/** Lo que se edita de una sede (lo que no se envía no cambia). */
export interface BranchChanges {
  name?: string; addressLine?: string; city?: string; cityId?: string; phone?: string;
  latitude?: number | null; longitude?: number | null; clearLocation?: boolean;
  appointmentsEnabled?: boolean; queueEnabled?: boolean; onlineBookingEnabled?: boolean; slug?: string;
}

export interface ClosureImpact { futureAppointments: number; activeTickets: number; customers: number; }

export interface ClosedBranch { id: string; businessName: string; name: string; city: string; closedAt: string | null; }

/** Respuesta de /api/v1/public/branch-links/{slug}. */
export interface BranchLink { branchId: string; slug: string; }

/** Respuesta de /api/v1/public/app-links. */
export interface AppLinks { androidAppUrl: string | null; }

export interface NewBranchRequest {
  name: string;
  addressLine: string;
  /** Texto libre (compatibilidad); si llega cityId, el backend toma el nombre del catálogo. */
  city?: string;
  cityId?: string | null;
  timezone?: string;
  appointmentsEnabled?: boolean;
  queueEnabled?: boolean;
}

export interface ContextView {
  id: string;
  type: 'BUSINESS_BRANCH' | 'INDEPENDENT';
  displayName: string;
  timezone: string;
  branchId: string | null;
  businessId: string | null;
  status: string;
}

/** Mensaje seguro para mostrar a partir de un error HTTP del backend. */
export function problemMessage(err: unknown, fallback = 'Ocurrió un error. Intenta de nuevo.'): string {
  const e = err as { status?: number; error?: Partial<ApiProblem> & { errors?: { field: string; message: string }[] } };
  if (e?.status === 0) return 'No hay conexión con el servidor.';
  if (e?.error?.errors?.length) return e.error.errors.map((x) => `${x.field}: ${x.message}`).join(' · ');
  return e?.error?.detail ?? fallback;
}

// ---- Fase 3: profesionales y catálogo ----

export interface Specialty {
  code: string;
  name: string;
  /** Qué incluye, para elegir bien (catálogo curado, ADR-0023). */
  description?: string | null;
}

/** Un profesional elige como máximo 5 especialidades del catálogo (se valida también en el servidor). */
export const MAX_SPECIALTIES = 5;

export const HEADLINE_LABEL = 'Título profesional';
export const HEADLINE_HINT = 'Una frase corta que diga a qué te dedicas y en qué te destacas. Ej. "Barbero especialista en degradados y barba".';

export interface ProfessionalProfile {
  userId: string;
  displayName: string;
  headline: string | null;
  bio: string | null;
  publicProfileEnabled: boolean;
  specialties: Specialty[];
  portfolio: { id: string; title: string; description: string | null; imageUrl: string }[];
  /** Presente si el perfil lo gestiona un negocio (cuenta con correo corporativo). */
  managedBy?: { businessId: string; businessName: string } | null;
  photoUrl?: string | null;
}

export interface MyEngagement {
  engagementId: string;
  businessId: string;
  businessName: string;
  status: 'INVITED' | 'ACTIVE' | 'DECLINED' | 'ENDED';
  branchNames: string[];
}

export interface BusinessProfessional {
  engagementId: string;
  professionalUserId: string;
  displayName: string;
  status: 'INVITED' | 'ACTIVE';
  specialties: Specialty[];
  branchIds: string[];
  managedByThisBusiness?: boolean;
}

export interface ManagedProfessional {
  userId: string;
  email: string;
  displayName: string;
  headline: string | null;
  bio: string | null;
  publicProfileEnabled: boolean;
  specialties: Specialty[];
  portfolio: { id: string; title: string; description: string | null; imageUrl: string }[];
  activated: boolean;
  engagementStatus: string | null;
  photoUrl?: string | null;
}

export interface CategoryView {
  id: string;
  name: string;
  sortOrder: number;
}

/** Los importes llegan como número JSON desde NUMERIC(12,2); se muestran con CurrencyPipe en COP. */
export interface ServiceView {
  id: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  durationMinutes: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  basePrice: number;
  currency: string;
  active: boolean;
  version: number;
}

export interface BranchOffering {
  serviceId: string;
  name: string;
  offered: boolean;
  serviceActive: boolean;
  priceOverride: number | null;
  durationOverride: number | null;
  effectivePrice: number;
  effectiveDurationMinutes: number;
  currency: string;
}

/** Servicio del negocio y si lo realiza un profesional (precio/duración propios opcionales). */
export interface ProfessionalServiceSetting {
  serviceId: string;
  name: string;
  enabled: boolean;
  basePrice: number;
  baseDurationMinutes: number;
  priceOverride: number | null;
  durationOverride: number | null;
  currency: string;
}

// ---- Fase 4: agenda contextual ----

export type ScheduleKind = 'WORK_SHIFT' | 'AVAILABILITY_RULE' | 'AVAILABILITY_EXTRA' | 'BLOCK' | 'TIME_OFF' | 'CLOSURE';

/** Segmento de URL de cada tipo (POST/DELETE). */
export const SCHEDULE_PATH: Record<ScheduleKind, string> = {
  WORK_SHIFT: 'work-shifts',
  AVAILABILITY_RULE: 'availability-rules',
  AVAILABILITY_EXTRA: 'availability-extras',
  BLOCK: 'schedule-blocks',
  TIME_OFF: 'time-off',
  CLOSURE: 'closures',
};

export const SCHEDULE_LABEL: Record<ScheduleKind, string> = {
  WORK_SHIFT: 'Jornada',
  AVAILABILITY_RULE: 'Disponibilidad publicada',
  AVAILABILITY_EXTRA: 'Disponibilidad puntual',
  BLOCK: 'Bloqueo',
  TIME_OFF: 'Ausencia',
  CLOSURE: 'Cierre de sede',
};

export const WEEKDAYS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export interface ScheduleItem {
  id: string;
  kind: ScheduleKind;
  professionalUserId: string | null;
  professionalName: string | null;
  weekday: number | null;
  startTime: string | null;
  endTime: string | null;
  validFrom: string | null;
  validTo: string | null;
  /** ISO 8601 con el offset de la zona del contexto, p. ej. 2026-12-14T08:00:00-05:00. */
  startsAt: string | null;
  endsAt: string | null;
  reason: string | null;
  /** Solo en la disponibilidad del espacio independiente: a domicilio, en su lugar o ambas (null). */
  serviceMode?: ServiceMode | null;
}

export type ServiceMode = 'AT_HOME' | 'AT_PLACE';

export const SERVICE_MODE_LABEL: Record<ServiceMode, string> = {
  AT_HOME: 'A domicilio',
  AT_PLACE: 'En su lugar',
};

/** Una agenda donde se puede reservar o tomar turno con el profesional. */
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

export interface ProfessionalAgendas {
  professionalUserId: string;
  displayName: string;
  agendas: AgendaOption[];
}

export interface IndependentPlace {
  placeAddress: string | null;
  placeReference: string | null;
  homeServiceArea: string | null;
}

export interface ScheduleView {
  contextId: string;
  contextType: 'BUSINESS_BRANCH' | 'INDEPENDENT';
  contextName: string;
  timezone: string;
  from: string;
  to: string;
  items: ScheduleItem[];
}

export interface ScheduleItemRequest {
  professionalUserId?: string | null;
  weekday?: number;
  startTime?: string;
  endTime?: string;
  startsAt?: string;
  endsAt?: string;
  reason?: string | null;
  serviceMode?: ServiceMode | null;
}

export interface AgendaEntry {
  contextId: string;
  contextType: 'BUSINESS_BRANCH' | 'INDEPENDENT';
  contextName: string;
  /** Además de los tipos de agenda, el tiempo ya tomado: citas y turnos de fila. */
  kind: ScheduleKind | 'APPOINTMENT' | 'QUEUE_TICKET';
  startsAt: string;
  endsAt: string;
  reason: string | null;
  /** Cita o turno de fila (solo en APPOINTMENT y QUEUE_TICKET): abre el detalle del cliente. */
  sourceId?: string | null;
}

/** Calendario de UNA sede para el negocio: por profesional activo en ella. Cierres: sin profesional. */
export interface BranchAgendaView {
  branchId: string;
  branchName: string;
  from: string;
  to: string;
  professionals: { userId: string; name: string }[];
  entries: {
    professionalUserId: string | null;
    professionalName: string | null;
    kind: AgendaEntry['kind'];
    startsAt: string;
    endsAt: string;
    reason: string | null;
    sourceId: string | null;
  }[];
  notice: string;
}

export interface AgendaView {
  from: string;
  to: string;
  entries: AgendaEntry[];
  warnings: { firstContext: string; secondContext: string; startsAt: string; endsAt: string }[];
  notice: string;
}

/** Hora local "HH:mm" tal como la envía el backend (ya trae el offset de la zona del contexto). */
export function localHm(iso: string): string {
  return iso.substring(11, 16);
}

export function localDate(iso: string): string {
  return iso.substring(0, 10);
}

/** Lunes de la semana de una fecha, como YYYY-MM-DD (fecha civil, sin zona). */
export function mondayOf(d: Date): string {
  const copy = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const shift = (copy.getUTCDay() + 6) % 7;
  copy.setUTCDate(copy.getUTCDate() - shift);
  return copy.toISOString().substring(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().substring(0, 10);
}

// ---- Fase 5: reservas ----

export interface PublicBranch {
  id: string;
  businessName: string;
  name: string;
  addressLine: string;
  city: string;
  appointmentsEnabled: boolean;
  queueEnabled: boolean;
}

export interface PublicService {
  serviceId: string;
  category: string | null;
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number;
  currency: string;
  professionals: { professionalUserId: string; displayName: string; price: number; durationMinutes: number }[];
}

export interface Availability {
  date: string;
  timezone: string;
  notice: string;
  professionals: { professionalUserId: string; displayName: string; durationMinutes: number; slots: string[] }[];
}

export type AppointmentStatus =
  | 'HELD' | 'CONFIRMED' | 'CHECKED_IN' | 'IN_PROGRESS' | 'COMPLETED'
  | 'CANCELLED_BY_CUSTOMER' | 'CANCELLED_BY_BUSINESS' | 'CANCELLED_BY_PROFESSIONAL'
  | 'NO_SHOW' | 'EXPIRED' | 'RESCHEDULED';

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  HELD: 'Retenida',
  CONFIRMED: 'Confirmada',
  CHECKED_IN: 'Llegó',
  IN_PROGRESS: 'En atención',
  COMPLETED: 'Completada',
  CANCELLED_BY_CUSTOMER: 'Cancelada por el cliente',
  CANCELLED_BY_BUSINESS: 'Cancelada por la sede',
  CANCELLED_BY_PROFESSIONAL: 'Cancelada por el profesional',
  NO_SHOW: 'No asistió',
  EXPIRED: 'Vencida',
  RESCHEDULED: 'Reprogramada',
};

export interface AppointmentItem {
  id: string;
  sequence: number;
  serviceId: string;
  serviceName: string;
  professionalUserId: string;
  professionalName: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  price: number;
  currency: string;
  assignmentMode: 'CUSTOMER_CHOICE' | 'AUTOMATIC' | 'STAFF';
  assignmentReason: string | null;
}

export interface Appointment {
  id: string;
  status: AppointmentStatus;
  contextId: string;
  contextType: 'BUSINESS_BRANCH' | 'INDEPENDENT';
  contextName: string;
  branchId: string | null;
  timezone: string;
  startsAt: string;
  endsAt: string;
  totalPrice: number;
  currency: string;
  holdExpiresAt: string | null;
  cancellableUntil: string;
  notes: string | null;
  rescheduledFromId: string | null;
  /** Espacio independiente: a domicilio (con la dirección del cliente) o en el lugar del profesional. */
  serviceMode?: ServiceMode | null;
  serviceAddress?: string | null;
  /** Dirección del lugar del profesional: solo llega a quien tiene la cita. */
  placeAddress?: string | null;
  customerName: string;
  customerEmail: string | null;
  items: AppointmentItem[];
  /** Código de llegada: solo lo recibe el cliente; lo entrega al llegar (ADR-0022). */
  checkInCode?: string | null;
  /** Cómo se aceptó el servicio: con el código del cliente o sin él. */
  checkInMethod?: CheckInMethod | null;
}

export type CheckInMethod = 'CODE' | 'MANUAL';

export interface CheckInResult {
  kind: 'QUEUE_TICKET' | 'APPOINTMENT';
  ticket: QueueTicket | null;
  appointment: Appointment | null;
}

export interface ServiceMetrics {
  from: string;
  to: string;
  summary: {
    attended: number;
    noShows: number;
    cancelled: number;
    inService: number;
    noShowPercent: number | null;
    withCodePercent: number | null;
    avgQueueWaitMinutes: number | null;
    avgAppointmentDelayMinutes: number | null;
    avgServiceMinutes: number | null;
    avgPlannedMinutes: number | null;
    queueAttended: number;
    appointmentsAttended: number;
  };
  byService: { name: string; attended: number; avgServiceMinutes: number | null; plannedMinutes: number | null }[];
  byProfessional: { professionalUserId: string; name: string; attended: number; noShows: number;
    avgServiceMinutes: number | null; withCodePercent: number | null }[];
  byDay: { date: string; attended: number; noShows: number }[];
  notice: string;
}

// ---- Fase 6: fila virtual y lista de espera ----

export type QueueStrategy = 'PER_PROFESSIONAL' | 'SHARED';
export type QueueStatus = 'OPEN' | 'PAUSED' | 'CLOSED';
export type TicketStatus =
  | 'WAITING' | 'CALLED' | 'IN_SERVICE' | 'COMPLETED' | 'CANCELLED_BY_CUSTOMER' | 'CANCELLED_BY_BUSINESS' | 'NO_SHOW';

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  WAITING: 'En espera',
  CALLED: 'Llamado: acércate',
  IN_SERVICE: 'En atención',
  COMPLETED: 'Atendido',
  CANCELLED_BY_CUSTOMER: 'Cancelado por ti',
  CANCELLED_BY_BUSINESS: 'Retirado por la sede',
  NO_SHOW: 'No se presentó',
};

export interface QueueTicket {
  id: string;
  number: number;
  status: TicketStatus;
  /** null en la fila propia de un profesional independiente. */
  branchId: string | null;
  branchName: string;
  strategy: QueueStrategy;
  services: { serviceId: string; name: string; minutes: number }[];
  position: number | null;
  etaFrom: string | null;
  etaTo: string | null;
  professionalUserId: string | null;
  professionalName: string | null;
  assignmentReason: string | null;
  priority: number;
  priorityReason: string | null;
  extraMinutes: number;
  joinedAt: string;
  calledAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  customerName: string | null;
  notice: string;
  independentProfessionalUserId?: string | null;
  /** Dirección del lugar del profesional (fila independiente): solo para quien tiene el turno. */
  placeAddress?: string | null;
  /** Fila (grupo de servicios) a la que entró; null = fila general. */
  lineId?: string | null;
  lineName?: string | null;
  /** Código de llegada: solo lo recibe el cliente (ADR-0022). */
  checkInCode?: string | null;
  checkInMethod?: CheckInMethod | null;
}

/** Estado de una fila por grupo de servicios. lineId null = fila general. waitingNames solo para quien atiende. */
export interface QueueLineStatus {
  lineId: string | null;
  name: string;
  serviceIds: string[];
  serviceNames: string[];
  load: QueueLoadLevel;
  loadMessage: string;
  waiting: number;
  waitingNames: string[] | null;
  avgWaitMinutes: number | null;
}

export interface PublicQueue {
  branchId: string | null;
  branchName: string;
  accepting: boolean;
  status: QueueStatus;
  strategy: QueueStrategy;
  allowProfessionalChoice: boolean;
  waiting: number;
  notice: string;
  /** Semáforo de hoy: LOW verde, MEDIUM amarillo, FULL rojo (ya no cabe nadie), CLOSED sin recibir turnos. */
  load?: QueueLoadLevel;
  loadMessage?: string;
  /** Si hoy aún cabe un turno de cada servicio después de los que ya esperan. */
  services?: { serviceId: string; name: string; minutes: number; available: boolean }[];
  /** Filas por grupo de servicios (negocios). Sin grupos, una sola: la fila de hoy. */
  lines?: QueueLineStatus[];
}

export type QueueLoadLevel = 'LOW' | 'MEDIUM' | 'FULL' | 'CLOSED';

export interface QueueLoad {
  branchId: string;
  load: QueueLoadLevel;
  loadMessage: string;
  waiting: number;
}

export interface QueueSettings {
  strategy: QueueStrategy;
  allowProfessionalChoice: boolean;
  status: QueueStatus;
  noShowToleranceMinutes: number;
  professionalCanMarkNoShow: boolean;
  approachPositions: number;
  etaChangeNotifyMinutes: number;
  serviceStrategies: { serviceId: string; strategy: QueueStrategy }[];
}

export interface QueueBoard {
  branchId: string;
  branchName: string;
  queueEnabled: boolean;
  settings: QueueSettings;
  date: string;
  professionals: {
    professionalUserId: string;
    name: string;
    availableNow: boolean;
    currentNumber: number | null;
    currentStatus: TicketStatus | null;
    waitingPinned: number;
  }[];
  tickets: QueueTicket[];
  lines?: QueueLineStatus[];
}

export interface WaitlistEntry {
  id: string;
  branchId: string;
  contextName: string;
  serviceId: string;
  serviceName: string;
  date: string;
  fromTime: string;
  toTime: string;
  status: 'ACTIVE' | 'NOTIFIED' | 'CANCELLED' | 'EXPIRED';
  offeredStart: string | null;
  offeredProfessionalName: string | null;
  customerName: string | null;
}

// ---- Calendario del cliente y vista del profesional ----

export interface CalendarDay {
  date: string;
  slotCount: number;
  firstSlot: string | null;
}

export interface HourRange {
  from: string;
  to: string;
}

export interface WeekdayHours {
  weekday: number;
  ranges: HourRange[];
}

export interface BranchHours {
  branchId: string;
  timezone: string;
  branch: WeekdayHours[];
  professionals: { professionalUserId: string; displayName: string; week: WeekdayHours[] }[];
  notice: string;
}

export const WEEKDAY_NAME = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export interface HistoryItem {
  appointmentId: string;
  contextType: 'BUSINESS_BRANCH' | 'INDEPENDENT';
  contextName: string;
  startsAt: string;
  endsAt: string;
  services: string;
  customerFirstName: string | null;
  status: AppointmentStatus;
  value: number;
  currency: string;
}

export interface EngagementRelationship {
  engagementId: string;
  businessId: string;
  businessName: string;
  status: 'INVITED' | 'ACTIVE' | 'DECLINED' | 'ENDED';
  invitedAt: string;
  respondedAt: string | null;
  endedAt: string | null;
  branches: string[];
  services: { name: string; durationMinutes: number; price: number; currency: string; ownPrice: boolean }[];
  shifts: { branchName: string; weekday: number; from: string; to: string }[];
  stats: { completed: number; upcoming: number; noShows: number; cancelled: number; completedValue: number; currency: string };
  recent: HistoryItem[];
  notice: string;
}

// ---- Fase 7: marketplace y reputación ----

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
}

export interface RatingSummary {
  average: number | null;
  count: number;
  distribution: number[];
}

export type ReviewTarget = 'BRANCH' | 'PROFESSIONAL';

export interface Review {
  id: string;
  targetType: ReviewTarget;
  rating: number;
  comment: string | null;
  authorName: string;
  visitDate: string;
  contextName: string;
  branchId: string | null;
  professionalUserId: string | null;
  professionalName: string | null;
  status: 'PUBLISHED' | 'HIDDEN' | null;
  response: { body: string; role: 'BUSINESS' | 'PROFESSIONAL'; createdAt: string } | null;
  createdAt: string;
}

export interface Reviewable {
  sourceType: 'APPOINTMENT' | 'QUEUE_TICKET';
  sourceId: string;
  contextName: string;
  branchId: string | null;
  attendedAt: string;
  services: string;
  targets: { targetType: ReviewTarget; professionalUserId: string | null; name: string; reviewId: string | null; rating: number | null }[];
}

export interface BranchCard {
  id: string;
  businessName: string;
  name: string;
  addressLine: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
  rating: number | null;
  reviewCount: number;
  priceFrom: number | null;
  currency: string | null;
  matchedServices: string[];
  appointmentsEnabled: boolean;
  queueEnabled: boolean;
  cityId?: string | null;
  department?: string | null;
  logoUrl?: string | null;
}

/** Ciudad del catálogo (autocompletar de la búsqueda). */
export interface City {
  id: string;
  name: string;
  department: string;
  /** "Cartagena, Bolívar" */
  label: string;
  branchCount: number;
}

export interface Place {
  branchId: string;
  businessName: string;
  branchName: string;
  city: string;
  logoUrl?: string | null;
}

export interface ProfessionalCard {
  userId: string;
  displayName: string;
  headline: string | null;
  specialties: string[];
  rating: number | null;
  reviewCount: number;
  places: Place[];
  independent: boolean;
  /** Su plan propio incluye perfil destacado. */
  featured?: boolean;
  photoUrl?: string | null;
}

export interface BranchDetail {
  id: string;
  businessId: string;
  businessName: string;
  name: string;
  addressLine: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  timezone: string;
  appointmentsEnabled: boolean;
  queueEnabled: boolean;
  rating: RatingSummary;
  team: { professionalUserId: string; displayName: string; publicProfile: boolean; contextRating: RatingSummary;
    photoUrl?: string | null }[];
  cityId?: string | null;
  department?: string | null;
  logoUrl?: string | null;
  /** ACTIVE, TEMPORARILY_CLOSED o CLOSED. Cerrada: la ficha muestra el aviso y no se reserva. */
  status?: string;
  reopensOn?: string | null;
  closureReason?: string | null;
  phone?: string | null;
}

export interface Reputation {
  professionalUserId: string;
  global: RatingSummary;
  byContext: { contextName: string; branchId: string | null; summary: RatingSummary }[];
}

export interface ProfessionalOverview {
  userId: string;
  reputation: Reputation;
  places: Place[];
  independent: boolean;
  photoUrl?: string | null;
}

export interface PublicProfessional {
  userId: string;
  displayName: string;
  headline: string | null;
  bio: string | null;
  specialties: { code: string; name: string }[];
  portfolio: { id: string; title: string; description: string | null; imageUrl: string }[];
  photoUrl?: string | null;
}

export interface Favorites {
  branches: BranchCard[];
  professionals: ProfessionalCard[];
}

export interface ReviewReport {
  id: string;
  reviewId: string;
  reason: string;
  details: string | null;
  status: 'OPEN' | 'KEPT' | 'HIDDEN';
  createdAt: string;
  review: Review;
  openReportsForReview: number;
}

export const REPORT_REASON_LABEL: Record<string, string> = {
  OFFENSIVE: 'Ofensiva',
  FALSE: 'Falsa o engañosa',
  PERSONAL_DATA: 'Expone datos personales',
  SPAM: 'Spam',
  OTHER: 'Otro',
};

export function money(v: number | null, c: string | null): string {
  if (v === null || v === undefined) return '';
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: c || 'COP', maximumFractionDigits: 0 }).format(v);
}

// ---- Fase 8: notificaciones, planes y pagos ----

export interface InboxItem {
  id: string;
  eventType: string;
  category: string;
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface Inbox {
  items: InboxItem[];
  unread: number;
  /** Cuántas hay en el filtro pedido (para paginar). */
  total: number;
}

export interface NotificationPreference {
  category: string;
  channel: 'IN_APP' | 'EMAIL' | 'PUSH';
  enabled: boolean;
  locked: boolean;
  available: boolean;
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

export interface FeatureGrant {
  feature: string;
  label: string;
  enabled: boolean;
  limit: number | null;
}

export interface Plan {
  code: string;
  name: string;
  description: string | null;
  monthlyPrice: number | null;
  currency: string;
  isDefault: boolean;
  active: boolean;
  purchasable: boolean;
  features: FeatureGrant[];
  audience: 'BUSINESS' | 'PROFESSIONAL';
}

export interface Payment {
  id: string;
  purpose: 'APPOINTMENT_DEPOSIT' | 'SUBSCRIPTION';
  referenceId: string;
  description: string;
  amount: number;
  refundedAmount: number;
  currency: string;
  status: 'PENDING' | 'APPROVED' | 'DECLINED' | 'EXPIRED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';
  provider: string;
  providerRef: string | null;
  failureReason: string | null;
  createdAt: string;
  method?: 'CARD' | 'PSE';
  pseBankName?: string | null;
  redirectUrl?: string | null;
}

export interface PseBank {
  code: string;
  name: string;
}

/** Medio de pago elegido: PSE (banco, persona y documento) o tarjeta simulada. */
export interface PayWith {
  method: 'PSE' | 'CARD';
  simulate?: string | null;
  pse?: { bankCode: string; personType: 'NATURAL' | 'JURIDICA'; documentType: string; documentNumber: string;
    phone?: string | null; acceptProviderTerms?: boolean };
}

/** Pasarela de pagos configurada en el backend (GET /api/v1/public/payments/info). */
export interface PaymentsInfo {
  provider: string; sandbox: boolean; simulatedBank: boolean; termsRequired: boolean;
  termsUrl: string | null; personalDataUrl: string | null; phoneRequired: boolean;
}

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: 'En proceso en el banco',
  APPROVED: 'Aprobado',
  DECLINED: 'Rechazado',
  EXPIRED: 'Vencido sin completar',
  REFUNDED: 'Reembolsado',
  PARTIALLY_REFUNDED: 'Reembolso parcial',
};

export interface BillingOverview {
  businessId: string | null;
  businessName: string;
  plan: Plan;
  status: 'ACTIVE' | 'GRACE' | 'CANCELLED';
  periodEnd: string | null;
  graceUntil: string | null;
  usage: { feature: string; label: string; used: number; limit: number | null; exceeded: boolean }[];
  payments: Payment[];
  history: { fromPlan: string | null; toPlan: string; toStatus: string; reason: string; occurredAt: string }[];
}

export interface PendingDeposit {
  appointmentId: string;
  contextName: string;
  startsAt: string;
  total: number;
  percent: number;
  amount: number;
  currency: string;
  pendingPaymentId?: string | null;
  pendingRedirectUrl?: string | null;
}

export interface DepositPolicy {
  branchId: string | null;
  depositPercent: number;
  includedInPlan: boolean;
}

export interface OutboxStats {
  byStatus: Record<string, number>;
  dead: { id: string; eventType: string; aggregateType: string; attempts: number; lastError: string | null; occurredAt: string }[];
  deliveries: Record<string, number>;
}

export interface SubscriptionLine {
  businessId: string;
  businessName: string;
  plan: string;
  status: string;
  periodEnd: string | null;
  graceUntil: string | null;
  audience?: 'BUSINESS' | 'PROFESSIONAL';
}

/** Fecha y hora en la zona de la plataforma (Bogotá), sin importar el desfase con que llegue el instante. */
export function localDateTime(iso: string | null | undefined, withTime = true): string {
  if (!iso) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' as const } : {}),
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const date = `${get('year')}-${get('month')}-${get('day')}`;
  return withTime ? `${date} ${get('hour')}:${get('minute')}` : date;
}

/** Cita o turno activo del propio cliente que se cruza con el horario que está por reservar. */
export interface ScheduleOverlap {
  kind: 'APPOINTMENT' | 'QUEUE_TICKET';
  id: string;
  place: string;
  startsAt: string;
  endsAt: string;
  estimated: boolean;
  services: string | null;
}

export interface ScheduleConflicts {
  overlaps: ScheduleOverlap[];
  notice: string;
}

/** Fin del día local (00:00 del día siguiente) con el offset del dispositivo, para revisar cruces de la fila de hoy. */
export function endOfTodayIso(now = new Date()): string {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return end.toISOString();
}

/** "Cartagena, Bolívar"; sin repetir cuando el departamento ya nombra la ciudad ("Bogota" + "Bogotá, D.C." → "Bogotá, D.C."). */
export function cityLine(city: string, department?: string | null): string {
  if (!department) return city;
  const key = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  return key(department).startsWith(key(city)) ? department : `${city}, ${department}`;
}
