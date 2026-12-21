import { getApiBase, getStoredToken, intranetFetch } from "./intranet";

/** Centro de mensajes: tipos y llamadas al servidor. */

export type ChatAccess = "open" | "member" | "hidden";

export interface ChatPerson {
  id: string;
  name: string;
  avatarUrl: string | null;
  jobTitle: string;
}

export interface ChatRoom {
  id: string;
  parentId: string | null;
  parentTitle: string | null;
  title: string;
  topic: string;
  visibility: "public" | "private";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  lastSeq: number;
  unread: number;
  muted: boolean;
  /** open: pública · member: integrante de una privada · hidden: Dirección en modo invisible */
  access: ChatAccess;
  members: string[] | null;
  canManage: boolean;
  /** Menciones a mí sin leer en esta sala. */
  mentions?: number;
  last?: { userId: string; kind: string; text: string; at: string } | null;
}

export interface ChatFile {
  name: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
}

export type ChatKind = "text" | "image" | "file" | "voice" | "system";

export interface ChatMessage {
  id: number;
  seq: number;
  userId: string;
  kind: ChatKind;
  text: string;
  replyTo: number | null;
  file: ChatFile | null;
  durationMs: number | null;
  transcript: string | null;
  createdAt: string;
  deleted: boolean;
  /** Solo en este equipo: mensaje que se está enviando o que falló. */
  /** Personas mencionadas con «@Nombre». */
  mentions?: string[];
  tempId?: string;
  failed?: string;
  localUrl?: string;
}

export interface ChatReceipt {
  /** sent: enviado · delivered: entregado a todos · read: leído (o escuchado) por todos */
  s: "sent" | "delivered" | "read";
  r: number;
  t: number;
}

/** Normas de uso aceptadas: versión y fecha (0 y null si todavía no). */
export interface ChatTerms {
  version: number;
  at: string | null;
}

export interface ChatRoomsResponse {
  rooms: ChatRoom[];
  people: ChatPerson[];
  me: { id: string; oversight: boolean; terms: ChatTerms };
  /** Versión vigente de las normas de uso. */
  termsVersion: number;
  unreadTotal: number;
  serverTime: string;
}

export interface ChatMessagesResponse {
  room: ChatRoom;
  messages: ChatMessage[];
  changed: ChatMessage[];
  replies: ChatMessage[];
  receipts: Record<string, ChatReceipt>;
  lastSeq: number;
  hasMore: boolean;
  serverTime: string;
}

export interface ChatInfoPerson {
  userId: string;
  deliveredAt: string | null;
  readAt: string | null;
  heardAt: string | null;
  heardVia: "play" | "text" | null;
}

/**
 * *texto* va en negrita, como en WhatsApp: el asterisco abre al inicio o después
 * de un espacio o signo, y cierra antes de un espacio, signo o el final.
 */
