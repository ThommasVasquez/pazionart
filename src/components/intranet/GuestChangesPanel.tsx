"use client";

import Bold from "./Bold";
import { useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { formatDateTimeBogota, type GuestChangeDetail } from "@/lib/intranet";

const DECIDED: Record<string, string> = { aprobado: "Aprobado", rechazado: "Rechazado", error: "No se pudo aplicar", vencido: "Ya no aplica" };

interface Props {
  pending: GuestChangeDetail[];
  decided: GuestChangeDetail[];
  /** Clave del cambio (o «all») que se está resolviendo. */
  busy: string | null;
  isLight: boolean;
  onDecide: (ids: string[], approve: boolean, key: string) => void;
}

/** Lo que los invitados quieren crear, cambiar o borrar en la muestra: se aplica solo si se aprueba. */
export default function GuestChangesPanel({ pending, decided, busy, isLight, onDecide }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const row = isLight ? "bg-[#F7F5EE] border-[#1A2219]/10" : "bg-[#151D14] border-[#8D996E]/15";
  const approveBtn = "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-60";
  const plain = `inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50 ${isLight ? "border-[#1A2219]/15 hover:bg-white" : "border-[#8D996E]/25 hover:bg-[#222E21]"}`;
  if (!pending.length && !decided.length) return null;

  return (
    <div className="mt-5" id="cambios-invitados">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">{pending.length ? `Cambios por aprobar (${pending.length})` : "Cambios por aprobar"}</p>
        {pending.length > 1 && (
          <button type="button" disabled={Boolean(busy)} onClick={() => onDecide(pending.map((c) => c.id), true, "all")} className={plain}>
            {busy === "all" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Aprobar todos
          </button>
        )}
      </div>
      {pending.length === 0 && <p className={`mt-1 text-xs ${muted}`}>Nada pendiente.</p>}
      {pending.length > 0 && (
        <ul className="mt-2 space-y-2">
          {pending.map((c) => (
            <li key={c.id} className={`rounded-xl border px-4 py-3 ${row}`}>
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold break-words"><Bold text={c.title} /></p>
                  <p className={`text-[11px] mt-0.5 ${muted}`}>
                    {c.guest} · {formatDateTimeBogota(c.createdAt)}
                    {c.details.length > 0 && (
                      <button type="button" aria-expanded={openId === c.id} onClick={() => setOpenId(openId === c.id ? null : c.id)} className="ml-2 underline underline-offset-2 font-semibold cursor-pointer">
                        {openId === c.id ? "Ocultar detalles" : "Ver detalles"}
                      </button>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={Boolean(busy)} onClick={() => onDecide([c.id], true, c.id)} className={approveBtn}>
                    {busy === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Aprobar
                  </button>
                  <button type="button" disabled={Boolean(busy)} onClick={() => onDecide([c.id], false, c.id)} className={plain}>
                    <X className="w-3.5 h-3.5" /> Rechazar
                  </button>
                </div>
              </div>
              {openId === c.id && (
                <dl className="mt-3 grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                  {c.details.map(([k, v], i) => (
                    <div key={i} className="contents">
                      <dt className={muted}>{k}</dt>
                      <dd className="break-words mb-1 sm:mb-0">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          ))}
        </ul>
      )}
      {decided.length > 0 && (
        <details className="mt-3">
          <summary className={`text-xs font-semibold cursor-pointer ${muted}`}>Últimos que ya se decidieron</summary>
          <ul className="mt-2 space-y-1.5">
            {decided.map((c) => (
              <li key={c.id} className="text-xs flex flex-wrap gap-x-2">
                <span className={`font-semibold ${c.status === "aprobado" ? "text-emerald-500" : c.status === "error" ? "text-red-400" : muted}`}>{DECIDED[c.status] || c.status}</span>
                <span className="break-words min-w-0"><Bold text={c.title} /></span>
                <span className={muted}>
                  {c.guest}
                  {c.result ? ` · ${c.result}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
