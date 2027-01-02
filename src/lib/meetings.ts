import { intranetFetch } from "./intranet";
import type { ChatPerson, ChatTerms } from "./chat";

export type MeetingKind = "video" | "audio";
/** scheduled: programada para más tarde (sin sala aún) · waiting: abierta sin nadie · live: en curso · processing/transcribed: preparando el acta · done: acta lista · empty: sin conversación · failed: no se pudo redactar. */
export type MeetingStatus = "scheduled" | "waiting" | "live" | "processing" | "transcribed" | "done" | "empty" | "failed";

/** Un punto del orden del día: tema y minutos que se le dan. */
export interface AgendaItem {
  title: string;
  minutes: number;
}

export interface MeetingPerson {
  userId: string;
  joinedAt: string | null;
  leftAt: string | null;
}

/** Alguien que entró por enlace, sin cuenta. */
export interface MeetingGuest {
  name: string;
  joinedAt: string | null;
  leftAt: string | null;
}

export interface Meeting {
  id: string;
  title: string;
  kind: MeetingKind;
  status: MeetingStatus;
  /** Se puede entrar (abierta hace menos de 12 horas y sin terminar). */
  open: boolean;
  roomId: string | null;
  createdBy: string;
  /** null: todo el equipo. */
  invited: string[] | null;
  startedAt: string;
  liveAt: string | null;
  endedAt: string | null;
  /** Programada para más tarde (ISO) o null. */
  scheduledAt: string | null;
  /** Duración estimada en minutos, o null = tiempo libre. */
  plannedMinutes: number | null;
  /** Orden del día. */
  agenda: AgendaItem[];
  people: MeetingPerson[];
  guests: MeetingGuest[];
  /** Tiene un enlace activo para personas sin cuenta. */
  guestLink: boolean;
  resumen: string | null;
  actaError: string | null;
  canManage: boolean;
  /** La abrí yo: decido quién del equipo entra. */
  doorkeeper: boolean;
}

export interface MeetingActa {
  resumen: string;
  temas: { titulo: string; detalle: string }[];
  decisiones: string[];
  tareas: { tarea: string; responsable: string; fecha: string }[];
  pendientes: string[];
  proxima_reunion: string;
  generada: string;
}

export interface MeetingLine {
  t: string;
  name: string;
  userId: string;
  text: string;
}

export interface MeetingDetail extends Meeting {
  acta: MeetingActa | null;
  transcript: MeetingLine[];
}

export interface MeetingsResponse {
  ready: boolean;
  meetings: Meeting[];
  people: ChatPerson[];
  me: { id: string; oversight: boolean; terms: ChatTerms };
  termsVersion: number;
}

/** Alguien del equipo que espera a que lo dejen entrar. */
export interface MeetingKnock {
  userId: string;
  name: string;
  askedAt: string;
}

export interface JoinResponse {
  /** Sin token: está esperando a que lo acepten (waiting) o no lo aceptaron (denied). */
  token?: string;
  waiting?: boolean;
  denied?: boolean;
  hostName?: string;
  kind: MeetingKind;
  title: string;
  host: boolean;
  /** Decide quién entra. */
  doorkeeper: boolean;
  agenda: AgendaItem[];
  plannedMinutes: number | null;
}

