"use client";

import { useEffect, useState } from "react";
import { Download, FileCode2, Loader2, RefreshCw } from "lucide-react";
import { formatCop, getApiBase, getStoredToken, getTodayBogota, intranetFetch } from "@/lib/intranet";
import type { Tone } from "./PayrollPeriods";

interface NeDoc {
  id: string;
  number: string;
  kind: "102" | "103";
  adjustType: "" | "reemplazar" | "eliminar";
  earned: number;
  deducted: number;
  net: number;
  status: "preparado" | "transmitido" | "aceptado" | "rechazado" | "ajustado";
  cune: string;
  dianMessage: string;
  reason: string;
  createdByName: string;
  createdAt: string;
  changed: boolean;
}
interface NeRow {
  employeeId: string;
  name: string;
  document: string;
  earned: number;
  deducted: number;
  net: number;
  docs: NeDoc[];
  current: NeDoc | null;
}
interface NeMonth {
  month: string;
  closed: string[];
  rows: NeRow[];
  settings: { ne_prefix: string; ne_start: string; provider_name: string; provider_nit: string };
  missing: string[];
  due: string;
}

const STATUS: Record<NeDoc["status"], { label: string; cls: string }> = {
  preparado: { label: "Preparado", cls: "bg-[#8D996E]/15 text-[#8D996E]" },
  transmitido: { label: "Transmitido", cls: "bg-sky-500/15 text-sky-400" },
  aceptado: { label: "Aceptado por la DIAN", cls: "bg-emerald-500/15 text-emerald-500" },
  rechazado: { label: "Rechazado", cls: "bg-red-500/15 text-red-400" },
  ajustado: { label: "Reemplazado", cls: "bg-zinc-500/15 text-zinc-400" }
};
const btn = "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";
const primary = `${btn} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`;
const outline = `${btn} border border-[#8D996E]/30`;
const prevMonth = () => {
  const [y, m] = getTodayBogota().slice(0, 7).split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
};

