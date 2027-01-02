export const AUTH_API_BASE =
  process.env.NEXT_PUBLIC_PAZIONART_AUTH_URL ||
  "https://pazionart-auth.energysoftmedia.workers.dev";

export const SESSION_TOKEN_KEY = "pazionart_session_token";

export interface PazionartUser {
  id: string;
  email: string;
  name: string;
  role: "superadmin" | "admin" | "user" | string;
  disabled?: boolean;
  avatarUrl?: string | null;
  jobTitle?: string;
  phone?: string;
  notifyPrefs?: Partial<Record<"mention" | "task_assigned" | "task_done" | "comment" | "apaziona" | "content_assigned" | "reservation" | "payroll" | "payables" | "receivables" | "maintenance" | "compliance" | "inventory" | "chalet_order" | "chat", boolean>>;
  canChangeOwnPassword?: boolean;
  canManageUsers?: boolean;
  canManageTeam?: boolean;
  canManagePlatforms?: boolean;
  canManageOperations?: boolean;
  canManageReservations?: boolean;
  canManageLibrary?: boolean;
  /** Cuenta de Dirección: solo Sergio la edita. */
  isTop?: boolean;
  canManagePayroll?: boolean;
  /** Ver la ficha laboral de todos en solo lectura (Sergio la da o la quita en Permisos). */
  canViewAllRecords?: boolean;
  canManagePayables?: boolean;
  canManageAccounting?: boolean;
  canManageSst?: boolean;
  canManageEscnna?: boolean;
  canViewReports?: boolean;
  /** Solo Sergio: autoriza dispositivos y ve la actividad de todo el equipo. */
  canApproveDevices?: boolean;
  /** Solo Sergio: ve la Bitácora y decide qué módulos ve y qué administra cada persona (e invitados). */
  canManagePermissions?: boolean;
  canManageSignage?: boolean;
  /** Puede dar el visto bueno a horas extra antes de que se hagan. */
  canAuthorizeOvertime?: boolean;
  /** Módulos que Sergio le ocultó a esta persona. */
  hiddenModules?: string[];
  lastLoginAt?: string | null;
  previousLoginAt?: string | null;
  /** Última vez que abrió la intranet, con o sin escribir la contraseña. */
  lastAccessAt?: string | null;
  /** Último uso de la visita anterior a la de ahora. */
  previousAccessAt?: string | null;
}

export interface UserChannel {
  id: string;
  slug: string;
  name: string;
  category: "social" | "booking" | string;
  url: string;
  handle: string;
  status?: "active" | "unassigned" | string;
  lastAccessedAt: string | null;
}

export type ContractType = "indefinido" | "fijo" | "prestacion";

export interface EmployeeRecord {
  id: string;
  userId: string | null;
  userName?: string | null;
  fullName: string;
  documentType: "CC" | "CE" | "PPT" | "PA" | "NIT" | "TI";
  documentNumber: string;
  birthDate: string | null;
  phone: string;
  email: string;
  address: string;
  emergencyName: string;
  emergencyPhone: string;
  contractType: ContractType;
  jobTitle: string;
  area: string;
  startDate: string;
  endDate: string | null;
  monthlyPayCop: number;
  weeklyHours: number | null;
  eps: string;
  pensionFund: string;
  severanceFund: string;
  arlRiskLevel: number | null;
  compensationFund: string;
  bankName: string;
  bankAccountType: "" | "ahorros" | "corriente" | "nequi" | "daviplata";
  bankAccountNumber: string;
  status: "activo" | "retirado";
  exitDate: string | null;
  exitReason: string;
  notes?: string;
  updatedAt: string;
  rfDependents?: string;
  rfHousingCop?: number;
  rfHealthCop?: number;
  rfVoluntaryCop?: number;
}

export interface PayrollNovelty {
  id: string;
  employeeId: string;
  employeeName: string | null;
  periodId: string;
  type: string;
  typeLabel: string;
  unit: "h" | "d" | "$" | "";
  dateFrom: string;
  dateTo: string | null;
  quantity: number;
  amountCop: number;
  notes: string;
  status: "pendiente" | "aprobada" | "rechazada";
  requestedBy: string;
  requestedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
  /** Para horas extra: true autorizada previa, false sin autorización, null si no aplica. */
  authorized?: boolean | null;
}

export interface NoveltyType {
  id: string;
  unit: "h" | "d" | "$";
  label: string;
  self: boolean;
  earn?: boolean;
  salarial?: boolean;
}

export interface PayslipLine {
  label: string;
  detail: string;
  amount: number;
  salarial?: boolean;
}

export interface PayslipResult {
  employeeId: string;
  userId: string | null;
  fullName: string;
  documentType: string;
  documentNumber: string;
  contractType: ContractType;
  jobTitle: string;
  monthlyPayCop: number;
  bankName: string;
  bankAccountType: string;
  bankAccountLast4: string;
  eps: string;
  pensionFund: string;
  active: number;
  worked: number;
  earnings: PayslipLine[];
  deductions: PayslipLine[];
  totalEarnings: number;
  totalDeductions: number;
  net: number;
  ibc: number;
  notes: string[];
  employer?: { exempt: boolean; lines: Array<{ key: string; label: string; pct: number; amount: number }>; total: number } | null;
  withholding?: { gross: number; base: number; baseUvt: number; amount: number } | null;
}

export interface PayrollPeriodData {
  periodId: string;
  start: string;
  end: string;
  closed: boolean;
  closedAt?: string;
  pendingNovelties?: number;
  settings?: Record<string, string>;
  results: PayslipResult[];
}

/** «2026-12-Q2» → quincena que contiene la fecha. */
export function payrollPeriodOf(iso: string) {
  return `${iso.slice(0, 7)}-Q${Number(iso.slice(8, 10)) <= 15 ? 1 : 2}`;
}

export function payrollPeriodLabel(id: string) {
  const [y, m, q] = id.split("-");
  const month = new Date(Date.UTC(Number(y), Number(m) - 1, 15)).toLocaleDateString("es-CO", { month: "long", timeZone: "UTC" });
  const last = new Date(Date.UTC(Number(y), Number(m), 0)).getUTCDate();
  return q === "Q1" ? `1 al 15 de ${month} ${y}` : `16 al ${last} de ${month} ${y}`;
}

export function shiftPayrollPeriod(id: string, delta: number) {
  const [y, m, q] = id.split("-");
  let idx = Number(y) * 24 + (Number(m) - 1) * 2 + (q === "Q2" ? 1 : 0) + delta;
  const ny = Math.floor(idx / 24);
  idx -= ny * 24;
  return `${ny}-${String(Math.floor(idx / 2) + 1).padStart(2, "0")}-Q${(idx % 2) + 1}`;
}

export interface BenefitPayment {
  id: string;
  amount_cop: number;
  paid_at: string;
  period_label: string;
}

export interface BenefitBase {
  salary: number;
  variable: number;
  aux: number;
  total: number;
}

export interface EmployeeBenefits {
  employeeId: string;
  userId: string | null;
  fullName: string;
  jobTitle: string;
  startDate: string;
  status: "activo" | "retirado";
  exitDate: string | null;
  monthlyPayCop: number;
  severanceFund: string;
  prima: { period: string; due: string; daysNow: number; daysFull: number; base: BenefitBase; accrued: number; projected: number; paid: BenefitPayment | null };
  cesantias: { period: string; due: string; daysNow: number; daysFull: number; base: BenefitBase; accrued: number; projected: number; paid: BenefitPayment | null };
  intereses: { period: string; due: string; accrued: number; projected: number; paid: BenefitPayment | null };
  previousYear: {
    period: string;
    days: number;
    base: BenefitBase;
    cesantias: number;
    cesantiasDue: string;
    cesantiasPaid: BenefitPayment | null;
    intereses: number;
    interesesDue: string;
    interesesPaid: BenefitPayment | null;
  } | null;
  vacaciones: { earned: number; taken: number; pending: number; value: number };
  dotacion: { applies: boolean; period: string };
}

export interface BenefitsData {
  asOf: string;
  semester: { id: string; start: string; end: string; due: string };
  year: string;
  settingsMissing: boolean;
  nextDotacion: string;
  employees: EmployeeBenefits[];
}

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  indefinido: "Término indefinido",
  fijo: "Término fijo",
  prestacion: "Prestación de servicios",
};

export interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: string;
  avatarUrl?: string | null;
  jobTitle?: string;
  phone?: string;
  /** Cargo y área de la ficha laboral, si tiene. */
  workTitle?: string;
  /** Último día de las vacaciones aprobadas que cubren hoy. */
  awayUntil?: string | null;
  /** Turnos publicados cercanos [inicio, fin] en ms; null si no tiene turnos publicados (horario desconocido). */
  workWindows?: Array<[number, number]> | null;
  /** «turnos» sigue los turnos publicados, «siempre» = 24/7; «off» = fuera de horario puesto a mano. */
  availability?: { mode: "turnos" | "siempre"; off: boolean };
  /** Emoji propio de la insignia; vacío = automático según el cargo. */
  badgeEmoji?: string;
}

export interface AdminChannelRow {
  user: PazionartUser;
  channels: UserChannel[];
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  area: "chalets" | "restaurante" | "recepcion" | "redes" | "mantenimiento" | "general";
  priority: "urgente" | "alta" | "media" | "baja";
  status: "pendiente" | "en_progreso" | "completada";
  assignee_id: string | null;
  assignee_name?: string | null;
  due_date: string | null;
  created_by: string;
  /** Quien asignó la tarea (la única persona que puede editarla). */
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
  /** Si la tarea es un paso de una secuencia. */
  sequence_id?: string | null;
  seq_step?: number | null;
  sequence_name?: string | null;
  sequence_total?: number | null;
  sequence_next_name?: string | null;
}

/** Lo que pasó en la secuencia al terminar una tarea (lo devuelve PATCH /api/tasks). */
export interface TaskRelay {
  name: string;
  step: number;
  total: number;
  finished: boolean;
  nextTitle?: string;
  nextName?: string;
}

export interface ShiftItem {
  id: string;
  user_id: string;
  user_name?: string | null;
  user_email?: string | null;
  shift_date: string;
  start_time: string;
  end_time: string;
  area: string;
  notes: string;
  created_at: string;
}

export interface AnnouncementLink {
  label: string;
  url: string;
}

export interface AnnouncementMention {
  id: string;
  name: string;
}

export interface AnnouncementMedia {
  id?: string;
  /** Hay una miniatura liviana guardada. */
  thumb?: boolean;
  name: string;
  mime: string;
  size: number;
}

export interface AnnouncementPollOption {
  id: string;
  text: string;
  count: number;
  percent: number;
  voters: string[];
  votedByMe: boolean;
}

export interface AnnouncementPoll {
  question: string;
  allowMultiple: boolean;
  totalVoters: number;
  options: AnnouncementPollOption[];
}

export interface AnnouncementReads {
  count: number;
  teamTotal: number;
  acknowledgedByMe: boolean;
  readers: Array<{
    userId: string;
    userName: string;
    readAt: string;
  }>;
}

export interface AnnouncementComment {
  id: string;
  parentId: string | null;
  mentions?: Array<{ id: string; name: string }>;
  apaziona?: { count: number; byMe: boolean; names: string[]; people?: { id?: string; name: string; avatarUrl?: string | null }[] };
  userId: string;
  userName: string;
  avatarUrl: string | null;
  body: string;
  /** Trae una foto rayada (respuesta con dibujo). */
  hasImage?: boolean;
  files?: AnnouncementMedia[];
  createdAt: string;
  updatedAt: string | null;
  canDelete: boolean;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  priority: "importante" | "normal";
  pinned: number;
  author_id: string;
  author_name: string;
  author_avatar_url?: string | null;
  created_at: string;
  updated_at?: string | null;
  links?: AnnouncementLink[];
  mentions?: AnnouncementMention[];
  mentionsMe?: boolean;
  /** El primero de `files`. */
  media?: AnnouncementMedia | null;
  files?: AnnouncementMedia[];
  deadlineAt?: string | null;
  publishAt?: string | null;
  expiresAt?: string | null;
  isScheduled?: boolean;
  isExpired?: boolean;
  poll?: AnnouncementPoll | null;
  reads?: AnnouncementReads;
  comments?: AnnouncementComment[];
  /** Reacción «Me apaziona» (corazón Pazionart). */
  apaziona?: { count: number; byMe: boolean; names: string[]; people?: { id?: string; name: string; avatarUrl?: string | null }[] };
}

export interface ReservationItem {
  id: string;
  type: "chalet" | "restaurante";
  space_name: string;
  guest_name: string;
  guest_contact: string;
  guests_count: number;
  check_in: string;
  check_out: string | null;
  time_slot: string;
  source: "directo" | "airbnb" | "booking" | "whatsapp" | "instagram";
  status: "pendiente" | "confirmada" | "check_in" | "check_out" | "cancelada";
  total_cop: number;
  notes: string;
  created_by: string;
  created_at: string;
  ical_feed_id?: string | null;
  /** Solo llegan a quien administra reservas. */
  payments?: ReservationPayment[];
  paid_cop?: number;
  /** Lo abonado aquí que sigue sin devolver ni aplicar a una cuenta. */
  held_cop?: number;
  web_paid_cop?: number;
  /** Booking: en qué va la conversación con el huésped. */
  contact_status?: "" | "escrito" | "respondio" | "no_responde";
  contact_at?: string | null;
  contact_by_name?: string;
  pay_on_arrival?: number;
}

export interface ReservationPayment {
  id: string;
  kind: "abono" | "devolucion" | "aplicado";
  paid_on: string;
  amount_cop: number;
  method: "efectivo" | "transferencia" | "tarjeta";
  reference: string;
  created_by_name: string;
  voided_at: string | null;
  voided_by_name: string | null;
  void_reason: string | null;
}

export interface LibraryFileItem {
  id: string;
  title: string;
  description: string;
  category: "manuales" | "brandbook" | "formatos" | "politicas" | "fotos";
  storage_type: "r2" | "link";
  r2_key: string | null;
  external_url: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by: string;
  uploaded_by_name: string;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_email: string;
  action: string;
  category: string;
  target_label: string;
  details: string;
  created_at: string;
}

/** Navegador o app desde el que una persona entra (lo autoriza Sergio). */
export interface DeviceItem {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  label: string;
  user_agent: string;
  status: "pending" | "approved" | "rejected" | "revoked";
  source: "request" | "legacy";
  ip: string;
  city: string;
  region: string;
  country: string;
  created_at: string;
  decided_at: string | null;
  decided_by: string | null;
  last_seen_at: string | null;
  last_ip: string;
  last_city: string;
  last_region: string;
  last_country: string;
  active_sessions: number;
}

/** Una acción de alguien en la app o la web (bitácora de actividad). */
export interface ActivityItem {
  id: number;
  user_id: string | null;
  user_name: string;
  device_id: string | null;
  device_label: string;
  kind: "api" | "view" | "login";
  method: string;
  path: string;
  detail: string;
  status: number | null;
  ip: string;
  city: string;
  region: string;
  country: string;
  created_at: string;
}

/** «Medellín, Antioquia, CO» (ubicación aproximada por la IP). */
export function formatPlace(p: { city?: string; region?: string; country?: string }): string {
  const parts = [p.city, p.region, p.country].filter(Boolean);
  return parts.length ? parts.join(", ") : "Ubicación desconocida";
}

export interface DashboardData {
  today: string;
  stats: {
    activeChannels: number;
    totalChannels: number;
    pendingTasks: number;
    upcomingReservations: number;
    libraryFiles: number;
  };
  pendingTasks: TaskItem[];
  upcomingShifts: ShiftItem[];
  announcements: AnnouncementItem[];
  upcomingReservations: ReservationItem[];
}

export const PAZIONART_SPACES = {
  chalet: [
    { name: "Chalet Susurros", rate: 280000 },
    { name: "Chalet Aroma", rate: 200000 },
    { name: "Chalet Bruma", rate: 220000 },
  ],
  restaurante: [
    { name: "Mesa Restaurante", rate: 0 },
    { name: "Cena Especial", rate: 0 },
    { name: "Evento Privado", rate: 0 },
  ],
} as const;

export const ROLE_LABELS: Record<string, string> = {
  superadmin: "Dirección General",
  admin: "Administración Operativa",
  user: "Equipo Pazionart",
};

export const AREA_LABELS: Record<string, string> = {
  chalets: "Chalets",
  restaurante: "Restaurante",
  recepcion: "Recepción",
  redes: "Redes y Reservas",
  mantenimiento: "Mantenimiento",
  general: "General",
};

export const LIBRARY_CATEGORIES: Record<string, string> = {
  manuales: "Manuales",
  brandbook: "Brandbook",
  formatos: "Formatos",
  politicas: "Políticas",
  fotos: "Fotos y Medios",
};

