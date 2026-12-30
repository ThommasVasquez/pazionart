"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import { DatabaseBackup, Loader2, Plus, ShieldCheck } from "lucide-react";
import { getApiBase, getStoredToken, getTodayBogota, intranetFetch } from "@/lib/intranet";

interface DataRequest {
  id: string;
  kind: string;
  kindLabel: string;
  holderName: string;
  holderDoc: string;
  contact: string;
  channel: string;
  description: string;
  receivedOn: string;
  dueOn: string;
  extended: boolean;
  extensionReason: string;
  status: "abierta" | "respondida";
  response: string;
  respondedOn: string | null;
  respondedByName: string;
  createdByName: string;
  overdue: boolean;
}
interface Data {
  today: string;
  kinds: Record<string, string>;
  requests: DataRequest[];
  consents: { year: string; checkins: number; recent: Array<{ reservationId: string; consentAt: string; holder: string; space: string; checkIn: string; people: number }> };
}

const fmt = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default function DataProtectionPanel({ isLight, isOwner }: { isLight: boolean; isOwner: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [tick, setTick] = useState(0);
  const [adding, setAdding] = useState(false);
  const [showConsents, setShowConsents] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10" : "bg-[#1B251A] border-[#8D996E]/15";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F160E] border-[#8D996E]/25 [color-scheme:dark]"}`;
  const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";

  useEffect(() => {
    let active = true;
    intranetFetch<Data>("/api/data-protection")
      .then((d) => active && setData(d))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tick]);

  const act = async (r: DataRequest, action: "respond" | "extend") => {
    const text = window.prompt(action === "respond" ? `Respuesta dada a ${r.holderName} (qué se le respondió y por qué medio):` : "Motivo de la prórroga (se le debe informar al titular):") || "";
    if (!text.trim()) return;
    try {
      await intranetFetch(`/api/data-protection/requests/${r.id}/${action}`, { method: "POST", body: JSON.stringify(action === "respond" ? { response: text } : { reason: text }) });
      setTick((t) => t + 1);
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const [showBackups, setShowBackups] = useState(false);
  const backup = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${getApiBase()}/api/data-protection/backup`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || "No se pudo generar la copia.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = `pazionart-respaldo-${getTodayBogota()}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const open = data?.requests.filter((r) => r.status === "abierta") || [];
  const closed = data?.requests.filter((r) => r.status !== "abierta") || [];
  return (
    <section className={`rounded-2xl border p-5 space-y-4 ${surface}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-base font-semibold"><ShieldCheck className="w-4 h-4 text-[#8D996E]" /> Datos personales (Ley 1581 de 2012)</p>
          <p className={`text-xs max-w-2xl ${muted}`}>
            Consultas y reclamos de clientes, huéspedes o empleados sobre sus datos. La ley da 10 días hábiles para responder una consulta y 15 para un reclamo, con una sola prórroga avisando el motivo. Las autorizaciones del check-in quedan guardadas con fecha y hora.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setAdding(true)} className={`${btn} bg-[#A45D41] text-[#F5F2ED]`}><Plus className="w-3.5 h-3.5" /> Registrar solicitud</button>
          <button type="button" onClick={() => setShowConsents((v) => !v)} className={`${btn} border border-[#8D996E]/30`}>Autorizaciones</button>
          {isOwner && (
            <button type="button" onClick={() => setShowBackups((v) => !v)} title="Copias automáticas de cada noche y descarga para guardarla fuera de la nube" className={`${btn} border border-[#8D996E]/30`}>
              <DatabaseBackup className="w-3.5 h-3.5" /> Copias de seguridad
            </button>
          )}
        </div>
      </div>
      {isOwner && showBackups && <BackupsPanel muted={muted} busy={busy} onDownloadNow={() => void backup()} />}
      {error && <p className="text-xs text-red-400">{error}</p>}
      {!data && !error && <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />}
      {data && (
        <>
          {open.length === 0 && <p className={`text-xs ${muted}`}>No hay solicitudes abiertas.</p>}
          {[...open, ...closed.slice(0, 10)].map((r) => (
            <div key={r.id} className={`rounded-xl border p-3 text-xs space-y-1 ${isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15"} ${r.status !== "abierta" ? "opacity-70" : ""}`}>
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-sm">{r.holderName}</b>
                <span className="px-1.5 py-0.5 rounded bg-[#8D996E]/15 text-[#8D996E] text-[10.5px] font-semibold">{r.kindLabel}</span>
                {r.status === "abierta" ? (
                  <span className={`text-[10.5px] font-semibold ${r.overdue ? "text-red-400" : "text-amber-500"}`}>{r.overdue ? "Vencida" : "Responder"} antes del {fmt(r.dueOn)}{r.extended ? " (prorrogada)" : ""}</span>
                ) : (
                  <span className="text-[10.5px] text-emerald-500">Respondida el {fmt(r.respondedOn || r.dueOn)} por {r.respondedByName}</span>
                )}
                <span className={`ml-auto ${muted}`}>Recibida el {fmt(r.receivedOn)}{r.channel ? ` · ${r.channel}` : ""}</span>
              </div>
              <p><Bold text={r.description} /></p>
              {r.extensionReason && <p className={muted}>Prórroga: {r.extensionReason}</p>}
              {r.response && <p className={muted}>Respuesta: {r.response}</p>}
              {r.status === "abierta" && (
                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={() => void act(r, "respond")} className="px-2 py-1 rounded-lg border border-[#8D996E]/30 cursor-pointer">Marcar respondida</button>
                  {!r.extended && <button type="button" onClick={() => void act(r, "extend")} className={`px-2 py-1 rounded-lg cursor-pointer ${muted}`}>Prorrogar</button>}
                </div>
              )}
            </div>
          ))}
          {showConsents && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold">Autorizaciones de tratamiento de datos en el check-in · {data.consents.checkins} en {data.consents.year}</p>
              <ul className={`text-xs divide-y ${isLight ? "divide-[#1A2219]/10" : "divide-[#8D996E]/15"}`}>
                {data.consents.recent.map((c) => (
                  <li key={c.reservationId} className="py-1.5 flex flex-wrap gap-x-3">
                    <span className="font-medium">{c.holder || "Huésped"}</span>
                    <span className={muted}>{c.space} · entrada {c.checkIn ? fmt(c.checkIn) : "—"} · {c.people} persona{c.people === 1 ? "" : "s"}</span>
                    <span className={`ml-auto ${muted}`}>Autorizó el {new Date(c.consentAt).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" })}</span>
                  </li>
                ))}
              </ul>
              <p className={`text-[11px] ${muted}`}>En la web, la aceptación de la Política de Tratamiento de Datos y de cookies se guarda en el navegador de cada visitante.</p>
            </div>
          )}
        </>
      )}
      {adding && data && <RequestForm kinds={data.kinds} field={field} isLight={isLight} muted={muted} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); setTick((t) => t + 1); }} />}
    </section>
  );
}

function L({ t, muted, children }: { t: string; muted: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={`block text-[11px] mb-1 ${muted}`}>{t}</span>
      {children}
    </label>
  );
}

function RequestForm({ kinds, field, isLight, muted, onClose, onSaved }: { kinds: Record<string, string>; field: string; isLight: boolean; muted: string; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ kind: "consulta", holderName: "", holderDoc: "", contact: "", channel: "Correo", description: "", receivedOn: getTodayBogota() });
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setError(null);
    try {
      await intranetFetch("/api/data-protection/requests", { method: "POST", body: JSON.stringify(f) });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Registrar solicitud de datos personales">
      <div className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-3 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <p className="text-base font-semibold">Solicitud de un titular</p>
        <div className="grid grid-cols-2 gap-3">
          <L muted={muted} t="Tipo">
            <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={field}>
              {Object.entries(kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </L>
          <L muted={muted} t="Recibida el">
            <input type="date" value={f.receivedOn} max={getTodayBogota()} onChange={(e) => setF({ ...f, receivedOn: e.target.value })} className={field} />
          </L>
          <L muted={muted} t="Nombre del titular">
            <input value={f.holderName} onChange={(e) => setF({ ...f, holderName: e.target.value })} className={field} />
          </L>
          <L muted={muted} t="Documento">
            <input value={f.holderDoc} onChange={(e) => setF({ ...f, holderDoc: e.target.value })} className={field} />
          </L>
          <L muted={muted} t="Contacto para responder">
            <input value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} placeholder="Correo o teléfono" className={field} />
          </L>
          <L muted={muted} t="Llegó por">
            <select value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })} className={field}>
              {["Correo", "WhatsApp", "Presencial", "Página web", "Carta"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </L>
        </div>
        <L muted={muted} t="Qué pide">
          <textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className={field} />
        </L>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg text-xs border border-[#8D996E]/30 cursor-pointer">Cancelar</button>
          <button type="button" onClick={() => void save()} className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#A45D41] text-[#F5F2ED] cursor-pointer">Guardar</button>
        </div>
      </div>
    </div>
  );
}

interface BackupItem {
  name: string;
  size: number;
  uploaded: string;
  kind: "diaria" | "mensual";
}
async function downloadBackup(path: string, fileName: string) {
  const res = await fetch(`${getApiBase()}${path}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || "No se pudo descargar la copia.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await res.blob());
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function BackupsPanel({ muted, busy, onDownloadNow }: { muted: string; busy: boolean; onDownloadNow: () => void }) {
  const [tick, setTick] = useState(0);
  const [data, setData] = useState<{ items: BackupItem[]; lastDownload: string | null; keepDaily: number; keepMonthly: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    let active = true;
    intranetFetch<{ items: BackupItem[]; lastDownload: string | null; keepDaily: number; keepMonthly: number }>("/api/data-protection/backups")
      .then((d) => active && setData(d))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tick]);
  const runNow = async () => {
    setRunning(true);
    try {
      await intranetFetch("/api/data-protection/backups/run", { method: "POST", body: "{}" });
      setTick((t) => t + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
    }
  };
  const mb = (n: number) => (n / 1048576).toLocaleString("es-CO", { maximumFractionDigits: 1 }) + " MB";
  const [now] = useState(() => Date.now());
  const stale = !data?.lastDownload || now - Date.parse(data.lastDownload) > 7 * 864e5;
  return (
    <div className="rounded-xl border border-[#8D996E]/20 p-4 space-y-3 text-xs">
      <p className={muted}>
        Cada noche a las 2 a. m. se guarda una copia completa de la base de datos (se conservan las últimas {data?.keepDaily ?? 14} diarias y {data?.keepMonthly ?? 24} mensuales). Esas copias quedan en la misma nube: baja una por semana y guárdala en un disco externo o en otra nube. Los lunes te llega un recordatorio si no lo has hecho.
      </p>
      <p className={stale ? "text-amber-500" : "text-emerald-500"}>
        {data?.lastDownload ? `Última descarga: ${new Date(data.lastDownload).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" })}` : "Aún no has descargado ninguna copia."}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={onDownloadNow} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-[#A45D41] text-[#F5F2ED] cursor-pointer disabled:opacity-50">
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <DatabaseBackup className="w-3.5 h-3.5" />} Descargar copia de este momento
        </button>
        <button type="button" disabled={running} onClick={() => void runNow()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold border border-[#8D996E]/30 cursor-pointer disabled:opacity-50">
          {running && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar copia ahora
        </button>
      </div>
      {error && <p className="text-red-400">{error}</p>}
      {data && data.items.length === 0 && <p className={muted}>Todavía no hay copias automáticas: la primera se hace esta noche.</p>}
      {data && data.items.length > 0 && (
        <div className="divide-y divide-[#8D996E]/10">
          {data.items.map((b) => (
            <div key={b.name} className="flex items-center gap-2 py-1.5">
              <span className="flex-1">{b.kind === "mensual" ? "Mensual" : "Diaria"} · {b.name.replace(/^(diaria|mensual)\//, "").replace(".zip", "")}</span>
              <span className={muted}>{mb(b.size)}</span>
              <button type="button" onClick={() => void downloadBackup(`/api/data-protection/backups/${encodeURIComponent(b.name)}`, `pazionart-respaldo-${b.name.replace("/", "-")}`).then(() => setTick((t) => t + 1)).catch((e: Error) => setError(e.message))} className="underline cursor-pointer">Descargar</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
