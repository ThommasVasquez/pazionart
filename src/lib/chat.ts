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
  /** Icono: un emoji o la URL de una foto. */
  icon?: string | null;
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
  /** Puede cambiar el icono (en un chat directo, cualquiera de los dos). */
  canIcon?: boolean;
  /** Menciones a mí sin leer en esta sala. */
  mentions?: number;
  /** Chat directo entre dos personas (members trae a las dos). */
  direct?: boolean;
  /** Fijado arriba de la lista (cuándo se fijó). */
  pinned?: string | null;
  /** Marcado a mano como no leído. */
  markedUnread?: boolean;
  /** Quienes están escribiendo o grabando ahora. */
  typing?: ChatTyping[];
  last?: { userId: string; kind: string; text: string; at: string; receipt?: ChatReceipt } | null;
}

// Borradores: lo que se escribió y no se envió, por persona y conversación (solo en este equipo).
const draftKey = (meId: string, roomId: string) => `pz-chat-draft:${meId}:${roomId}`;
export function chatDraft(meId: string, roomId: string): string {
  try {
    return localStorage.getItem(draftKey(meId, roomId)) || "";
  } catch {
    return "";
  }
}
export function saveChatDraft(meId: string, roomId: string, text: string) {
  try {
    if (text.trim()) localStorage.setItem(draftKey(meId, roomId), text);
    else localStorage.removeItem(draftKey(meId, roomId));
  } catch {
    /* sin almacenamiento */
  }
  window.dispatchEvent(new CustomEvent("pz-chat-draft"));
}
export function chatDrafts(meId: string): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const pre = `pz-chat-draft:${meId}:`;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(pre)) out[k.slice(pre.length)] = localStorage.getItem(k) || "";
    }
  } catch {
    /* sin almacenamiento */
  }
  return out;
}

export interface ChatTyping {
  userId: string;
  state: "text" | "voice";
}

export interface ChatSearchHit {
  id: number;
  seq: number;
  userId: string;
  kind: ChatKind;
  text: string;
  at: string;
}

export interface ChatFile {
  name: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
}

export type ChatKind = "text" | "image" | "file" | "voice" | "system" | "call";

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
  /** Mensaje de llamada: la reunión a la que lleva. */
  meetingId?: string | null;
  createdAt: string;
  deleted: boolean;
  /** Solo en este equipo: mensaje que se está enviando o que falló. */
  /** Personas mencionadas con «@Nombre». */
  mentions?: string[];
  reactions?: ChatReaction[];
  editedAt?: string | null;
  forwarded?: boolean;
  /** Quien lo envió quitó la tarjeta del link. */
  noPreview?: boolean;
  /** Tarjeta del primer link (null: la página no tiene; sin definir: hay que pedirla). */
  link?: ChatLink | null;
  tempId?: string;
  failed?: string;
  localUrl?: string;
}

/** Vista previa de un link: lo que la página dice de sí misma. */
export interface ChatLink {
  title: string;
  description: string;
  site: string;
  video: boolean;
  image: string | null;
  width: number | null;
  height: number | null;
}

