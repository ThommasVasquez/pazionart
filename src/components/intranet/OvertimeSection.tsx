"use client";

import { useEffect, useMemo, useState } from "react";
import { AlarmClock, Check, Loader2, ShieldCheck } from "lucide-react";
import { intranetFetch, getTodayBogota, type PazionartUser, type TeamMember } from "@/lib/intranet";

/** Tipos de hora extra / recargo (coinciden con las novedades de nómina). */
const OT_TYPES: Array<{ value: string; label: string }> = [
  { value: "extra_diurna", label: "Hora extra diurna" },
  { value: "extra_nocturna", label: "Hora extra nocturna" },
  { value: "recargo_nocturno", label: "Recargo nocturno" },
  { value: "dominical_diurno", label: "Dominical o festivo diurno" },
  { value: "dominical_nocturno", label: "Dominical o festivo nocturno" },
  { value: "extra_dominical_diurna", label: "Extra dominical o festiva diurna" },
  { value: "extra_dominical_nocturna", label: "Extra dominical o festiva nocturna" },
];

interface OvertimeItem {
  id: string;
  employeeId: string;
  employeeName: string | null;
  workDate: string;
  type: string;
  typeLabel: string;
  hours: number;
  reason: string;
  status: "pendiente" | "aprobada" | "rechazada";
  requestedByName: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string;
  createdAt: string;
}

const STATUS_STYLE: Record<string, string> = {
  pendiente: "bg-amber-500/15 text-amber-500",
  aprobada: "bg-emerald-500/15 text-emerald-500",
  rechazada: "bg-red-500/15 text-red-400",
};
const STATUS_LABEL: Record<string, string> = {
  pendiente: "Pendiente",
  aprobada: "Autorizada",
  rechazada: "No autorizada",
};

function fmtDate(iso: string) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