export const RESERVATION_STATUS_LABELS: Record<string, string> = {
  pendiente: "Por confirmar",
  confirmada: "Confirmada",
  check_in: "En casa (Check-in)",
  check_out: "Finalizada",
  cancelada: "Cancelada",
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  guest_entered: "Entró como invitado",
  guest_section: "Abrió una sección",
  guest_change_asked: "Quiso hacer un cambio",
  guest_blocked: "Intentó algo que no está permitido",
  guest_call_opened: "Videollamada de un invitado",
  guest_access_created: "Acceso de invitado creado",
  guest_access_revoked: "Acceso de invitado desactivado",
  guest_changes_decided: "Cambios de invitados revisados",
  employee_created: "Ficha laboral creada",
  employee_updated: "Ficha laboral actualizada",
  employee_retired: "Persona retirada",
  payroll_pila_export: "Datos de la PILA descargados",
  payroll_certificate: "Certificado de ingresos y retenciones generado",
  document_issued: "Documento emitido con código de verificación",
  payroll_settings_updated: "Parámetros de nómina actualizados",
  payroll_novelty_created: "Novedad de nómina registrada",
  payroll_novelty_requested: "Novedad de nómina reportada",
  payroll_novelty_approved: "Novedad de nómina aprobada",
  payroll_novelty_rejected: "Novedad de nómina rechazada",
  payroll_novelty_deleted: "Novedad de nómina eliminada",
  payroll_period_closed: "Quincena cerrada",
  payroll_period_reopened: "Quincena reabierta",
  payroll_benefit_paid: "Prestación pagada",
  cash_closed: "Caja cerrada",
  turnover_done: "Chalet alistado",
  turnover_requested: "Alistamiento pedido",
  turnover_cancelled: "Alistamiento cancelado",
  shifts_published: "Turnos publicados",
  budget_updated: "Presupuesto actualizado",
  tips_distributed: "Propinas repartidas",
  mail_linked: "Buzón de correo conectado",
  mail_unlinked: "Buzón de correo desconectado",
  tips_deleted: "Reparto de propinas anulado",
  compliance_created: "Trámite legal agregado",
  compliance_updated: "Trámite legal editado",
  compliance_archived: "Trámite legal archivado",
  compliance_renewed: "Trámite legal renovado",
  compliance_file_uploaded: "Documento de trámite subido",
  vault_created: "Documento de la empresa agregado",
  vault_updated: "Documento de la empresa editado",
  vault_file_uploaded: "Documento de la empresa subido",
  vault_file_opened: "Documento de la empresa abierto",
  vault_file_downloaded: "Documento de la empresa descargado",
  vault_trashed: "Documento de la empresa a la papelera",
  vault_restored: "Documento de la empresa recuperado",
  vault_purged: "Documento de la empresa borrado para siempre",
  vault_access_granted: "Acceso a documentos de la empresa dado",
  vault_access_revoked: "Acceso a documentos de la empresa quitado",
  vault_denied: "Intento de ver documentos de la empresa",
  maintenance_reported: "Arreglo reportado",
  maintenance_resolved: "Arreglo resuelto",
  maintenance_expense: "Gasto de mantenimiento registrado",
  shifts_to_payroll: "Horas de turnos pasadas a nómina",
  guest_message_sent: "Mensaje a huésped enviado",
  guest_template_updated: "Plantilla de mensaje editada",
  cash_reopened: "Caja reabierta",
  cash_attachment_added: "Evidencia de caja adjuntada",
  permissions_updated: "Permisos actualizados",
  cash_attachment_deleted: "Evidencia de caja quitada",
  payable_created: "Cuenta por pagar registrada",
  payable_updated: "Cuenta por pagar editada",
  payable_paid: "Pago a proveedor o servicio",
  payable_receipt_uploaded: "Soporte de pago adjuntado",
  support_doc_issued: "Documento soporte generado",
  support_doc_adjusted: "Nota de ajuste al documento soporte",
  support_settings_updated: "Numeración del documento soporte actualizada",
  file_import_uploaded: "Archivo subido para importar",
  attachment_added: "Archivo adjuntado",
  attachment_deleted: "Archivo quitado (queda en el historial)",
  file_import_confirmed: "Datos importados de un archivo",
  file_import_discarded: "Archivo guardado sin importar",
  payee_created: "Proveedor creado",
  payee_updated: "Proveedor actualizado",
  payables_export: "Excel de programación de pago",
  accounting_sync: "Mes contabilizado",
  accounting_period_closed: "Mes contable cerrado",
  accounting_period_reopened: "Mes contable reabierto",
  accounting_voucher_created: "Comprobante de ajuste contabilizado",
  accounting_voucher_annulled: "Comprobante anulado",
  accounting_account_created: "Cuenta contable creada",
  accounting_account_updated: "Cuenta contable modificada",
  accounting_settings_updated: "Parámetros contables cambiados",
  accounting_export: "Libros contables descargados",
  accounting_exogena_export: "Información exógena descargada",
  einvoice_read: "Factura electrónica leída",
  quote_created: "Cotización creada",
  quote_updated: "Cotización modificada",
  quote_approved: "Cotización aprobada",
  quote_rejected: "Cotización no aprobada",
  quote_voided: "Cotización anulada",
  recurring_created: "Cobro repetido creado",
  recurring_updated: "Cobro repetido modificado",
  event_cost_added: "Costo sumado a un evento",
  event_cost_removed: "Costo quitado de un evento",
  cashflow_start: "Plata disponible actualizada",
  receivable_created: "Cuenta por cobrar registrada",
  receivable_payment: "Abono a cartera",
  receivable_voided: "Cuenta por cobrar anulada",
  bank_statement: "Extracto bancario cargado",
  bank_reconciled: "Conciliación bancaria",
  asset_created: "Activo fijo agregado",
  asset_disposed: "Activo fijo dado de baja",
  training_created: "Capacitación registrada",
  training_signed: "Asistencia a capacitación firmada",
  training_settings: "Reglas de capacitación",
  training_edited: "Capacitación editada",
  work_certificate: "Certificado laboral",
  request_created: "Solicitud desde la ficha",
  request_approved: "Solicitud aprobada",
  request_rejected: "Solicitud no aprobada",
  goal_created: "Metas de carrera",
  career_plan: "Plan de carrera",
  recognition: "Reconocimiento",
  training_self_enroll: "Inscripción a capacitación",
  credential_added: "Documento con vencimiento agregado",
  credential_updated: "Documento con vencimiento actualizado",
  credential_removed: "Documento con vencimiento quitado",
  credential_verified: "Documento verificado",
  health_updated: "Datos de salud actualizados",
  health_deleted: "Datos de salud borrados",
  health_viewed: "Consulta de datos de salud",
  training_report: "Informe de capacitaciones",
  review_saved: "Evaluación de desempeño",
  review_signed: "Evaluación de desempeño firmada",
  document_sent: "Documento enviado a firma",
  document_signed: "Documento firmado electrónicamente",
  document_rejected: "Documento no firmado",
  sst_reported: "Reporte de SST",
  sst_delivery_ack: "Entrega de dotación o EPP confirmada",
  sst_plan: "Plan anual de SST",
  sst_risk: "Matriz de peligros",
  sst_incident: "Seguimiento de accidente o incidente",
  sst_exam: "Examen médico ocupacional",
  sst_delivery: "Entrega de dotación o EPP",
  sst_meeting: "Acta de comité",
  sst_standard: "Estándar mínimo de SST",
  data_request_created: "Solicitud de datos personales registrada",
  data_request_extended: "Plazo de solicitud de datos prorrogado",
  data_request_responded: "Solicitud de datos personales respondida",
  database_backup: "Copia de seguridad",
  security_device_set: "Equipo de Seguridad informática reconocido",
  security_device_moved: "La llave de las copias pasó a otro equipo",
  security_device_reset: "Llave nueva para las copias",
  security_password_changed: "Contraseña de las copias cambiada",
  security_backup_sealed: "Copia anterior cifrada",
  security_rescue_enabled: "Rescate con Intranet® activado",
  security_rescue_requested: "Pidieron recuperar el acceso",
  security_rescue_approved: "Intranet® aprobó el rescate",
  security_rescue_rejected: "Intranet® rechazó el rescate",
  security_rescue_cancelled: "Rescate cancelado",
  security_rescue_done: "Rescate terminado: acceso en un equipo nuevo",
  security_denied: "Intento fallido en Seguridad informática",
  security_restore_started: "Empezó una restauración",
  security_restored: "Datos restaurados desde una copia",
  security_restore_done: "Restauración terminada",
  security_restore_cancelled: "Restauración sin terminar",
  payroll_ne_prepared: "Nómina electrónica preparada",
  payroll_ne_status: "Respuesta DIAN de nómina electrónica",
  payroll_ne_deleted: "Nota de ajuste de nómina (eliminar)",
  payroll_ne_export: "Nómina electrónica descargada",
  payroll_ne_settings: "Numeración de nómina electrónica",
  radian_event: "Evento RADIAN registrado",
  retention_table_updated: "Tabla de retención cambiada",
  payable_payment_deleted: "Pago anulado",
  payable_voided: "Cuenta por pagar anulada",
  payable_restored: "Cuenta por pagar restaurada",
  payable_file_uploaded: "Factura adjuntada",
  utility_service_created: "Servicio público registrado",
  utility_service_updated: "Servicio público editado",
  payroll_benefit_unpaid: "Pago de prestación anulado",
  signage_media_uploaded: "Pantallas TV: archivo subido",
  signage_media_deleted: "Pantallas TV: archivo eliminado",
  signage_playlist_created: "Pantallas TV: playlist creada",
  signage_playlist_updated: "Pantallas TV: playlist guardada",
  signage_playlist_deleted: "Pantallas TV: playlist eliminada",
  signage_screen_saved: "Pantallas TV: pantalla guardada",
  signage_screen_deleted: "Pantallas TV: pantalla eliminada",
  login: "Inicio de sesión",
  login_failed: "Contraseña incorrecta",
  login_pending: "Dispositivo nuevo en espera",
  login_blocked: "Intento desde dispositivo bloqueado",
  device_approved: "Dispositivo autorizado",
  device_rejected: "Dispositivo rechazado",
  device_revoked: "Dispositivo bloqueado",
  legacy_sessions_closed: "Sesiones anteriores cerradas",
  logout: "Cierre de sesión",
  password_changed: "Cambio de contraseña propio",
  password_reset: "Contraseña restablecida",
  channel_access: "Acceso a plataforma",
  channel_updated: "Asignación de plataforma",
  user_created: "Usuario creado",
  user_updated: "Usuario editado",
  user_enabled: "Cuenta activada",
  user_disabled: "Cuenta desactivada",
  user_deleted: "Usuario eliminado",
  task_created: "Tarea creada",
  task_updated: "Tarea actualizada",
  task_deleted: "Tarea eliminada",
  shift_created: "Turno programado",
  announcement_created: "Anuncio publicado",
  announcement_updated: "Anuncio editado",
  announcement_deleted: "Anuncio eliminado",
  reservation_created: "Reserva registrada",
  ical_feed_updated: "Calendario de plataforma actualizado",
  ical_cross_detected: "Fechas cruzadas entre plataformas",
  reservation_updated: "Reserva actualizada",
  reservation_deleted: "Reserva eliminada",
  reservation_payment: "Abono de reserva registrado",
  reservation_refund: "Devolución de reserva registrada",
  reservation_deposit_applied: "Abono aplicado a la cuenta",
  reservation_payment_voided: "Pago de reserva anulado",
  file_uploaded: "Documento agregado",
  file_deleted: "Documento eliminado",
  content_uploaded: "Pieza subida a la Biblioteca de contenido",
  content_folder_created: "Carpeta creada en la Biblioteca de contenido",
  content_folder_deleted: "Carpeta eliminada de la Biblioteca de contenido",
  content_folder_password: "Contraseña de carpeta de la Biblioteca",
  content_upload_link: "Link público de subida actualizado",
  phone_line_created: "Línea telefónica registrada",
  phone_line_updated: "Línea telefónica actualizada",
  phone_line_reassigned: "Línea telefónica reasignada",
  phone_line_deleted: "Línea telefónica eliminada",
  content_planned: "Pieza editorial programada",
  content_deleted: "Pieza eliminada del calendario",
  content_approved: "Pieza aprobada",
  restaurant_purchase: "Mercado registrado en Restaurante",
  restaurant_sale: "Venta registrada (descuento de inventario)",
  service_ticket_closed: "Mesa cobrada (venta registrada)",
  service_ticket_void: "Mesa anulada",
  service_item_void: "Plato anulado",
  service_dish_soldout: "Plato marcado como agotado",
  service_dish_available: "Plato disponible de nuevo",
  profile_updated: "Perfil actualizado",
  avatar_updated: "Foto de perfil actualizada",
  avatar_removed: "Foto de perfil eliminada",
  restaurant_waste: "Salida / Merma registrada",
  daily_menu_config_updated: "Ciclo del Menú del Día ajustado",
  daily_menu_swapped: "Días intercambiados en Menú del Día",
  daily_menu_updated: "Menú del Día editado",
  shop_sale: "Venta POS registrada",
  shop_sale_voided: "Venta POS anulada",
};

