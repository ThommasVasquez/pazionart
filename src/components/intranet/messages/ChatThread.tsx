"use client";

import { Fragment, createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ban,
  Camera,
  Check,
  CheckCheck,
  CircleAlert,
  Clock,
  Copy,
  CornerUpLeft,
  Download,
  EyeOff,
  FileText,
  Forward,
  GitBranch,
  Globe2,
  Info,
  LayoutGrid,
  Loader2,
  Lock,
  Mic,
  MoreHorizontal,
  Paperclip,
  PenLine,
  Pencil,
  Search,
  Settings2,
  Smile,
  SmilePlus,
  Trash2,
  X,
  BellOff,
  Users,
  Phone,
  Video,
} from "lucide-react";
import { createPortal } from "react-dom";
import { joinMeeting, meetingsApi, type MeetingKind } from "@/lib/meetings";
import { UserAvatar, awayLabel, offShiftLabel, usePersonBadge } from "../ProfileModal";
import { ZoomableImage } from "../ZoomArea";
import {
  chatApi,
  chatFormat,
  chatDay,
  chatDayKey,
  chatFileUrl,
  CHAT_MENTION_ALL,
  CHAT_MENTION_ALL_NAME,
  chatMentionIds,
  chatMentionRegex,
  chatPeerId,
  chatRoomTitle,
  chatTime,
  chatTypingText,
  downloadChatFile,
  formatBytes,
  formatDuration,
  stripChatFormat,
  type ChatFmtNode,
  type ChatMessage,
  type ChatMessagesResponse,
  type ChatReaction,
  type ChatPerson,
  type ChatReceipt,
  type ChatRoom,
  type ChatSearchHit,
  type ChatTyping,
  chatDraft,
  CHAT_LINK_RE,
  CHAT_SHORTCUT_RE,
  decodeShortcuts,
  encodeShortcuts,
  parseShortcut,
  type ChatShortcut,
  firstLink,
  linkHref,
  trimLink,
  saveChatDraft,
} from "@/lib/chat";
import { ChatModal, ForwardDialog, MessageInfoDialog, ReactionsDialog } from "./ChatDialogs";
import ImageAnnotator from "./ImageAnnotator";
import { VoicePlayer, playVoice, useVoiceRecorder } from "./VoiceNote";
import { chatTheme, nameColor } from "./theme";
import { APAZIONA, MORE_REACTIONS, QUICK_REACTIONS, ReactionGlyph, reactionLabel } from "./reactions";
import QuienReacciono from "../QuienReacciono";
import { LinkCard, LinkDraft, useLinkPreview } from "./LinkCard";
import { RoomAvatar } from "./RoomAvatar";
import { MentionHoverCard } from "../MentionHoverCard";
import type { TeamMember } from "@/lib/intranet";

const IMAGE_TYPES = /^image\/(jpeg|png|webp|gif|heic|heif)$/i;

/** Módulos que esta persona puede abrir, para los accesos directos. */
const Shortcuts = createContext<{ labels: Map<string, string>; open: (id: string) => void }>({ labels: new Map(), open: () => {} });

/** Botón a un módulo dentro de un mensaje, como los del asistente. Sin permiso, queda el nombre con un candado. */
function ShortcutChip({ to, mine, isLight }: { to: ChatShortcut; mine: boolean; isLight: boolean }) {
  const { labels, open } = useContext(Shortcuts);
  const label = labels.get(to.id);
  const cls = "inline-flex items-center gap-1 mx-0.5 px-2 py-0.5 rounded-full text-xs font-semibold align-baseline whitespace-normal text-left";
  if (!label)
    return (
      <span className={`${cls} opacity-60 ${mine ? "bg-white/12" : "bg-[#8D996E]/15"}`} title="No tienes acceso a este módulo">
        <Lock className="w-3 h-3 shrink-0" /> <span data-i18n>{to.label}</span>
      </span>
    );
  const tone = mine ? "bg-white/20 text-white hover:bg-white/30" : isLight ? "bg-[#8D996E]/25 text-[#3E4A2C] hover:bg-[#8D996E]/40" : "bg-[#8D996E]/25 text-[#C5CCAE] hover:bg-[#8D996E]/40";
  return (
    <button type="button" onClick={() => open(to.id)} className={`${cls} cursor-pointer ${tone}`}>
      <span data-i18n>{label}</span> <ArrowRight className="w-3 h-3 shrink-0" />
    </button>
  );
}

type MentionName = { id: string; name: string };
/** Cómo se ve «@Nombre» en la burbuja; si me nombran a mí, además resaltado. */
type MentionStyle = { names: MentionName[]; meId: string; cls: string; meCls: string; wrap?: MentionWrap };
/** Envuelve una mención con la tarjeta de la persona (o de «@todos»). */
type MentionWrap = (id: string, node: ReactNode, key: string) => ReactNode;

type BlobOpts = { caption?: string; reply?: number | null; kind: "image" | "file" | "voice"; width?: number; height?: number; durationMs?: number };

/** El cuadro de texto crece con lo escrito (hasta unas 6 líneas). */
function autosize(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
}