export const meetingsApi = {
  list: () => intranetFetch<MeetingsResponse>("/api/meetings"),
  get: (id: string) => intranetFetch<{ meeting: MeetingDetail }>(`/api/meetings/${encodeURIComponent(id)}`),
  create: (body: {
    title?: string;
    kind: MeetingKind;
    invite?: string[] | null;
    roomId?: string;
    scheduledAt?: string | null;
    plannedMinutes?: number | null;
    agenda?: AgendaItem[];
    /** Con enlace para personas sin cuenta. */
    guests?: boolean;
  }) => intranetFetch<{ id: string; scheduled?: boolean }>("/api/meetings", { method: "POST", body: JSON.stringify(body) }),
  /** Cambia una reunión programada que aún no se ha iniciado. */
  update: (id: string, body: { title: string; kind: MeetingKind; invite: string[] | null; scheduledAt: string | null; plannedMinutes: number | null; agenda: AgendaItem[] }) =>
    intranetFetch<{ ok: boolean }>(`/api/meetings/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) }),
  /** Orden del día sugerido por la IA (Gemini). */
  agendaSuggest: (body: { title?: string; notes?: string; plannedMinutes?: number | null }) =>
    intranetFetch<{ agenda: AgendaItem[] }>("/api/meetings/agenda-suggest", { method: "POST", body: JSON.stringify(body) }),
  /** Inicia una reunión programada: abre la sala para entrar. */
  start: (id: string) => intranetFetch<{ ok: boolean }>(`/api/meetings/${encodeURIComponent(id)}/start`, { method: "POST" }),
  /** Entra o, si quien abrió la reunión debe aceptar, queda esperando. `ask`: la persona acaba de tocar «Entrar». */
  join: (id: string, ask: boolean) =>
    intranetFetch<JoinResponse>(`/api/meetings/${encodeURIComponent(id)}/join`, { method: "POST", body: JSON.stringify({ ask }) }),
  cancelJoin: (id: string) => intranetFetch<{ ok: boolean }>(`/api/meetings/${encodeURIComponent(id)}/join`, { method: "DELETE" }),
  /** Quiénes esperan a que los acepten (solo para quien abrió la reunión). */
  knocks: (id: string) => intranetFetch<{ knocks: MeetingKnock[] }>(`/api/meetings/${encodeURIComponent(id)}/knocks`),
  answerKnocks: (id: string, userIds: string[], admit: boolean) =>
    intranetFetch<{ knocks: MeetingKnock[] }>(`/api/meetings/${encodeURIComponent(id)}/knocks`, { method: "POST", body: JSON.stringify({ userIds, admit }) }),
  /** Enlace para personas sin cuenta: lo crea o devuelve el que ya hay. */
  guestLink: (id: string) =>
    intranetFetch<{ key: string; title: string; scheduledAt: string | null }>(`/api/meetings/${encodeURIComponent(id)}/guest-link`, { method: "POST" }),
  revokeGuestLink: (id: string) => intranetFetch<{ key: null }>(`/api/meetings/${encodeURIComponent(id)}/guest-link`, { method: "DELETE" }),
  end: (id: string) => intranetFetch<{ status: MeetingStatus }>(`/api/meetings/${encodeURIComponent(id)}/end`, { method: "POST" }),
  acta: (id: string) => intranetFetch<{ acta: MeetingActa | null }>(`/api/meetings/${encodeURIComponent(id)}/acta`, { method: "POST" }),
};

/** Pide entrar a una reunión desde cualquier parte de la intranet (lo atiende MeetingHost). */
export function joinMeeting(id: string) {
  window.dispatchEvent(new CustomEvent("pz-meeting-join", { detail: id }));
}

/** La clave va después del «#»: el navegador no la envía al servidor ni la deja en registros. */
export const guestUrl = (key: string) => `${window.location.origin}/reunion#${key}`;

/** El acta como texto para copiar, compartir o descargar. */
export function actaText(m: Pick<Meeting, "title" | "startedAt" | "liveAt">, acta: MeetingActa, attendees: string[]): string {
  const day = new Date(m.liveAt || m.startedAt).toLocaleString("es-CO", { dateStyle: "full", timeStyle: "short", timeZone: "America/Bogota" });
  const out: string[] = [`ACTA DE REUNIÓN — ${m.title}`, day, ""];
  if (attendees.length) out.push(`Asistentes: ${attendees.join(", ")}`, "");
  out.push("RESUMEN", acta.resumen, "");
  if (acta.temas.length) out.push("TEMAS", ...acta.temas.map((x) => `• ${x.titulo}: ${x.detalle}`), "");
  if (acta.decisiones.length) out.push("DECISIONES", ...acta.decisiones.map((x) => `• ${x}`), "");
  if (acta.tareas.length)
    out.push("TAREAS", ...acta.tareas.map((x) => `• ${x.tarea}${x.responsable ? ` — ${x.responsable}` : ""}${x.fecha ? ` (${x.fecha})` : ""}`), "");
  if (acta.pendientes.length) out.push("PENDIENTES", ...acta.pendientes.map((x) => `• ${x}`), "");
  if (acta.proxima_reunion) out.push(`Próxima reunión: ${acta.proxima_reunion}`, "");
  out.push("Acta redactada con la IA de ENERGYSOFTmedia® a partir de la transcripción de la reunión. Revísala antes de compartirla fuera del equipo.");
  return out.join("\n");
}
