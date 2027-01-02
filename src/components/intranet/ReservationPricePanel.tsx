"use client";

import { useState } from "react";
import { CircleDollarSign, Loader2 } from "lucide-react";
import { intranetFetch, type ReservationItem } from "@/lib/intranet";

interface Props {
  reservations: ReservationItem[];
  isLight: boolean;
  onSaved: () => void;
}

/** Reservas importadas de Airbnb o Booking que aún no tienen valor: llegan sin precio por el calendario. */
export function needsPrice(r: ReservationItem) {
  return (
    r.type === "chalet" &&
    r.created_by === "ical" &&
    r.status !== "cancelada" &&
    !r.guest_name.startsWith("Bloqueo ") &&
    !(r.total_cop > 0)
  );
}

function fmt(iso: string) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
}

function nights(r: ReservationItem) {
  if (!r.check_out) return 1;
  return Math.max(1, Math.round((Date.parse(r.check_out) - Date.parse(r.check_in)) / 86400000));
}

function Row({ r, isLight, onSaved }: { r: ReservationItem; isLight: boolean; onSaved: () => void }) {
  const generic = /^Reserva (Airbnb|Booking)$/.test(r.guest_name);
  const [guest, setGuest] = useState(generic ? "" : r.guest_name);
  const [count, setCount] = useState(String(r.guests_count || 2));
  const [total, setTotal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = `rounded-lg border px-2.5 py-1.5 text-sm focus:outline-none ${
    isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]"
  }`;
  const n = nights(r);
  const value = Number(total.replace(/\D/g, ""));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(`/api/reservations/${encodeURIComponent(r.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          totalCop: value,
          guestsCount: Number(count) || r.guests_count,
          ...(guest.trim() ? { guestName: guest.trim() } : {}),
        }),
      });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="py-3 first:pt-0 last:pb-0 space-y-2">
      <p className="text-sm">
        <span className="font-semibold">{r.space_name}</span> · {fmt(r.check_in)}
        {r.check_out ? ` al ${fmt(r.check_out)}` : ""} · {n} {n === 1 ? "noche" : "noches"} ·{" "}
        <span className="capitalize">{r.source}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="Nombre del huésped" aria-label="Nombre del huésped" className={`${field} flex-1 min-w-[160px]`} />
        <input value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))} inputMode="numeric" aria-label="Personas" title="Personas" className={`${field} w-16`} />
        <input
          value={total}
          onChange={(e) => setTotal(e.target.value)}
          inputMode="numeric"
          placeholder="Valor total (COP)"
          aria-label="Valor total"
          className={`${field} w-40`}
        />
        <button
          type="button"
          disabled={busy || !(value > 0)}
          onClick={() => void save()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
        </button>
      </div>
      {value > 0 && n > 1 && (
        <p className={`text-[11px] ${isLight ? "text-[#5A6258]" : "text-[#B8B3A8]"}`}>
          {new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Math.round(value / n))} por noche
        </p>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

export default function ReservationPricePanel({ reservations, isLight, onSaved }: Props) {
  const pending = reservations.filter(needsPrice).sort((a, b) => a.check_in.localeCompare(b.check_in));
  if (!pending.length) return null;
  return (
    <div className={`rounded-2xl border p-4 space-y-3 ${isLight ? "bg-amber-50 border-amber-500/30 text-[#1A2219]" : "bg-amber-500/8 border-amber-500/30 text-[#F5F2ED]"}`}>
      <div className="flex items-start gap-2">
        <CircleDollarSign className="w-4 h-4 mt-0.5 text-amber-500 shrink-0" />
        <div>
          <p className="text-sm font-semibold">
            {pending.length} {pending.length === 1 ? "reserva de Airbnb o Booking necesita" : "reservas de Airbnb o Booking necesitan"} su valor
          </p>
          <p className={`text-xs ${isLight ? "text-[#5A6258]" : "text-[#B8B3A8]"}`}>
            Las plataformas no envían el precio ni el nombre por el calendario. Cópialos de la reserva. En Airbnb pon lo que recibes, sin la comisión; en Booking, todo lo que paga el huésped.
          </p>
        </div>
      </div>
      <div className="divide-y divide-amber-500/15">
        {pending.map((r) => (
          <Row key={r.id} r={r} isLight={isLight} onSaved={onSaved} />
        ))}
      </div>
    </div>
  );
}