/** Fotos: se bajan a 2048 px en JPEG (las de iPhone en HEIC también) para que suban rápido. */
async function prepareImage(file: File): Promise<{ blob: Blob; width: number; height: number; name: string } | null> {
  try {
    const bmp = await createImageBitmap(file);
    const gif = file.type === "image/gif";
    const scale = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
    if (gif || (scale === 1 && /jpeg|png|webp/.test(file.type) && file.size < 1.2 * 1024 * 1024)) {
      const out = { blob: file as Blob, width: bmp.width, height: bmp.height, name: file.name };
      bmp.close();
      return out;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!blob) return null;
    return { blob, width: canvas.width, height: canvas.height, name: file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg" };
  } catch {
    return null;
  }
}

/** Enlaces clicables dentro del texto. */
/** Texto del mensaje: formato como en WhatsApp, enlaces que se abren y «@Nombre» resaltado. */
function Linkified({ text, mentions, mine = false, isLight = false }: { text: string; mentions?: MentionStyle; mine?: boolean; isLight?: boolean }) {
  const re = mentions?.names.length ? chatMentionRegex(mentions.names.map((n) => n.name)) : null;
  const idOf = new Map((mentions?.names || []).map((n) => [n.name, n.id]));
  const plain = (p: string, key: string): ReactNode => {
    if (!re || !mentions || !p.includes("@")) return <Fragment key={key}>{p}</Fragment>;
    const out: ReactNode[] = [];
    let last = 0;
    for (const mm of p.matchAll(re)) {
      const at = mm.index ?? 0;
      if (at > last) out.push(p.slice(last, at));
      const id = idOf.get(mm[1]) || "";
      const node = (
        <span key={`${key}-${at}`} className={`${mentions.cls} ${[mentions.meId, CHAT_MENTION_ALL].includes(id) ? mentions.meCls : ""}`}>
          {mm[0]}
        </span>
      );
      out.push(mentions.wrap && id ? mentions.wrap(id, node, `${key}-${at}`) : node);
      last = at + mm[0].length;
    }
    if (last < p.length) out.push(p.slice(last));
    return <Fragment key={key}>{out}</Fragment>;
  };
  const leaf = (v: string, key: string) =>
    v.split(CHAT_SHORTCUT_RE).map((p, j) => {
      const to = j % 2 ? parseShortcut(p) : null;
      return to ? <ShortcutChip key={`${key}s${j}`} to={to} mine={mine} isLight={isLight} /> : <Fragment key={`${key}s${j}`}>{links(p, `${key}s${j}`)}</Fragment>;
    });
  const links = (v: string, key: string) =>
    v.split(CHAT_LINK_RE).map((p, j) => {
      if (j % 2 === 0) return plain(p, `${key}-${j}`);
      const link = trimLink(p);
      return (
        <Fragment key={`${key}-${j}`}>
          <a href={linkHref(link)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            {link}
          </a>
          {p.slice(link.length)}
        </Fragment>
      );
    });
  const render = (nodes: ChatFmtNode[], key: string): ReactNode[] =>
    nodes.map((n, i) => {
      const k = `${key}.${i}`;
      if (n.t === "text") return <Fragment key={k}>{leaf(n.v, k)}</Fragment>;
      if (!("c" in n))
        return n.t === "code" ? (
          <code key={k} className="px-1 rounded bg-black/15 font-mono text-[0.85em]">
            {n.v}
          </code>
        ) : (
          <code key={k} className="block my-1 px-2 py-1.5 rounded-lg bg-black/15 font-mono text-[0.85em] whitespace-pre-wrap">
            {n.v}
          </code>
        );
      const inner = render(n.c, k);
      if (n.t === "b")
        return (
          <strong key={k} className="font-bold">
            {inner}
          </strong>
        );
      if (n.t === "i")
        return (
          <em key={k} className="italic">
            {inner}
          </em>
        );
      return <s key={k}>{inner}</s>;
    });
  return <>{render(chatFormat(text), "f")}</>;
}

/** Resalta lo buscado (sin importar mayúsculas ni tildes). */
function Highlight({ text, q }: { text: string; q: string }) {
  const fold = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const needle = fold(q.trim());
  // Se pliega letra por letra para que las posiciones coincidan con el texto original.
  const folded = Array.from(text, (ch) => fold(ch).slice(0, 1) || ch).join("");
  const chars = Array.from(text);
  const at = needle ? folded.indexOf(needle) : -1;
  if (at < 0) return <>{text}</>;
  const before = chars.slice(0, at).join("");
  const hit = chars.slice(at, at + needle.length).join("");
  const after = chars.slice(at + needle.length).join("");
  const start = before.length > 60 ? `…${before.slice(-50)}` : before;
  return (
    <>
      {start}
      <mark className="bg-[#E2B862]/40 text-inherit rounded px-0.5">{hit}</mark>
      {after}
    </>
  );
}

/** Mi reacción nueva (o ninguna) sobre la lista actual. */
function withReaction(list: ChatReaction[], meId: string, emoji: string): ChatReaction[] {
  const out = list.map((r) => ({ ...r, users: r.users.filter((u) => u !== meId) })).filter((r) => r.users.length);
  if (!emoji) return out;
  const g = out.find((r) => r.emoji === emoji);
  if (g) g.users.push(meId);
  else out.push({ emoji, users: [meId] });
  return out;
}

const EDIT_WINDOW_MS = 15 * 60 * 1000;

/** Colita del globo (abajo, hacia quien escribe). «L» apunta a la izquierda y «R» a la derecha. */
const TAIL_L = "M10 0V16H1.4C.2 16-.3 14.9.6 14.2 5.6 11 8.9 6.6 10 0Z";
const TAIL_R = "M0 0V16H8.6C9.8 16 10.3 14.9 9.4 14.2 4.4 11 1.1 6.6 0 0Z";
const tailMask = (d: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='10' height='16'><path d='${d}'/></svg>`)}")`;

function BubbleTail({ mine, className }: { mine: boolean; className: string }) {
  return (
    <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden className={`absolute bottom-0 pointer-events-none ${mine ? "-right-[9px]" : "-left-[9px]"} ${className}`}>
      <path d={mine ? TAIL_R : TAIL_L} fill="currentColor" />
    </svg>
  );
}

/** Sombra de abajo, para que la hora se lea sobre la foto. */
const PHOTO_SHADE = "linear-gradient(to top, rgba(0,0,0,.5), rgba(0,0,0,0) 56px)";

function ChatImage({ m, onOpen, className = "rounded-xl", tail, thumb, children }: { m: ChatMessage; onOpen?: () => void; className?: string; tail?: "mine" | "theirs"; thumb?: boolean; children?: ReactNode }) {
  const [url, setUrl] = useState<string | null>(m.localUrl || null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (m.localUrl || m.tempId) return;
    let alive = true;
    chatFileUrl(m.id)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [m.id, m.localUrl, m.tempId]);
  const ratio = (m.file?.width || 4) / (m.file?.height || 3);
  const w = Math.round(Math.max(190, Math.min(310, ratio * 420)));
  const h = Math.round(Math.max(110, Math.min(460, w / ratio)));
  const mask = tail && tailMask(tail === "mine" ? TAIL_L : TAIL_R);
  return (
    <span className={`relative block max-w-full ${thumb ? "shrink-0 pointer-events-none" : ""}`} style={{ width: thumb ? 36 : w }}>
      <button
        type="button"
        onClick={onOpen}
        className={`relative block w-full overflow-hidden bg-black/10 cursor-zoom-in ${className}`}
        style={{ aspectRatio: thumb ? "1" : `${w} / ${h}` }}
        aria-label="Ver foto"
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={m.text || "Foto"} draggable={false} className="w-full h-full object-cover" />
        ) : (
          <span className="w-full h-full flex items-center justify-center text-[11px] opacity-70">
            {failed ? "No se pudo cargar" : <Loader2 className="w-4 h-4 animate-spin" />}
          </span>
        )}
        {children && url && <span className="absolute inset-0 pointer-events-none" style={{ background: PHOTO_SHADE }} />}
        {children}
      </button>
      {/* Sin texto debajo, la colita es la misma foto en espejo: sigue el borde sin que se note el corte. */}
      {tail && url && (
        <span
          aria-hidden
          className={`absolute inset-y-0 w-[10px] pointer-events-none ${tail === "mine" ? "-right-[9px]" : "-left-[9px]"}`}
          style={{
            transform: "scaleX(-1)",
            backgroundImage: `${PHOTO_SHADE}, url("${url}")`,
            backgroundSize: "auto, auto 100%",
            backgroundPosition: tail === "mine" ? "0 0, right" : "0 0, left",
            maskImage: mask,
            WebkitMaskImage: mask,
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
            maskPosition: "bottom",
            WebkitMaskPosition: "bottom",
          }}
        />
      )}
    </span>
  );
}

function Ticks({ m, receipt }: { m: ChatMessage; receipt?: ChatReceipt }) {
  if (m.failed) return <CircleAlert className="w-3.5 h-3.5 text-red-200" />;
  if (m.tempId) return <Clock className="w-3 h-3" />;
  if (!receipt || receipt.s === "sent") return <Check className="w-3.5 h-3.5" />;
  if (receipt.s === "delivered") return <CheckCheck className="w-3.5 h-3.5" />;
  return <CheckCheck className="w-3.5 h-3.5 text-[#9BE3FF]" />;
}

function receiptLabel(m: ChatMessage, r?: ChatReceipt): string {
  if (m.tempId) return "Enviando";
  if (!r || r.t === 0) return "Enviado";
  const voice = m.kind === "voice";
  if (r.s === "read") return r.t > 1 ? (voice ? "Escuchada por todos" : "Leído por todos") : voice ? "Escuchada" : "Leído";
  const base = r.s === "delivered" ? (r.t > 1 ? "Entregado a todos" : "Entregado") : "Enviado";
  return r.t > 1 && r.r > 0 ? `${base} · ${voice ? "escuchada" : "leído"} por ${r.r} de ${r.t}` : base;
}

function preview(m: ChatMessage | undefined): string {
  if (!m) return "Mensaje anterior";
  if (m.deleted) return "Mensaje eliminado";
  if (m.kind === "image") return stripChatFormat(m.text) || "Foto";
  if (m.kind === "voice") return `Nota de voz (${formatDuration(m.durationMs)})`;
  if (m.kind === "file") return stripChatFormat(m.text) || m.file?.name || "Documento";
  if (m.kind === "call") return m.text === "Llamada" ? "📞 Llamada" : "🎥 Videollamada";
  return stripChatFormat(m.text);
}

export default function ChatThread({
  room,
  rooms,
  people,
  audience,
  team,
  meId,
  oversight,
  isLight,
  onBack,
  onOpenSettings,
  onRead,
  shortcuts,
  onOpenModule,
}: {
  /** Módulos de esta persona, para enviar y abrir accesos directos. */
  shortcuts: ChatShortcut[];
  onOpenModule: (id: string) => void;
  room: ChatRoom;
  /** Todas las conversaciones (para reenviar). */
  rooms: ChatRoom[];
  people: ChatPerson[];
  /** Quienes reciben esta sala (sin mí): a ellos se puede mencionar. */
  audience: ChatPerson[];
  /** Equipo con correo, cargo y teléfono (tarjeta de una mención). */
  team: TeamMember[];
  meId: string;
  oversight: boolean;
  isLight: boolean;
  onBack: () => void;
  onOpenSettings: () => void;
  onRead: () => void;
}) {
  const t = chatTheme(isLight);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  // Al pasar el cursor (o tocar) una mención: tarjeta con la persona, mensaje directo y llamada.
  const teamById = useMemo(() => new Map(team.map((p) => [p.id, p])), [team]);
  const mentionWrap = useCallback<MentionWrap>(
    (id, node, key) => {
      if (id === CHAT_MENTION_ALL) {
        return (
          <MentionHoverCard
            key={key}
            member="all"
            isLight={isLight}
            allTitle="Todos en este chat"
            allSubtitle={`Avisa a las ${audience.length} personas que lo reciben`}
            allEmails={audience.map((p) => teamById.get(p.id)?.email || "")}
          >
            {node}
          </MentionHoverCard>
        );
      }
      const p = byId.get(id);
      const member: TeamMember | undefined = teamById.get(id) || (p ? { id, name: p.name, avatarUrl: p.avatarUrl, jobTitle: p.jobTitle, email: "", role: "" } : undefined);
      return member ? (
        <MentionHoverCard key={key} member={member} isLight={isLight}>
          {node}
        </MentionHoverCard>
      ) : (
        node
      );
    },
    [byId, teamById, isLight, audience]
  );
  const [info, setInfo] = useState<ChatRoom>(room);
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [extra, setExtra] = useState<Map<number, ChatMessage>>(new Map());
  const [receipts, setReceipts] = useState<Record<string, ChatReceipt>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [older, setOlder] = useState(false);
  const [text, setText] = useState(() => chatDraft(meId, room.id));
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [staged, setStaged] = useState<File[]>([]);
  /** El link cuya tarjeta se quitó con la X antes de enviar. */
  const [noLink, setNoLink] = useState<string | null>(null);
  const [action, setAction] = useState<ChatMessage | null>(null);
  const [actionAt, setActionAt] = useState(0);
  const openAction = (m: ChatMessage) => {
    setActionAt(Date.now());
    setAction(m);
  };
  // «@» en el cuadro de texto: lista de personas para mencionar.
  const [mq, setMq] = useState<{ start: number; end: number; query: string; module?: boolean } | null>(null);
  const [mIdx, setMIdx] = useState(0);
  // «@todos» solo en conversaciones y ramas con más de una persona más.
  const canMentionAll = !info.direct && audience.length > 1;
  const mentionCandidates = useMemo(() => {
    if (!mq) return [];
    const fold = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const q = fold(mq.query);
    const starts = (p: ChatPerson) => fold(p.name).split(/\s+/).some((w) => w.startsWith(q));
    if (mq.module)
      return shortcuts
        .map((s): ChatPerson => ({ id: s.id, name: s.label, avatarUrl: null, jobTitle: "" }))
        .filter((s) => !q || starts(s) || fold(s.name).includes(q))
        .sort((a, b) => Number(starts(b)) - Number(starts(a)));
    const people = audience
      .filter((p) => !q || starts(p) || fold(p.name).includes(q))
      .sort((a, b) => Number(starts(b)) - Number(starts(a)) || a.name.localeCompare(b.name, "es"))
      .slice(0, 6);
    const all: ChatPerson = { id: CHAT_MENTION_ALL, name: CHAT_MENTION_ALL_NAME, avatarUrl: null, jobTitle: `Avisa a las ${audience.length} personas de este chat` };
    return canMentionAll && CHAT_MENTION_ALL_NAME.startsWith(q) ? [all, ...people] : people;
  }, [mq, audience, canMentionAll, shortcuts]);
  const shortcutCtx = useMemo(() => ({ labels: new Map(shortcuts.map((s) => [s.id, s.label])), open: onOpenModule }), [shortcuts, onOpenModule]);
  const [viewer, setViewer] = useState<ChatMessage | null>(null);
  const [annotate, setAnnotate] = useState<{ m: ChatMessage; src: string } | null>(null);
  const [infoMsg, setInfoMsg] = useState<ChatMessage | null>(null);
  const [newBelow, setNewBelow] = useState(0);
  const [scrolledUp, setScrolledUp] = useState(false);
  const [flash, setFlash] = useState<number | null>(null);
  const [typing, setTyping] = useState<ChatTyping[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sq, setSq] = useState("");
  const [hits, setHits] = useState<ChatSearchHit[] | null>(null);
  const [searchBusy, setSearchBusy] = useState(false);
  const jumpAfter = useRef<number | null>(null);
  const [joining, setJoining] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [calling, setCalling] = useState<MeetingKind | null>(null);
  const [okNote, setOkNote] = useState<string | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [forwarding, setForwarding] = useState<ChatMessage | null>(null);
  const [reactionsOf, setReactionsOf] = useState<ChatMessage | null>(null);
  const [moreEmoji, setMoreEmoji] = useState(false);
  // Primer mensaje sin leer al abrir (para la línea «Sin leer»).
  const [firstUnread] = useState(() => (room.unread > 0 ? room.lastSeq - room.unread + 1 : 0));

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Tras elegir a quién mencionar, el cursor queda justo después del nombre.
  const caretTo = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (caretTo.current === null || !el) return;
    el.focus();
    el.setSelectionRange(caretTo.current, caretTo.current);
    autosize(el);
    caretTo.current = null;
  }, [text]);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const cursor = useRef({ lastSeq: 0, since: "", firstSeq: 0 });
  const activity = useRef(0);
  const stick = useRef(true);
  const keepScroll = useRef<number | null>(null);
  const busy = useRef(false);

  const hidden = info.access === "hidden";
  const msgById = useMemo(() => new Map(msgs.map((m) => [m.id, m])), [msgs]);
  const findMsg = useCallback((id: number | null) => (id ? msgById.get(id) || extra.get(id) : undefined), [msgById, extra]);
  const mentionNamesOf = (m: ChatMessage): MentionName[] =>
    (m.mentions || []).flatMap((id) => {
      if (id === CHAT_MENTION_ALL) return [{ id, name: CHAT_MENTION_ALL_NAME }, { id, name: "Todos" }, { id, name: "TODOS" }];
      const p = byId.get(id);
      return p ? [{ id, name: p.name }] : [];
    });

  const draftFound = !editing && !staged.length ? firstLink(text) : null;
  const draftUrl = draftFound && draftFound !== noLink ? draftFound : null;
  const draftLink = useLinkPreview(draftUrl, undefined, 600);
  const onGrow = useCallback(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, []);
  const atBottom = () => {
    const el = listRef.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  };
  const toBottom = (smooth = false) => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    setNewBelow(0);
    setScrolledUp(false);
  };

  const apply = useCallback((r: ChatMessagesResponse, mode: "initial" | "after" | "before") => {
    const incoming = [...r.messages, ...r.changed];
    const added = mode === "after" ? r.messages.filter((m) => m.userId !== meId).length : 0;
    setMsgs((prev) => {
      const map = new Map(prev.filter((m) => !m.tempId).map((m) => [m.id, m]));
      for (const m of incoming) {
        const old = map.get(m.id);
        map.set(m.id, { ...m, transcript: m.transcript ?? old?.transcript ?? null });
      }
      const pending = prev.filter((m) => m.tempId);
      return [...[...map.values()].sort((a, b) => a.seq - b.seq), ...pending];
    });
    if (r.replies.length) setExtra((prev) => new Map([...prev, ...r.replies.map((m) => [m.id, m] as const)]));
    setReceipts((prev) => ({ ...prev, ...r.receipts }));
    setInfo(r.room);
    if (mode !== "before") setTyping(r.typing || []);
    const maxSeq = Math.max(r.lastSeq, ...r.messages.map((m) => m.seq), cursor.current.lastSeq);
    cursor.current.lastSeq = maxSeq;
    cursor.current.since = new Date(Date.parse(r.serverTime) - 3000).toISOString();
    if (mode !== "after") {
      if (r.messages.length) cursor.current.firstSeq = Math.min(r.messages[0].seq, cursor.current.firstSeq || Infinity);
      setHasMore(r.hasMore);
    }
    if (r.messages.length || r.changed.length) activity.current = Date.now();
    if (mode === "after" && added) {
      if (stick.current) requestAnimationFrame(() => toBottom(true));
      else setNewBelow((n) => n + added);
    }
  }, [meId]);

  // Carga inicial y luego consulta seguido (más rápido si hay movimiento; se pausa con la app en segundo plano).
  useEffect(() => {
    let alive = true;
    let timer: number | undefined;
    const visible = () => document.visibilityState === "visible";
    const poll = async () => {
      if (!alive || busy.current) return;
      busy.current = true;
      try {
        const r = await chatApi.messages(room.id, { after: cursor.current.lastSeq, since: cursor.current.since, read: visible() ? 1 : undefined });
        if (alive) {
          apply(r, "after");
          setError(null);
        }
      } catch (err) {
        if (alive && err instanceof Error && /encontr/i.test(err.message)) setError(err.message);
      } finally {
        busy.current = false;
      }
    };
    const loop = () => {
      const idle = Date.now() - activity.current;
      const delay = idle < 60000 ? 3000 : idle < 300000 ? 6000 : 15000;
      timer = window.setTimeout(async () => {
        if (visible()) await poll();
        if (alive) loop();
      }, delay);
    };
    (async () => {
      try {
        const r = await chatApi.messages(room.id, { read: visible() ? 1 : undefined });
        if (!alive) return;
        apply(r, "initial");
        activity.current = Date.now();
        setLoading(false);
        onRead();
        // Abre en los últimos mensajes y se mantiene abajo mientras terminan de
        // cargar imágenes y audios; sin esto, en el móvil la vista se iba al inicio.
        stick.current = true;
        const pinBottom = () => { if (stick.current) toBottom(); };
        requestAnimationFrame(() => {
          pinBottom();
          requestAnimationFrame(pinBottom);
          listRef.current?.querySelectorAll("img").forEach((img) => {
            if (!img.complete) img.addEventListener("load", pinBottom, { once: true });
          });
        });
        window.setTimeout(pinBottom, 150);
        window.setTimeout(pinBottom, 400);
      } catch (err) {
        if (alive) {
          setError(err instanceof Error ? err.message : "No se pudo abrir la conversación.");
          setLoading(false);
        }
      }
      if (alive) loop();
    })();
    const onVisible = () => {
      if (visible()) {
        activity.current = Date.now();
        void poll().then(onRead);
      }
    };
    const onPush = () => void poll();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pz-chat-refresh", onPush);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pz-chat-refresh", onPush);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez por sala
  }, [room.id]);

  // Al cargar mensajes viejos arriba, la vista se queda donde estaba.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && keepScroll.current !== null) {
      el.scrollTop = el.scrollHeight - keepScroll.current;
      keepScroll.current = null;
    }
  }, [msgs]);

  // Búsqueda dentro de la conversación (espera a que se deje de escribir).
  useEffect(() => {
    if (!searchOpen) return;
    const q = sq.trim();
    if (q.length < 2) return;
    let alive = true;
    const timer = window.setTimeout(async () => {
      setSearchBusy(true);
      try {
        const r = await chatApi.search(room.id, q);
        if (alive) setHits(r.results);
      } catch {
        if (alive) setHits([]);
      } finally {
        if (alive) setSearchBusy(false);
      }
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [sq, searchOpen, room.id]);

  const closeSearch = () => {
    setSearchOpen(false);
    setSq("");
    setHits(null);
  };

  const goToHit = async (h: ChatSearchHit) => {
    closeSearch();
    if (msgs.some((m) => m.id === h.id)) return jumpTo(h.id);
    if (!cursor.current.firstSeq || h.seq >= cursor.current.firstSeq) return;
    try {
      const r = await chatApi.messages(room.id, { before: cursor.current.firstSeq, min: Math.max(1, h.seq - 5) });
      jumpAfter.current = h.id;
      apply(r, "before");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "No se pudo abrir ese mensaje.");
    }
  };

  // «Escribiendo…» / «grabando audio…»: se avisa al empezar y cada 4 s mientras sigue.
  const typingSent = useRef<{ state: "" | "text" | "voice"; at: number }>({ state: "", at: 0 });
  const sendTyping = useCallback(
    (state: "" | "text" | "voice") => {
      if (hidden) return;
      const cur = typingSent.current;
      const now = Date.now();
      if (state === cur.state && (state === "" || now - cur.at < 4000)) return;
      typingSent.current = { state, at: now };
      void chatApi.typing(room.id, state).catch(() => {});
    },
    [hidden, room.id]
  );
  useEffect(() => {
    const sent = typingSent;
    const roomId = room.id;
    return () => {
      if (sent.current.state) void chatApi.typing(roomId, "").catch(() => {});
      sent.current = { state: "", at: 0 };
    };
  }, [room.id]);

  const loadOlder = async () => {
    if (older || !hasMore || !cursor.current.firstSeq) return;
    setOlder(true);
    try {
      const r = await chatApi.messages(room.id, { before: cursor.current.firstSeq });
      const el = listRef.current;
      if (el) keepScroll.current = el.scrollHeight - el.scrollTop;
      apply(r, "before");
    } catch {
      // se reintenta al volver a subir
    } finally {
      setOlder(false);
    }
  };

  const onScroll = () => {
    stick.current = atBottom();
    setScrolledUp(!stick.current);
    if (stick.current && newBelow) setNewBelow(0);
    const el = listRef.current;
    if (el && el.scrollTop < 120) void loadOlder();
  };

  const addTemp = (m: Partial<ChatMessage>) => {
    const tempId = `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const temp: ChatMessage = {
      id: -Date.now(),
      seq: Number.MAX_SAFE_INTEGER,
      userId: meId,
      kind: "text",
      text: "",
      replyTo: null,
      file: null,
      durationMs: null,
      transcript: null,
      createdAt: new Date().toISOString(),
      deleted: false,
      ...m,
      tempId,
    };
    setMsgs((prev) => [...prev, temp]);
    stick.current = true;
    activity.current = Date.now();
    requestAnimationFrame(() => toBottom(true));
    return tempId;
  };
  const settle = (tempId: string, res: { message: ChatMessage; receipt: ChatReceipt | null } | null, err?: unknown) => {
    if (res) {
      setMsgs((prev) => {
        const rest = prev.filter((m) => m.tempId !== tempId && m.id !== res.message.id);
        const real = rest.filter((m) => !m.tempId);
        const pending = rest.filter((m) => m.tempId);
        const local = prev.find((m) => m.tempId === tempId)?.localUrl;
        return [...[...real, { ...res.message, localUrl: local }].sort((a, b) => a.seq - b.seq), ...pending];
      });
      if (res.receipt) setReceipts((r) => ({ ...r, [res.message.id]: res.receipt! }));
      cursor.current.lastSeq = Math.max(cursor.current.lastSeq, res.message.seq);
    } else {
      const msg = err instanceof Error ? err.message : "No se envió.";
      setMsgs((prev) => prev.map((m) => (m.tempId === tempId ? { ...m, failed: msg } : m)));
    }
  };

  const sendText = async (body: string, reply: number | null, noPreview = false, tempId?: string) => {
    const mentions = chatMentionIds(body, audience, canMentionAll);
    const id = tempId || addTemp({ kind: "text", text: body, replyTo: reply, mentions, noPreview });
    try {
      settle(id, await chatApi.sendText(room.id, body, reply, mentions, noPreview));
    } catch (err) {
      settle(id, null, err);
    }
  };

  const retryBlobs = useRef(new Map<string, { blob: Blob; name: string; opts: BlobOpts }>());
  const sendBlob = async (blob: Blob, name: string, opts: BlobOpts, tempId?: string) => {
    const localUrl = tempId ? undefined : URL.createObjectURL(blob);
    const mentions = opts.caption ? chatMentionIds(opts.caption, audience, canMentionAll) : [];
    const id =
      tempId ||
      addTemp({
        kind: opts.kind,
        text: opts.caption || "",
        mentions,
        replyTo: opts.reply ?? null,
        durationMs: opts.durationMs ?? null,
        file: { name, mime: blob.type, size: blob.size, width: opts.width ?? null, height: opts.height ?? null },
        localUrl,
      });
    const form = new FormData();
    form.append("file", blob, name);
    if (opts.caption) form.append("text", opts.caption);
    if (mentions.length) form.append("mentions", JSON.stringify(mentions));
    if (opts.reply) form.append("replyTo", String(opts.reply));
    if (opts.kind === "voice") form.append("kind", "voice");
    if (opts.width) form.append("width", String(opts.width));
    if (opts.height) form.append("height", String(opts.height));
    if (opts.durationMs) form.append("durationMs", String(Math.round(opts.durationMs)));
    retryBlobs.current.set(id, { blob, name, opts });
    try {
      settle(id, await chatApi.sendFile(room.id, form));
      retryBlobs.current.delete(id);
    } catch (err) {
      settle(id, null, err);
    }
  };

  const sendFile = async (file: File, caption: string, reply: number | null) => {
    if (file.size > 25 * 1024 * 1024) {
      setNotice(`«${file.name}» pesa más de 25 MB.`);
      return;
    }
    if (IMAGE_TYPES.test(file.type)) {
      const img = await prepareImage(file);
      if (img) return sendBlob(img.blob, img.name, { kind: "image", caption, reply, width: img.width, height: img.height });
    }
    return sendBlob(file, file.name, { kind: "file", caption, reply });
  };

  const retry = (m: ChatMessage) => {
    if (!m.tempId) return;
    setMsgs((prev) => prev.map((x) => (x.tempId === m.tempId ? { ...x, failed: undefined } : x)));
    const b = retryBlobs.current.get(m.tempId);
    if (b) void sendBlob(b.blob, b.name, b.opts, m.tempId);
    else void sendText(m.text, m.replyTo, m.noPreview, m.tempId);
  };

  const detectMention = (el: HTMLTextAreaElement) => {
    const caret = el.selectionStart ?? el.value.length;
    const m = audience.length ? el.value.slice(0, caret).match(/(^|\s)@([^\s@]{0,24})$/) : null;
    const s = m ? null : el.value.slice(0, caret).match(/(^|\s)#([^\s#]{0,24})$/);
    const hit = m || s;
    setMq(hit ? { start: caret - hit[2].length - 1, end: caret, query: hit[2], module: Boolean(s) } : null);
    setMIdx(0);
  };
  /** Botón de accesos: escribe «#» donde está el cursor y abre la lista. */
  const openShortcuts = () => {
    const el = inputRef.current;
    const at = el?.selectionStart ?? text.length;
    const add = at > 0 && !/\s/.test(text[at - 1]) ? " #" : "#";
    const next = text.slice(0, at) + add + text.slice(at);
    caretTo.current = at + add.length;
    setText(next);
    if (!editing) saveChatDraft(meId, room.id, next);
    setMq({ start: at + add.length - 1, end: at + add.length, query: "", module: true });
    setMIdx(0);
    el?.focus();
  };
  const pickMention = (p: ChatPerson) => {
    if (!mq) return;
    const insert = `${mq.module ? "#" : "@"}${p.name} `;
    const pos = mq.start + insert.length;
    caretTo.current = pos;
    setText(text.slice(0, mq.start) + insert + text.slice(mq.end));
    setMq(null);
  };

  const submit = async () => {
    const body = encodeShortcuts(text.trim(), shortcuts);
    if (editing) {
      const m = editing;
      if (!body && m.kind === "text") return;
      setEditing(null);
      setMq(null);
      setText(chatDraft(meId, room.id));
      requestAnimationFrame(() => autosize(inputRef.current));
      if (body !== m.text) void saveEdit(m, body);
      return;
    }
    if (!body && !staged.length) return;
    typingSent.current = { state: "", at: 0 };
    const reply = replyTo?.id ?? null;
    const files = staged;
    setMq(null);
    setText("");
    saveChatDraft(meId, room.id, "");
    setReplyTo(null);
    setStaged([]);
    setNoLink(null);
    requestAnimationFrame(() => autosize(inputRef.current));
    inputRef.current?.focus();
    if (!files.length) {
      const link = firstLink(body);
      return sendText(body, reply, Boolean(link && link === noLink));
    }
    for (let i = 0; i < files.length; i++) await sendFile(files[i], i === 0 ? body : "", i === 0 ? reply : null);
  };

  const voice = useVoiceRecorder(
    useCallback(
      (blob: Blob, durationMs: number) => {
        const ext = blob.type.includes("webm") ? "webm" : blob.type.includes("ogg") ? "ogg" : "m4a";
        void sendBlob(blob, `nota-de-voz.${ext}`, { kind: "voice", durationMs, reply: replyTo?.id ?? null });
        setReplyTo(null);
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps -- sendBlob usa la sala actual
      [replyTo, room.id]
    )
  );

  useEffect(() => {
    if (!voice.recording) return;
    sendTyping("voice");
    const timer = window.setInterval(() => sendTyping("voice"), 4000);
    return () => {
      window.clearInterval(timer);
      sendTyping("");
    };
  }, [voice.recording, sendTyping]);

  // Al terminar una nota de voz, sigue la siguiente si viene justo después.
  const onVoiceEnded = (m: ChatMessage) => {
    const i = msgs.findIndex((x) => x.id === m.id);
    const next = i >= 0 ? msgs[i + 1] : undefined;
    if (!next || next.kind !== "voice" || next.deleted || next.tempId) return;
    document.getElementById(`msg-${next.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    playVoice(next.id);
  };

  const onHeard = (m: ChatMessage) => {
    void chatApi.heard(m.id).catch(() => {});
  };
  const onTranscribe = async (m: ChatMessage) => {
    const r = await chatApi.transcript(m.id);
    setMsgs((prev) => prev.map((x) => (x.id === m.id ? { ...x, transcript: r.transcript } : x)));
  };

  const patchMsg = (id: number, change: Partial<ChatMessage>) => setMsgs((prev) => prev.map((x) => (x.id === id ? { ...x, ...change } : x)));

  // Reaccionar: tocar la misma reacción la quita.
  const react = async (m: ChatMessage, emoji: string) => {
    setAction(null);
    setMoreEmoji(false);
    const current = m.reactions?.find((r) => r.users.includes(meId))?.emoji || "";
    const next = current === emoji ? "" : emoji;
    patchMsg(m.id, { reactions: withReaction(m.reactions || [], meId, next) });
    try {
      const r = await chatApi.react(m.id, next);
      patchMsg(m.id, { reactions: r.reactions });
    } catch (err) {
      patchMsg(m.id, { reactions: m.reactions });
      setNotice(err instanceof Error ? err.message : "No se pudo reaccionar.");
    }
  };

  const canEdit = (m: ChatMessage) =>
    m.userId === meId && !m.tempId && !m.deleted && !m.forwarded && ["text", "image", "file"].includes(m.kind) && actionAt - Date.parse(m.createdAt) < EDIT_WINDOW_MS;

  const startEdit = (m: ChatMessage) => {
    setAction(null);
    setReplyTo(null);
    setEditing(m);
    const shown = decodeShortcuts(m.text);
    setText(shown);
    caretTo.current = shown.length;
  };

  const saveEdit = async (m: ChatMessage, body: string) => {
    const mentions = chatMentionIds(body, audience, canMentionAll);
    patchMsg(m.id, { text: body, mentions, link: undefined, editedAt: new Date().toISOString() });
    try {
      const r = await chatApi.edit(m.id, body, mentions);
      patchMsg(m.id, r.message);
    } catch (err) {
      patchMsg(m.id, { text: m.text, mentions: m.mentions, link: m.link, editedAt: m.editedAt });
      setNotice(err instanceof Error ? err.message : "No se pudo editar.");
    }
  };

  const hideForMe = async (m: ChatMessage) => {
    setAction(null);
    if (!window.confirm("¿Eliminar este mensaje solo para ti? Los demás lo seguirán viendo.")) return;
    setMsgs((prev) => prev.filter((x) => x.id !== m.id));
    try {
      await chatApi.hide(m.id);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  };

  // Llamar desde el chat: se abre una reunión con quienes están en él, que queda como mensaje para entrar.
  const startCall = async (kind: MeetingKind) => {
    if (calling) return;
    setCalling(kind);
    setNotice(null);
    try {
      const r = await meetingsApi.create({ kind, roomId: info.id });
      joinMeeting(r.id);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "No se pudo iniciar la llamada.");
    } finally {
      setCalling(null);
    }
  };

  const showOk = (msg: string) => {
    setOkNote(msg);
    window.setTimeout(() => setOkNote((cur) => (cur === msg ? null : cur)), 2500);
  };

  const remove = async (m: ChatMessage) => {
    if (!window.confirm("¿Eliminar este mensaje para todos?")) return;
    try {
      await chatApi.remove(m.id);
      setMsgs((prev) => prev.map((x) => (x.id === m.id ? { ...x, deleted: true, text: "", file: null, transcript: null } : x)));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  };

  const startAnnotate = async (m: ChatMessage) => {
    setViewer(null);
    setAction(null);
    try {
      const src = m.localUrl || (await chatFileUrl(m.id));
      setAnnotate({ m, src });
    } catch {
      setNotice("No se pudo abrir la foto.");
    }
  };

  const jumpTo = (id: number) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(id);
    window.setTimeout(() => setFlash(null), 1600);
  };

  // Mensaje elegido en la búsqueda que no estaba cargado: se salta a él cuando aparece.
  useEffect(() => {
    const id = jumpAfter.current;
    if (id === null || !msgs.some((m) => m.id === id)) return;
    jumpAfter.current = null;
    requestAnimationFrame(() => jumpTo(id));
  });

  const join = async () => {
    setJoining(true);
    try {
      await chatApi.join(room.id);
      const r = await chatApi.messages(room.id, { after: cursor.current.lastSeq, since: cursor.current.since, read: 1 });
      apply(r, "after");
      onRead();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "No se pudo unir.");
    } finally {
      setJoining(false);
    }
  };

  const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const canDelete = (m: ChatMessage) => !m.tempId && !m.deleted && m.kind !== "system" && (m.userId === meId || (oversight && !hidden));
  const canInfo = (m: ChatMessage) => !m.tempId && !m.deleted && m.kind !== "system" && (m.userId === meId || oversight);

  const name = (id: string) => (id === meId ? "Tú" : byId.get(id)?.name || "Alguien");
  const direct = Boolean(info.direct);
  const peer = direct ? byId.get(chatPeerId(info, meId) || "") : undefined;
  // Chat directo con alguien de vacaciones: el encabezado avisa que no se le contacte.
  const peerBadge = usePersonBadge(peer?.id);
  const peerAway = peerBadge?.awayUntil || null;
  const peerOff = !peerAway && peerBadge?.status === "off" ? offShiftLabel(peerBadge.nextStart, peerBadge.manualOff) : null;
  const roomTitle = chatRoomTitle(info, meId, (id) => byId.get(id)?.name);
  const subtitle = hidden
    ? direct
      ? "Modo invisible · chat directo"
      : "Modo invisible · nadie sabe que estás aquí"
    : direct
    ? peer?.jobTitle || "Chat directo"
    : info.visibility === "private"
    ? `${(info.members || []).length} integrantes`
    : info.parentTitle && info.parentId
    ? "Rama pública"
    : "Todo el equipo";
  const RoomIcon = info.parentId ? GitBranch : info.visibility === "private" ? Lock : Globe2;
  const typingNow = chatTypingText(typing, direct, (id) => byId.get(id)?.name || "Alguien");

  // ---------- Mensajes ----------
  const rendered: React.ReactNode[] = [];
  let prevDay = "";
  let prev: ChatMessage | null = null;
  for (const [i, m] of msgs.entries()) {
    const day = chatDayKey(m.createdAt);
    if (day !== prevDay) {
      rendered.push(
        <div key={`d-${day}`} className="flex justify-center py-2">
          <span className={`px-3 py-1 rounded-full text-[11px] font-medium capitalize ${t.sub} ${t.muted}`}>{chatDay(m.createdAt)}</span>
        </div>
      );
      prevDay = day;
      prev = null;
    }
    if (firstUnread && m.seq === firstUnread && m.userId !== meId) {
      rendered.push(
        <div key="unread" data-unread-mark className="flex items-center gap-3 py-2">
          <span className={`flex-1 h-px ${isLight ? "bg-[#A45D41]/30" : "bg-[#D48B6A]/30"}`} />
          <span className={`text-[11px] font-semibold ${t.accent}`}>Sin leer</span>
          <span className={`flex-1 h-px ${isLight ? "bg-[#A45D41]/30" : "bg-[#D48B6A]/30"}`} />
        </div>
      );
    }
    if (m.kind === "system") {
      rendered.push(
        <div key={m.tempId || m.id} id={`msg-${m.id}`} className="flex justify-center py-1">
          <span className={`max-w-[85%] text-center px-3 py-1 rounded-full text-[11px] ${t.sub} ${t.muted}`}>{m.text}</span>
        </div>
      );
      prev = null;
      continue;
    }
    const mine = m.userId === meId;
    const grouped = Boolean(prev && prev.userId === m.userId && Date.parse(m.createdAt) - Date.parse(prev.createdAt) < 5 * 60000);
    const next = msgs[i + 1];
    const last = !next || next.kind === "system" || next.userId !== m.userId || chatDayKey(next.createdAt) !== day || Date.parse(next.createdAt) - Date.parse(m.createdAt) >= 5 * 60000 || Boolean(firstUnread && next.seq === firstUnread && !mine);
    const person = byId.get(m.userId);
    const reply = m.replyTo ? findMsg(m.replyTo) : undefined;
    rendered.push(
      <MessageRow
        key={m.tempId || m.id}
        m={m}
        mine={mine}
        grouped={grouped}
        last={last}
        person={person}
        reply={m.replyTo ? { m: reply, name: reply ? name(reply.userId) : "" } : null}
        mentionNames={mentionNamesOf(m)}
        mentionWrap={mentionWrap}
        meId={meId}
        direct={direct}
        people={people}
        onReactions={() => setReactionsOf(m)}
        receipt={receipts[m.id]}
        isLight={isLight}
        flash={flash === m.id}
        coarse={Boolean(coarse)}
        canReply={!hidden}
        onAction={() => openAction(m)}
        onReact={(e) => void react(m, e)}
        onMoreReactions={() => {
          setMoreEmoji(true);
          openAction(m);
        }}
        onReply={() => {
          setReplyTo(m);
          inputRef.current?.focus();
        }}
        onOpenImage={() => setViewer(m)}
        onJump={jumpTo}
        onHeard={() => onHeard(m)}
        onTranscribe={() => onTranscribe(m)}
        onRetry={() => retry(m)}
        onVoiceEnded={() => onVoiceEnded(m)}
        onGrow={onGrow}
      />
    );
    prev = m;
  }

  const empty = !loading && !error && !msgs.length;

  return (
    <Shortcuts.Provider value={shortcutCtx}>
    <div className="flex flex-col h-full min-h-0">
      {/* Encabezado */}
      <div className={`flex items-center gap-2 px-3 sm:px-4 py-3 border-b ${t.line}`}>
        <button type="button" onClick={onBack} className={`md:hidden p-2 -ml-1 rounded-lg cursor-pointer ${t.hover}`} aria-label="Volver a las conversaciones">
          <ArrowLeft className="w-5 h-5" />
        </button>
        {direct && !hidden && !info.icon ? (
          <UserAvatar name={peer?.name || "?"} url={peer?.avatarUrl} userId={peer?.id} className="w-9 h-9 text-xs shrink-0" />
        ) : (
          <RoomAvatar
            icon={hidden ? null : info.icon}
            fallback={hidden ? <EyeOff className="w-4 h-4" /> : <RoomIcon className="w-4 h-4" />}
            className={`w-9 h-9 shrink-0 ${direct ? "rounded-full" : "rounded-xl"} ${t.sub} ${hidden ? t.muted : t.accent}`}
            emojiClass="text-lg"
            label={roomTitle}
          />
        )}
        <button type="button" onClick={onOpenSettings} className="flex-1 min-w-0 text-left cursor-pointer">
          <p className="text-sm font-semibold truncate">
            {info.parentTitle && <span className={`font-normal ${t.muted}`}>{info.parentTitle} › </span>}
            {roomTitle}
          </p>
          <p className={`text-[11px] truncate ${hidden || typingNow ? t.accent : peerAway && !hidden ? "text-red-400 font-semibold" : peerOff && !hidden ? "text-rose-400" : t.muted}`} aria-live="polite">
            {typingNow || (peerAway && !hidden ? `🚫 ${awayLabel(peerAway)}` : peerOff && !hidden ? `${peerBadge?.manualOff ? "🚫" : "🌙"} ${peerOff}` : subtitle)}
          </p>
        </button>
        {info.muted && <BellOff className={`w-4 h-4 ${t.muted}`} aria-label="Silenciada" />}
        {!hidden && info.visibility === "private" && (
          <>
            <button type="button" onClick={() => void startCall("audio")} disabled={Boolean(calling)} className={`p-2 rounded-lg cursor-pointer disabled:opacity-50 ${t.hover}`} aria-label="Llamar" title="Llamada">
              {calling === "audio" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Phone className="w-4 h-4" />}
            </button>
            <button type="button" onClick={() => void startCall("video")} disabled={Boolean(calling)} className={`p-2 rounded-lg cursor-pointer disabled:opacity-50 ${t.hover}`} aria-label="Videollamada" title="Videollamada">
              {calling === "video" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
          className={`p-2 rounded-lg cursor-pointer ${searchOpen ? t.active : t.hover}`}
          aria-label="Buscar en la conversación"
          aria-expanded={searchOpen}
          title="Buscar"
        >
          <Search className="w-4 h-4" />
        </button>
        <button type="button" onClick={onOpenSettings} className={`p-2 rounded-lg cursor-pointer ${t.hover}`} aria-label="Detalles de la conversación" title="Detalles">
          <Settings2 className="w-4 h-4" />
        </button>
      </div>

      {/* Lista */}
      <div className="relative flex-1 min-h-0">
        {searchOpen && (
          <div className={`absolute inset-0 z-20 flex flex-col ${t.surface}`}>
            <div className={`flex items-center gap-2 px-3 py-2 border-b ${t.line}`}>
              <label className={`flex-1 flex items-center gap-2 px-3 py-2 rounded-xl border ${t.input}`}>
                <Search className={`w-4 h-4 ${t.muted}`} />
                <input
                  autoFocus
                  value={sq}
                  onChange={(e) => {
                    setSq(e.target.value);
                    if (e.target.value.trim().length < 2) setHits(null);
                  }}
                  onKeyDown={(e) => e.key === "Escape" && closeSearch()}
                  placeholder="Buscar mensajes"
                  aria-label="Buscar mensajes en esta conversación"
                  className="flex-1 bg-transparent outline-none text-sm"
                />
                {searchBusy && <Loader2 className={`w-4 h-4 animate-spin ${t.muted}`} />}
              </label>
              <button type="button" onClick={closeSearch} className={`p-2 rounded-lg cursor-pointer ${t.hover}`} aria-label="Cerrar búsqueda">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-2 py-2">
              {hits === null ? (
                <p className={`px-3 py-6 text-center text-xs ${t.muted}`}>Escribe al menos 2 letras. Busca en textos, documentos y notas de voz pasadas a texto.</p>
              ) : !hits.length ? (
                <p className={`px-3 py-6 text-center text-xs ${t.muted}`}>Sin resultados para «{sq.trim()}».</p>
              ) : (
                <ul className="space-y-0.5">
                  {hits.map((h) => (
                    <li key={h.id}>
                      <button type="button" onClick={() => void goToHit(h)} className={`w-full text-left px-3 py-2 rounded-xl cursor-pointer ${t.hover}`}>
                        <span className="flex items-center gap-2">
                          <span className="flex-1 truncate text-xs font-semibold">{name(h.userId)}</span>
                          <span className={`shrink-0 text-[10px] ${t.faint}`}>
                            {chatDay(h.at)} · {chatTime(h.at)}
                          </span>
                        </span>
                        <span className={`mt-0.5 block text-sm line-clamp-2 ${t.muted}`}>
                          {h.kind === "voice" && <Mic className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />}
                          {h.kind === "file" && <FileText className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />}
                          <Highlight text={h.text} q={sq} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
        <div ref={listRef} onScroll={onScroll} className="h-full overflow-y-auto px-3 sm:px-5 py-3 space-y-0.5" aria-live="polite">
          {older && (
            <p className={`flex justify-center py-2 ${t.muted}`}>
              <Loader2 className="w-4 h-4 animate-spin" />
            </p>
          )}
          {loading && (
            <p className={`flex items-center justify-center gap-2 py-10 text-xs ${t.muted}`}>
              <Loader2 className="w-4 h-4 animate-spin" /> Abriendo la conversación…
            </p>
          )}
          {error && <p className="py-10 text-center text-xs text-red-400">{error}</p>}
          {empty && (
            <div className={`py-12 text-center text-xs ${t.muted}`}>
              <p className="font-semibold">Todavía no hay mensajes.</p>
              <p className="mt-1">{hidden ? "Cuando escriban, lo verás aquí." : "Escribe el primero."}</p>
            </div>
          )}
          {rendered}
        </div>
        {(newBelow > 0 || scrolledUp) && (
          <button
            type="button"
            onClick={() => toBottom(true)}
            aria-label="Ir al último mensaje"
            title="Ir al último mensaje"
            className={`absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 ${newBelow > 0 ? "px-3" : "px-2.5"} py-1.5 rounded-full text-xs font-semibold shadow-lg cursor-pointer ${t.primary}`}
          >
            <ArrowDown className="w-3.5 h-3.5" />
            {newBelow > 0 && <span>{newBelow} {newBelow === 1 ? "nuevo" : "nuevos"}</span>}
          </button>
        )}
      </div>

      {okNote && (
        <div className={`mx-3 mb-2 flex items-center gap-2 px-3 py-2 rounded-xl text-xs ${t.active}`} role="status">
          <Check className="w-3.5 h-3.5" /> {okNote}
        </div>
      )}
      {notice && (
        <div className="mx-3 mb-2 flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/12 text-xs text-red-400">
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso" className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Redactar */}
      {hidden ? (
        <div className={`px-4 py-3 border-t ${t.line} flex flex-wrap items-center gap-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]`}>
          <EyeOff className={`w-4 h-4 shrink-0 ${t.accent}`} />
          <p className={`flex-1 min-w-[200px] text-xs ${t.muted}`}>
            {direct
              ? "Estás en modo invisible: es un chat directo entre dos personas. Solo puedes leerlo y nadie sabe que estás aquí."
              : "Estás en modo invisible: no apareces como integrante y tus lecturas no se registran. Para escribir, únete a la sala (todos lo verán)."}
          </p>
          {!direct && (
            <button type="button" onClick={() => void join()} disabled={joining} className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60 ${t.primary}`}>
              {joining ? "Uniendo…" : "Unirme para escribir"}
            </button>
          )}
        </div>
      ) : (
        <div className={`px-2 sm:px-3 pt-2 border-t ${t.line} pb-[max(0.5rem,env(safe-area-inset-bottom))]`}>
          {editing && (
            <div className={`mx-1 mb-2 flex items-center gap-2 pl-3 pr-1 py-1.5 rounded-xl border-l-4 border-[#A45D41] ${t.sub}`}>
              <Pencil className={`w-3.5 h-3.5 shrink-0 ${t.accent}`} />
              <div className="flex-1 min-w-0">
                <p className={`text-[11px] font-semibold ${t.accent}`}>Editando mensaje</p>
                <p className={`text-xs truncate ${t.muted}`}>{preview(editing)}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setText(chatDraft(meId, room.id));
                }}
                className={`p-1.5 rounded-lg cursor-pointer ${t.hover}`}
                aria-label="Cancelar edición"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {replyTo && (
            <div className={`mx-1 mb-2 flex items-center gap-2 pl-3 pr-1 py-1.5 rounded-xl border-l-4 border-[#A45D41] ${t.sub}`}>
              <CornerUpLeft className={`w-3.5 h-3.5 shrink-0 ${t.accent}`} />
              <div className="flex-1 min-w-0">
                <p className={`text-[11px] font-semibold ${t.accent}`}>Respondiendo a {name(replyTo.userId)}</p>
                <p className={`text-xs truncate ${t.muted}`}>{preview(replyTo)}</p>
              </div>
              <button type="button" onClick={() => setReplyTo(null)} className={`p-1.5 rounded-lg cursor-pointer ${t.hover}`} aria-label="Cancelar respuesta">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {staged.length > 0 && (
            <div className="mx-1 mb-2 flex gap-2 overflow-x-auto">
              {staged.map((f, i) => (
                <span key={i} className={`shrink-0 inline-flex items-center gap-2 pl-3 pr-1 py-1.5 rounded-xl text-xs ${t.sub}`}>
                  {IMAGE_TYPES.test(f.type) ? <Camera className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                  <span className="max-w-[160px] truncate">{f.name}</span>
                  <span className={t.muted}>{formatBytes(f.size)}</span>
                  <button type="button" onClick={() => setStaged((s) => s.filter((_, j) => j !== i))} className={`p-1 rounded-md cursor-pointer ${t.hover}`} aria-label={`Quitar ${f.name}`}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
          {draftLink && draftUrl && (
            <LinkDraft url={draftUrl} link={draftLink} cls={t.sub} closeCls={t.hover} muted={t.muted} onClose={() => setNoLink(draftUrl)} />
          )}
          {mq && mentionCandidates.length > 0 && !voice.recording && (
            <ul role="listbox" aria-label={mq.module ? "Acceso directo a" : "Mencionar a"} className={`mx-1 mb-2 max-h-56 overflow-y-auto rounded-2xl border p-1 ${t.sheet}`}>
              {mentionCandidates.map((p, i) => (
                <li key={p.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === mIdx}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickMention(p)}
                    className={`w-full flex items-center gap-3 px-2 py-1.5 rounded-xl text-left cursor-pointer ${i === mIdx ? t.active : t.hover}`}
                  >
                    {mq.module ? (
                      <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center ${t.active}`}>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                      </span>
                    ) : p.id === CHAT_MENTION_ALL ? (
                      <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center ${t.active}`}>
                        <Users className="w-4 h-4" aria-hidden />
                      </span>
                    ) : (
                      <UserAvatar name={p.name} url={p.avatarUrl} userId={p.id} className="w-7 h-7 text-[11px]" />
                    )}
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm truncate">{p.id === CHAT_MENTION_ALL ? "@todos" : p.name}</span>
                      {p.jobTitle && <span className={`block text-[11px] truncate ${t.muted}`}>{p.jobTitle}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {voice.error && <p className="mx-2 mb-1 text-[11px] text-red-400">{voice.error}</p>}
          {voice.recording ? (
            <div className="flex items-center gap-2 px-1 py-1">
              <button type="button" onClick={() => voice.stop(false)} className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer ${t.hover}`} aria-label="Cancelar grabación">
                <Trash2 className="w-5 h-5 text-red-400" />
              </button>
              <div className={`flex-1 flex items-center gap-2 px-4 py-2.5 rounded-full ${t.sub}`}>
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                <span className="text-sm tabular-nums">{formatDuration(voice.elapsed)}</span>
                <span className={`text-xs ${t.muted}`}>Grabando…</span>
              </div>
              <button type="button" onClick={() => voice.stop(true)} className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer ${t.primary}`} aria-label="Enviar nota de voz">
                <ArrowUp className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
              className="flex items-end gap-1"
            >
              {!editing && (
                <>
                  <button type="button" onClick={() => fileRef.current?.click()} className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center cursor-pointer ${t.hover} ${t.muted}`} aria-label="Adjuntar documento" title="Adjuntar documento">
                    <Paperclip className="w-5 h-5" />
                  </button>
                  <button type="button" onClick={() => photoRef.current?.click()} className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center cursor-pointer ${t.hover} ${t.muted}`} aria-label="Foto" title="Foto o cámara">
                    <Camera className="w-5 h-5" />
                  </button>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={openShortcuts} className={`w-10 h-10 shrink-0 rounded-full items-center justify-center cursor-pointer ${text ? "hidden sm:flex" : "flex"} ${t.hover} ${t.muted}`} aria-label="Acceso directo a un módulo" title="Acceso directo a un módulo (o escribe #)">
                    <LayoutGrid className="w-5 h-5" />
                  </button>
                </>
              )}
              <textarea
                ref={inputRef}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (!editing) saveChatDraft(meId, room.id, e.target.value);
                  autosize(e.target);
                  detectMention(e.target);
                  sendTyping(e.target.value.trim() && !editing ? "text" : "");
                }}
                onSelect={(e) => detectMention(e.currentTarget)}
                onBlur={() => window.setTimeout(() => setMq(null), 150)}
                onKeyDown={(e) => {
                  if (mq && mentionCandidates.length && !e.nativeEvent.isComposing) {
                    const n = mentionCandidates.length;
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      setMIdx((i) => (i + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
                      return;
                    }
                    if (e.key === "Enter" || e.key === "Tab") {
                      e.preventDefault();
                      pickMention(mentionCandidates[Math.min(mIdx, n - 1)]);
                      return;
                    }
                    if (e.key === "Escape") {
                      e.preventDefault();
                      setMq(null);
                      return;
                    }
                  }
                  if (e.key === "Enter" && !e.shiftKey && !coarse && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void submit();
                  }
                }}
                onPaste={(e) => {
                  const files = Array.from(e.clipboardData.files || []);
                  if (files.length) {
                    e.preventDefault();
                    setStaged((s) => [...s, ...files].slice(0, 10));
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder={window.innerWidth < 640 ? "Mensaje" : staged.length ? "Agrega un mensaje (opcional)" : "Escribe un mensaje"}
                aria-label="Mensaje"
                className={`flex-1 min-w-0 resize-none max-h-36 px-4 py-2.5 rounded-3xl border text-sm outline-none ${t.input}`}
              />
              {editing ? (
                <button type="submit" className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center cursor-pointer ${t.primary}`} aria-label="Guardar cambios">
                  <Check className="w-5 h-5" />
                </button>
              ) : text.trim() || staged.length ? (
                <button type="submit" className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center cursor-pointer ${t.primary}`} aria-label="Enviar">
                  <ArrowUp className="w-5 h-5" />
                </button>
              ) : (
                <button type="button" onClick={() => void voice.start()} className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center cursor-pointer ${t.primary}`} aria-label="Grabar nota de voz" title="Nota de voz">
                  <Mic className="w-5 h-5" />
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const picked = Array.from(e.target.files || []);
                  setStaged((s) => [...s, ...picked].slice(0, 10));
                  e.target.value = "";
                }}
              />
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const picked = Array.from(e.target.files || []);
                  setStaged((s) => [...s, ...picked].slice(0, 10));
                  e.target.value = "";
                }}
              />
            </form>
          )}
        </div>
      )}

      {/* Acciones de un mensaje */}
      {action && (
        <ChatModal title={action.userId === meId ? "Tu mensaje" : `Mensaje de ${name(action.userId)}`} isLight={isLight} onClose={() => { setAction(null); setMoreEmoji(false); }}>
          {!hidden && !action.deleted && !action.tempId && action.kind !== "system" && (
            <div className={`mb-3 pb-3 border-b ${t.line}`}>
              <div className="flex items-center justify-between gap-0.5">
                {QUICK_REACTIONS.map((e) => {
                  const on = action.reactions?.some((r) => r.emoji === e && r.users.includes(meId));
                  return (
                    <button key={e} type="button" onClick={() => void react(action, e)} aria-label={`Reaccionar con ${reactionLabel(e)}`} title={e === APAZIONA ? "Me apaziona" : undefined} aria-pressed={on} className={`w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-full text-2xl flex items-center justify-center cursor-pointer transition-transform hover:scale-110 ${on ? t.active : t.hover}`}>
                      <ReactionGlyph emoji={e} />
                    </button>
                  );
                })}
                <button type="button" onClick={() => setMoreEmoji((v) => !v)} aria-label="Más reacciones" aria-expanded={moreEmoji} className={`w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-full flex items-center justify-center cursor-pointer ${moreEmoji ? t.active : t.hover} ${t.muted}`}>
                  <SmilePlus className="w-5 h-5" />
                </button>
              </div>
              {moreEmoji && (
                <div className="mt-2 grid grid-cols-8 gap-1">
                  {MORE_REACTIONS.map((e) => (
                    <button key={e} type="button" onClick={() => void react(action, e)} aria-label={`Reaccionar con ${e}`} className={`h-10 rounded-xl text-xl flex items-center justify-center cursor-pointer ${t.hover}`}>
                      {e}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="space-y-1">
            {!hidden && !action.deleted && !action.tempId && (
              <ActionBtn icon={CornerUpLeft} label="Responder" onClick={() => { setReplyTo(action); setAction(null); inputRef.current?.focus(); }} t={t} />
            )}
            {!hidden && action.kind === "image" && !action.deleted && !action.tempId && (
              <ActionBtn icon={PenLine} label="Responder con dibujo" onClick={() => void startAnnotate(action)} t={t} />
            )}
            {canEdit(action) && <ActionBtn icon={Pencil} label="Editar" onClick={() => startEdit(action)} t={t} />}
            {!action.deleted && !action.tempId && action.kind !== "system" && action.kind !== "call" && (
              <ActionBtn icon={Forward} label="Reenviar" onClick={() => { setForwarding(action); setAction(null); }} t={t} />
            )}
            {action.text && !action.deleted && action.kind !== "call" && (
              <ActionBtn icon={Copy} label="Copiar texto" onClick={() => { void navigator.clipboard?.writeText(decodeShortcuts(action.text)); setAction(null); }} t={t} />
            )}
            {action.transcript && (
              <ActionBtn icon={Copy} label="Copiar transcripción" onClick={() => { void navigator.clipboard?.writeText(action.transcript || ""); setAction(null); }} t={t} />
            )}
            {action.file && !action.tempId && !action.deleted && (
              <ActionBtn icon={Download} label="Descargar" onClick={() => { void downloadChatFile(action.id, action.file!.name); setAction(null); }} t={t} />
            )}
            {canInfo(action) && (
              <ActionBtn icon={Info} label="Info: entregado y leído" onClick={() => { setInfoMsg(action); setAction(null); }} t={t} />
            )}
            {!action.tempId && action.kind !== "system" && (
              <ActionBtn icon={Trash2} label="Eliminar para mí" danger onClick={() => void hideForMe(action)} t={t} />
            )}
            {canDelete(action) && (
              <ActionBtn icon={Trash2} label="Eliminar para todos" danger onClick={() => { const m = action; setAction(null); void remove(m); }} t={t} />
            )}
          </div>
        </ChatModal>
      )}

      {/* Foto en grande */}
      {viewer && (
        <div className="fixed inset-0 z-[115] bg-black/95 text-white flex flex-col" role="dialog" aria-modal="true" aria-label="Foto">
          <div className="flex items-center gap-2 px-3 py-2">
            <button type="button" onClick={() => setViewer(null)} className="p-2 rounded-lg hover:bg-white/10 cursor-pointer" aria-label="Cerrar">
              <X className="w-5 h-5" />
            </button>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{name(viewer.userId)}</p>
              <p className="text-[11px] opacity-60">{chatDay(viewer.createdAt)} · {chatTime(viewer.createdAt)}</p>
            </div>
            {!hidden && (
              <button type="button" onClick={() => void startAnnotate(viewer)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#A45D41] text-sm font-semibold cursor-pointer">
                <PenLine className="w-4 h-4" /> <span className="hidden sm:inline">Responder con dibujo</span><span className="sm:hidden">Dibujar</span>
              </button>
            )}
            {!hidden && (
              <button type="button" onClick={() => { setReplyTo(viewer); setViewer(null); inputRef.current?.focus(); }} className="p-2 rounded-lg hover:bg-white/10 cursor-pointer" aria-label="Responder" title="Responder">
                <CornerUpLeft className="w-5 h-5" />
              </button>
            )}
            {viewer.file && !viewer.tempId && (
              <button type="button" onClick={() => void downloadChatFile(viewer.id, viewer.file!.name)} className="p-2 rounded-lg hover:bg-white/10 cursor-pointer" aria-label="Descargar" title="Descargar">
                <Download className="w-5 h-5" />
              </button>
            )}
          </div>
          <div className="flex-1 min-h-0 flex items-center justify-center p-2">
            <ViewerImage m={viewer} onClose={() => setViewer(null)} />
          </div>
          {viewer.text && (
            <p className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 text-sm text-center whitespace-pre-wrap break-words">
              <Linkified text={viewer.text} mine mentions={{ names: mentionNamesOf(viewer), meId, cls: "font-semibold text-[#FFE3CF]", meCls: "rounded px-0.5 bg-white/15" }} />
            </p>
          )}
        </div>
      )}

      {annotate && (
        <ImageAnnotator
          src={annotate.src}
          title={`foto de ${name(annotate.m.userId)}`}
          onCancel={() => setAnnotate(null)}
          onSend={async (blob, caption, size) => {
            const target = annotate.m;
            setAnnotate(null);
            await sendBlob(blob, "dibujo.jpg", { kind: "image", caption, reply: target.id, width: size.width, height: size.height });
          }}
        />
      )}

      {infoMsg && <MessageInfoDialog message={infoMsg} people={people} isLight={isLight} onClose={() => setInfoMsg(null)} />}
      {forwarding && (
        <ForwardDialog
          message={forwarding}
          rooms={rooms}
          people={people}
          meId={meId}
          isLight={isLight}
          onClose={() => setForwarding(null)}
          onDone={(n) => {
            setForwarding(null);
            showOk(n === 1 ? "Reenviado" : `Reenviado a ${n} conversaciones`);
          }}
        />
      )}
      {reactionsOf && (
        <ReactionsDialog
          reactions={msgs.find((x) => x.id === reactionsOf.id)?.reactions || []}
          people={people}
          meId={meId}
          isLight={isLight}
          onClose={() => setReactionsOf(null)}
          onRemoveMine={() => {
            const m = msgs.find((x) => x.id === reactionsOf.id);
            setReactionsOf(null);
            if (m) void react(m, "");
          }}
        />
      )}
    </div>
    </Shortcuts.Provider>
  );
}

function ViewerImage({ m, onClose }: { m: ChatMessage; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(m.localUrl || null);
  useEffect(() => {
    if (m.localUrl || m.tempId) return;
    let alive = true;
    chatFileUrl(m.id).then((u) => alive && setUrl(u)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [m.id, m.localUrl, m.tempId]);
  return url ? (
    <ZoomableImage src={url} alt={m.text || "Foto"} onBackground={onClose} />
  ) : (
    <Loader2 className="w-6 h-6 animate-spin opacity-60" />
  );
}

function ActionBtn({ icon: Icon, label, onClick, danger, t }: { icon: typeof Info; label: string; onClick: () => void; danger?: boolean; t: ReturnType<typeof chatTheme> }) {
  return (
    <button type="button" onClick={onClick} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left cursor-pointer ${danger ? "text-red-400 hover:bg-red-500/10" : t.hover}`}>
      <Icon className="w-4 h-4" /> {label}
    </button>
  );
}

function MessageRow({
  m,
  mine,
  grouped,
  last,
  person,
  reply,
  mentionNames,
  mentionWrap,
  meId,
  direct,
  onReactions,
  receipt,
  isLight,
  people,
  flash,
  coarse,
  canReply,
  onAction,
  onReact,
  onMoreReactions,
  onReply,
  onOpenImage,
  onJump,
  onHeard,
  onTranscribe,
  onRetry,
  onVoiceEnded,
  onGrow,
}: {
  m: ChatMessage;
  mine: boolean;
  grouped: boolean;
  /** Cierra la tanda de esa persona: lleva la colita y la foto de perfil. */
  last: boolean;
  person: ChatPerson | undefined;
  reply: { m: ChatMessage | undefined; name: string } | null;
  mentionNames: MentionName[];
  mentionWrap: MentionWrap;
  meId: string;
  direct: boolean;
  onReactions: () => void;
  receipt: ChatReceipt | undefined;
  isLight: boolean;
  /** Para decir quién reaccionó. */
  people: ChatPerson[];
  flash: boolean;
  coarse: boolean;
  canReply: boolean;
  onAction: () => void;
  onReact: (emoji: string) => void;
  onMoreReactions: () => void;
  onReply: () => void;
  onOpenImage: () => void;
  onJump: (id: number) => void;
  onHeard: () => void;
  onTranscribe: () => Promise<void>;
  onRetry: () => void;
  onVoiceEnded: () => void;
  onGrow: () => void;
}) {
  const t = chatTheme(isLight);
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const cancel = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };
  // Deslizar a la derecha para responder (como en WhatsApp).
  const swipe = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const [dx, setDx] = useState(0);
  const SWIPE_AT = 56;
  const endSwipe = () => {
    const s = swipe.current;
    swipe.current = null;
    if (s?.on && dx >= SWIPE_AT) onReply();
    setDx(0);
  };
  const linkUrl = m.kind === "text" && !m.deleted && !m.noPreview ? firstLink(m.text) : null;
  const link = useLinkPreview(linkUrl, m.link);
  // La tarjeta llega después del mensaje: si se estaba abajo, se sigue abajo.
  const hasLink = Boolean(link);
  useLayoutEffect(() => {
    if (hasLink) onGrow();
  }, [hasLink, onGrow]);
  const showName = !mine && !grouped && !direct;
  const reactions = m.deleted ? [] : m.reactions || [];
  const reactCount = reactions.reduce((n, r) => n + r.users.length, 0);
  const color = nameColor(m.userId, isLight);
  const media = m.kind === "image" && !m.deleted;
  const head = showName || (m.forwarded && !m.deleted) || Boolean(reply);
  // Foto de borde a borde: solo hay globo donde hay algo escrito (arriba el nombre o la respuesta; abajo el texto).
  const strip = media && Boolean(m.text || m.failed);
  const bare = media && !strip;
  const tone = mine ? t.mine : t.theirs;
  const corner = last ? (mine ? "rounded-br-none" : "rounded-bl-none") : "";
  const photoCorners = [head ? "" : "rounded-t-2xl", strip ? "" : mine && last ? "rounded-bl-2xl" : !mine && last ? "rounded-br-2xl" : "rounded-b-2xl"].join(" ");
  const mentions: MentionStyle = {
    names: mentionNames,
    meId,
    cls: mine ? "font-semibold text-[#FFE3CF]" : `font-semibold ${t.accent}`,
    meCls: `rounded px-0.5 ${mine ? "bg-white/15" : isLight ? "bg-[#A45D41]/12" : "bg-[#D48B6A]/18"}`,
    wrap: m.tempId ? undefined : mentionWrap,
  };
  const actions = !m.tempId && !m.deleted && (media || !coarse) && (
    <SideActions
      always={media}
      coarse={coarse}
      mine={mine}
      current={reactions.find((x) => x.users.includes(meId))?.emoji}
      onReply={canReply ? onReply : undefined}
      onReact={canReply ? onReact : undefined}
      onMoreReactions={onMoreReactions}
      onAction={onAction}
      isLight={isLight}
    />
  );
  const meta = (cls: string) => (
    <span className={`flex items-center justify-end gap-1 text-[10px] leading-[15px] whitespace-nowrap select-none ${cls}`} title={mine ? receiptLabel(m, receipt) : undefined}>
      {m.editedAt && !m.deleted && <span className="italic">Editado ·</span>}
      {chatTime(m.createdAt)}
      {mine && <Ticks m={m} receipt={receipt} />}
      {mine && receipt && receipt.t > 1 && receipt.r > 0 && receipt.s !== "read" && <span className="tabular-nums">{receipt.r}/{receipt.t}</span>}
    </span>
  );
  const metaTone = mine ? "text-white/75" : "opacity-60";
  // La hora va en el último renglón si cabe; si no, baja al siguiente.
  const written = (
    <div className="flow-root text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
      <Linkified text={m.text} mentions={mentions} mine={mine} isLight={isLight} />
      {meta(`float-right ml-3 mt-[7px] -mb-0.5 ${metaTone}`)}
    </div>
  );

  const retryButton = (
    <button type="button" onClick={onRetry} className="mt-1 block text-[11px] font-semibold underline cursor-pointer">
      No se envió · Reintentar
    </button>
  );

  return (
    <div
      id={`msg-${m.id}`}
      className={`group relative flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${grouped ? "pt-0.5" : "pt-2"} ${dx ? "" : "transition-transform duration-200"}`}
      style={dx ? { transform: `translateX(${dx}px)` } : undefined}
    >
      {dx > 0 && (
        <span
          className={`absolute top-1/2 -translate-y-1/2 -left-9 w-7 h-7 rounded-full flex items-center justify-center ${t.sub} ${t.accent}`}
          style={{ opacity: Math.min(1, dx / SWIPE_AT), transform: `translateY(-50%) scale(${dx >= SWIPE_AT ? 1.1 : 0.85})` }}
          aria-hidden
        >
          <CornerUpLeft className="w-4 h-4" />
        </span>
      )}
      {!mine && !direct && (last ? <UserAvatar name={person?.name || "?"} url={person?.avatarUrl} userId={person?.id} aura={false} className="w-7 h-7 text-[11px] mb-0.5" /> : <span className="w-7 shrink-0" />)}
      {mine && actions}
      <div
        className={`relative max-w-[80%] sm:max-w-[68%] rounded-2xl ${corner} ${media ? "w-min min-w-0" : "px-3 py-1.5"} ${media ? "" : tone} ${
          flash ? "ring-2 ring-[#E2B862]" : ""
        } ${m.tempId && !m.failed ? "opacity-80" : ""} ${reactCount ? "mb-5" : ""} pointer-coarse:select-none [-webkit-touch-callout:none] ${canReply && !m.tempId ? "touch-pan-y" : ""}`}
        onContextMenu={(e) => {
          if (m.tempId) return;
          e.preventDefault();
          onAction();
        }}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" || m.tempId) return;
          const timer = window.setTimeout(() => {
            press.current = null;
            swipe.current = null;
            if (typeof navigator.vibrate === "function") navigator.vibrate(12);
            onAction();
          }, 450);
          press.current = { timer, x: e.clientX, y: e.clientY };
          if (canReply && !m.deleted && m.kind !== "system") swipe.current = { x: e.clientX, y: e.clientY, on: false };
        }}
        onPointerMove={(e) => {
          if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10) cancel();
          const s = swipe.current;
          if (!s) return;
          const mx = e.clientX - s.x;
          const my = e.clientY - s.y;
          if (!s.on) {
            if (Math.abs(my) > 12 && Math.abs(my) > mx) swipe.current = null;
            else if (mx > 12 && Math.abs(my) < mx * 0.6) {
              s.on = true;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {}
            }
            return;
          }
          const next = Math.max(0, Math.min(80, mx));
          if (next >= SWIPE_AT && dx < SWIPE_AT && typeof navigator.vibrate === "function") navigator.vibrate(8);
          setDx(next);
        }}
        onPointerUp={() => {
          cancel();
          endSwipe();
        }}
        onPointerCancel={() => {
          cancel();
          swipe.current = null;
          setDx(0);
        }}
      >
        {last && !bare && <BubbleTail mine={mine} className={mine ? t.mineTail : t.theirsTail} />}
        <div className={media && head ? `${tone} rounded-t-2xl overflow-hidden` : undefined}>
          {showName && (
            <p className={`text-[11px] font-semibold ${media ? "px-3 pt-1.5 pb-1 truncate" : "mb-0.5"}`} style={{ color }}>
              {person?.name || "Alguien"}
            </p>
          )}
          {m.forwarded && !m.deleted && (
            <p className={`flex items-center gap-1 text-[11px] italic opacity-70 ${media ? `px-3 pb-1 ${showName ? "" : "pt-1.5"}` : "mb-0.5"}`}>
              <Forward className="w-3 h-3" /> Reenviado
            </p>
          )}
          {reply && (
            <button
              type="button"
              onClick={() => m.replyTo && onJump(m.replyTo)}
              className={`${media ? "block w-[calc(100%-0.75rem)] mx-1.5" : "w-full"} text-left mb-1.5 px-2.5 py-1.5 rounded-lg border-l-[3px] cursor-pointer ${mine ? "bg-black/15 border-white/60" : isLight ? "bg-white/70 border-[#A45D41]" : "bg-black/20 border-[#D48B6A]"} ${media && !showName && !m.forwarded ? "mt-1.5" : ""}`}
            >
              <span className={`block text-[11px] font-semibold ${mine ? "text-white/90" : t.accent}`}>{reply.name || "Mensaje"}</span>
              <span className="flex items-center gap-2">
                {reply.m?.kind === "image" && !reply.m.deleted && <ChatImage m={reply.m} thumb />}
                <span className="text-xs opacity-80 line-clamp-2">{preview(reply.m)}</span>
              </span>
            </button>
          )}
        </div>
        {m.deleted ? (
          <p className="flex items-center gap-1.5 text-sm italic opacity-70">
            <Ban className="w-3.5 h-3.5" /> Mensaje eliminado
          </p>
        ) : m.kind === "image" ? (
          <>
            <ChatImage m={m} onOpen={onOpenImage} className={photoCorners} tail={bare && last ? (mine ? "mine" : "theirs") : undefined}>
              {bare && meta("absolute bottom-1.5 right-2.5 text-white")}
            </ChatImage>
            {strip && (
              <div className={`${tone} rounded-b-2xl ${corner} px-3 py-1.5`}>
                {m.text ? written : meta(metaTone)}
                {m.failed && retryButton}
              </div>
            )}
          </>
        ) : m.kind === "call" ? (
          <div className="flex items-center gap-3 min-w-[210px] py-0.5">
            <span className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center ${mine ? "bg-white/20" : "bg-[#A45D41] text-white"}`}>
              {m.text === "Llamada" ? <Phone className="w-4 h-4" /> : <Video className="w-4 h-4" />}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold">{m.text}</span>
              <span className="block text-[11px] opacity-75">{mine ? "Iniciaste la llamada" : "Te invita a entrar"}</span>
            </span>
            {m.meetingId && (
              <button
                type="button"
                onClick={() => joinMeeting(m.meetingId!)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${mine ? "bg-white text-[#8E4F37] hover:bg-white/90" : "bg-[#A45D41] text-white hover:bg-[#8E4F37]"}`}
              >
                Entrar
              </button>
            )}
          </div>
        ) : m.kind === "voice" ? (
          <VoicePlayer message={m} mine={mine} isLight={isLight} onHeard={onHeard} onTranscribe={onTranscribe} onEnded={onVoiceEnded} />
        ) : m.kind === "file" ? (
          <>
            <button
              type="button"
              onClick={() => !m.tempId && m.file && void downloadChatFile(m.id, m.file.name)}
              className={`flex items-center gap-3 min-w-[200px] max-w-[280px] p-2 rounded-xl text-left cursor-pointer ${mine ? "bg-black/15" : isLight ? "bg-white/70" : "bg-black/20"}`}
            >
              <span className={`w-10 h-10 shrink-0 rounded-lg flex items-center justify-center ${mine ? "bg-white/20" : isLight ? "bg-[#A45D41]/12 text-[#A45D41]" : "bg-[#D48B6A]/15 text-[#D48B6A]"}`}>
                <FileText className="w-5 h-5" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium truncate">{m.file?.name}</span>
                <span className="block text-[11px] opacity-70">
                  {formatBytes(m.file?.size || 0)} · {(m.file?.name.split(".").pop() || "").toUpperCase()}
                </span>
              </span>
              {!m.tempId && <Download className="w-4 h-4 opacity-70" />}
            </button>
            {m.text && (
              <p className="pt-1.5 text-sm whitespace-pre-wrap break-words">
                <Linkified text={m.text} mentions={mentions} mine={mine} isLight={isLight} />
              </p>
            )}
          </>
        ) : link && linkUrl ? (
          <div className="w-[300px] max-w-full">
            <LinkCard url={linkUrl} link={link} mine={mine} isLight={isLight} />
            {written}
          </div>
        ) : (
          written
        )}
        {!media && (m.deleted || m.kind !== "text") && meta(`mt-0.5 ${metaTone}`)}
        {!media && m.failed && retryButton}
        {reactCount > 0 && (
          <QuienReacciono
            isLight={isLight}
            className={`absolute -bottom-5 ${mine ? "right-2" : "left-2"} inline-flex`}
            personas={reactions.flatMap((r) => r.users.map((u) => {
              const p = people.find((x) => x.id === u);
              return { id: u, name: p?.name || "Alguien", avatarUrl: p?.avatarUrl, icono: <ReactionGlyph emoji={r.emoji} />, nombre: r.emoji === APAZIONA ? reactionLabel(r.emoji) : undefined };
            }))}
          >
          <button
            type="button"
            onClick={onReactions}
            aria-label={`Reacciones: ${reactions.map((r) => `${reactionLabel(r.emoji)} ${r.users.length}`).join(", ")}`}
            className={`inline-flex items-center gap-0.5 px-1.5 h-6 rounded-full border text-sm shadow-sm cursor-pointer ${
              isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#243023] border-[#8D996E]/25 text-[#F5F2ED]"
            } ${reactions.some((r) => r.users.includes(meId)) ? "ring-1 ring-[#D48B6A]/60" : ""}`}
          >
            {reactions.slice(0, 3).map((r) => (
              <ReactionGlyph key={r.emoji} emoji={r.emoji} />
            ))}
            {reactCount > 1 && <span className="ml-0.5 text-[11px] tabular-nums opacity-75">{reactCount}</span>}
          </button>
          </QuienReacciono>
        )}
      </div>
      {!mine && actions}
    </div>
  );
}

/** Responder y reaccionar al lado del mensaje. En las fotos se ven siempre; en lo demás, al pasar el cursor. */
function SideActions({
  always,
  coarse,
  mine,
  current,
  onReply,
  onReact,
  onMoreReactions,
  onAction,
  isLight,
}: {
  always: boolean;
  coarse: boolean;
  mine: boolean;
  current: string | undefined;
  onReply?: () => void;
  onReact?: (emoji: string) => void;
  onMoreReactions: () => void;
  onAction: () => void;
  isLight: boolean;
}) {
  const [bar, setBar] = useState<{ left: number; top: number; width: number } | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const round = `w-8 h-8 shrink-0 rounded-full flex items-center justify-center cursor-pointer transition-colors ${isLight ? "bg-[#1A2219]/10 text-[#1A2219]/75 hover:bg-[#1A2219]/20" : "bg-[#F5F2ED]/12 text-[#F5F2ED] hover:bg-[#F5F2ED]/22"}`;
  const hover = bar ? "" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100";
  const open = () => {
    const b = opener.current?.getBoundingClientRect();
    if (!b) return;
    const width = Math.min(336, window.innerWidth - 16);
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, b.left + b.width / 2 - width / 2));
    setBar({ left, width, top: b.top > 130 ? b.top - 56 : b.bottom + 8 });
  };
  return (
    <span className={`flex items-center gap-1.5 self-center ${coarse ? "flex-col" : mine ? "flex-row-reverse" : ""} ${always ? "" : `transition-opacity ${hover}`}`}>
      {onReply && (
        <button type="button" onClick={onReply} className={round} aria-label="Responder" title="Responder">
          <CornerUpLeft className="w-4 h-4" />
        </button>
      )}
      {onReact && (
        <button ref={opener} type="button" onClick={() => (bar ? setBar(null) : open())} className={round} aria-label="Reaccionar" title="Reaccionar" aria-expanded={Boolean(bar)}>
          <Smile className="w-4 h-4" />
        </button>
      )}
      {!coarse && (
        <button type="button" onClick={onAction} className={`${round} ${always ? `transition-opacity ${hover}` : ""}`} aria-label="Más opciones" title="Más">
          <MoreHorizontal className="w-4 h-4" />
        </button>
      )}
      {bar && onReact && (
        <ReactionBar
          at={bar}
          opener={opener}
          current={current}
          isLight={isLight}
          onClose={() => setBar(null)}
          onPick={(e) => {
            setBar(null);
            onReact(e);
          }}
          onMore={() => {
            setBar(null);
            onMoreReactions();
          }}
        />
      )}
    </span>
  );
}

/** Barra de reacciones rápidas junto al botón. Va en el body para que la lista no la recorte. */
function ReactionBar({
  at,
  opener,
  current,
  isLight,
  onClose,
  onPick,
  onMore,
}: {
  at: { left: number; top: number; width: number };
  opener: React.RefObject<HTMLButtonElement | null>;
  current: string | undefined;
  isLight: boolean;
  onClose: () => void;
  onPick: (emoji: string) => void;
  onMore: () => void;
}) {
  const t = chatTheme(isLight);
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const back = opener.current;
    const onDown = (e: PointerEvent) => {
      const n = e.target as Node;
      if (!box.current?.contains(n) && !back?.contains(n)) close.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close.current();
      back?.focus();
    };
    const away = () => close.current();
    box.current?.querySelector("button")?.focus({ preventScroll: true });
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", away, true);
    window.addEventListener("resize", away);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", away, true);
      window.removeEventListener("resize", away);
    };
  }, [opener]);
  return createPortal(
    <div ref={box} role="group" aria-label="Reacciones" style={at} className={`fixed z-[105] h-12 px-1.5 flex items-center justify-between rounded-full border shadow-xl ${t.sheet}`}>
      {QUICK_REACTIONS.map((e) => (
        <button key={e} type="button" onClick={() => onPick(e)} aria-label={`Reaccionar con ${reactionLabel(e)}`} title={e === APAZIONA ? "Me apaziona" : undefined} aria-pressed={current === e} className={`w-9 h-9 shrink rounded-full text-[22px] leading-none flex items-center justify-center cursor-pointer transition-transform hover:scale-115 ${current === e ? t.active : t.hover}`}>
          <ReactionGlyph emoji={e} />
        </button>
      ))}
      <button type="button" onClick={onMore} aria-label="Más reacciones" title="Más reacciones" className={`w-9 h-9 shrink rounded-full flex items-center justify-center cursor-pointer ${t.hover} ${t.muted}`}>
        <SmilePlus className="w-5 h-5" />
      </button>
    </div>,
    document.body
  );
}