/** Una reacción y quiénes la pusieron (cada persona pone una sola). */
export interface ChatReaction {
  emoji: string;
  users: string[];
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
  /** Reuniones en curso que la persona puede ver. */
  meetingsLive?: number;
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
  typing?: ChatTyping[];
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
 * Formato como en WhatsApp: *negrita*, _cursiva_, ~tachado~, `código` y ```monoespaciado```.
 * La marca abre al inicio o después de un espacio o signo, y cierra antes de un espacio, signo o el final.
 */
export type ChatFmtNode = { t: "text"; v: string } | { t: "b" | "i" | "s"; c: ChatFmtNode[] } | { t: "code" | "mono"; v: string };

const FMT_MARKS: [string, "b" | "i" | "s"][] = [
  ["\\*", "b"],
  ["_", "i"],
  ["~", "s"],
];
const fmtRe = (m: string) => new RegExp(`(^|[\\s(¡¿"'«[{*_~-])${m}(?=\\S)([^${m}\\n]*?\\S)${m}(?=$|[\\s.,;:!?)"'»\\]}…*_~-])`);

function parseInline(text: string, depth = 0): ChatFmtNode[] {
  if (!text) return [];
  if (depth > 3) return [{ t: "text", v: text }];
  let best: { at: number; len: number; inner: string; kind: "b" | "i" | "s" } | null = null;
  for (const [m, kind] of FMT_MARKS) {
    const mm = fmtRe(m).exec(text);
    if (!mm) continue;
    const at = mm.index + mm[1].length;
    if (!best || at < best.at) best = { at, len: mm[0].length - mm[1].length, inner: mm[2], kind };
  }
  if (!best) return [{ t: "text", v: text }];
  return [
    ...(best.at > 0 ? [{ t: "text" as const, v: text.slice(0, best.at) }] : []),
    { t: best.kind, c: parseInline(best.inner, depth + 1) },
    ...parseInline(text.slice(best.at + best.len), depth),
  ];
}

export function chatFormat(text: string): ChatFmtNode[] {
  const out: ChatFmtNode[] = [];
  let last = 0;
  for (const mm of text.matchAll(/```([\s\S]+?)```|`([^`\n]+)`/g)) {
    const at = mm.index ?? 0;
    if (at > last) out.push(...parseInline(text.slice(last, at)));
    out.push(mm[1] !== undefined ? { t: "mono", v: mm[1].replace(/^\n|\n$/g, "") } : { t: "code", v: mm[2] });
    last = at + mm[0].length;
  }
  if (last < text.length) out.push(...parseInline(text.slice(last)));
  return out;
}

/**
 * Accesos directos a módulos. Se guardan como [[modulo|Nombre]]; al escribir se ven como «#Nombre».
 * El nombre viaja en el mensaje para que avisos, búsqueda y listas lo muestren sin saber de módulos.
 */
export interface ChatShortcut {
  id: string;
  label: string;
}
export const CHAT_SHORTCUT_RE = /(\[\[[a-z_]{2,30}\|[^\][|\n]{1,60}\]\])/g;
export function parseShortcut(part: string): ChatShortcut | null {
  const m = /^\[\[([a-z_]{2,30})\|([^\][|\n]{1,60})\]\]$/.exec(part);
  return m ? { id: m[1], label: m[2] } : null;
}
/** «#Cierre de caja» → [[cash|Cierre de caja]]. Si un nombre contiene a otro, gana el más largo. */
export function encodeShortcuts(text: string, list: ChatShortcut[]): string {
  if (!text.includes("#") || !list.length) return text;
  const byLabel = new Map(list.map((s) => [s.label.toLowerCase(), s]));
  const names = list.map((s) => escapeRe(s.label)).sort((a, b) => b.length - a.length);
  return text.replace(new RegExp(`(^|[^\\p{L}\\p{N}#&/])#(${names.join("|")})(?![\\p{L}\\p{N}])`, "giu"), (all, before: string, name: string) => {
    const s = byLabel.get(name.toLowerCase());
    return s ? `${before}[[${s.id}|${s.label}]]` : all;
  });
}
export const decodeShortcuts = (text: string) => text.replace(CHAT_SHORTCUT_RE, (p) => `#${parseShortcut(p)?.label ?? ""}`);

const flatFormat = (nodes: ChatFmtNode[]): string => nodes.map((n) => ("v" in n ? n.v : flatFormat(n.c))).join("");

/** Para vistas previas: el texto sin las marcas de formato. */
export const stripChatFormat = (text: string) => flatFormat(chatFormat((text || "").replace(CHAT_SHORTCUT_RE, (p) => parseShortcut(p)?.label ?? "")));

/** Direcciones web dentro de un texto: con https:// o empezando por www. */
export const CHAT_LINK_RE = /((?:https?:\/\/|\bwww\.)[^\s<]+)/gi;
/** La dirección sin la puntuación que la sigue: «mira https://x.co.» → https://x.co */
export function trimLink(raw: string): string {
  return raw.replace(/[.,;:!?'"»”)\]}*_~`]+$/, (end) => (end[0] === ")" && raw.includes("(") ? ")" : ""));
}
export const linkHref = (raw: string) => (/^www\./i.test(raw) ? `https://${raw}` : raw);
/** El primer link de un mensaje, que es el que lleva tarjeta (la misma regla que links.js en el servidor). */
export function firstLink(text: string): string | null {
  const m = /(?:^|[^\w@./-])((?:https?:\/\/|www\.)[^\s<]+)/i.exec(text);
  const raw = m && trimLink(m[1]);
  return raw && /\.[a-z]/i.test(raw) ? linkHref(raw) : null;
}

/** La otra persona de un chat directo. */
export function chatPeerId(room: ChatRoom, meId: string): string | null {
  return room.direct ? (room.members || []).find((id) => id !== meId) || null : null;
}

/** Nombre visible de una sala: en un chat directo, la otra persona (o «Ana y Camilo» en modo invisible). */
export function chatRoomTitle(room: ChatRoom, meId: string, nameOf: (id: string) => string | undefined): string {
  if (!room.direct) return room.title;
  if (room.access === "hidden") return (room.members || []).map((id) => nameOf(id) || "Alguien").join(" y ");
  return nameOf(chatPeerId(room, meId) || "") || "Chat directo";
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Busca «@Nombre» de las personas dadas; si un nombre contiene a otro, gana el más largo. */
export function chatMentionRegex(names: string[]): RegExp | null {
  const list = [...new Set(names.filter(Boolean))].sort((a, b) => b.length - a.length);
  return list.length ? new RegExp(`@(${list.map(escapeRe).join("|")})`, "g") : null;
}

/** «@todos»: menciona a todos los que reciben la sala (no existe en chats directos). */
export const CHAT_MENTION_ALL = "all";
export const CHAT_MENTION_ALL_NAME = "todos";
const MENTION_ALL_RE = /(^|[^\w@.])@todos\b/i;

/** A quiénes nombra el texto (de las personas que reciben la sala; "all" si dice «@todos»). */
export function chatMentionIds(text: string, people: ChatPerson[], allowAll = false): string[] {
  if (!text.includes("@")) return [];
  const all = allowAll && MENTION_ALL_RE.test(text) ? [CHAT_MENTION_ALL] : [];
  const re = chatMentionRegex(people.map((p) => p.name));
  if (!re) return all;
  const found = new Set(Array.from(text.matchAll(re), (m) => m[1]));
  return [...all, ...people.filter((p) => found.has(p.name)).map((p) => p.id)];
}


const enc = encodeURIComponent;

export const chatApi = {
  rooms: () => intranetFetch<ChatRoomsResponse>("/api/chat/rooms"),
  direct: (userId: string) => intranetFetch<{ id: string }>("/api/chat/direct", { method: "POST", body: JSON.stringify({ userId }) }),
  react: (messageId: number, emoji: string) =>
    intranetFetch<{ reactions: ChatReaction[] }>(`/api/chat/messages/${messageId}/react`, { method: "POST", body: JSON.stringify({ emoji }) }),
  edit: (messageId: number, text: string, mentions: string[]) =>
    intranetFetch<{ message: ChatMessage }>(`/api/chat/messages/${messageId}`, { method: "PATCH", body: JSON.stringify({ text, mentions }) }),
  forward: (messageId: number, rooms: string[]) =>
    intranetFetch<{ rooms: string[] }>(`/api/chat/messages/${messageId}/forward`, { method: "POST", body: JSON.stringify({ rooms }) }),
  hide: (messageId: number) => intranetFetch<{ ok: boolean }>(`/api/chat/messages/${messageId}/hide`, { method: "POST" }),
  acceptTerms: (version: number) =>
    intranetFetch<{ terms: ChatTerms }>("/api/chat/terms", { method: "POST", body: JSON.stringify({ version }) }),
  messages: (roomId: string, params: Record<string, string | number | undefined>) => {
    const q = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => `${k}=${enc(String(v))}`)
      .join("&");
    return intranetFetch<ChatMessagesResponse>(`/api/chat/rooms/${enc(roomId)}/messages${q ? `?${q}` : ""}`);
  },
  sendText: (roomId: string, text: string, replyTo: number | null, mentions: string[] = [], noPreview = false) =>
    intranetFetch<{ message: ChatMessage; receipt: ChatReceipt | null }>(`/api/chat/rooms/${enc(roomId)}/messages`, {
      method: "POST",
      body: JSON.stringify({ text, replyTo, mentions, noPreview }),
    }),
  sendFile: (roomId: string, form: FormData) =>
    intranetFetch<{ message: ChatMessage; receipt: ChatReceipt | null }>(`/api/chat/rooms/${enc(roomId)}/messages`, {
      method: "POST",
      body: form,
    }),
  /** `desde`: cada módulo pregunta por su propia puerta, para no exigir el permiso del otro. */
  linkPreview: (url: string, desde: "chat" | "social" = "chat") => intranetFetch<{ preview: ChatLink | null }>(`/api/${desde}/link?url=${enc(url)}`),
  createRoom: (body: { title: string; topic?: string; icon?: string; visibility: "public" | "private"; members?: string[]; parentId?: string | null }) =>
    intranetFetch<{ id: string }>("/api/chat/rooms", { method: "POST", body: JSON.stringify(body) }),
  updateRoom: (roomId: string, body: Record<string, unknown>) =>
    intranetFetch<{ ok: boolean }>(`/api/chat/rooms/${enc(roomId)}`, { method: "PATCH", body: JSON.stringify(body) }),
  /** Foto como icono (form con "icon"); DELETE la quita. */
  setRoomIcon: (roomId: string, form: FormData) => intranetFetch<{ icon: string | null }>(`/api/chat/rooms/${enc(roomId)}/icon`, { method: "POST", body: form }),
  removeRoomIcon: (roomId: string) => intranetFetch<{ icon: string | null }>(`/api/chat/rooms/${enc(roomId)}/icon`, { method: "DELETE" }),
  join: (roomId: string) => intranetFetch<{ ok: boolean }>(`/api/chat/rooms/${enc(roomId)}/join`, { method: "POST" }),
  typing: (roomId: string, state: "text" | "voice" | "") =>
    intranetFetch<{ ok: boolean }>(`/api/chat/rooms/${enc(roomId)}/typing`, { method: "POST", body: JSON.stringify({ state }), keepalive: true }),
  search: (roomId: string, q: string) => intranetFetch<{ results: ChatSearchHit[] }>(`/api/chat/rooms/${enc(roomId)}/search?q=${enc(q)}`),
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

/** «Camilo está escribiendo…», «Camilo y Ana están escribiendo…», «grabando audio…». */
export function chatTypingText(typing: ChatTyping[] | undefined, direct: boolean, nameOf: (id: string) => string): string {
  if (!typing?.length) return "";
  const voice = typing.some((x) => x.state === "voice");
  const what = voice && typing.length === 1 ? "grabando audio…" : "escribiendo…";
  if (direct) return what;
  const names = typing.map((x) => nameOf(x.userId).split(" ")[0]);
  if (names.length === 1) return `${names[0]} está ${what}`;
  if (names.length === 2) return `${names[0]} y ${names[1]} están ${what}`;
  return `${names.length} personas están ${what}`;
}
