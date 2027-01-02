"use client";

import Bold from "./Bold";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, AtSign, Bell, CalendarCheck, Wallet, HandCoins, Receipt, ShieldCheck, Wrench, CheckCheck, CheckSquare, Clapperboard, Eye, House, MessageCircle, PackageMinus, Smartphone, Video } from "lucide-react";
import { timeAgo, type NotificationItem } from "@/lib/notifications";
import { PazionartHeart } from "./ApazionaButton";

const KIND_ICON: Record<string, typeof Bell> = {
  mention: AtSign,
  task_assigned: CheckSquare,
  task_done: CheckCheck,
  content_assigned: Clapperboard,
  comment: MessageCircle,
  reservation: CalendarCheck,
  payroll: Wallet,
  payables: Receipt,
  receivables: HandCoins,
  maintenance: Wrench,
  compliance: ShieldCheck,
  inventory: PackageMinus,
  chalet_order: House,
  device_request: Smartphone,
  guest_change: Eye,
  guest_entered: Eye,
  guest_call: Video,
};

interface BellProps {
  items: NotificationItem[];
  unread: number;
  isLight: boolean;
  onOpenItem: (n: NotificationItem) => void;
  onMarkAll: () => void;
  /** Lado hacia el que se abre el panel. */
  align?: "right" | "left";
}

