"use client";

import { useId, useState } from "react";
import { Check, ChevronDown, CircleAlert, CircleCheck, CircleDollarSign, Copy, Home, MessageCircle, Pencil, Trash2, UtensilsCrossed } from "lucide-react";
import { RESERVATION_STATUS_LABELS, formatCop, formatShortDate, type ReservationItem } from "@/lib/intranet";
import Bold from "./Bold";
import BookingSteps from "./BookingSteps";
import { balanceOf } from "./ReservationDialogs";
import type { GuestCheckin } from "./GuestRegistryPanel";
import { isBlock, isUnconfirmedBooking, type CheckPoint, type ReservationCheck } from "./reservationCheck";
import { outline, primary, type Tone } from "./talentUi";

const SOURCES: Record<string, string> = { directo: "Directo o web", whatsapp: "WhatsApp", airbnb: "Airbnb", booking: "Booking", instagram: "Instagram" };

export interface CardActions {
  onEdit: () => void;
  onPay: () => void;
  onDelete: () => void;
  onStatus: (s: ReservationItem["status"]) => void;
  onUpdate: (body: Record<string, unknown>) => void;
  /** Devuelve el enlace del formulario de esta reserva. */
  onFormLink: () => Promise<string>;
}
interface Props extends CardActions {
  r: ReservationItem;
  check: ReservationCheck | null;
  checkin: GuestCheckin | null;
  today: string;
  canManage: boolean;
  tone: Tone;
  surface: string;
}

