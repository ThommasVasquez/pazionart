import { intranetFetch } from "./intranet";
import type { ChatPerson, ChatTerms } from "./chat";

export type MeetingKind = "video" | "audio";
/** waiting: abierta sin nadie · live: en curso · processing/transcribed: preparando el acta · done: acta lista · empty: sin conversación · failed: no se pudo redactar. */
export type MeetingStatus = "waiting" | "live" | "processing" | "transcribed" | "done" | "empty" | "failed";

export interface MeetingPerson {
  userId: string;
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
  people: MeetingPerson[];
  resumen: string | null;
  actaError: string | null;
  canManage: boolean;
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

export const meetingsApi = {
  list: () => intranetFetch<MeetingsResponse>("/api/meetings"),
  get: (id: string) => intranetFetch<{ meeting: MeetingDetail }>(`/api/meetings/${encodeURIComponent(id)}`),
  create: (body: { title?: string; kind: MeetingKind; invite?: string[] | null; roomId?: string }) =>
    intranetFetch<{ id: string }>("/api/meetings", { method: "POST", body: JSON.stringify(body) }),
  join: (id: string) =>
    intranetFetch<{ token: string; kind: MeetingKind; title: string; host: boolean }>(`/api/meetings/${encodeURIComponent(id)}/join`, { method: "POST" }),
  end: (id: string) => intranetFetch<{ status: MeetingStatus }>(`/api/meetings/${encodeURIComponent(id)}/end`, { method: "POST" }),
  acta: (id: string) => intranetFetch<{ acta: MeetingActa | null }>(`/api/meetings/${encodeURIComponent(id)}/acta`, { method: "POST" }),
};

/** Pide entrar a una reunión desde cualquier parte de la intranet (lo atiende MeetingHost). */
export function joinMeeting(id: string) {
  window.dispatchEvent(new CustomEvent("pz-meeting-join", { detail: id }));
}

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
  out.push("Acta redactada con IA (Gemini) a partir de la transcripción de la reunión. Revísala antes de compartirla fuera del equipo.");
  return out.join("\n");
}