/** Campana con contador y panel desplegable de notificaciones. */
export function NotificationBell({ items, unread, isLight, onOpenItem, onMarkAll, align = "right" }: BellProps) {
  const [open, setOpen] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const panel = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/20 text-[#F5F2ED]";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const hover = isLight ? "hover:bg-[#F7F5EE]" : "hover:bg-[#151D14]";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setNowMs(Date.now());
          setOpen((v) => !v);
        }}
        aria-label={unread ? `Notificaciones: ${unread} sin leer` : "Notificaciones"}
        aria-expanded={open}
        className={`relative p-2.5 rounded-xl border cursor-pointer transition-colors ${
          isLight ? "border-[#1A2219]/10 bg-white hover:bg-[#F7F5EE]" : "border-[#8D996E]/20 bg-[#1B251A] hover:bg-[#222D21]"
        }`}
      >
        <Bell className={`w-[18px] h-[18px] ${unread ? "text-[#A45D41]" : ""}`} />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-[#A45D41] text-[#F5F2ED] text-[10px] font-bold inline-flex items-center justify-center">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notificaciones"
          className={`fixed left-3 right-3 top-16 sm:absolute sm:top-auto sm:mt-2 sm:w-[380px] ${align === "right" ? "sm:left-auto sm:right-0" : "sm:left-0 sm:right-auto"} rounded-2xl border shadow-2xl z-50 overflow-hidden ${panel}`}
        >
          <div className="px-4 py-3 flex items-center justify-between border-b border-current/10">
            <p className="text-sm font-semibold">Notificaciones</p>
            {unread > 0 && (
              <button type="button" onClick={onMarkAll} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8D996E] cursor-pointer">
                <CheckCheck className="w-3.5 h-3.5" /> Marcar todo como leído
              </button>
            )}
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {items.length === 0 ? (
              <div className={`px-4 py-10 text-center text-xs ${muted}`}>
                <Bell className="w-6 h-6 mx-auto mb-2 opacity-40" />
                Aquí verás cuando te mencionen o te asignen una tarea.
              </div>
            ) : (
              items.map((n) => {
                const isApaziona = n.kind === "apaziona";
                const Icon = n.urgent ? AlertTriangle : KIND_ICON[n.kind] || Bell;
                const unreadItem = !n.read_at;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenItem(n);
                    }}
                    className={`w-full text-left px-4 py-3 flex gap-3 cursor-pointer border-b border-current/5 last:border-b-0 ${hover} ${unreadItem ? "" : "opacity-60"}`}
                  >
                    <span
                      className={`mt-0.5 w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center ${
                        n.urgent ? "bg-red-500/15 text-red-400" : "bg-[#8D996E]/15 text-[#8D996E]"
                      }`}
                    >
                      {isApaziona ? <PazionartHeart className="w-5 h-4" /> : <Icon className="w-4 h-4" />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className={`block text-[13px] leading-snug ${unreadItem ? "font-semibold" : ""}`}><Bold text={n.title} /></span>
                      {n.body && <span className={`block text-xs mt-0.5 line-clamp-2 ${muted}`}><Bold text={n.body} /></span>}
                      <span className={`block text-[11px] mt-1 ${muted}`}>{timeAgo(n.created_at, nowMs)}</span>
                    </span>
                    {unreadItem && <span className="mt-2 w-2 h-2 rounded-full bg-[#A45D41] shrink-0" aria-label="Sin leer" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface ModalProps {
  urgent: NotificationItem[];
  isLight: boolean;
  onSee: (n: NotificationItem) => void;
  onAck: (n: NotificationItem) => void;
}

/** Encabezado de los avisos urgentes que no son una asignación. */
const URGENT_KIND_LABEL: Record<string, string> = {
  maintenance: "Arreglo urgente",
  compliance: "Vencimiento",
  inventory: "Inventario",
  meeting: "Reunión",
  payables: "Cuentas por pagar",
  receivables: "Cobros a clientes",
  reservation: "Reserva",
};

/**
 * Textos de la ventana urgente: «Te la asignó…» solo cuando de verdad te asignaron algo
 * (una tarea urgente o un arreglo); el resto son avisos para que estés al tanto.
 */
function urgentCopy(n: NotificationItem) {
  const assigned = /^Tarea urgente:/.test(n.title) || /^Te asignaron\b/.test(n.title);
  const who = n.actor_name;
  if (assigned) {
    return {
      label: n.kind === "maintenance" ? "Arreglo asignado" : "Tarea urgente",
      byline: who ? `Te la asignó ${who}` : "Te la asignaron",
      cta: n.kind === "maintenance" ? "Ver arreglo" : "Ver tarea",
    };
  }
  if (/^Relevo:/.test(n.title)) return { label: "Te toca seguir", byline: who ? `Te lo pasa ${who}` : "Es tu turno en la secuencia", cta: "Ver tarea" };
  if (n.kind === "guest_call") return { label: "Llamada de un invitado", byline: "Está en modo invitado", cta: "Entrar" };
  return {
    label: URGENT_KIND_LABEL[n.kind] || "Aviso urgente",
    byline: who ? `Aviso de ${who}` : "Aviso",
    cta: n.kind === "maintenance" ? "Ver arreglo" : "Ver",
  };
}

/** Ventana que avisa de algo urgente (tarea asignada o aviso); no se cierra sin confirmarla. */
export function UrgentTaskModal({ urgent, isLight, onSee, onAck }: ModalProps) {
  const current = urgent[0];
  useEffect(() => {
    if (!current) return;
    try {
      navigator.vibrate?.([200, 100, 200]);
    } catch {}
  }, [current]);
  if (!current) return null;

  const card = isLight ? "bg-white text-[#1A2219]" : "bg-[#1B251A] text-[#F5F2ED]";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const taskTitle = current.title.replace(/^(Tarea urgente|Relevo):\s*/, "");
  const copy = urgentCopy(current);

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="urgent-task-title">
      <div className={`w-full max-w-md rounded-3xl border-2 border-red-500/60 shadow-2xl overflow-hidden ${card}`}>
        <div className="px-6 pt-6 pb-4 flex items-start gap-4">
          <span className="w-12 h-12 shrink-0 rounded-2xl bg-red-500/15 text-red-400 inline-flex items-center justify-center animate-pulse">
            <AlertTriangle className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-red-400">
              {copy.label}
              {urgent.length > 1 ? ` · 1 de ${urgent.length}` : ""}
            </p>
            <p id="urgent-task-title" className="font-sans text-xl font-semibold leading-tight mt-1">
              <Bold text={taskTitle} />
            </p>
            <p className={`text-xs mt-1 ${muted}`}>
              {copy.byline} · {timeAgo(current.created_at)}
            </p>
          </div>
        </div>
        {current.body && <p className={`px-6 pb-5 text-sm leading-relaxed ${muted}`}><Bold text={current.body} /></p>}
        <div className="px-6 pb-6 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onAck(current)}
            className={`py-3 rounded-xl border text-sm font-semibold cursor-pointer ${isLight ? "border-[#1A2219]/15" : "border-[#8D996E]/25"}`}
          >
            Entendido
          </button>
          <button
            type="button"
            onClick={() => onSee(current)}
            className="py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold cursor-pointer"
          >
            {copy.cta}
          </button>
        </div>
      </div>
    </div>
  );
}