// =========================================================================
// NÚMEROS Y WHATSAPP
// =========================================================================
export interface PhoneLine {
  id: string;
  number: string;
  label: string;
  line_type: "whatsapp_business" | "whatsapp" | "llamadas";
  area: string;
  carrier: string;
  plan: "" | "prepago" | "pospago";
  device_assigned: number;
  device_brand: string;
  device_model: string;
  /** Completo para administración; enmascarado (últimos 4) para el resto. */
  device_imei: string;
  assignee_user_id: string | null;
  assignee_name: string;
  assignee_user_email?: string | null;
  assigned_since: string | null;
  status: "activo" | "sin_asignar" | "suspendido" | "baja";
  notes: string;
  created_at: string;
  updated_at: string;
  updated_by_name: string;
}

export interface PhoneLineAssignment {
  id: string;
  line_id: string;
  assignee_name: string;
  started_on: string | null;
  ended_on: string | null;
  changed_by_name: string;
  created_at: string;
}

export const PHONE_LINE_TYPE_LABELS: Record<PhoneLine["line_type"], string> = {
  whatsapp_business: "WhatsApp Business",
  whatsapp: "WhatsApp",
  llamadas: "Solo llamadas",
};

export const PHONE_STATUS_LABELS: Record<PhoneLine["status"], string> = {
  activo: "Activa",
  sin_asignar: "Sin asignar",
  suspendido: "Suspendida",
  baja: "Dada de baja",
};

export const PHONE_AREA_LABELS: Record<string, string> = {
  reservas: "Reservas",
  recepcion: "Recepción",
  restaurante: "Restaurante",
  eventos: "Eventos",
  tienda: "Tienda",
  mantenimiento: "Mantenimiento",
  gerencia: "Gerencia",
  general: "General",
};

/** Dígitos para wa.me / tel:. Un celular colombiano de 10 dígitos recibe el 57. */
export function phoneDigits(number: string): string {
  const digits = number.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("3")) return `57${digits}`;
  return digits;
}

// =========================================================================
// BANCO DE CONTENIDO
// =========================================================================
export interface ContentAssetItem {
  id: string;
  title: string;
  description: string;
  space: string;
  format: string;
  mood: string;
  tags: string;
  featured: number;
  storage_type: "r2" | "link";
  r2_key: string | null;
  external_url: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by: string;
  uploaded_by_name: string;
  created_at: string;
  folder_id: string | null;
  /** Ya tiene miniatura guardada. */
  has_thumb?: boolean;
}

export interface ContentFolderItem {
  id: string;
  name: string;
  parent_id: string | null;
  /** Solo llega a quien puede administrar la biblioteca. */
  upload_token: string | null;
  upload_enabled: number;
  created_by_name: string;
  created_at: string;
  /** La creó quien está mirando: solo esa persona le pone, cambia o quita la contraseña. */
  mine: boolean;
  has_password: boolean;
  /** Con contraseña y sin abrir en esta sesión: su contenido no llega. */
  locked: boolean;
  /** Se puede quitar la contraseña porque la cuenta de quien la creó ya no está activa. */
  can_reset: boolean;
}

export interface ContentStorageInfo {
  usedBytes: number;
  contentBytes: number;
  objectCount: number;
  freeTierBytes: number;
}

export function contentUploadLink(token: string): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://pazionart.com";
  return `${origin}/subir?t=${encodeURIComponent(token)}`;
}

