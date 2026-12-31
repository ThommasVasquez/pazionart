"use client";

import Bold from "./Bold";
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ArrowUp, Camera, Check, CheckCircle2, FileText, History, Image as ImageIcon, Loader2, Paperclip, SquarePen, Trash2, X } from "lucide-react";
import { IntranetApiError, intranetFetch, type PazionartUser } from "@/lib/intranet";
import type { IntranetSectionId } from "./OverviewSection";

interface Msg {
  role: "user" | "model";
  text: string;
  files?: Array<{ id: string; name: string; mime: string }>;
  actions?: ActionCard[];
  error?: boolean;
}
interface Props {
  user: PazionartUser;
  isLight: boolean;
  sections: Array<{ id: IntranetSectionId; label: string }>;
  onNavigate: (id: IntranetSectionId) => void;
  /** En Mensajes, en el celular, el botón se esconde para no tapar la conversación. */
  raised?: boolean;
}

interface ChatSummary {
  id: string;
  title: string;
  updatedAt: string;
}

/** Id de una conversación nueva; el servidor la crea con la primera pregunta. */
function newChatId(): string {
  const raw = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}${Math.random()}`;
  return "ach_" + raw.replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
}

/** «Hoy · 3:40 p. m.», «Ayer · …» o «18 dic · …», en hora de Colombia. */
function whenLabel(iso: string): string {
  const d = new Date(iso);
  const tz = { timeZone: "America/Bogota" } as const;
  const day = (x: Date) => x.toLocaleDateString("es-CO", tz);
  const time = d.toLocaleTimeString("es-CO", { ...tz, hour: "numeric", minute: "2-digit" });
  const now = new Date();
  if (day(d) === day(now)) return `Hoy · ${time}`;
  if (day(d) === day(new Date(now.getTime() - 864e5))) return `Ayer · ${time}`;
  return `${d.toLocaleDateString("es-CO", { ...tz, day: "numeric", month: "short" })} · ${time}`;
}

function suggestionsFor(user: PazionartUser): string[] {
  if (user.canViewReports) return ["¿Cómo van las ventas de esta semana?", "¿Qué llegadas tenemos este fin de semana?", "¿Qué cuentas vencen en los próximos 7 días?", "¿Qué insumos se están acabando?"];
  if (user.canManageOperations) return ["¿Quién trabaja mañana?", "¿Qué llegadas tenemos hoy?", "¿Qué arreglos de mantenimiento están pendientes?", "¿Cómo hago el cierre de caja?"];
  return ["¿Cuándo es mi próximo turno?", "¿Qué insumos se están acabando?", "¿Cómo tomo un pedido?", "¿Dónde veo mi desprendible de pago?"];
}

/** Negrita, listas con "- " y enlaces [[seccion]] a partes de la intranet. Todo lo demás es texto plano. */
function RichText({ text, sections, onNavigate, linkCls }: { text: string; sections: Map<string, string>; onNavigate: (id: IntranetSectionId) => void; linkCls: string }) {
  const inline = (line: string, key: string): ReactNode[] =>
    line.split(/(\*\*[^*]+\*\*|(?<![\w*])\*[^\s*](?:[^*]*[^\s*])?\*(?![\w*])|\[\[[a-z_]+\]\])/g).map((part, i) => {
      const bold = part.match(/^\*{1,2}([^*]+)\*{1,2}$/);
      if (bold) return <strong key={key + i}>{bold[1]}</strong>;
      const link = part.match(/^\[\[([a-z_]+)\]\]$/);
      if (link) {
        const label = sections.get(link[1]);
        if (!label) return null;
        return (
          <button key={key + i} type="button" onClick={() => onNavigate(link[1] as IntranetSectionId)} className={linkCls}>
            {label} <ArrowRight className="w-3 h-3" />
          </button>
        );
      }
      return <Fragment key={key + i}>{part}</Fragment>;
    });
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = (k: number) => {
    if (!list.length) return;
    blocks.push(
      <ul key={"ul" + k} className="list-disc pl-4 space-y-0.5">
        {list.map((l, i) => <li key={i}>{inline(l, `l${k}-${i}-`)}</li>)}
      </ul>
    );
    list = [];
  };
  text.split("\n").forEach((raw, k) => {
    const line = raw.trimEnd();
    const item = line.match(/^\s*[-*•]\s+(.*)$/);
    if (item) return void list.push(item[1]);
    flush(k);
    const note = line.trim().match(/^\*(\([^*]+\)\.?)\*$/);
    if (line.trim()) blocks.push(<p key={"p" + k} className={note ? "italic" : undefined}>{inline(note ? note[1] : line, `p${k}-`)}</p>);
  });
  flush(-1);
  return <div className="space-y-1.5">{blocks}</div>;
}

interface ActionCard {
  id: string;
  kind: string;
  title: string;
  fields: Array<[string, string]>;
  fileName: string | null;
  status: "pendiente" | "procesando" | "hecha" | "cancelada" | "vencida";
  section: IntranetSectionId | null;
  error?: string | null;
  message?: string;
}
interface Attach {
  id: string;
  name: string;
  mime: string;
}
interface Pending extends Partial<Attach> {
  key: string;
  label: string;
  uploading: boolean;
  error?: string;
}

const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif";
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Fotos grandes se bajan a 2560 px (sigue siendo legible) para que suban rápido con datos móviles.
 * Las de la cámara siempre se vuelven a guardar derechas (el celular a veces solo marca la rotación).
 */
async function shrinkImage(file: Blob, force = false): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || (!force && file.size < 1.5 * 1024 * 1024)) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2560 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return out && (force || out.size < file.size) ? out : file;
  } catch {
    return file;
  }
}

function cameraName(): string {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  return `foto-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}h${two(d.getMinutes())}.jpg`;
}

export default function AssistantWidget({ user, isLight, sections, onNavigate, raised = false }: Props) {
  const [open, setOpen] = useState(false);
  // La conversación vive en el servidor: se sigue igual desde el PC o el celular.
  const [chatId, setChatId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [fresh, setFresh] = useState(false); // eligió «Nueva conversación»: no se carga la anterior
  const [loadingChat, setLoadingChat] = useState(false);
  const [view, setView] = useState<"chat" | "history">("chat");
  const [chats, setChats] = useState<ChatSummary[] | null>(null);
  const [historyError, setHistoryError] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<{ configured: boolean; remaining: number } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const sectionMap = new Map(sections.map((s) => [s.id as string, s.label]));

  // Respuestas que llegan tarde (otra carga, una pregunta nueva) no pisan lo que se ve.
  const seq = useRef(0);
  const busyRef = useRef(false);
  const live = useRef({ chatId: null as string | null, fresh: false, view: "chat" as "chat" | "history", at: 0 });
  useEffect(() => {
    live.current = { ...live.current, chatId, fresh, view };
  }, [chatId, fresh, view]);

  const loadChat = useCallback(async (id: string) => {
    const my = ++seq.current;
    live.current.at = Date.now();
    setLoadingChat(true);
    try {
      const d = await intranetFetch<{ chat: { id: string; messages: Msg[] } | null }>(`/api/assistant/chats/${id}`);
      if (my !== seq.current || busyRef.current) return;
      if (d.chat) {
        setChatId(d.chat.id);
        setMsgs(d.chat.messages);
      } else if (id !== "latest") {
        setChatId(null);
        setMsgs([]);
      }
    } catch {
      /* sin conexión: se queda lo que ya se ve */
    } finally {
      if (my === seq.current) setLoadingChat(false);
    }
  }, []);

  // Al abrir el asistente o volver a la app se trae lo último: lo que se habló en el otro dispositivo aparece aquí.
  useEffect(() => {
    if (!open) return;
    const refresh = (force = false) => {
      const s = live.current;
      if (document.visibilityState !== "visible" || busyRef.current || s.fresh || s.view !== "chat") return;
      if (!force && Date.now() - s.at < 3000) return;
      void loadChat(s.chatId ?? "latest");
    };
    refresh(true);
    const onVisible = () => refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [open, loadChat]);

  const newConversation = () => {
    seq.current++;
    setLoadingChat(false);
    setChatId(null);
    setMsgs([]);
    setFresh(true);
    setView("chat");
    window.setTimeout(() => inputRef.current?.focus(), 50);
  };

  const openHistory = async () => {
    setView("history");
    setChats(null);
    setHistoryError("");
    try {
      const d = await intranetFetch<{ chats: ChatSummary[] }>("/api/assistant/chats");
      setChats(d.chats);
    } catch (e) {
      setChats([]);
      setHistoryError((e as Error).message);
    }
  };

  const pickChat = (id: string) => {
    setView("chat");
    setFresh(false);
    if (id === chatId) return void loadChat(id);
    setMsgs([]);
    setChatId(id);
    void loadChat(id);
  };

  const removeChat = async (c: ChatSummary) => {
    if (!window.confirm(`¿Borrar la conversación «${c.title}»? No se puede recuperar.`)) return;
    try {
      await intranetFetch(`/api/assistant/chats/${c.id}`, { method: "DELETE" });
      setChats((all) => (all || []).filter((x) => x.id !== c.id));
      if (c.id === chatId) {
        seq.current++;
        setChatId(null);
        setMsgs([]);
        setFresh(true);
      }
    } catch (e) {
      setHistoryError((e as Error).message);
    }
  };

  useEffect(() => {
    if (!open) return;
    intranetFetch<{ configured: boolean; remaining: number }>("/api/assistant")
      .then((d) => setStatus({ configured: d.configured, remaining: d.remaining }))
      .catch(() => setStatus(null));
    const t = window.setTimeout(() => inputRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, busy, open]);

  const upload = (list: FileList | File[], fromCamera = false) => {
    const files = Array.from(list).slice(0, 6 - pending.length);
    for (const f of files) {
      const key = `${Date.now()}-${Math.random()}`;
      const name = fromCamera ? cameraName() : f.name || "foto.jpg";
      setPending((p) => [...p, { key, label: name, uploading: true }]);
      const done = (patch: Partial<Pending>) => setPending((p) => p.map((x) => (x.key === key ? { ...x, ...patch, uploading: false } : x)));
      void (async () => {
        // Se lee el archivo antes de subirlo: si está en iCloud o descargándose, Chrome falla a mitad de la subida.
        let blob: Blob;
        try {
          blob = await shrinkImage(new Blob([await f.arrayBuffer()], { type: f.type }), fromCamera);
        } catch {
          return done({ error: "No pude abrir el archivo; descárgalo a tu equipo y vuelve a intentar" });
        }
        if (blob.size > MAX_BYTES) return done({ error: "Pesa más de 10 MB" });
        const send = () => {
          const fd = new FormData();
          fd.append("file", blob, name);
          return intranetFetch<{ file: Attach }>("/api/assistant/files", { method: "POST", body: fd });
        };
        try {
          const d = await send().catch(async (e) => {
            if (!(e instanceof IntranetApiError) || e.status !== 0) throw e;
            await new Promise((r) => setTimeout(r, 1200));
            return send();
          });
          done(d.file);
        } catch (e) {
          done({ error: (e as Error).message });
        }
      })();
    }
  };

  const ready = pending.filter((p) => p.id && !p.error) as Array<Pending & Attach>;
  const uploading = pending.some((p) => p.uploading);

  const ask = async (q: string) => {
    const text = q.trim();
    if ((!text && !ready.length) || busy || uploading) return;
    const files = ready.map((p) => ({ id: p.id, name: p.name, mime: p.mime }));
    const id = chatId ?? newChatId();
    const next: Msg[] = [...msgs.filter((m) => !m.error), { role: "user", text, files: files.length ? files : undefined }];
    seq.current++; // una carga en curso ya no debe pisar la pregunta
    setLoadingChat(false);
    setChatId(id);
    setFresh(false);
    setMsgs(next);
    setInput("");
    setPending([]);
    setBusy(true);
    busyRef.current = true;
    try {
      const d = await intranetFetch<{ text: string; remaining: number; actions?: ActionCard[] }>("/api/assistant", {
        method: "POST",
        body: JSON.stringify({ chatId: id, text, files: files.map((f) => f.id) }),
      });
      setMsgs([...next, { role: "model", text: d.text, actions: d.actions?.length ? d.actions : undefined }]);
      setStatus((s) => (s ? { ...s, remaining: d.remaining } : s));
    } catch (e) {
      setMsgs([...next, { role: "model", text: (e as Error).message || "No pude responder. Intenta de nuevo.", error: true }]);
    } finally {
      busyRef.current = false;
      live.current.at = Date.now();
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const patchAction = (id: string, patch: Partial<ActionCard>) =>
    setMsgs((all) => all.map((m) => (m.actions?.some((a) => a.id === id) ? { ...m, actions: m.actions.map((a) => (a.id === id ? { ...a, ...patch } : a)) } : m)));

  const decide = async (a: ActionCard, decision: "confirmar" | "cancelar") => {
    patchAction(a.id, { status: "procesando", error: null });
    try {
      const d = await intranetFetch<{ status: ActionCard["status"]; message?: string }>(`/api/assistant/actions/${a.id}`, { method: "POST", body: JSON.stringify({ decision }) });
      patchAction(a.id, { status: d.status, message: d.message });
    } catch (e) {
      patchAction(a.id, { status: "pendiente", error: (e as Error).message });
    }
  };

  const go = (id: IntranetSectionId) => {
    onNavigate(id);
    if (window.matchMedia("(max-width: 639px)").matches) setOpen(false);
  };

  const panel = isLight ? "bg-[#FBF9F5] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";
  const bot = isLight ? "bg-white border border-[#1A2219]/8" : "bg-[#1F2A1E] border border-[#8D996E]/15";
  const muted = isLight ? "text-[#1A2219]/55" : "text-[#F5F2ED]/50";
  const chip = isLight ? "border-[#A45D41]/30 text-[#A45D41] hover:bg-[#A45D41]/8" : "border-[#D48B6A]/35 text-[#D48B6A] hover:bg-[#D48B6A]/10";
  const linkCls = `inline-flex items-center gap-1 mx-0.5 px-2 py-0.5 rounded-full text-xs font-semibold align-baseline cursor-pointer ${isLight ? "bg-[#8D996E]/18 text-[#3E4A2C] hover:bg-[#8D996E]/30" : "bg-[#8D996E]/20 text-[#C5CCAE] hover:bg-[#8D996E]/35"}`;
  const firstName = (user.name || "").split(" ")[0];
  const fileChip = (name: string, mime: string, onRemove?: () => void, state?: { uploading?: boolean; error?: string }) => (
    <span className={`inline-flex items-center gap-1.5 max-w-full px-2 py-1 rounded-lg text-[11px] ${state?.error ? "bg-red-500/12 text-red-400" : isLight ? "bg-[#1A2219]/6" : "bg-[#F5F2ED]/8"}`}>
      {state?.uploading ? <Loader2 className="w-3 h-3 animate-spin shrink-0" /> : mime.startsWith("image/") ? <ImageIcon className="w-3 h-3 shrink-0" /> : <FileText className="w-3 h-3 shrink-0" />}
      <span className="truncate">{name}</span>
      {state?.error && <span className="shrink-0">· {state.error}</span>}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Quitar ${name}`} className="shrink-0 opacity-60 hover:opacity-100 cursor-pointer">
          <X className="w-3 h-3" />
        </button>
      )}
    </span>
  );

  const card = (a: ActionCard) => (
    <div key={a.id} className={`mt-2 rounded-xl border overflow-hidden ${isLight ? "border-[#A45D41]/25 bg-[#FFF8F3]" : "border-[#D48B6A]/30 bg-[#241C17]"}`}>
      <p className={`px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider ${isLight ? "bg-[#A45D41]/10 text-[#A45D41]" : "bg-[#D48B6A]/12 text-[#D48B6A]"}`}>{a.title}</p>
      {/* Listas largas (p. ej. muchos insumos) se desplazan dentro de la tarjeta. */}
      <dl className={`px-3 py-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs ${a.fields.length > 12 ? "max-h-72 overflow-y-auto" : ""}`}>
        {a.fields.map(([k, v]) => (
          <Fragment key={k}>
            <dt className={muted}>{k}</dt>
            <dd className={`break-words ${k === "Ojo" ? "text-amber-500" : ""}`}>{v}</dd>
          </Fragment>
        ))}
        {a.fileName && (
          <>
            <dt className={muted}>Archivo</dt>
            <dd className="break-all">{a.fileName}</dd>
          </>
        )}
      </dl>
      <div className="px-3 pb-2.5">
        {a.status === "hecha" ? (
          <div className="space-y-1.5 text-xs text-emerald-500">
            <p className="flex items-start gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> <span>{a.message || "Guardado."}</span>
            </p>
            {a.section && sectionMap.has(a.section) && (
              <button type="button" onClick={() => go(a.section!)} className={linkCls}>
                Ver en {sectionMap.get(a.section)} <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        ) : a.status === "cancelada" || a.status === "vencida" ? (
          <p className={`text-xs ${muted}`}>{a.status === "cancelada" ? "Cancelada. No se guardó nada." : "Venció sin confirmar."}</p>
        ) : (
          <>
            {a.error && <p className="text-xs text-red-400 mb-1.5">{a.error}</p>}
            <div className="flex gap-2">
              <button type="button" disabled={a.status === "procesando"} onClick={() => decide(a, "confirmar")} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A45D41] text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
                {a.status === "procesando" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Confirmar y guardar
              </button>
              <button type="button" disabled={a.status === "procesando"} onClick={() => decide(a, "cancelar")} className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${isLight ? "border-[#1A2219]/15" : "border-[#F5F2ED]/15"} ${muted}`}>
                Cancelar
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir el asistente de Pazionart"
          title="Pregúntale al asistente"
          className={`fixed ${raised ? "bottom-5 max-lg:hidden" : "bottom-5"} right-5 z-[90] w-14 h-14 rounded-full bg-[#1A2219] border border-[#8D996E]/40 shadow-[0_10px_30px_rgba(0,0,0,0.35)] flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 group`}
        >
          <span className="absolute inset-0 rounded-full ring-2 ring-[#A45D41]/40 animate-ping [animation-duration:3s] group-hover:hidden" aria-hidden />
          <Image src="/brand/simbolo-pazionart.svg" alt="" width={34} height={34} />
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Asistente de Pazionart"
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes("Files")) return;
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files.length) upload(e.dataTransfer.files);
          }}
          className={`fixed z-[95] bottom-0 right-0 sm:bottom-5 sm:right-5 w-full sm:w-[420px] h-[85vh] sm:h-[min(660px,calc(100vh-2.5rem))] flex flex-col rounded-t-3xl sm:rounded-3xl border shadow-[0_20px_60px_rgba(0,0,0,0.4)] overflow-hidden ${panel}`}
        >
          {dragging && (
            <div className="absolute inset-0 z-10 m-2 rounded-2xl border-2 border-dashed border-[#A45D41] bg-[#A45D41]/15 backdrop-blur-sm flex items-center justify-center text-sm font-semibold pointer-events-none">
              Suelta el archivo aquí
            </div>
          )}
          <header className="flex items-center gap-3 px-4 py-3 bg-[#1A2219] text-[#F5F2ED]">
            <span className="w-10 h-10 rounded-full bg-[#F5F2ED]/8 flex items-center justify-center shrink-0">
              <Image src="/brand/simbolo-pazionart.svg" alt="" width={28} height={28} />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold font-sans">Asistente Pazionart</p>
              <p className="text-[11px] text-[#C5CCAE]">{busy ? "Pensando…" : view === "history" ? "Tus conversaciones, en el PC y en el celular" : "Pregunta, pide datos o súbeme un documento"}</p>
            </div>
            {view === "chat" ? (
              <button type="button" onClick={() => void openHistory()} aria-label="Conversaciones anteriores" title="Conversaciones anteriores" className="p-2 rounded-lg hover:bg-[#F5F2ED]/10 cursor-pointer">
                <History className="w-4 h-4" />
              </button>
            ) : (
              <button type="button" onClick={() => setView("chat")} aria-label="Volver a la conversación" title="Volver a la conversación" className="p-2 rounded-lg hover:bg-[#F5F2ED]/10 cursor-pointer">
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            {(msgs.length > 0 || view === "history") && (
              <button type="button" onClick={newConversation} disabled={busy} aria-label="Nueva conversación" title="Nueva conversación" className="p-2 rounded-lg hover:bg-[#F5F2ED]/10 cursor-pointer disabled:opacity-40">
                <SquarePen className="w-4 h-4" />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar el asistente" className="p-2 rounded-lg hover:bg-[#F5F2ED]/10 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </header>

          {view === "history" && (
            <div className="flex-1 overflow-y-auto px-3 py-3 text-sm">
              <button type="button" onClick={newConversation} className={`w-full mb-2 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${chip}`}>
                <SquarePen className="w-3.5 h-3.5" /> Nueva conversación
              </button>
              {historyError && <p className="text-xs text-red-400 px-1 mb-2">{historyError}</p>}
              {chats === null ? (
                <p className={`flex items-center gap-2 px-1 py-3 text-xs ${muted}`}>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando…
                </p>
              ) : chats.length === 0 ? (
                !historyError && <p className={`px-1 py-3 text-xs ${muted}`}>Todavía no tienes conversaciones guardadas.</p>
              ) : (
                <ul className="space-y-1">
                  {chats.map((c) => (
                    <li key={c.id} className={`group flex items-center gap-1 rounded-xl ${c.id === chatId ? (isLight ? "bg-[#A45D41]/10" : "bg-[#D48B6A]/12") : isLight ? "hover:bg-[#1A2219]/5" : "hover:bg-[#F5F2ED]/6"}`}>
                      <button type="button" onClick={() => pickChat(c.id)} className="flex-1 min-w-0 text-left px-3 py-2 cursor-pointer">
                        <span className="block truncate font-medium">{c.title}</span>
                        <span className={`block text-[11px] ${muted}`}>{whenLabel(c.updatedAt)}</span>
                      </button>
                      <button type="button" onClick={() => void removeChat(c)} aria-label={`Borrar la conversación ${c.title}`} title="Borrar" className={`p-2 mr-1 rounded-lg cursor-pointer opacity-60 hover:opacity-100 hover:text-red-400`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className={`text-[10px] mt-3 px-1 ${muted}`}>Solo tú ves tus conversaciones. Se guardan las 40 más recientes.</p>
            </div>
          )}

          <div ref={listRef} className={`flex-1 overflow-y-auto px-4 py-4 space-y-3 text-sm leading-relaxed ${view === "chat" ? "" : "hidden"}`} aria-live="polite">
            {msgs.length === 0 && loadingChat && (
              <p className={`flex items-center gap-2 pt-2 text-xs ${muted}`}>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Trayendo tu conversación…
              </p>
            )}
            {msgs.length === 0 && !loadingChat && (
              <div className="space-y-4 pt-2">
                <div className={`rounded-2xl rounded-tl-md px-3.5 py-2.5 ${bot}`}>
                  <p>
                    ¡Hola{firstName ? `, ${firstName}` : ""}! 🌿 Pregúntame lo que necesites de la intranet o del negocio. También puedes subirme una factura, un permiso, un documento o la foto de un daño: lo leo y te propongo dónde guardarlo.
                  </p>
                </div>
                {status && !status.configured ? (
                  <p className={`text-xs px-1 ${muted}`}>{user.canManageUsers ? "Todavía no está activado: falta guardar la clave de Gemini en Cloudflare." : "El asistente se está activando. Muy pronto podrás usarlo."}</p>
                ) : (
                  <div className="flex flex-col items-start gap-2">
                    {suggestionsFor(user).map((s) => (
                      <button key={s} type="button" onClick={() => ask(s)} className={`text-left text-xs px-3 py-1.5 rounded-full border cursor-pointer ${chip}`}>
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex flex-col items-end gap-1">
                  {m.files?.length ? <div className="flex flex-wrap justify-end gap-1 max-w-[85%]">{m.files.map((f) => <Fragment key={f.id}>{fileChip(f.name, f.mime)}</Fragment>)}</div> : null}
                  {m.text && <p className="max-w-[85%] rounded-2xl rounded-tr-md px-3.5 py-2 bg-[#A45D41] text-white whitespace-pre-wrap break-words"><Bold text={m.text} /></p>}
                </div>
              ) : (
                <div key={i} className={`max-w-[94%] rounded-2xl rounded-tl-md px-3.5 py-2.5 break-words ${m.error ? "bg-red-500/10 border border-red-500/25 text-red-400" : bot}`}>
                  <RichText text={m.text} sections={sectionMap} onNavigate={go} linkCls={linkCls} />
                  {m.actions?.map(card)}
                </div>
              )
            )}
            {busy && (
              <div className={`inline-flex items-center gap-1.5 rounded-2xl rounded-tl-md px-3.5 py-3 ${bot}`} aria-label="Pensando">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="w-1.5 h-1.5 rounded-full bg-[#8D996E] animate-bounce" style={{ animationDelay: `${d * 0.15}s` }} />
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
            className={`px-3 pt-2 pb-3 border-t ${isLight ? "border-[#1A2219]/8" : "border-[#8D996E]/15"} ${view === "chat" ? "" : "hidden"}`}
          >
            {pending.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {pending.map((p) => (
                  <Fragment key={p.key}>{fileChip(p.name || p.label, p.mime || "", () => setPending((all) => all.filter((x) => x.key !== p.key)), { uploading: p.uploading, error: p.error })}</Fragment>
                ))}
              </div>
            )}
            <div className={`flex items-end gap-2 rounded-2xl border px-2 py-2 ${isLight ? "bg-white border-[#1A2219]/12" : "bg-[#0F150E] border-[#8D996E]/25"}`}>
              <button type="button" onClick={() => fileRef.current?.click()} disabled={status?.configured === false || pending.length >= 6} aria-label="Adjuntar un documento o una foto" title="Adjuntar PDF o foto" className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 ${isLight ? "hover:bg-[#1A2219]/6" : "hover:bg-[#F5F2ED]/8"}`}>
                <Paperclip className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => camRef.current?.click()} disabled={status?.configured === false || pending.length >= 6} aria-label="Tomar una foto con la cámara" title="Tomar foto" className={`w-8 h-8 rounded-full hidden [@media(pointer:coarse)]:flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 ${isLight ? "hover:bg-[#1A2219]/6" : "hover:bg-[#F5F2ED]/8"}`}>
                <Camera className="w-4 h-4" />
              </button>
              <input
                ref={camRef}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => {
                  if (e.target.files?.length) upload(e.target.files, true);
                  e.target.value = "";
                }}
              />
              <input
                ref={fileRef}
                type="file"
                accept={ACCEPT}
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files?.length) upload(e.target.files);
                  e.target.value = "";
                }}
              />
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={(e) => {
                  const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/") || f.type === "application/pdf");
                  if (imgs.length) {
                    e.preventDefault();
                    upload(imgs);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void ask(input);
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder={ready.length ? "¿Qué hago con esto?" : "Escribe tu pregunta…"}
                aria-label="Tu pregunta"
                disabled={status?.configured === false}
                className="flex-1 min-w-0 resize-none bg-transparent text-base sm:text-sm py-1.5 focus:outline-none max-h-28 placeholder:opacity-50"
              />
              <button type="submit" disabled={busy || uploading || (!input.trim() && !ready.length)} aria-label="Enviar" className="w-8 h-8 rounded-full bg-[#A45D41] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}
              </button>
            </div>
            <p className={`text-[10px] mt-1.5 px-1 ${muted}`}>
              Nada se guarda sin que lo confirmes. Puede equivocarse: revisa los datos.{status && status.configured ? ` · Te quedan ${status.remaining} preguntas hoy.` : ""}
            </p>
          </form>
        </section>
      )}
    </>
  );
}