const CHAT_BOLD = /(^|[\s(¡¿"'«[{_~-])\*(?=\S)([^*\n]*?\S)\*(?=$|[\s.,;:!?)"'»\]}…_~-])/g;

export function chatBoldParts(text: string): { text: string; bold: boolean }[] {
  const out: { text: string; bold: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(CHAT_BOLD)) {
    const start = (m.index ?? 0) + m[1].length;
    if (start > last) out.push({ text: text.slice(last, start), bold: false });
    out.push({ text: m[2], bold: true });
    last = start + m[2].length + 2;
  }
  if (last < text.length) out.push({ text: text.slice(last), bold: false });
  return out;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Busca «@Nombre» de las personas dadas; si un nombre contiene a otro, gana el más largo. */
export function chatMentionRegex(names: string[]): RegExp | null {
  const list = [...new Set(names.filter(Boolean))].sort((a, b) => b.length - a.length);
  return list.length ? new RegExp(`@(${list.map(escapeRe).join("|")})`, "g") : null;
}

/** A quiénes nombra el texto (de las personas que reciben la sala). */
export function chatMentionIds(text: string, people: ChatPerson[]): string[] {
  if (!text.includes("@")) return [];
  const re = chatMentionRegex(people.map((p) => p.name));
  if (!re) return [];
  const found = new Set(Array.from(text.matchAll(re), (m) => m[1]));
  return people.filter((p) => found.has(p.name)).map((p) => p.id);
}

/** Para vistas previas: el texto sin los asteriscos de la negrita. */
export const stripChatFormat = (text: string) => text.replace(CHAT_BOLD, "$1$2");

const enc = encodeURIComponent;

export const chatApi = {
  rooms: () => intranetFetch<ChatRoomsResponse>("/api/chat/rooms"),
  acceptTerms: (version: number) =>
    intranetFetch<{ terms: ChatTerms }>("/api/chat/terms", { method: "POST", body: JSON.stringify({ version }) }),
  messages: (roomId: string, params: Record<string, string | number | undefined>) => {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => `${k}=${enc(String(v))}`)
      .join("&");
    return intranetFetch<ChatMessagesResponse>(`/api/chat/rooms/${enc(roomId)}/messages${q ? `?${q}` : ""}`);
  },
  sendText: (roomId: string, text: string, replyTo: number | null, mentions: string[] = []) =>
    intranetFetch<{ message: ChatMessage; receipt: ChatReceipt | null }>(`/api/chat/rooms/${enc(roomId)}/messages`, {
      method: "POST",
      body: JSON.stringify({ text, replyTo, mentions }),
    }),
  sendFile: (roomId: string, form: FormData) =>
    intranetFetch<{ message: ChatMessage; receipt: ChatReceipt | null }>(`/api/chat/rooms/${enc(roomId)}/messages`, {
      method: "POST",
      body: form,
    }),
  createRoom: (body: { title: string; topic?: string; visibility: "public" | "private"; members?: string[]; parentId?: string | null }) =>
    intranetFetch<{ id: string }>("/api/chat/rooms", { method: "POST", body: JSON.stringify(body) }),
  updateRoom: (roomId: string, body: Record<string, unknown>) =>
    intranetFetch<{ ok: boolean }>(`/api/chat/rooms/${enc(roomId)}`, { method: "PATCH", body: JSON.stringify(body) }),
  join: (roomId: string) => intranetFetch<{ ok: boolean }>(`/api/chat/rooms/${enc(roomId)}/join`, { method: "POST" }),
  remove: (messageId: number) => intranetFetch<{ ok: boolean }>(`/api/chat/messages/${messageId}`, { method: "DELETE" }),
  heard: (messageId: number) => intranetFetch<{ ok: boolean }>(`/api/chat/messages/${messageId}/heard`, { method: "POST" }),
  transcript: (messageId: number) =>
    intranetFetch<{ transcript: string }>(`/api/chat/messages/${messageId}/transcript`, { method: "POST" }),
  info: (messageId: number) => intranetFetch<{ kind: ChatKind; people: ChatInfoPerson[] }>(`/api/chat/messages/${messageId}/info`),
};

/** Los archivos del chat piden sesión: se bajan una vez y se guardan como enlace local mientras la página esté abierta. */
const blobUrls = new Map<number, Promise<string>>();

export function chatFileUrl(messageId: number): Promise<string> {
  let p = blobUrls.get(messageId);
  if (!p) {
    p = (async () => {
      const token = getStoredToken();
      const res = await fetch(`${getApiBase()}/api/chat/messages/${messageId}/file`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("No se pudo abrir el archivo.");
      return URL.createObjectURL(await res.blob());
    })();
    p.catch(() => blobUrls.delete(messageId));
    blobUrls.set(messageId, p);
  }
  return p;
}

export async function downloadChatFile(messageId: number, name: string): Promise<void> {
  const url = await chatFileUrl(messageId);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

export function formatDuration(ms: number | null | undefined): string {
  const s = Math.max(0, Math.round((ms || 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const TZ = "America/Bogota";

export function chatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-CO", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
}

function bogotaDay(d: Date): string {
  return d.toLocaleDateString("en-CA", { timeZone: TZ });
}

/** «Hoy», «Ayer» o la fecha corta. */
export function chatDay(iso: string): string {
  const d = new Date(iso);
  const today = bogotaDay(new Date());
  const yesterday = bogotaDay(new Date(Date.now() - 86400000));
  const day = bogotaDay(d);
  if (day === today) return "Hoy";
  if (day === yesterday) return "Ayer";
  return d.toLocaleDateString("es-CO", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
}

export function chatDayKey(iso: string): string {
  return bogotaDay(new Date(iso));
}

/** Hora corta para la lista: hora si es de hoy, «Ayer» o la fecha. */
export function chatListTime(iso: string): string {
  const day = chatDay(iso);
  if (day === "Hoy") return chatTime(iso);
  if (day === "Ayer") return "Ayer";
  return new Date(iso).toLocaleDateString("es-CO", { timeZone: TZ, day: "numeric", month: "short" });
}

export function chatWhen(iso: string): string {
  const day = chatDay(iso);
  return `${day === "Hoy" || day === "Ayer" ? day.toLowerCase() : day} · ${chatTime(iso)}`;
}