async function download(path: string, name: string) {
  const res = await fetch(`${getApiBase()}${path}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) {
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    window.alert(d.error || "No se pudo descargar.");
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await res.blob());
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function ElectronicPayrollTab({ tone }: { tone: Tone }) {
  const [month, setMonth] = useState(prevMonth());
  const [tick, setTick] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; data: NeMonth | null; error: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState<NeDoc | null>(null);
  const [showCfg, setShowCfg] = useState(false);
  const field = `rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field} ${tone.isLight ? "" : "[color-scheme:dark]"}`;
  const key = `${month}|${tick}`;
  useEffect(() => {
    let active = true;
    intranetFetch<NeMonth>(`/api/payroll-ne/month?month=${month}`)
      .then((d) => active && setLoaded({ key: `${month}|${tick}`, data: d, error: null }))
      .catch((e: Error) => active && setLoaded({ key: `${month}|${tick}`, data: null, error: e.message }));
    return () => {
      active = false;
    };
  }, [month, tick]);
  const loading = loaded?.key !== key;
  const data = loaded?.data || null;

  const prepare = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await intranetFetch<{ created: number; replaced: number; same: number }>("/api/payroll-ne/prepare", { method: "POST", body: JSON.stringify({ month }) });
      setMsg(`${r.created} nuevos · ${r.replaced} reemplazados · ${r.same} sin cambios.`);
      setTick((t) => t + 1);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (d: NeDoc) => {
    const reason = window.prompt(`Nota de ajuste para eliminar ${d.number}. Motivo:`) || "";
    if (!reason.trim()) return;
    try {
      await intranetFetch(`/api/payroll-ne/docs/${d.id}/delete-note`, { method: "POST", body: JSON.stringify({ reason }) });
      setTick((t) => t + 1);
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const docs = data?.rows.flatMap((r) => r.docs) || [];
  const pending = data?.rows.filter((r) => !r.current || r.current.changed).length || 0;

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-4 text-xs leading-relaxed ${tone.surface} ${tone.muted}`}>
        El documento soporte de pago de nómina electrónica (Resolución DIAN 000013 de 2021) se envía <b>una vez al mes por cada empleado</b>, a más tardar el día 10 del mes siguiente. Aquí se arma con las dos quincenas cerradas, se numera y se guarda lo que responda la DIAN (CUNE). La firma y el envío los hace el proveedor tecnológico o la solución gratuita de la DIAN: descarga el Excel o los XML y súbelos allí. Si la nómina cambia después de enviarla, al volver a preparar se crea una nota de ajuste.
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className={`block text-[11px] mb-1 ${tone.muted}`}>Mes</span>
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={field} />
        </label>
        <button type="button" disabled={busy || loading || (data?.closed.length || 0) < 2} onClick={() => void prepare()} className={primary}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Preparar documentos
        </button>
        <button type="button" disabled={!docs.length} onClick={() => void download(`/api/payroll-ne/export?month=${month}`, `nomina-electronica-${month}.xlsx`)} className={outline}>
          <Download className="w-4 h-4" /> Excel
        </button>
        <button type="button" disabled={!docs.length} onClick={() => void download(`/api/payroll-ne/export?month=${month}&format=xml`, `nomina-electronica-${month}.zip`)} className={outline}>
          <FileCode2 className="w-4 h-4" /> XML
        </button>
        <button type="button" onClick={() => setShowCfg((v) => !v)} className={`text-xs underline cursor-pointer ${tone.muted}`}>
          Numeración y proveedor
        </button>
      </div>
      {showCfg && data && <NeSettings tone={tone} field={field} s={data.settings} onSaved={() => setTick((t) => t + 1)} />}
      {msg && <p className={`text-xs ${tone.muted}`}>{msg}</p>}
      {loaded?.error && <p className="text-xs text-red-400">{loaded.error}</p>}
      {loading && <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />}
      {data && !loading && (
        <>
          <div className="flex flex-wrap gap-2 text-[11px]">
            <span className={`px-2 py-1 rounded-lg ${data.closed.length === 2 ? "bg-emerald-500/12 text-emerald-500" : "bg-amber-500/12 text-amber-500"}`}>
              {data.closed.length === 2 ? "Las dos quincenas están cerradas" : `Quincenas cerradas: ${data.closed.length} de 2`}
            </span>
            <span className="px-2 py-1 rounded-lg bg-[#A45D41]/12 text-[#A45D41]">Plazo para transmitir: {data.due}</span>
            {pending > 0 && docs.length > 0 && <span className="px-2 py-1 rounded-lg bg-amber-500/12 text-amber-500">{pending} sin preparar o con cambios</span>}
          </div>
          {data.missing.map((m) => (
            <p key={m} className="text-xs text-amber-500">Falta: {m}.</p>
          ))}
          {!data.rows.length ? (
            <p className={`text-sm ${tone.muted}`}>No hay nómina de empleados con contrato laboral en este mes.</p>
          ) : (
            <div className={`rounded-2xl border overflow-x-auto ${tone.surface}`}>
              <table className="w-full text-xs min-w-[760px]">
                <thead className={tone.muted}>
                  <tr className="text-left">
                    <th className="font-medium p-3">Empleado</th>
                    <th className="font-medium text-right">Devengado</th>
                    <th className="font-medium text-right">Deducido</th>
                    <th className="font-medium text-right">Neto</th>
                    <th className="font-medium p-3">Documento</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.employeeId} className="border-t border-[#8D996E]/10 align-top">
                      <td className="p-3">
                        <p className="font-semibold">{r.name}</p>
                        <p className={tone.muted}>{r.document || "Sin documento en la ficha"}</p>
                      </td>
                      <td className="text-right py-3">{formatCop(r.earned)}</td>
                      <td className="text-right py-3">{formatCop(r.deducted)}</td>
                      <td className="text-right py-3 font-semibold">{formatCop(r.net)}</td>
                      <td className="p-3 space-y-1.5">
                        {r.docs.length === 0 && <span className={tone.muted}>Sin preparar</span>}
                        {r.docs.map((d) => (
                          <div key={d.id} className={`flex flex-wrap items-center gap-1.5 ${d.status === "ajustado" ? "opacity-60" : ""}`}>
                            <b>{d.number}</b>
                            {d.kind === "103" && <span className="text-[10px] text-[#A45D41]">Ajuste · {d.adjustType}</span>}
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${STATUS[d.status].cls}`}>{STATUS[d.status].label}</span>
                            {d.cune && <span title={d.cune} className={`text-[10px] font-mono ${tone.muted}`}>CUNE {d.cune.slice(0, 10)}…</span>}
                            {d.changed && d.status !== "ajustado" && <span className="text-[10px] text-amber-500">la nómina cambió</span>}
                            {d.status !== "ajustado" && !(d.kind === "103" && d.adjustType === "eliminar" && d.status === "aceptado") && (
                              <button type="button" onClick={() => setEditing(d)} className="text-[10px] px-1.5 py-0.5 rounded border border-[#8D996E]/30 cursor-pointer">
                                Respuesta DIAN
                              </button>
                            )}
                            {(d.status === "aceptado" || d.status === "transmitido") && d.adjustType !== "eliminar" && (
                              <button type="button" onClick={() => void remove(d)} className="text-[10px] px-1.5 py-0.5 rounded border border-red-500/30 text-red-400 cursor-pointer">
                                Eliminar con nota
                              </button>
                            )}
                            {d.dianMessage && <span className={`basis-full text-[10.5px] ${tone.muted}`}>{d.dianMessage}</span>}
                            {d.reason && d.kind === "103" && <span className={`basis-full text-[10.5px] ${tone.muted}`}>{d.reason}</span>}
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {editing && <DianResponse tone={tone} field={field} doc={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setTick((t) => t + 1); }} />}
    </div>
  );
}

function DianResponse({ tone, field, doc, onClose, onSaved }: { tone: Tone; field: string; doc: NeDoc; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<"transmitido" | "aceptado" | "rechazado">(doc.status === "preparado" || doc.status === "ajustado" ? "aceptado" : doc.status);
  const [cune, setCune] = useState(doc.cune);
  const [message, setMessage] = useState(doc.dianMessage);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setError(null);
    try {
      await intranetFetch(`/api/payroll-ne/docs/${doc.id}/status`, { method: "POST", body: JSON.stringify({ status, cune: cune.trim(), message }) });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Respuesta de la DIAN">
      <div className={`w-full max-w-lg rounded-2xl border p-5 space-y-3 ${tone.isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <p className="text-base font-semibold">{doc.number} · respuesta de la DIAN</p>
        <label className="block">
          <span className={`block text-[11px] mb-1 ${tone.muted}`}>Estado</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={`w-full ${field}`}>
            <option value="transmitido">Transmitido (esperando respuesta)</option>
            <option value="aceptado">Aceptado</option>
            <option value="rechazado">Rechazado</option>
          </select>
        </label>
        <label className="block">
          <span className={`block text-[11px] mb-1 ${tone.muted}`}>CUNE (96 caracteres)</span>
          <input value={cune} onChange={(e) => setCune(e.target.value)} className={`w-full font-mono text-xs ${field}`} />
        </label>
        <label className="block">
          <span className={`block text-[11px] mb-1 ${tone.muted}`}>Mensaje o motivo de rechazo</span>
          <input value={message} onChange={(e) => setMessage(e.target.value)} className={`w-full ${field}`} />
        </label>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={outline}>Cancelar</button>
          <button type="button" onClick={() => void save()} className={primary}>Guardar</button>
        </div>
      </div>
    </div>
  );
}

function NeSettings({ tone, field, s, onSaved }: { tone: Tone; field: string; s: NeMonth["settings"]; onSaved: () => void }) {
  const [prefix, setPrefix] = useState(s.ne_prefix);
  const [start, setStart] = useState(s.ne_start);
  const [providerName, setProviderName] = useState(s.provider_name);
  const [providerNit, setProviderNit] = useState(s.provider_nit);
  const [msg, setMsg] = useState<string | null>(null);
  const save = async () => {
    try {
      await intranetFetch("/api/payroll-ne/settings", { method: "PUT", body: JSON.stringify({ prefix, start, providerName, providerNit }) });
      setMsg("Guardado.");
      onSaved();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <div className={`rounded-2xl border p-4 grid sm:grid-cols-4 gap-3 items-end ${tone.surface}`}>
      <label className="block">
        <span className={`block text-[11px] mb-1 ${tone.muted}`}>Prefijo</span>
        <input value={prefix} onChange={(e) => setPrefix(e.target.value)} className={`w-full ${field}`} />
      </label>
      <label className="block">
        <span className={`block text-[11px] mb-1 ${tone.muted}`}>Consecutivo inicial</span>
        <input value={start} onChange={(e) => setStart(e.target.value)} className={`w-full ${field}`} />
      </label>
      <label className="block">
        <span className={`block text-[11px] mb-1 ${tone.muted}`}>Proveedor tecnológico</span>
        <input value={providerName} onChange={(e) => setProviderName(e.target.value)} placeholder="o «DIAN gratuita»" className={`w-full ${field}`} />
      </label>
      <label className="block">
        <span className={`block text-[11px] mb-1 ${tone.muted}`}>NIT del proveedor</span>
        <input value={providerNit} onChange={(e) => setProviderNit(e.target.value)} className={`w-full ${field}`} />
      </label>
      <div className="sm:col-span-4 flex items-center gap-3">
        <button type="button" onClick={() => void save()} className={primary}>Guardar</button>
        {msg && <span className={`text-xs ${tone.muted}`}>{msg}</span>}
      </div>
    </div>
  );
}
