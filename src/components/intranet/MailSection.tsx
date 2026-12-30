"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowLeft,
  File as FileIcon,
  Forward,
  Inbox,
  KeyRound,
  Loader2,
  Mail,
  MailOpen,
  Paperclip,
  PenSquare,
  RefreshCw,
  Reply,
  ReplyAll,
  Search,
  Send,
  ShieldAlert,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { getApiBase, getStoredToken, intranetFetch } from "@/lib/intranet";
import { MAIL_DRAFT_KEY } from "@/lib/chatActions";

interface Address {
  name?: string;
  email: string;
}
interface Mailbox {
  id: string;
  name: string;
  role: string | null;
  parentId: string | null;
  sortOrder: number;
  unread: number;
  total: number;
}
interface Identity {
  id: string;
  name: string;
  email: string;
}
interface MailItem {
  id: string;
  threadId: string;
  mailboxIds: string[];
  from: Address[];
  to: Address[];
  subject: string;
  receivedAt: string;
  preview: string;
  hasAttachment: boolean;
  seen: boolean;
  flagged: boolean;
  draft: boolean;
}
interface Attachment {
  blobId: string;
  name: string;
  type: string;
  size: number;
  cid: string | null;
  inline: boolean;
}
interface FullMessage extends MailItem {
  cc: Address[];
  replyTo: Address[];
  messageId: string[];
  references: string[];
  sentAt: string | null;
  html: string;
  text: string;
  attachments: Attachment[];
}
interface Overview {
  linked: boolean;
  webmailUrl: string;
  email?: string;
  mailboxes?: Mailbox[];
  identities?: Identity[];
}
interface Draft {
  to: string;
  cc: string;
  subject: string;
  text: string;
  inReplyTo: string[];
  references: string[];
  files: File[];
}

const ROLE_ORDER = ["inbox", "flagged", "drafts", "sent", "archive", "junk", "trash"];
const ROLE_LABELS: Record<string, string> = {
  inbox: "Recibidos",
  flagged: "Destacados",
  drafts: "Borradores",
  sent: "Enviados",
  archive: "Archivo",
  junk: "Spam",
  trash: "Papelera",
};
const ROLE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  inbox: Inbox,
  flagged: Star,
  drafts: PenSquare,
  sent: Send,
  archive: Archive,
  junk: ShieldAlert,
  trash: Trash2,
};
const FLAGGED = "__flagged";

const who = (a?: Address) => (a ? a.name || a.email : "");
const fmtAddr = (a: Address) => (a.name ? `${a.name} <${a.email}>` : a.email);
const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

function shortDate(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
  if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString("es-CO", { day: "numeric", month: "short" });
  return d.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
}
const longDate = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" });