export default function OvertimeSection({ user, team, isLight }: { user: PazionartUser; team: TeamMember[]; isLight: boolean }) {
  const [items, setItems] = useState<OvertimeItem[]>([]);
  const [canAuthorize, setCanAuthorize] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Formulario
  const [forWho, setForWho] = useState("me");
  const [type, setType] = useState(OT_TYPES[0].value);
  const [workDate, setWorkDate] = useState(getTodayBogota());
  const [hours, setHours] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const canChoose = Boolean(user.canAuthorizeOvertime || user.canManagePayroll || user.canManageOperations);

  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20 [color-scheme:dark]"}`;

  const load = async () => {
    try {
      const res = await intranetFetch<{ ok: boolean; canAuthorize: boolean; items: OvertimeItem[] }>("/api/payroll/overtime");
      setItems(res.items || []);
      setCanAuthorize(Boolean(res.canAuthorize));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar las horas extra.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await intranetFetch<{ ok: boolean; canAuthorize: boolean; items: OvertimeItem[] }>("/api/payroll/overtime");
        if (!active) return;
        setItems(res.items || []);
        setCanAuthorize(Boolean(res.canAuthorize));
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "No se pudieron cargar las horas extra.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const pending = useMemo(() => items.filter((i) => i.status === "pendiente"), [items]);
  const resolved = useMemo(() => items.filter((i) => i.status !== "pendiente"), [items]);

  const submit = async () => {
    const h = Number(hours);
    if (!workDate) { setError("Elige la fecha del turno."); return; }
    if (!(h > 0 && h <= 24)) { setError("Indica las horas estimadas (máx. 24)."); return; }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const body: Record<string, unknown> = { workDate, type, hours: h, reason: reason.trim() };
      if (canChoose && forWho !== "me") body.userId = forWho;
      const res = await intranetFetch<{ ok: boolean; status: string }>("/api/payroll/overtime", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setSuccess(res.status === "aprobada" ? "Horas extra autorizadas y registradas." : "Solicitud enviada. Dirección recibirá el aviso.");
      setHours("");
      setReason("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar.");
    } finally {
      setSaving(false);
    }
  };

  const decide = async (it: OvertimeItem, decision: "aprobada" | "rechazada") => {
    let note = "";
    if (decision === "rechazada") {
      const r = window.prompt("Motivo (opcional) para no autorizar:", "");
      if (r === null) return;
      note = r;
    }
    setBusyId(it.id);
    setError(null);
    setSuccess(null);
    try {
      await intranetFetch(`/api/payroll/overtime/${encodeURIComponent(it.id)}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision, note }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la decisión.");
    } finally {
      setBusyId(null);
    }
  };

  const Row = ({ it, review }: { it: OvertimeItem; review: boolean }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold">
          {it.employeeName ? `${it.employeeName} · ` : ""}
          {it.typeLabel}
        </p>
        <p className={`text-xs ${muted}`}>
          {fmtDate(it.workDate)} · {it.hours} h
          {it.reason ? ` · ${it.reason}` : ""}
          {it.status !== "pendiente" && it.decidedByName ? ` · ${STATUS_LABEL[it.status].toLowerCase()} por ${it.decidedByName}` : ""}
          {it.decisionNote ? ` — ${it.decisionNote}` : ""}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[it.status]}`}>{STATUS_LABEL[it.status]}</span>
        {review && it.status === "pendiente" && (
          <>
            <button type="button" disabled={busyId === it.id} onClick={() => void decide(it, "aprobada")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/80 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50">
              <Check className="w-3 h-3" /> Autorizar
            </button>
            <button type="button" disabled={busyId === it.id} onClick={() => void decide(it, "rechazada")} className="px-2.5 py-1 rounded-lg border border-red-500/40 text-red-400 text-[11px] font-semibold cursor-pointer disabled:opacity-50">
              No
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <header className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isLight ? "bg-[#8D996E]/12 text-[#6B7555]" : "bg-[#8D996E]/15 text-[#8D996E]"}`}>
          <AlarmClock className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold">Horas extra</h2>
          <p className={`text-sm ${muted}`}>
            Las horas extra se piden <strong>antes</strong> de hacerlas. Si alguien las hace sin autorización previa, igual quedan en nómina pero marcadas para que Dirección lo vea.
          </p>
        </div>
      </header>

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}
      {success && <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500">{success}</div>}

      {/* Pedir / registrar */}
      <div className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#8D996E]" />
          {canAuthorize ? "Autorizar o registrar horas extra" : "Pedir autorización de horas extra"}
        </h3>
        <div className="grid sm:grid-cols-2 gap-3">
          {canChoose && (
            <label className="space-y-1 sm:col-span-2">
              <span className={`text-xs ${muted}`}>¿Para quién?</span>
              <select value={forWho} onChange={(e) => setForWho(e.target.value)} className={field}>
                <option value="me">Para mí</option>
                {team.filter((m) => m.id !== user.id).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="space-y-1">
            <span className={`text-xs ${muted}`}>Tipo</span>
            <select value={type} onChange={(e) => setType(e.target.value)} className={field}>
              {OT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className={`text-xs ${muted}`}>Fecha del turno</span>
            <input type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} className={field} />
          </label>
          <label className="space-y-1">
            <span className={`text-xs ${muted}`}>Horas estimadas</span>
            <input type="number" min="0.5" max="24" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Ej. 2" className={field} />
          </label>
          <label className="space-y-1">
            <span className={`text-xs ${muted}`}>Motivo</span>
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej. cierre de evento, daño que atender…" className={field} />
          </label>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className={`text-[11px] ${muted}`}>
            {canAuthorize ? "Al registrarla tú, queda autorizada de una vez." : "Queda pendiente hasta que Dirección la autorice."}
          </p>
          <button type="button" disabled={saving} onClick={() => void submit()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] text-white text-sm font-semibold cursor-pointer disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {canAuthorize ? "Autorizar" : "Pedir autorización"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${surface} ${muted}`}>
          <Loader2 className="w-5 h-5 animate-spin inline" />
        </div>
      ) : (
        <>
          {canAuthorize && (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Por autorizar {pending.length > 0 && <span className="text-[#A45D41]">· {pending.length}</span>}</h3>
              {pending.length === 0 ? (
                <div className={`rounded-2xl border p-6 text-center text-sm ${surface} ${muted}`}>No hay solicitudes pendientes.</div>
              ) : (
                <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${surface}`}>
                  {pending.map((it) => <Row key={it.id} it={it} review />)}
                </div>
              )}
            </section>
          )}

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">{canAuthorize ? "Historial" : "Mis solicitudes"}</h3>
            {(canAuthorize ? resolved : items).length === 0 ? (
              <div className={`rounded-2xl border p-6 text-center text-sm ${surface} ${muted}`}>
                {canAuthorize ? "Aún no hay decisiones registradas." : "Todavía no has pedido horas extra."}
              </div>
            ) : (
              <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${surface}`}>
                {(canAuthorize ? resolved : items).map((it) => <Row key={it.id} it={it} review={false} />)}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