const whatsapp = (contact: string, text: string) => {
  let digits = (contact || "").replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("3")) digits = "57" + digits;
  return digits.length < 11 || contact.includes("@") ? null : `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
};

export default function ReservationCard({ r, check, checkin, today, canManage, tone, surface, onEdit, onPay, onDelete, onStatus, onUpdate, onFormLink }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panel = useId();
  const chalet = r.type === "chalet";
  const { muted, isLight } = tone;
  const good = isLight ? "text-emerald-700" : "text-emerald-400", warn = isLight ? "text-amber-700" : "text-amber-400";
  const nights = chalet && r.check_out && r.check_out > r.check_in ? Math.round((Date.parse(r.check_out) - Date.parse(r.check_in)) / 864e5) : 0;
  const dates = `${formatShortDate(r.check_in)}${r.check_out ? ` al ${formatShortDate(r.check_out)}` : ""}`;

  if (isBlock(r)) {
    return (
      <li className={`rounded-2xl border border-dashed px-4 py-3 text-sm flex flex-wrap items-center gap-x-3 gap-y-1 ${surface}`}>
        <span className="font-semibold">{r.space_name}</span>
        <span className={muted}>{dates}</span>
        <span className={muted}>Fechas bloqueadas desde la plataforma</span>
      </li>
    );
  }

  const active = r.status !== "cancelada" && r.status !== "check_out";
  const end = r.check_out || r.check_in;
  const missing = check?.missing || [];
  const inHouse = r.status === "check_in";
  const showCheck = canManage && check && active && !inHouse && end >= today;
  const unconfirmed = isUnconfirmedBooking(r);
  const arriving = active && !inHouse && r.status !== "pendiente" && r.check_in <= today;

  const arrive = () => {
    const left = missing.map((m) => "• " + m.missing).join("\n");
    if (left && !window.confirm(`Todavía falta:\n${left}\n\n¿Registrar la llegada de todas formas?`)) return;
    onStatus("check_in");
  };
  const copyForm = async () => {
    setError(null);
    try {
      const url = await onFormLink();
      await navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }, () => { window.prompt("Copia el link:", url); });
    } catch (e) { setError((e as Error).message); }
  };
  const sendForm = async () => {
    setError(null);
    // La ventana se abre antes de pedir el enlace: si no, el celular la bloquea.
    const w = window.open("", "_blank");
    try {
      const url = await onFormLink();
      const first = /^Reserva /.test(r.guest_name) ? "" : " " + r.guest_name.trim().split(/\s+/)[0];
      const to = whatsapp(r.guest_contact, `Hola${first}, te escribimos de Pazionart. Para recibirte en ${r.space_name}, llena por favor los datos de todas las personas que vienen: ${url}`);
      if (w && to) w.location.href = to; else w?.close();
    } catch (e) { w?.close(); setError((e as Error).message); }
  };
  const canWhatsapp = Boolean(whatsapp(r.guest_contact, ""));

  const fix = (p: CheckPoint) => {
    if (p.fix === "edit") return <button type="button" onClick={onEdit} className={outline}>Completar</button>;
    if (p.fix === "pay") return <button type="button" onClick={onPay} className={outline}>Registrar pago</button>;
    if (p.fix === "confirm") return <button type="button" onClick={() => onStatus("confirmada")} className={outline}>Confirmar</button>;
    return null;
  };
  const points = (title: string, list: CheckPoint[]) => (
    <div className="min-w-0">
      <p className="text-sm font-semibold mb-1.5">{title}</p>
      <ul className="space-y-1.5">
        {list.map((p) => (
          <li key={p.label} className="flex items-center gap-2 text-sm min-h-8">
            {p.ok ? <CircleCheck aria-label="Listo" className={`w-4 h-4 shrink-0 ${good}`} /> : <CircleAlert aria-label="Falta" className={`w-4 h-4 shrink-0 ${warn}`} />}
            <span className={`flex-1 min-w-0 break-words ${p.ok ? muted : "font-medium"}`}>{p.ok ? p.label : p.missing}</span>
            {!p.ok && fix(p)}
          </li>
        ))}
      </ul>
    </div>
  );
  const needsForm = check?.guest.some((p) => !p.ok && p.fix === "form");

  return (
    <li className={`rounded-2xl border ${surface}`}>
      <div className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-base font-semibold break-words" data-no-i18n>{r.guest_name}</p>
          <p className="text-sm flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1.5 font-medium">{chalet ? <Home className="w-4 h-4 text-[#8D996E]" /> : <UtensilsCrossed className="w-4 h-4 text-[#8D996E]" />} {r.space_name}</span>
            <span>{dates}</span>
            {nights > 0 && <span className={muted}>{nights === 1 ? "1 noche" : `${nights} noches`}</span>}
            {r.time_slot && <span>{r.time_slot}</span>}
          </p>
          <p className={`text-sm flex flex-wrap gap-x-3 gap-y-0.5 ${muted}`}>
            <span>{r.guests_count === 1 ? "1 persona" : `${r.guests_count} personas`}</span>
            <span>{SOURCES[r.source] || r.source}</span>
            {r.guest_contact && <span data-no-i18n>{r.guest_contact}</span>}
            {checkin?.arrivalTime && active && !inHouse && <span>{`Llega a las ${checkin.arrivalTime}`}</span>}
          </p>
          {canManage && r.total_cop > 0 && (
            <p className="text-sm flex flex-wrap gap-x-3 tabular-nums">
              <span>{formatCop(r.total_cop)}</span>
              {r.status !== "cancelada" && (balanceOf(r) === 0 ? <span className={`font-semibold ${good}`}>Pagada</span>
                : (r.paid_cop || 0) > 0 || r.source !== "airbnb" ? <span className={warn}>{r.pay_on_arrival ? `Paga al llegar ${formatCop(balanceOf(r))}` : `Falta pagar ${formatCop(balanceOf(r))}`}</span> : null)}
            </p>
          )}
          {r.notes && <p className={`text-sm break-words ${open ? "" : "line-clamp-2"}`}><Bold text={r.notes} /></p>}
        </div>
        <div className="flex flex-wrap sm:flex-col sm:items-end gap-2 shrink-0">
          {(!showCheck || unconfirmed) && <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#8D996E]/20">{RESERVATION_STATUS_LABELS[r.status] || r.status}</span>}
          {canManage && arriving && end >= today && <button type="button" onClick={arrive} className={primary}>{chalet ? "Registrar llegada" : "Ya llegaron"}</button>}
          {canManage && inHouse && <button type="button" onClick={() => onStatus("check_out")} className={end <= today ? primary : outline}>{chalet ? "Registrar salida" : "Ya se fueron"}</button>}
          {canManage && r.status === "pendiente" && !unconfirmed && end >= today && <button type="button" onClick={() => onStatus("confirmada")} className={primary}>Confirmar reserva</button>}
        </div>
      </div>

      {canManage && unconfirmed && end >= today && <BookingSteps r={r} today={today} tone={tone} onUpdate={onUpdate} onPay={onPay} onEdit={onEdit} onArrive={arrive} />}

      {canManage && (
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen((v) => !v)} className={`w-full min-h-11 px-4 py-2.5 border-t border-[#8D996E]/15 flex items-center gap-2 text-left text-sm cursor-pointer ${open ? "" : "rounded-b-2xl"} hover:bg-[#8D996E]/8`}>
          {showCheck ? (missing.length ? <>
            <CircleAlert className={`w-4 h-4 shrink-0 ${warn}`} />
            <span className="flex-1 min-w-0"><span className={`font-semibold ${warn}`}>{missing.length === 1 ? "Falta 1 cosa" : `Faltan ${missing.length} cosas`}</span> {!open && <span className={muted}>{missing[0].missing}</span>}</span>
          </> : <>
            <CircleCheck className={`w-4 h-4 shrink-0 ${good}`} />
            <span className={`flex-1 font-semibold ${good}`}>{chalet ? "Lista para el check-in" : "Reserva completa"}</span>
          </>) : <span className={`flex-1 ${muted}`}>Ver detalle</span>}
          <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      )}

      {canManage && open && (
        <div id={panel} className="px-4 pb-4 pt-2 space-y-4">
          {check && active && (
            <div className={`grid grid-cols-1 gap-4 ${chalet ? "lg:grid-cols-2" : ""}`}>
              {points("Lo que completa el equipo", check.team)}
              {chalet && (
                <div className="min-w-0 space-y-2">
                  {points("Lo que llena el huésped", check.guest)}
                  {needsForm && end >= today && (
                    <div className="flex flex-wrap gap-2">
                      {canWhatsapp && <button type="button" onClick={() => void sendForm()} className={primary}><MessageCircle className="w-4 h-4" /> Enviar formulario por WhatsApp</button>}
                      <button type="button" onClick={() => void copyForm()} className={outline}>{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copiado" : "Copiar su formulario"}</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {active && check?.notes.map((n) => <p key={n} className={`text-sm rounded-xl border p-3 ${tone.surface}`}>{n}</p>)}
          {active && checkin?.requests && <p className={`text-sm rounded-xl border p-3 ${tone.surface}`}><b>El huésped pide:</b> <span data-no-i18n>{checkin.requests}</span></p>}
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#8D996E]/15">
            <button type="button" onClick={onEdit} className={outline}><Pencil className="w-4 h-4" /> Editar</button>
            <button type="button" onClick={onPay} className={outline}><CircleDollarSign className="w-4 h-4" /> Pagos</button>
            <label className="inline-flex items-center gap-2 text-xs">
              <span className={muted}>Estado</span>
              <select value={r.status} onChange={(e) => onStatus(e.target.value as ReservationItem["status"])} className={`px-2.5 py-2 rounded-xl border text-xs font-medium ${tone.field}`}>
                {Object.entries(RESERVATION_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <button type="button" onClick={onDelete} className={`${outline} sm:ml-auto text-red-400`}><Trash2 className="w-4 h-4" /> Eliminar</button>
          </div>
        </div>
      )}
    </li>
  );
}