async function fileToBase64(f: File): Promise<string> {
  const buf = new Uint8Array(await f.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
  return btoa(s);
}

function quote(m: FullMessage) {
  const body = m.text || m.html.replace(/<[^>]+>/g, " ").replace(/\s+\n/g, "\n");
  return `\n\n\nEl ${longDate(m.receivedAt)}, ${fmtAddr(m.from[0] || { email: "" })} escribió:\n` + body.split("\n").map((l) => "> " + l).join("\n");
}

/** Pinta el HTML del correo aislado: sin scripts, enlaces en otra pestaña, alto según su contenido. */
function MailBody({ html, text }: { html: string; text: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(200);
  const doc = useMemo(() => {
    const content = html || `<pre style="white-space:pre-wrap;font-family:inherit;margin:0">${text.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string)}</pre>`;
    return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https:; font-src https: data:"><base target="_blank"><style>html,body{margin:0;padding:16px;font:14px/1.55 Arial,Helvetica,sans-serif;color:#1A2219;background:#fff;word-wrap:break-word}img{max-width:100%;height:auto}a{color:#A45D41}blockquote{border-left:3px solid #8D996E;margin:0 0 0 4px;padding-left:12px;color:#555}</style></head><body>${content}</body></html>`;
  }, [html, text]);
  const measure = useCallback(() => {
    const b = ref.current?.contentDocument?.documentElement;
    if (b) setHeight(Math.min(20000, Math.max(120, b.scrollHeight)));
  }, []);
  useEffect(() => {
    const t = window.setTimeout(measure, 600);
    return () => window.clearTimeout(t);
  }, [doc, measure]);
  return (
    <iframe
      ref={ref}
      title="Contenido del correo"
      srcDoc={doc}
      // Sin allow-scripts: el correo no puede ejecutar código. allow-same-origin solo para medir el alto.
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      onLoad={measure}
      style={{ height }}
      className="w-full rounded-xl border-0 bg-white"
    />
  );
}

function ConnectCard({ isLight, webmailUrl, onLinked }: { isLight: boolean; webmailUrl: string; onLinked: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await intranetFetch("/api/mail/link", { method: "POST", body: JSON.stringify({ password }) });
      setPassword("");
      onLinked();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo conectar.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`max-w-xl rounded-2xl border p-6 space-y-5 ${isLight ? "bg-white border-[#1A2219]/10" : "bg-[#1B251A] border-[#8D996E]/15"}`}>
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-[#A45D41]/15 text-[#A45D41] flex items-center justify-center"><KeyRound className="w-5 h-5" /></span>
        <div>
          <p className="font-semibold">Conecta tu buzón de PowerMail</p>
          <p className={`text-xs ${muted}`}>Se hace una sola vez. Después lees y respondes aquí mismo.</p>
        </div>
      </div>
      <ol className={`text-sm space-y-2 list-decimal pl-5 ${muted}`}>
        <li>
          Entra a{" "}
          <a href={webmailUrl} target="_blank" rel="noopener noreferrer" className="text-[#A45D41] underline underline-offset-2">PowerMail</a>{" "}
          con tu cuenta.
        </li>
        <li>Ve a <b>Ajustes → Contraseñas de app</b> y crea una nueva.</li>
        <li>Marca <b>JMAP</b> y elige tu buzón (por ejemplo, nombre@pazionart.com).</li>
        <li>Copia la contraseña que te muestra y pégala aquí.</li>
      </ol>
      <form onSubmit={submit} className="space-y-3">
        <input
          type="password"
          autoComplete="off"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña de app"
          aria-label="Contraseña de app de PowerMail"
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A45D41] ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20"}`}
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={busy || password.trim().length < 8}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] text-white text-sm font-medium hover:bg-[#8E4F37] disabled:opacity-50 cursor-pointer"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Conectar
        </button>
      </form>
      <p className={`text-[11px] ${muted}`}>
        La contraseña de app solo sirve para el correo, se guarda cifrada y puedes revocarla en PowerMail cuando quieras. Tu clave principal nunca se pide aquí.
      </p>
    </div>
  );
}

function Composer({
  isLight,
  initial,
  identity,
  onClose,
  onSent,
}: {
  isLight: boolean;
  initial: Draft;
  identity?: Identity;
  onClose: () => void;
  onSent: () => void;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [showCc, setShowCc] = useState(Boolean(initial.cc));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const field = `w-full bg-transparent px-1 py-2 text-sm focus:outline-none`;
  const row = `flex items-center gap-2 border-b ${isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15"}`;
  const muted = isLight ? "text-[#1A2219]/55" : "text-[#F5F2ED]/50";
  const totalSize = d.files.reduce((s, f) => s + f.size, 0);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      if (totalSize > 15 * 1024 * 1024) throw new Error("Los adjuntos no pueden pasar de 15 MB en total.");
      const attachments = await Promise.all(d.files.map(async (f) => ({ name: f.name, type: f.type || "application/octet-stream", base64: await fileToBase64(f) })));
      await intranetFetch("/api/mail/send", {
        method: "POST",
        body: JSON.stringify({ to: d.to, cc: d.cc, subject: d.subject, text: d.text, inReplyTo: d.inReplyTo, references: d.references, identityId: identity?.id, attachments }),
      });
      onSent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar.");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Redactar correo">
      <div className={`w-full sm:max-w-2xl h-[92vh] sm:h-auto sm:max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl border ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <p className="font-semibold">{d.subject ? d.subject : "Nuevo correo"}</p>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <div className="px-5 space-y-0.5">
          <div className={row}><span className={`text-xs w-12 ${muted}`}>De</span><span className="text-sm py-2 truncate">{identity ? fmtAddr(identity) : "—"}</span></div>
          <div className={row}>
            <span className={`text-xs w-12 ${muted}`}>Para</span>
            <input value={d.to} onChange={(e) => setD({ ...d, to: e.target.value })} className={field} placeholder="correo@ejemplo.com, otro@ejemplo.com" aria-label="Para" autoFocus={!d.to} />
            {!showCc && <button type="button" onClick={() => setShowCc(true)} className={`text-xs ${muted} hover:text-[#A45D41] cursor-pointer`}>CC</button>}
          </div>
          {showCc && (
            <div className={row}><span className={`text-xs w-12 ${muted}`}>CC</span><input value={d.cc} onChange={(e) => setD({ ...d, cc: e.target.value })} className={field} aria-label="Con copia" /></div>
          )}
          <div className={row}><span className={`text-xs w-12 ${muted}`}>Asunto</span><input value={d.subject} onChange={(e) => setD({ ...d, subject: e.target.value })} className={field} aria-label="Asunto" /></div>
        </div>
        <textarea
          value={d.text}
          onChange={(e) => setD({ ...d, text: e.target.value })}
          aria-label="Mensaje"
          autoFocus={Boolean(d.to)}
          className="flex-1 min-h-[240px] mx-5 my-3 bg-transparent text-sm leading-relaxed resize-none focus:outline-none"
        />
        {d.files.length > 0 && (
          <div className="px-5 flex flex-wrap gap-2 pb-2">
            {d.files.map((f, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-[#8D996E]/12">
                <FileIcon className="w-3.5 h-3.5" /> {f.name} <span className={muted}>{fmtSize(f.size)}</span>
                <button type="button" aria-label={`Quitar ${f.name}`} onClick={() => setD({ ...d, files: d.files.filter((_, j) => j !== i) })} className="cursor-pointer hover:text-red-400"><X className="w-3 h-3" /></button>
              </span>
            ))}
          </div>
        )}
        {error && <p className="px-5 pb-2 text-xs text-red-400">{error}</p>}
        <div className={`flex items-center gap-2 px-5 py-3 border-t ${isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15"}`}>
          <button type="button" onClick={send} disabled={busy || !d.to.trim()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] text-white text-sm font-medium hover:bg-[#8E4F37] disabled:opacity-50 cursor-pointer">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Enviar
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className={`p-2 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer ${muted}`} aria-label="Adjuntar archivos" title="Adjuntar (hasta 15 MB)">
            <Paperclip className="w-4 h-4" />
          </button>
          <input ref={fileRef} type="file" multiple hidden onChange={(e) => { setD({ ...d, files: [...d.files, ...Array.from(e.target.files || [])].slice(0, 10) }); e.target.value = ""; }} />
          {totalSize > 0 && <span className={`text-xs ${totalSize > 15 * 1024 * 1024 ? "text-red-400" : muted}`}>{fmtSize(totalSize)} de 15 MB</span>}
        </div>
      </div>
    </div>
  );
}

export default function MailSection({ isLight }: { isLight: boolean }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [box, setBox] = useState<string>("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [list, setList] = useState<MailItem[] | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState<FullMessage | null>(null);
  const [compose, setCompose] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const divider = isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15";
  const hover = isLight ? "hover:bg-[#F7F5EE]" : "hover:bg-[#222E21]";

  const loadOverview = useCallback(async () => {
    try {
      const data = await intranetFetch<Overview>("/api/mail");
      setOverview(data);
      setError(null);
      // «Correo» desde la tarjeta de @todos: con el buzón listo, se abre el correo con los destinatarios.
      const pendingTo = data.linked ? window.sessionStorage.getItem(MAIL_DRAFT_KEY) : null;
      if (pendingTo) {
        window.sessionStorage.removeItem(MAIL_DRAFT_KEY);
        setCompose({ to: pendingTo, cc: "", subject: "", text: "", inReplyTo: [], references: [], files: [] });
      }
      if (data.linked) setBox((b) => b || data.mailboxes?.find((m) => m.role === "inbox")?.id || data.mailboxes?.[0]?.id || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo abrir el correo.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void loadOverview();
  }, [loadOverview, tick]);
  useEffect(() => {
    const onCompose = () => void loadOverview();
    window.addEventListener("pz-mail-compose", onCompose);
    return () => window.removeEventListener("pz-mail-compose", onCompose);
  }, [loadOverview]);

  const listPath = useCallback(
    (position: number) => {
      const p = new URLSearchParams({ position: String(position) });
      if (box === FLAGGED) p.set("flagged", "1");
      else p.set("mailbox", box);
      if (search) p.set("q", search);
      return `/api/mail/messages?${p}`;
    },
    [box, search]
  );

  useEffect(() => {
    if (!overview?.linked || !box) return;
    let active = true;
    intranetFetch<{ messages: MailItem[]; total: number | null }>(listPath(0))
      .then((d) => {
        if (!active) return;
        setList(d.messages);
        setTotal(d.total);
      })
      .catch((err) => active && setError(err instanceof Error ? err.message : "No se pudo cargar la bandeja."));
    return () => {
      active = false;
    };
  }, [overview?.linked, box, listPath, tick]);

  // Revisa si llegó correo nuevo cada minuto mientras la pestaña está a la vista.
  useEffect(() => {
    if (!overview?.linked) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") setTick((x) => x + 1);
    }, 60000);
    return () => window.clearInterval(t);
  }, [overview?.linked]);

  useEffect(() => {
    if (!openId) return;
    let active = true;
    intranetFetch<{ message: FullMessage }>(`/api/mail/messages/${encodeURIComponent(openId)}`)
      .then((d) => {
        if (!active) return;
        setMessage(d.message);
        if (list?.some((m) => m.id === openId && !m.seen)) void loadOverview();
        setList((l) => l?.map((m) => (m.id === openId ? { ...m, seen: true } : m)) ?? l);
      })
      .catch((err) => active && setError(err instanceof Error ? err.message : "No se pudo abrir el mensaje."));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir otro mensaje
  }, [openId]);

  const boxes = useMemo(() => {
    const all = overview?.mailboxes || [];
    const byRole = ROLE_ORDER.flatMap((r) => (r === "flagged" ? [{ id: FLAGGED, name: "Destacados", role: "flagged", parentId: null, sortOrder: 0, unread: 0, total: 0 }] : all.filter((b) => b.role === r)));
    const custom = all.filter((b) => !b.role || !ROLE_ORDER.includes(b.role)).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    return [...byRole, ...custom];
  }, [overview?.mailboxes]);
  const currentBox = boxes.find((b) => b.id === box);
  const identity = overview?.identities?.find((i) => i.email === overview.email) || overview?.identities?.[0];

  const act = async (id: string, body: Record<string, unknown>, okText?: string) => {
    try {
      const r = await intranetFetch<{ destroyed?: boolean }>(`/api/mail/messages/${encodeURIComponent(id)}`, { method: "POST", body: JSON.stringify(body) });
      if (body.moveTo) {
        setList((l) => l?.filter((m) => m.id !== id) ?? l);
        if (openId === id) {
          setOpenId(null);
          setMessage(null);
        }
      } else {
        setList((l) => l?.map((m) => (m.id === id ? { ...m, ...(body as Partial<MailItem>) } : m)) ?? l);
        setMessage((m) => (m && m.id === id ? { ...m, ...(body as Partial<FullMessage>) } : m));
      }
      setNotice(r.destroyed ? "Eliminado definitivamente." : okText || null);
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo hacer el cambio.");
    }
  };

  const loadMore = async () => {
    if (!list) return;
    setLoadingMore(true);
    try {
      const d = await intranetFetch<{ messages: MailItem[] }>(listPath(list.length));
      setList([...list, ...d.messages]);
    } finally {
      setLoadingMore(false);
    }
  };

  const startReply = (m: FullMessage, mode: "reply" | "all" | "forward") => {
    const re = (s: string, p: string) => (new RegExp(`^${p}:`, "i").test(s) ? s : `${p}: ${s}`);
    const me = (overview?.identities || []).map((i) => i.email.toLowerCase());
    const target = m.replyTo.length ? m.replyTo : m.from;
    const others = [...m.to, ...m.cc].filter((a) => !me.includes(a.email.toLowerCase()) && !target.some((t) => t.email === a.email));
    setCompose({
      to: mode === "forward" ? "" : target.map(fmtAddr).join(", "),
      cc: mode === "all" ? others.map(fmtAddr).join(", ") : "",
      subject: mode === "forward" ? re(m.subject, "Rv") : re(m.subject, "Re"),
      text:
        mode === "forward"
          ? `\n\n\n---------- Mensaje reenviado ----------\nDe: ${m.from.map(fmtAddr).join(", ")}\nFecha: ${longDate(m.receivedAt)}\nAsunto: ${m.subject}\nPara: ${m.to.map(fmtAddr).join(", ")}\n\n${m.text || m.html.replace(/<[^>]+>/g, " ")}`
          : quote(m),
      inReplyTo: mode === "forward" ? [] : m.messageId,
      references: mode === "forward" ? [] : [...m.references, ...m.messageId],
      files: [],
    });
  };

  const unlink = async () => {
    if (!window.confirm("¿Desconectar tu buzón de la intranet? Podrás conectarlo de nuevo con otra contraseña de app.")) return;
    await intranetFetch("/api/mail/link", { method: "DELETE" }).catch(() => {});
    setList(null);
    setBox("");
    setOpenId(null);
    setMessage(null);
    setTick((x) => x + 1);
  };

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl sm:text-4xl">Correo</h1>
        <p className={`text-sm mt-1 ${muted}`}>{overview?.linked ? overview.email : "Tu correo de Pazionart, sin salir de la intranet."}</p>
      </div>
      {overview?.linked && (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setTick((x) => x + 1)} className={`p-2.5 rounded-xl border ${divider} ${hover} cursor-pointer`} aria-label="Actualizar" title="Actualizar">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCompose({ to: "", cc: "", subject: "", text: "", inReplyTo: [], references: [], files: [] })}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] text-white text-sm font-medium hover:bg-[#8E4F37] cursor-pointer"
          >
            <PenSquare className="w-4 h-4" /> Redactar
          </button>
        </div>
      )}
    </div>
  );

  if (!overview) {
    return (
      <div className="space-y-6">
        {header}
        {error ? <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div> : <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />}
      </div>
    );
  }

  if (!overview.linked) {
    return (
      <div className="space-y-6">
        {header}
        <ConnectCard isLight={isLight} webmailUrl={overview.webmailUrl} onLinked={() => setTick((x) => x + 1)} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {header}
      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Cerrar aviso" className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <div className={`rounded-2xl border overflow-hidden flex h-[calc(100vh-13rem)] min-h-[480px] ${surface}`}>
        {/* Carpetas */}
        <nav aria-label="Carpetas" className={`hidden md:flex md:flex-col w-48 shrink-0 border-r ${divider} p-2 overflow-y-auto`}>
          {boxes.map((b) => {
            const Icon = (b.role && ROLE_ICONS[b.role]) || Mail;
            const active = b.id === box;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setBox(b.id);
                  setOpenId(null);
                  setMessage(null);
                  setList(null);
                }}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-left cursor-pointer ${active ? "bg-[#8D996E]/20 font-medium" : hover}`}
                aria-current={active ? "true" : undefined}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#A45D41]" : ""}`} />
                <span className="flex-1 truncate">{(b.role && ROLE_LABELS[b.role]) || b.name}</span>
                {b.unread > 0 && b.role !== "trash" && b.role !== "junk" && <span className="text-[11px] font-semibold text-[#A45D41]">{b.unread}</span>}
              </button>
            );
          })}
          <div className="flex-1" />
          <button type="button" onClick={unlink} className={`mt-2 px-3 py-2 text-[11px] text-left rounded-lg ${muted} ${hover} cursor-pointer`}>Desconectar buzón</button>
        </nav>

        {/* Lista */}
        <section aria-label="Mensajes" className={`${openId ? "hidden lg:flex" : "flex"} flex-col w-full lg:w-[22rem] xl:w-[26rem] shrink-0 border-r ${divider} min-w-0`}>
          <div className={`p-2.5 border-b ${divider} space-y-2`}>
            <select
              value={box}
              onChange={(e) => {
                setBox(e.target.value);
                setList(null);
              }}
              aria-label="Carpeta"
              className={`md:hidden w-full rounded-lg border px-2.5 py-2 text-sm ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20"}`}
            >
              {boxes.map((b) => (
                <option key={b.id} value={b.id}>{((b.role && ROLE_LABELS[b.role]) || b.name) + (b.unread ? ` (${b.unread})` : "")}</option>
              ))}
            </select>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setList(null);
                setSearch(query.trim());
              }}
              className={`flex items-center gap-2 rounded-lg border px-2.5 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10" : "bg-[#0F150E] border-[#8D996E]/20"}`}
            >
              <Search className={`w-4 h-4 ${muted}`} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Buscar en ${(currentBox?.role && ROLE_LABELS[currentBox.role]) || currentBox?.name || "la carpeta"}`} aria-label="Buscar correos" className="flex-1 bg-transparent py-2 text-sm focus:outline-none" />
              {search && (
                <button type="button" aria-label="Quitar búsqueda" onClick={() => { setQuery(""); setSearch(""); setList(null); }} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
              )}
            </form>
          </div>
          <div className="flex-1 overflow-y-auto">
            {!list ? (
              <div className="p-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" /></div>
            ) : list.length === 0 ? (
              <p className={`p-6 text-sm text-center ${muted}`}>{search ? "Nada coincide con la búsqueda." : "No hay correos aquí."}</p>
            ) : (
              <ul>
                {list.map((m) => {
                  const showTo = currentBox?.role === "sent" || currentBox?.role === "drafts";
                  return (
                    <li key={m.id} className={`border-b ${divider}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setMessage(null);
                          setOpenId(m.id);
                        }}
                        className={`w-full text-left px-3.5 py-3 flex gap-2.5 cursor-pointer ${m.id === openId ? "bg-[#8D996E]/15" : hover}`}
                      >
                        <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${m.seen ? "bg-transparent" : "bg-[#A45D41]"}`} aria-label={m.seen ? undefined : "Sin leer"} />
                        <span className="flex-1 min-w-0">
                          <span className="flex items-baseline gap-2">
                            <span className={`flex-1 truncate text-sm ${m.seen ? "" : "font-semibold"}`}>{showTo ? `Para: ${m.to.map(who).join(", ")}` : who(m.from[0]) || "(sin remitente)"}</span>
                            <span className={`text-[11px] shrink-0 ${muted}`}>{shortDate(m.receivedAt)}</span>
                          </span>
                          <span className={`flex items-center gap-1.5 text-sm truncate ${m.seen ? muted : ""}`}>
                            {m.flagged && <Star className="w-3 h-3 shrink-0 fill-[#A45D41] text-[#A45D41]" />}
                            {m.hasAttachment && <Paperclip className="w-3 h-3 shrink-0" />}
                            <span className="truncate">{m.subject || "(sin asunto)"}</span>
                          </span>
                          <span className={`block text-xs truncate ${muted}`}>{m.preview}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {list && total !== null && list.length < total && (
              <button type="button" onClick={loadMore} disabled={loadingMore} className={`w-full py-3 text-xs ${muted} ${hover} cursor-pointer`}>
                {loadingMore ? "Cargando…" : `Ver más (${total - list.length})`}
              </button>
            )}
          </div>
        </section>

        {/* Lector */}
        <section aria-label="Mensaje abierto" className={`${openId ? "flex" : "hidden lg:flex"} flex-1 flex-col min-w-0`}>
          {!openId ? (
            <div className={`m-auto text-center ${muted}`}>
              <MailOpen className="w-10 h-10 mx-auto mb-2 opacity-40" />
              <p className="text-sm">Elige un correo para leerlo.</p>
            </div>
          ) : !message ? (
            <div className="m-auto"><Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" /></div>
          ) : (
            <>
              <div className={`flex items-center gap-1 px-3 py-2 border-b ${divider}`}>
                <button type="button" onClick={() => { setOpenId(null); setMessage(null); }} className={`lg:hidden p-2 rounded-lg ${hover} cursor-pointer`} aria-label="Volver a la lista"><ArrowLeft className="w-4 h-4" /></button>
                <button type="button" onClick={() => startReply(message, "reply")} className={`p-2 rounded-lg ${hover} cursor-pointer`} aria-label="Responder" title="Responder"><Reply className="w-4 h-4" /></button>
                <button type="button" onClick={() => startReply(message, "all")} className={`p-2 rounded-lg ${hover} cursor-pointer`} aria-label="Responder a todos" title="Responder a todos"><ReplyAll className="w-4 h-4" /></button>
                <button type="button" onClick={() => startReply(message, "forward")} className={`p-2 rounded-lg ${hover} cursor-pointer`} aria-label="Reenviar" title="Reenviar"><Forward className="w-4 h-4" /></button>
                <span className={`w-px h-5 mx-1 ${isLight ? "bg-[#1A2219]/10" : "bg-[#8D996E]/20"}`} />
                <button type="button" onClick={() => act(message.id, { flagged: !message.flagged })} className={`p-2 rounded-lg ${hover} cursor-pointer`} aria-label={message.flagged ? "Quitar destacado" : "Destacar"} title={message.flagged ? "Quitar destacado" : "Destacar"}>
                  <Star className={`w-4 h-4 ${message.flagged ? "fill-[#A45D41] text-[#A45D41]" : ""}`} />
                </button>
                <button type="button" onClick={() => { act(message.id, { seen: false }, "Marcado como no leído."); setOpenId(null); setMessage(null); }} className={`p-2 rounded-lg ${hover} cursor-pointer`} aria-label="Marcar como no leído" title="Marcar como no leído"><Mail className="w-4 h-4" /></button>
                {currentBox?.role !== "archive" && (
                  <button type="button" onClick={() => act(message.id, { moveTo: "archive" }, "Archivado.")} className={`p-2 rounded-lg ${hover} cursor-pointer`} aria-label="Archivar" title="Archivar"><Archive className="w-4 h-4" /></button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (currentBox?.role === "trash" || currentBox?.role === "junk") {
                      if (!window.confirm("¿Eliminar este correo para siempre?")) return;
                    }
                    void act(message.id, { moveTo: "trash" }, "Movido a la papelera.");
                  }}
                  className={`p-2 rounded-lg ${hover} hover:text-red-400 cursor-pointer`}
                  aria-label="Eliminar"
                  title={currentBox?.role === "trash" ? "Eliminar para siempre" : "Mover a la papelera"}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                {currentBox?.role === "junk" && (
                  <button type="button" onClick={() => act(message.id, { moveTo: "inbox" }, "Movido a Recibidos.")} className={`ml-1 px-2.5 py-1.5 rounded-lg text-xs border ${divider} ${hover} cursor-pointer`}>No es spam</button>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                <div>
                  <p role="heading" aria-level={2} className="text-xl font-semibold leading-snug">{message.subject || "(sin asunto)"}</p>
                  <div className="mt-3 flex items-start gap-3">
                    <span className="w-9 h-9 rounded-full bg-[#8D996E]/25 flex items-center justify-center text-sm font-semibold shrink-0">{(who(message.from[0]) || "?").charAt(0).toUpperCase()}</span>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="truncate"><b>{who(message.from[0])}</b> <span className={muted}>&lt;{message.from[0]?.email}&gt;</span></p>
                      <p className={`text-xs truncate ${muted}`}>Para: {message.to.map(fmtAddr).join(", ")}{message.cc.length ? ` · CC: ${message.cc.map(fmtAddr).join(", ")}` : ""}</p>
                      <p className={`text-xs ${muted}`}>{longDate(message.receivedAt)}</p>
                    </div>
                  </div>
                </div>
                {message.attachments.filter((a) => !a.inline).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {message.attachments.filter((a) => !a.inline).map((a) => (
                      <button
                        key={a.blobId}
                        type="button"
                        onClick={async () => {
                          const res = await fetch(`${getApiBase()}/api/mail/blob/${encodeURIComponent(a.blobId)}?name=${encodeURIComponent(a.name)}&type=${encodeURIComponent(a.type)}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
                          if (!res.ok) return setError("No se pudo descargar el adjunto.");
                          const url = URL.createObjectURL(await res.blob());
                          const link = document.createElement("a");
                          link.href = url;
                          link.download = a.name;
                          link.click();
                          window.setTimeout(() => URL.revokeObjectURL(url), 5000);
                        }}
                        className={`inline-flex items-center gap-2 text-xs px-3 py-2 rounded-xl border ${divider} ${hover} cursor-pointer`}
                      >
                        <FileIcon className="w-4 h-4 text-[#A45D41]" />
                        <span className="max-w-[14rem] truncate">{a.name}</span>
                        <span className={muted}>{fmtSize(a.size)}</span>
                      </button>
                    ))}
                  </div>
                )}
                <MailBody html={message.html} text={message.text} />
              </div>
            </>
          )}
        </section>
      </div>

      {notice && (
        <div role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[110] px-4 py-2.5 rounded-xl bg-[#1A2219] text-[#F5F2ED] text-sm shadow-lg">{notice}</div>
      )}
      {compose && (
        <Composer
          isLight={isLight}
          initial={compose}
          identity={identity}
          onClose={() => setCompose(null)}
          onSent={() => {
            setCompose(null);
            setNotice("Correo enviado.");
            setTick((x) => x + 1);
          }}
        />
      )}
    </div>
  );
}