export interface ChunkedUploadOptions {
  /** Token del link público; si falta se usa la sesión del equipo. */
  publicToken?: string;
  /** Datos extra que se guardan con la pieza (carpeta, título, espacio…). */
  meta?: Record<string, unknown>;
  onProgress?: (fraction: number) => void;
}

/**
 * Sube un archivo al banco de contenido por partes (directo a R2), así pasan
 * videos grandes del celular. Devuelve el id de la pieza creada.
 */
export async function uploadContentFileChunked(
  file: File,
  { publicToken, meta = {}, onProgress }: ChunkedUploadOptions = {}
): Promise<string> {
  const base = getApiBase();
  const qs = publicToken ? `?t=${encodeURIComponent(publicToken)}` : "";
  const sessionToken = publicToken ? null : getStoredToken();
  const authHeaders: Record<string, string> = sessionToken
    ? { Authorization: `Bearer ${sessionToken}` }
    : {};

  const postJson = async <T,>(path: string, body: unknown): Promise<T> => {
    const res = await fetch(`${base}${path}${qs}`, {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & {
      ok?: boolean;
      error?: string;
    };
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || "No se pudo completar la subida.");
    }
    return data;
  };

  const start = await postJson<{ key: string; uploadId: string; partSize: number }>(
    "/api/content/uploads/start",
    { fileName: file.name, size: file.size, mimeType: file.type, ...meta }
  );

  const sendPart = (partNumber: number, blob: Blob, loadedBefore: number) =>
    new Promise<{ partNumber: number; etag: string }>((resolve, reject) => {
      const params = new URLSearchParams({
        key: start.key,
        uploadId: start.uploadId,
        part: String(partNumber),
      });
      if (publicToken) params.set("t", publicToken);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${base}/api/content/uploads/part?${params.toString()}`);
      if (sessionToken) xhr.setRequestHeader("Authorization", `Bearer ${sessionToken}`);
      xhr.setRequestHeader("Content-Type", "application/octet-stream");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.min(0.99, (loadedBefore + e.loaded) / file.size));
        }
      };
      xhr.onload = () => {
        let data: { ok?: boolean; error?: string; partNumber?: number; etag?: string } = {};
        try {
          data = JSON.parse(xhr.responseText);
        } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && data.ok !== false && data.etag) {
          resolve({ partNumber: data.partNumber ?? partNumber, etag: data.etag });
        } else {
          reject(new Error(data.error || "Se cortó la subida. Intenta de nuevo."));
        }
      };
      xhr.onerror = () => reject(new Error("Sin conexión durante la subida."));
      xhr.send(blob);
    });

  const parts: { partNumber: number; etag: string }[] = [];
  try {
    const partSize = start.partSize;
    const total = Math.max(1, Math.ceil(file.size / partSize));
    for (let i = 0; i < total; i++) {
      const from = i * partSize;
      const blob = file.slice(from, Math.min(file.size, from + partSize));
      let attempt = 0;
      // Hasta 3 intentos por parte: las conexiones móviles se caen.
      for (;;) {
        try {
          parts.push(await sendPart(i + 1, blob, from));
          break;
        } catch (err) {
          attempt++;
          if (attempt >= 3) throw err;
          await new Promise((r) => setTimeout(r, 1500 * attempt));
        }
      }
    }
    const done = await postJson<{ id: string }>("/api/content/uploads/complete", {
      key: start.key,
      uploadId: start.uploadId,
      parts,
      fileName: file.name,
      ...meta,
    });
    onProgress?.(1);
    return done.id;
  } catch (err) {
    void postJson("/api/content/uploads/abort", {
      key: start.key,
      uploadId: start.uploadId,
    }).catch(() => {});
    throw err;
  }
}

/** Foto, video o enlace de la biblioteca puesto en una pieza. */
export type SocialAsset = Pick<ContentAssetItem, "id" | "title" | "storage_type" | "external_url" | "file_name" | "mime_type" | "size_bytes" | "has_thumb"> & { /** Notitas de revisión por corregir. */ notes?: number };

/** Pieza de la parrilla de contenido. `platform`: redes separadas por coma; vacío = actividad interna. */
export interface SocialPiece {
  id: string;
  title: string;
  platform: string;
  format: string;
  /** "AAAA-MM-DD" o "AAAA-MM-DDTHH:MM", hora de Colombia. */
  scheduled_date: string | null;
  status: "idea" | "produccion" | "revision" | "aprobado" | "publicado";
  assignee_id: string | null;
  assignee_name?: string | null;
  copy_text: string;
  /** En orden; lo que esté en una carpeta cerrada no llega. */
  assets?: SocialAsset[];
  published_url: string;
  review_notes: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ContentCopyItem {
  id: string;
  title: string;
  category: "caption" | "hashtags" | "whatsapp" | "historia" | "marca";
  lang: "es" | "en" | "bilingue";
  body: string;
  created_by: string;
  created_at: string;
}

export const CONTENT_SPACE_LABELS: Record<string, string> = {
  susurros: "Chalet Susurros",
  aroma: "Chalet Aroma",
  bruma: "Chalet Bruma",
  restaurante: "Restaurante Pazionart",
  fogon: "Fogón y Gastronomía",
  bosque: "Bosque y Santa Elena",
  eventos: "Eventos y Experiencias",
  general: "Marca General",
};

export const CONTENT_FORMAT_LABELS: Record<string, string> = {
  reel_9_16: "Reel / Story (9:16)",
  post_4_5: "Post Feed (4:5)",
  web_16_9: "Horizontal / Web (16:9)",
  audio: "Audio / Jingle",
  diseno: "Arte / Plantilla / PDF",
};

export const CONTENT_MOOD_LABELS: Record<string, string> = {
  romantico: "Romántico",
  neblina: "Neblina y Lluvia",
  amanecer: "Amanecer / Sol",
  gastronomia: "Gastronomía",
  temporada: "Temporada / Promo",
  general: "General",
};

export const CONTENT_STATUS_LABELS: Record<string, string> = {
  idea: "Idea",
  produccion: "En producción",
  revision: "Revisión Dirección",
  aprobado: "Aprobado",
  publicado: "Publicado",
};

// =========================================================================
// CONTROL DE RESTAURANTE (ESTILO LOGGRO)
// =========================================================================
export interface RestSupplier {
  id: string;
  name: string;
  category: string;
  contact_name: string;
  phone: string;
  delivery_days: string;
  notes: string;
  created_at: string;
}

export interface RestIngredient {
  id: string;
  name: string;
  category: string;
  unit: string;
  current_stock: number;
  min_stock: number;
  daily_usage: number;
  measured_daily_usage: number;
  effective_daily_usage: number;
  avg_cost_cop: number;
  supplier_id: string | null;
  supplier_name: string;
  last_purchase_at: string | null;
  days_remaining: number | null;
  depletion_date: string | null;
  stock_status: "critico" | "atencion" | "optimo";
  inventory_value_cop: number;
  notes: string;
}

export interface RestPurchaseLine {
  ingredientId: string;
  ingredientName: string;
  unit: string;
  qty: number;
  totalCop: number;
  unitCostCop: number;
}

export interface RestPurchase {
  id: string;
  purchase_date: string;
  supplier_id: string | null;
  supplier_name: string;
  payment_method: string;
  invoice_ref: string;
  total_cop: number;
  items: RestPurchaseLine[];
  notes: string;
  created_by_name: string;
  created_at: string;
}

export interface RestRecipeIngredientLine {
  ingredientId: string;
  ingredientName: string;
  unit: string;
  qty: number;
  unitCostCop: number;
  lineCostCop: number;
  currentStock: number;
}

export interface RestRecipe {
  id: string;
  name: string;
  category: string;
  sale_price_cop: number;
  ingredients: RestRecipeIngredientLine[];
  recipe_cost_cop: number;
  margin_cop: number;
  food_cost_pct: number;
  max_servings_available: number | null;
  prep_notes: string;
  /** Texto para el cliente en la carta (p. ej. «Soda de lychee»). */
  description?: string;
  /** JSON {label, values}: el cliente elige una (sabor, sopa…). */
  options_json?: string;
  /** Subtítulo dentro de la categoría en la carta (p. ej. «Infusiones»). */
  menu_group?: string;
}

export interface RestMovement {
  id: string;
  movement_type: "compra" | "venta_receta" | "merma" | "consumo_interno" | "ajuste";
  ingredient_id: string | null;
  ingredient_name: string;
  recipe_id: string | null;
  recipe_name: string;
  qty_delta: number;
  unit: string;
  cost_cop: number;
  revenue_cop: number;
  reason: string;
  actor_name: string;
  created_at: string;
}

export interface RestaurantOverviewData {
  summary: {
    totalInventoryValueCop: number;
    criticalCount: number;
    attentionCount: number;
    totalIngredients: number;
    monthPurchasesCop: number;
    monthRevenueCop: number;
    monthWasteCop: number;
    avgFoodCostPct: number;
  };
  ingredients: RestIngredient[];
  suppliers: RestSupplier[];
  purchases: RestPurchase[];
  recipes: RestRecipe[];
  movements: RestMovement[];
}

export const REST_CATEGORY_LABELS: Record<string, string> = {
  carnes: "Carnes y Truchas",
  verduras: "Verduras y Frutas",
  abarrotes: "Abarrotes y Granos",
  lacteos: "Lácteos y Quesos",
  licores: "Vinos y Licores",
  lena: "Leña y Carbón",
  cafe: "Café y Bebidas",
  aseo: "Empaques y Aseo",
  otros: "Otros",
};

export const REST_RECIPE_CATEGORIES: Record<string, string> = {
  menu_dia: "Menú del Día",
  entradas: "Entradas",
  fuertes: "Platos Fuertes",
  bebidas: "Bebidas y Vinos",
  postres: "Postres",
  desayunos: "Desayunos",
  eventos: "Eventos / Grupos",
  cargos: "Cargos y domicilios",
};

export interface DailyMenuConfig {
  cycle_label: string;
  week1_anchor_monday: string;
  cycle_months: number;
  whatsapp_number: string;
  instagram_handle: string;
  price_cop: number;
  lunch_hours: string;
  updated_at: string;
}

export interface DailyMenuSlot {
  id: string;
  week_no: 1 | 2;
  day_of_week: number; // 1..5
  day_name: string;
  soups: string[];
  proteins: string[];
  special_note: string;
  sides: string[];
  has_image: boolean;
  image_name: string;
  updated_by: string;
  updated_at: string;
}

export interface DailyMenuResponse {
  ok: boolean;
  todayBogota: string;
  currentWeekNo: 1 | 2;
  currentDayOfWeek: number;
  isWeekend: boolean;
  targetWeekNo: 1 | 2;
  targetDayOfWeek: number;
  config: DailyMenuConfig;
  todayMenu: DailyMenuSlot | null;
  menus: DailyMenuSlot[];
}

/** Abre un archivo protegido de la API (PDF, imagen) en una pestaña nueva. */
export async function openAuthedFile(path: string): Promise<void> {
  const token = getStoredToken();
  if (!token) throw new Error("Sesión no disponible.");
  const w = window.open("", "_blank");
  const res = await fetch(`${getApiBase()}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    w?.close();
    throw new Error("No se pudo abrir el archivo.");
  }
  const url = URL.createObjectURL(await res.blob());
  if (w) w.location.href = url;
  else window.location.href = url;
}

export async function fetchDailyMenuImageBlobUrl(menuId: string): Promise<string> {
  const token = getStoredToken();
  if (!token) throw new Error("Sesión no disponible.");
  const res = await fetch(
    `${getApiBase()}/api/restaurant/daily-menu/${encodeURIComponent(menuId)}/image`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error("No se pudo cargar la imagen del menú.");
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function downloadDailyMenuImage(slot: DailyMenuSlot): Promise<void> {
  const token = getStoredToken();
  if (!token) throw new Error("Sesión no disponible.");
  const res = await fetch(
    `${getApiBase()}/api/restaurant/daily-menu/${encodeURIComponent(slot.id)}/image?download=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error("No se pudo descargar la imagen.");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = slot.image_name || `Menu-del-Dia-Semana-${slot.week_no}-${slot.day_name}.jpg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Descarga el archivo de una pieza; `onProgress` recibe los bytes ya recibidos. */
export async function fetchContentAssetBlob(
  assetId: string,
  onProgress?: (loaded: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const token = getStoredToken();
  if (!token) throw new Error("Sesión no disponible.");
  const res = await fetch(
    `${getApiBase()}/api/content/assets/${encodeURIComponent(assetId)}/media`,
    { headers: { Authorization: `Bearer ${token}` }, signal }
  );
  if (!res.ok) throw new Error("No se pudo cargar el recurso.");
  if (!onProgress || !res.body) return res.blob();
  const reader = res.body.getReader();
  const chunks: BlobPart[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onProgress(loaded);
  }
  return new Blob(chunks, { type: res.headers.get("Content-Type") || "" });
}

export type ContentPreviewKind = "image" | "video" | "audio" | "pdf" | "text" | "link" | "other";

const CONTENT_EXT_TYPES: Record<string, [ContentPreviewKind, string]> = {
  jpg: ["image", "image/jpeg"],
  jpeg: ["image", "image/jpeg"],
  png: ["image", "image/png"],
  gif: ["image", "image/gif"],
  webp: ["image", "image/webp"],
  avif: ["image", "image/avif"],
  svg: ["image", "image/svg+xml"],
  mp4: ["video", "video/mp4"],
  m4v: ["video", "video/mp4"],
  mov: ["video", "video/quicktime"],
  webm: ["video", "video/webm"],
  mp3: ["audio", "audio/mpeg"],
  m4a: ["audio", "audio/mp4"],
  aac: ["audio", "audio/aac"],
  wav: ["audio", "audio/wav"],
  ogg: ["audio", "audio/ogg"],
  pdf: ["pdf", "application/pdf"],
  txt: ["text", "text/plain"],
  md: ["text", "text/plain"],
  csv: ["text", "text/csv"],
  json: ["text", "application/json"],
};

/** Qué vista previa admite una pieza: por su tipo y, si llegó genérico, por la extensión. */
export function contentPreviewType(asset: Pick<ContentAssetItem, "storage_type" | "mime_type" | "file_name">): { kind: ContentPreviewKind; mime: string } {
  if (asset.storage_type === "link") return { kind: "link", mime: "" };
  const mime = (asset.mime_type || "").toLowerCase();
  if (mime.startsWith("image/") && mime !== "image/heic" && mime !== "image/heif") return { kind: "image", mime };
  if (mime.startsWith("video/")) return { kind: "video", mime };
  if (mime.startsWith("audio/")) return { kind: "audio", mime };
  if (mime === "application/pdf") return { kind: "pdf", mime };
  if (mime.startsWith("text/") || mime === "application/json") return { kind: "text", mime };
  const ext = (asset.file_name || "").toLowerCase().split(".").pop() || "";
  const byExt = CONTENT_EXT_TYPES[ext];
  return byExt ? { kind: byExt[0], mime: byExt[1] } : { kind: "other", mime: mime || "application/octet-stream" };
}

export async function downloadContentAsset(
  asset: ContentAssetItem
): Promise<void> {
  if (asset.storage_type === "link" && asset.external_url) {
    window.open(asset.external_url, "_blank", "noopener,noreferrer");
    return;
  }
  const token = getStoredToken();
  if (!token) throw new Error("Sesión no disponible.");
  const res = await fetch(
    `${getApiBase()}/api/content/assets/${encodeURIComponent(asset.id)}/media?download=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error("No se pudo descargar el recurso.");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = asset.file_name || asset.title;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// =========================================================================
// TIENDA, BOUTIQUE & PUNTO DE VENTA (POS) CENTRALIZADO
// =========================================================================
export interface ShopProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  location: string;
  ownership: "propio" | "consignacion";
  supplier_name: string;
  sale_price_cop: number;
  cost_cop: number | null;
  profit_unit_cop: number | null;
  margin_pct: number | null;
  stock: number;
  min_stock: number;
  is_low_stock: boolean;
  has_photo: boolean;
  description: string;
  updated_at: string;
}

export interface ShopSaleItemLine {
  productId: string;
  sku: string;
  productName: string;
  qty: number;
  unitPriceCop: number;
  lineTotalCop: number;
  unitCostCop?: number;
  lineCostCop?: number;
  ownership?: string;
  supplierName?: string;
}

export interface ShopSaleRecord {
  id: string;
  receipt_no: string;
  sale_date: string;
  channel: string;
  payment_method: string;
  customer_name: string;
  customer_contact: string;
  subtotal_cop: number;
  discount_cop: number;
  total_cop: number;
  cost_cop: number | null;
  profit_cop: number | null;
  items: ShopSaleItemLine[];
  status: "completada" | "anulada";
  notes: string;
  seller_name: string;
  created_at: string;
}

export interface ShopMovement {
  id: string;
  movement_type: "venta" | "reposicion" | "ajuste" | "anulacion";
  product_id: string;
  product_name: string;
  qty_delta: number;
  unit_cost_cop: number;
  total_cop: number;
  reason: string;
  actor_name: string;
  created_at: string;
}

export interface ShopOverviewData {
  summary: {
    todaySalesCop: number;
    todayOrders: number;
    monthSalesCop: number;
    monthProfitCop: number | null;
    monthOrders: number;
    inventoryRetailValueCop: number;
    inventoryCostValueCop: number | null;
    lowStockCount: number;
    totalProducts: number;
    byPaymentMethod: Record<string, number>;
    byChannel: Record<string, number>;
    topProducts: Array<{ name: string; qty: number; revenue: number }>;
    consignmentSummary: Array<{
      supplier: string;
      units: number;
      salesCop: number;
      payoutCop: number;
    }>;
  };
  products: ShopProduct[];
  sales: ShopSaleRecord[];
  movements: ShopMovement[];
}

export const SHOP_CATEGORY_LABELS: Record<string, string> = {
  bolsos: "Bolsos y Marroquinería",
  colonias: "Colonias y Aromas",
  decoracion: "Decoración y Hogar",
  billeteras: "Billeteras y Accesorios",
  gourmet: "Café y Gourmet",
  textiles: "Textiles y Ropa",
  amenidades: "Amenidades Chalets",
  otros: "Otros",
};

export const SHOP_LOCATION_LABELS: Record<string, string> = {
  restaurante: "Restaurante",
  susurros: "Chalet Susurros",
  aroma: "Chalet Aroma",
  bruma: "Chalet Bruma",
  bodega: "Bodega / General",
  todos: "Todos los espacios",
};

export const SHOP_CHANNEL_LABELS: Record<string, string> = {
  restaurante: "Restaurante",
  susurros: "Chalet Susurros",
  aroma: "Chalet Aroma",
  bruma: "Chalet Bruma",
  whatsapp: "WhatsApp",
  redes: "Instagram / Redes",
};

export const SHOP_PAYMENT_LABELS: Record<string, string> = {
  transferencia: "Transferencia / Nequi",
  efectivo: "Efectivo",
  tarjeta: "Datafono / Tarjeta",
  wompi: "Link Wompi",
  cargo_chalet: "Cargo a Chalet",
};

/** La tienda responde en el mismo sitio; en modo invitado, en el servidor de la muestra. */
const shopBase = () => (isGuestMode() ? getApiBase() : "");

/** Lo que hizo un invitado y espera aprobación (o ya se decidió). */
export interface GuestChange {
  id: string;
  title: string;
  status: "pendiente" | "aplicando" | "aprobado" | "rechazado" | "error" | "vencido";
  result: string | null;
  createdAt: string;
  decidedAt: string | null;
}
export interface GuestChangeDetail extends GuestChange {
  guest: string;
  /** [campo, valor] en español. */
  details: [string, string][];
}

/** En modo invitado, un cambio que quedó por aprobar se avisa en la franja de arriba, venga de donde venga. */
export function noteGuestPending(data: unknown) {
  if ((data as { code?: string } | null)?.code === "guest_pending") window.dispatchEvent(new Event("pz-guest-pending"));
}

export async function shopFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${shopBase()}${path}`, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as T & {
    ok?: boolean;
    error?: string;
  };
  if (!res.ok || data.ok === false) {
    noteGuestPending(data);
    throw new Error(data.error || "No se pudo completar la operación en tienda.");
  }
  return data;
}

export async function fetchShopProductPhotoUrl(
  productId: string
): Promise<string> {
  const token = getStoredToken();
  if (!token) throw new Error("Sesión no disponible.");
  const res = await fetch(
    `${shopBase()}/api/shop/products/${encodeURIComponent(productId)}/photo`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error("Sin foto");
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function getApiBase(): string {
  return AUTH_API_BASE.replace(/\/$/, "");
}

export const DEVICE_ID_KEY = "pazionart_device_id";
/** Token de un inicio de sesión que espera la aprobación de Sergio. */
export const PENDING_TOKEN_KEY = "pazionart_pending_token";

/** Llave al azar de este navegador o app; con ella Sergio autoriza el dispositivo. */
export function getDeviceId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(DEVICE_ID_KEY);
    if (!id || !/^[A-Za-z0-9-]{16,80}$/.test(id)) {
      id = crypto.randomUUID();
      window.localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

export function setDeviceId(id: string | undefined | null): void {
  if (typeof window === "undefined" || !id) return;
  try {
    window.localStorage.setItem(DEVICE_ID_KEY, id);
  } catch {}
}

export interface DeviceHint {
  standalone: boolean;
  touch: boolean;
  mobile: boolean;
  platform: string;
  model: string;
}

/**
 * Datos del dispositivo para nombrarlo bien («app instalada», iPad, Android aunque el
 * navegador esté en modo escritorio y diga «Linux», y el modelo si Chrome lo da).
 */
export async function deviceHint(): Promise<DeviceHint> {
  if (typeof window === "undefined") return { standalone: false, touch: false, mobile: false, platform: "", model: "" };
  const nav = navigator as Navigator & {
    standalone?: boolean;
    userAgentData?: {
      platform?: string;
      mobile?: boolean;
      getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string; platform?: string }>;
    };
  };
  const hint: DeviceHint = {
    standalone: Boolean(nav.standalone) || window.matchMedia?.("(display-mode: standalone)").matches === true,
    touch: (navigator.maxTouchPoints || 0) > 1,
    mobile: Boolean(nav.userAgentData?.mobile),
    platform: nav.userAgentData?.platform || "",
    model: "",
  };
  try {
    const high = await Promise.race([
      nav.userAgentData?.getHighEntropyValues?.(["model", "platform"]),
      new Promise<undefined>((r) => window.setTimeout(() => r(undefined), 800)),
    ]);
    if (high?.platform) hint.platform = high.platform;
    if (high?.model) hint.model = high.model;
  } catch {}
  return hint;
}

export function getPendingToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(PENDING_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setPendingToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(PENDING_TOKEN_KEY, token);
    else window.localStorage.removeItem(PENDING_TOKEN_KEY);
  } catch {}
}

/**
 * Modo invitado: la llave vive solo en esta pestaña (sessionStorage), así no pisa la sesión de quien
 * ya usa la intranet en el mismo navegador.
 */
const GUEST_TOKEN_KEY = "pazionart_guest_token";

export function isGuestMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(window.sessionStorage.getItem(GUEST_TOKEN_KEY));
  } catch {
    return false;
  }
}

export const guestModeUrl = (key: string) => `${typeof window !== "undefined" ? window.location.origin : "https://pazionart.com"}/intranet#invitado=${key}`;

/** Si se llegó por un enlace de invitado, guarda la llave y la quita de la barra de direcciones. */
export function takeGuestLink(): boolean {
  if (typeof window === "undefined") return false;
  const m = window.location.hash.match(/^#invitado=([0-9a-f]{40})$/);
  if (!m) return false;
  try {
    window.sessionStorage.setItem(GUEST_TOKEN_KEY, `inv_${m[1]}`);
  } catch {
    return false;
  }
  window.history.replaceState(null, "", window.location.pathname);
  return true;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(GUEST_TOKEN_KEY) || window.localStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    // Salir del modo invitado no toca la sesión normal de este navegador.
    if (!token && window.sessionStorage.getItem(GUEST_TOKEN_KEY)) {
      window.sessionStorage.removeItem(GUEST_TOKEN_KEY);
      return;
    }
    if (token) window.localStorage.setItem(SESSION_TOKEN_KEY, token);
    else window.localStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {}
}

/** Error de la API con su código HTTP (0 = sin conexión). */
export class IntranetApiError extends Error {
  status: number;
  /** Respuesta completa del servidor (p. ej. «pending» al entrar desde un dispositivo nuevo). */
  data: Record<string, unknown>;
  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.name = "IntranetApiError";
    this.status = status;
    this.data = data;
  }
}

export async function intranetFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const deviceId = getDeviceId();
  if (deviceId && !headers.has("X-Device-Id")) headers.set("X-Device-Id", deviceId);
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(`${getApiBase()}${path}`, {
      ...options,
      headers,
    });
  } catch {
    const online = typeof navigator === "undefined" || navigator.onLine !== false;
    throw new IntranetApiError(online ? "No se pudo comunicar con el servidor. Intenta de nuevo." : "Sin conexión. Revisa tu señal e intenta de nuevo.", 0);
  }

  const data = (await res.json().catch(() => ({}))) as T & {
    ok?: boolean;
    error?: string;
  };

  if (!res.ok || data.ok === false) {
    noteGuestPending(data);
    throw new IntranetApiError(data.error || "No se pudo completar la solicitud.", res.status, data as Record<string, unknown>);
  }

  return data;
}

export async function openOrDownloadLibraryFile(
  file: LibraryFileItem,
  forceDownload = false
): Promise<void> {
  if (file.storage_type === "link" && file.external_url) {
    window.open(file.external_url, "_blank", "noopener,noreferrer");
    return;
  }
  const token = getStoredToken();
  if (!token) throw new Error("Sesión no disponible.");

  const res = await fetch(
    `${getApiBase()}/api/library/${encodeURIComponent(file.id)}/download${forceDownload ? "?download=1" : ""}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    throw new Error("No se pudo descargar el archivo.");
  }
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);

  if (
    !forceDownload &&
    ((file.mime_type.startsWith("image/") && !file.mime_type.includes("svg")) || file.mime_type === "application/pdf")
  ) {
    window.open(blobUrl, "_blank", "noopener,noreferrer");
  } else {
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = file.file_name || `${file.title}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

export async function fetchAnnouncementMediaBlobUrl(
  announcementId: string,
  fileId?: string,
  thumb = false
): Promise<string> {
  const token = getStoredToken();
  if (!token) throw new Error("Sesión no disponible.");
  const res = await fetch(
    `${getApiBase()}/api/announcements/${encodeURIComponent(announcementId)}/media${fileId ? "/" + encodeURIComponent(fileId) : ""}${thumb ? "?thumb=1" : ""}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error("No se pudo cargar el adjunto.");
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

/** Foto rayada de un comentario, como dirección temporal. */
export async function fetchCommentImageUrl(announcementId: string, commentId: string): Promise<string> {
  const res = await fetch(`${getApiBase()}/api/announcements/${encodeURIComponent(announcementId)}/comments/${encodeURIComponent(commentId)}/image`, {
    headers: { Authorization: `Bearer ${getStoredToken() || ""}` },
  });
  if (!res.ok) throw new Error("No se pudo cargar la foto.");
  return URL.createObjectURL(await res.blob());
}

/** Responde a la foto de un anuncio (o de un comentario) con un dibujo encima: queda como comentario. */
export async function sendAnnouncementDrawing(announcementId: string, blob: Blob, caption: string, parentId?: string): Promise<AnnouncementItem | null> {
  const form = new FormData();
  form.set("image", blob, "dibujo.jpg");
  form.set("body", caption);
  if (parentId) form.set("parentId", parentId);
  const res = await intranetFetch<{ announcement: AnnouncementItem | null }>(`/api/announcements/${encodeURIComponent(announcementId)}/comments`, { method: "POST", body: form });
  return res.announcement;
}

export async function downloadAnnouncementMedia(
  announcementId: string,
  fileName: string,
  fileId?: string
): Promise<void> {
  const token = getStoredToken();
  if (!token) throw new Error("Sesión no disponible.");
  const res = await fetch(
    `${getApiBase()}/api/announcements/${encodeURIComponent(announcementId)}/media${fileId ? "/" + encodeURIComponent(fileId) : ""}?download=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error("No se pudo descargar el adjunto.");
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = fileName || "adjunto";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

export function formatDateTimeBogota(iso: string | null | undefined): string {
  if (!iso) return "Sin registro";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Sin registro";
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/Bogota",
  }).format(d);
}

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
}

/** Primer nombre para saludar, conservando los emojis del nombre (ej. «ThommyEnergy! ⚡️»). */
export function greetingName(name: string): string {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  const emojis = parts.slice(1).filter((p) => /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\uFE0F\u200D\u20E3]+$/u.test(p));
  return [parts[0], ...emojis].join(" ");
}

/** Días laborados y vacaciones de la persona (GET /api/payroll/me/summary). */
export interface MyWorkSummary {
  today: string;
  startDate: string;
  contractType: "indefinido" | "fijo" | "prestacion";
  exitDate: string | null;
  service: { calendarDays: number; years: number; months: number; days: number };
  days360: number;
  unpaidDays: number;
  shifts: Record<"month" | "year" | "total", { days: number; hours: number }>;
  vacations: null | {
    earned: number;
    taken: number;
    requested: number;
    pending: number;
    yearsCompleted: number;
    completeDays: number;
    hasRight: boolean;
    rightFrom: string;
    nextYearAt: string;
    progress: number;
    overAccumulated: boolean;
    history: Array<{ id: string; from: string; to: string | null; days: number; status: "pendiente" | "aprobada" | "rechazada" }>;
  };
}

export function formatCop(amount: number | null | undefined): string {
  if (!amount) return "—";
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  const gb = bytes / (1024 * 1024 * 1024);
  return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
}

export function getTodayBogota(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
  }).format(new Date());
}

/** Inscrito de la Cena bajo las estrellas (GET /api/cena/registros, solo equipo). */
export interface CenaRegistro {
  id: string;
  created_at: string;
  full_name: string;
  phone: string;
  email: string;
  city: string;
  participation_types: string;
  participation_other: string;
  company_name: string;
  company_role: string;
  company_supports: string;
  company_support_other: string;
  volunteer_areas: string;
  volunteer_area_other: string;
  participate_again: string;
  contact_preference: string;
  comments: string;
  data_consent: boolean;
  photo_consent: boolean;
  source: string;
}

/** Registro y aceptación de huésped (GET /api/formularios/hospedaje, solo equipo). */
export interface RegistroHospedaje {
  id: string;
  created_at: string;
  full_name: string;
  doc_type: string;
  doc_number: string;
  phone: string;
  email: string;
  city: string;
  chalet: string;
  check_in: string;
  check_out: string;
  guests: number | null;
  accept_rules: boolean;
  data_consent: boolean;
  source: string;
}

/** Creador de formularios (módulo Formularios). */
export type FormFieldType =
  | "short_text"
  | "long_text"
  | "single_choice"
  | "multiple_choice"
  | "dropdown"
  | "number"
  | "date"
  | "email"
  | "phone"
  | "yes_no"
  | "rating"
  | "section";

export interface FormFieldOption {
  id: string;
  label: string;
}
export type FormRuleOp = "is" | "not" | "gte" | "lte" | "answered";
export type FormRuleAction = "show" | "message" | "end" | "notify";
/** Lo que acompaña el mensaje de una condición. */
export type FormItem =
  | { id: string; kind: "file"; name: string; mime: string; size: number }
  | { id: string; kind: "link"; name: string; url: string };
/** «Si responde… entonces…». La lógica está en workers/pazionart-auth/formularios.js. */
export interface FormRule {
  id: string;
  op: FormRuleOp;
  /** En preguntas con opciones, el id de la opción. */
  value: string;
  action: FormRuleAction;
  targets: string[];
  text: string;
  items?: FormItem[];
}
export interface FormField {
  id: string;
  type: FormFieldType;
  label: string;
  help?: string;
  required?: boolean;
  options?: FormFieldOption[];
  rules?: FormRule[];
}
export type FormStatus = "draft" | "open" | "closed";
export interface FormSummary {
  id: string;
  token: string;
  /** Link propio: pazionart.com/<slug>. */
  slug: string | null;
  title: string;
  description: string;
  status: FormStatus;
  created_by_name: string;
  created_at: string;
  updated_at: string;
  response_count: number;
}
export interface FormDef {
  id: string;
  token: string;
  /** Link propio: pazionart.com/<slug>. */
  slug: string | null;
  title: string;
  description: string;
  schema: FormField[];
  settings: Record<string, unknown>;
  status: FormStatus;
  created_at: string;
  updated_at: string;
  response_count: number;
}
/** Link para responder: el propio si tiene; si no, el largo (que siempre funciona). */
export function formLink(form: { token: string; slug: string | null }): string {
  return `${window.location.origin}/${form.slug || `formulario?f=${form.token}`}`;
}
/** Así queda el link que se escribe: sin tildes, espacios ni mayúsculas (igual que en el servidor). */
export function cleanFormSlug(raw: string): string {
  return raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
}
export interface FormResponseRow {
  id: string;
  created_at: string;
  answers: Record<string, string | string[]>;
}
