"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ClipboardList, Copy } from "lucide-react";
import { intranetFetch } from "@/lib/intranet";
import { fmt, outline, primary, type Tone } from "./talentUi";

export const STAY_FORM_URL = "https://pazionart.com/registro-chalets";
export interface StayRequest {
  id: string;
  status: "nueva" | "descartada";
  chalet: string;
  check_in: string;
  check_out: string;
  phone: string;
  email: string;
  notes: string;
  heard_from: string;
  guests: { firstName: string; lastName: string }[];
  overlaps: { id: string; guest_name: string; check_in: string; check_out: string; can_link: boolean }[];
}
/** Quien llenó el formulario anterior: no traía chalet, fechas ni check-in. */
export type OldAnswer = Pick<StayRequest, "id" | "phone" | "notes" | "guests"> & { filled_on: string; source: string };
export interface StayRequests { requests: StayRequest[]; previous: OldAnswer[]; sources: [string, number][] }
export const loadStayRequests = () => intranetFetch<StayRequests>("/api/reservations/requests");

/** Lo que llenaron los huéspedes en pazionart.com/registro-chalets y todavía no es una reserva. */
export default function StayRequestsPanel({ tone, surface, refreshKey, onRegister, onLinked, onList }: { tone: Tone; surface: string; refreshKey: number; onRegister: (q: StayRequest) => void; onLinked: () => void; onList: (names: string[]) => void }) {
  const [list, setList] = useState<StayRequest[]>([]);
  const [sources, setSources] = useState<[string, number][]>([]);
  const [showOld, setShowOld] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => loadStayRequests().then((d) => { const all = d.requests || []; setList(all); setSources(d.sources || []); onList(all.filter((q) => q.status === "nueva").map((q) => `${q.guests[0]?.firstName || ""} ${q.guests[0]?.lastName || ""}`.trim())); }).catch((e) => setError((e as Error).message)), [onList]);
  useEffect(() => { void load(); }, [load, refreshKey]);
  // El huésped puede enviar su registro con esta sección ya abierta.
  useEffect(() => {
    const again = () => { if (document.visibilityState === "visible") void load(); };
    const timer = window.setInterval(again, 60000);
    document.addEventListener("visibilitychange", again);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", again); };
  }, [load]);

  const act = async (q: StayRequest, action: "link" | "discard" | "restore", body: object = {}) => {
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(`/api/reservations/requests/${encodeURIComponent(q.id)}/${action}`, { method: "POST", body: JSON.stringify(body) });
      if (action === "link") onLinked();
    } catch (e) { setError((e as Error).message); }
    await load();
    setBusy(false);
  };
  const copy = async () => {
    await navigator.clipboard.writeText(STAY_FORM_URL).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }, () => window.prompt("Copia el link:", STAY_FORM_URL));
  };

  const fresh = list.filter((q) => q.status === "nueva"), old = list.filter((q) => q.status === "descartada");
  const row = (q: StayRequest) => (
    <li key={q.id} className="py-3 border-t border-[#8D996E]/15 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold">{q.guests[0]?.firstName} {q.guests[0]?.lastName}</p>
        <p className={`text-xs ${tone.muted}`}>{q.chalet} · {fmt(q.check_in)} al {fmt(q.check_out)} · {q.guests.length === 1 ? "1 persona" : `${q.guests.length} personas`} · {q.phone}</p>
        {q.notes && <p data-no-i18n className="text-xs break-words">{q.notes}</p>}
        {q.status === "nueva" && q.overlaps.map((r) => (
          <p key={r.id} className="text-xs text-amber-500 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{`Ya hay una reserva en esas fechas: ${r.guest_name}`}</span>
            {r.can_link && <button type="button" disabled={busy} onClick={() => void act(q, "link", { reservationId: r.id })} className="underline font-semibold cursor-pointer disabled:opacity-50">Es esta reserva</button>}
          </p>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 shrink-0">
        {q.status === "nueva" ? <>
          <button type="button" disabled={busy} onClick={() => void act(q, "discard")} className={outline}>Descartar</button>
          <button type="button" disabled={busy} onClick={() => onRegister(q)} className={primary}>Registrar reserva</button>
        </> : <button type="button" disabled={busy} onClick={() => void act(q, "restore")} className={outline}>Recuperar</button>}
      </div>
    </li>
  );

  return (
    <section className={`rounded-2xl border p-4 ${surface}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2 min-w-0">
          <ClipboardList className="w-4 h-4 mt-0.5 text-[#8D996E] shrink-0" />
          <div>
            <p role="heading" aria-level={2} className="text-sm font-semibold">Formularios por confirmar{fresh.length > 0 && <span className="ml-2 px-1.5 py-0.5 rounded-full bg-[#A45D41] text-[#F5F2ED] text-[10px]">{fresh.length}</span>}</p>
            <ol className={`text-sm mt-1 space-y-0.5 list-decimal pl-5 ${tone.muted}`}><li>Copia el link y envíaselo al huésped.</li><li>El huésped llena sus datos y aparece aquí.</li><li>Toca «Registrar reserva», pon el valor y lo que pagó, y guarda.</li></ol>
            {sources.length > 0 && <p className={`text-xs mt-1 ${tone.muted}`}><span>Por dónde llegan:</span> <span data-no-i18n>{sources.map(([s, n]) => `${s} ${n}`).join(" · ")}</span></p>}
          </div>
        </div>
        <button type="button" onClick={() => void copy()} className={outline}>{copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? "Copiado" : "Copiar link del formulario"}</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-400 mt-2">{error}</p>}
      {fresh.length > 0 ? <ul className="mt-3">{fresh.map(row)}</ul> : <p className={`text-sm mt-3 pt-3 border-t border-[#8D996E]/15 ${tone.muted}`}>No hay formularios esperando.</p>}
      {old.length > 0 && <button type="button" onClick={() => setShowOld((v) => !v)} className={`mt-2 text-xs underline cursor-pointer ${tone.muted}`}>{showOld ? "Ocultar descartados" : `Ver descartados (${old.length})`}</button>}
      {showOld && old.length > 0 && <ul className="mt-2 opacity-75">{old.map(row)}</ul>}
    </section>
  );
}
