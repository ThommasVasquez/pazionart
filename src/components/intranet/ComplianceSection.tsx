"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import { Archive, CalendarCheck, FileText, Loader2, Plus, RefreshCw, Upload, X } from "lucide-react";
import { getApiBase, getStoredToken, intranetFetch, type TeamMember } from "@/lib/intranet";
import Attachments from "./Attachments";
import DataProtectionPanel from "./DataProtectionPanel";

type State = "vencido" | "por_vencer" | "vigente" | "sin_fecha";

interface Item {
  id: string;
  title: string;
  category: string;
  authority: string;
  dueDate: string | null;
  daysLeft: number | null;
  state: State;
  recurMonths: number;
  remindDays: number;
  responsibleId: string | null;
  responsibleName: string;
  notes: string;
  hasFile: boolean;
  fileName: string;
  archived: boolean;
  renewals: number;
}

interface Suggestion {
  key: string;
  title: string;
  category: string;
  authority: string;
  recurMonths: number;
  dueDate: string | null;
  hint: string;
}

interface Data {
  today: string;
  items: Item[];
  suggestions: Suggestion[];
  categories: Record<string, string>;
}

interface Renewal {
  id: string;
  previousDue: string | null;
  newDue: string | null;
  note: string;
  hasFile: boolean;
  fileName: string;
  userName: string;
  createdAt: string;
}

const STATE_STYLE: Record<State, { label: string; cls: string }> = {
  vencido: { label: "Vencido", cls: "bg-red-500/15 text-red-400 border-red-500/30" },
  por_vencer: { label: "Por vencer", cls: "bg-amber-500/15 text-amber-500 border-amber-500/30" },
  vigente: { label: "Al día", cls: "bg-emerald-500/12 text-emerald-500 border-emerald-500/25" },
  sin_fecha: { label: "Falta la fecha", cls: "bg-[#8D996E]/15 text-[#8D996E] border-[#8D996E]/30" },
};

const RECUR_OPTIONS = [
  { v: 0, l: "No se repite" },
  { v: 1, l: "Cada mes" },
  { v: 3, l: "Cada 3 meses" },
  { v: 6, l: "Cada 6 meses" },
  { v: 12, l: "Cada año" },
  { v: 24, l: "Cada 2 años" },
];

const fmtDate = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function whenLabel(it: Item) {
  if (it.daysLeft === null) return "Sin fecha de vencimiento";
  if (it.daysLeft < 0) return `Venció hace ${-it.daysLeft} ${it.daysLeft === -1 ? "día" : "días"}`;
  if (it.daysLeft === 0) return "Vence hoy";
  return `Vence en ${it.daysLeft} ${it.daysLeft === 1 ? "día" : "días"}`;
}

async function openFile(path: string) {
  const win = window.open("", "_blank");
  const res = await fetch(`${getApiBase()}${path}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) {
    win?.close();
    window.alert("No se pudo abrir el documento.");
    return;
  }
  const url = URL.createObjectURL(await res.blob());
  if (win) win.location.href = url;
  else window.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function uploadFile(id: string, file: File) {
  if (file.size > 8 * 1024 * 1024) throw new Error("El archivo debe pesar menos de 8 MB.");
  const res = await fetch(`${getApiBase()}/api/compliance/${id}/file?name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getStoredToken() || ""}` },
    body: file,
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo subir el documento.");
}

function Modal({ title, isLight, onClose, children }: { title: string; isLight: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-lg font-semibold font-sans">{title}</p>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ItemForm({ item, data, team, isLight, onClose, onSaved }: { item: Item | null; data: Data; team: TeamMember[]; isLight: boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    title: item?.title || "",
    category: item?.category || "empresa",
    authority: item?.authority || "",
    dueDate: item?.dueDate || "",
    recurMonths: item?.recurMonths ?? 12,
    remindDays: item?.remindDays ?? 30,
    responsibleId: item?.responsibleId || "",
    notes: item?.notes || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20 [color-scheme:dark]"}`;
  const label = (t: string) => <span className={`block text-[11px] mb-1 ${muted}`}>{t}</span>;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = JSON.stringify({ ...f, dueDate: f.dueDate || null, responsibleId: f.responsibleId || null });
      if (item) await intranetFetch(`/api/compliance/${item.id}`, { method: "PATCH", body });
      else await intranetFetch("/api/compliance", { method: "POST", body });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal title={item ? "Editar trámite" : "Nuevo trámite"} isLight={isLight} onClose={onClose}>
      <label className="block">
        {label("Trámite, permiso o certificado")}
        <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={field} placeholder="Ej.: Concepto sanitario" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          {label("Categoría")}
          <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} className={field}>
            {Object.entries(data.categories).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {label("Entidad")}
          <input value={f.authority} onChange={(e) => setF({ ...f, authority: e.target.value })} className={field} placeholder="Ej.: Secretaría de Salud" />
        </label>
        <label className="block">
          {label("Vence el")}
          <input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} className={field} />
        </label>
        <label className="block">
          {label("Se renueva")}
          <select value={f.recurMonths} onChange={(e) => setF({ ...f, recurMonths: Number(e.target.value) })} className={field}>
            {RECUR_OPTIONS.map((o) => (
              <option key={o.v} value={o.v}>
                {o.l}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {label("Avisar con (días)")}
          <input inputMode="numeric" value={f.remindDays} onChange={(e) => setF({ ...f, remindDays: Number(e.target.value.replace(/\D/g, "")) || 0 })} className={field} />
        </label>
        <label className="block">
          {label("Responsable")}
          <select value={f.responsibleId} onChange={(e) => setF({ ...f, responsibleId: e.target.value })} className={field}>
            <option value="">Sin asignar</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        {label("Notas (requisitos, número de radicado, contacto…)")}
        <textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} rows={3} className={field} />
      </label>
      {item && <Attachments kind="compliance" entityId={item.id} isLight={isLight} title="Documentos del trámite" hint="Licencias, certificados, pólizas, radicados y requisitos. Quedan todas las versiones." />}
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${muted}`}>
          Cancelar
        </button>
        <button type="button" disabled={busy} onClick={() => void save()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50">
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
        </button>
      </div>
    </Modal>
  );
}

function RenewForm({ item, data, isLight, onClose, onSaved }: { item: Item; data: Data; isLight: boolean; onClose: () => void; onSaved: () => void }) {
  const suggested = (() => {
    if (!item.recurMonths) return "";
    const base = item.dueDate && item.dueDate > data.today ? item.dueDate : data.today;
    const [y, m, d] = base.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1 + item.recurMonths, 1));
    const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    return first.toISOString().slice(0, 8) + String(Math.min(d, last)).padStart(2, "0");
  })();
  const [due, setDue] = useState(suggested);
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [history, setHistory] = useState<Renewal[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20 [color-scheme:dark]"}`;

  useEffect(() => {
    intranetFetch<{ renewals: Renewal[] }>(`/api/compliance/${item.id}/renewals`)
      .then((d) => setHistory(d.renewals))
      .catch(() => setHistory([]));
  }, [item.id]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(`/api/compliance/${item.id}/renew`, { method: "POST", body: JSON.stringify({ dueDate: due || null, note }) });
      if (file) await uploadFile(item.id, file);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal title={`Renovar: ${item.title}`} isLight={isLight} onClose={onClose}>
      <p className={`text-xs ${muted}`}>
        Registra que ya se renovó. El documento actual queda guardado en el historial y los avisos se reinician para la nueva fecha.
      </p>
      <label className="block">
        <span className={`block text-[11px] mb-1 ${muted}`}>Nueva fecha de vencimiento</span>
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={field} />
      </label>
      <label className="block">
        <span className={`block text-[11px] mb-1 ${muted}`}>Nota (número del certificado, valor pagado…)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} className={field} />
      </label>
      <label className="block">
        <span className={`block text-[11px] mb-1 ${muted}`}>Documento nuevo (PDF o foto, opcional)</span>
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs" />
      </label>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${muted}`}>
          Cancelar
        </button>
        <button type="button" disabled={busy} onClick={() => void save()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50">
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Marcar renovado
        </button>
      </div>
      {history && history.length > 0 && (
        <div className="pt-2 border-t border-[#8D996E]/15 space-y-2">
          <p className="text-xs font-semibold">Historial</p>
          {history.map((h) => (
            <div key={h.id} className={`text-xs ${muted}`}>
              {new Date(h.createdAt).toLocaleDateString("es-CO")} · {h.userName}: {h.previousDue ? fmtDate(h.previousDue) : "sin fecha"} → {h.newDue ? fmtDate(h.newDue) : "—"}
              {h.note && ` · ${h.note}`}
              {h.hasFile && (
                <button type="button" onClick={() => void openFile(`/api/compliance/renewals/${h.id}/file`)} className="ml-1 underline text-[#A45D41] cursor-pointer">
                  documento anterior
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function Suggestions({ data, isLight, onClose, onSaved }: { data: Data; isLight: boolean; onClose: () => void; onSaved: () => void }) {
  const [pick, setPick] = useState<string[]>(data.suggestions.map((s) => s.key));
  const [busy, setBusy] = useState(false);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const save = async () => {
    setBusy(true);
    try {
      await intranetFetch("/api/compliance", { method: "POST", body: JSON.stringify({ suggested: pick }) });
      onSaved();
    } catch (e) {
      window.alert((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Modal title="Trámites sugeridos" isLight={isLight} onClose={onClose}>
      <p className={`text-xs ${muted}`}>
        Lo habitual para un hospedaje con restaurante en Colombia. Marca los que aplican; después pon la fecha de vencimiento de cada uno (la tienen tus documentos
        actuales). Confirma la lista con tu contador.
      </p>
      <div className="space-y-2">
        {data.suggestions.map((s) => (
          <label key={s.key} className="flex items-start gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={pick.includes(s.key)}
              onChange={(e) => setPick(e.target.checked ? [...pick, s.key] : pick.filter((k) => k !== s.key))}
              className="mt-1 accent-[#A45D41]"
            />
            <span>
              <span className="block font-semibold">{s.title}</span>
              <span className={`block text-[11px] ${muted}`}>
                {s.authority}
                {s.dueDate ? ` · vence ${fmtDate(s.dueDate)}` : ""}
                {s.hint ? ` · ${s.hint}` : ""}
              </span>
            </span>
          </label>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${muted}`}>
          Cancelar
        </button>
        <button type="button" disabled={busy || !pick.length} onClick={() => void save()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50">
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Agregar {pick.length}
        </button>
      </div>
    </Modal>
  );
}

export default function ComplianceSection({ team, isLight, isOwner = false }: { team: TeamMember[]; isLight: boolean; isOwner?: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [archived, setArchived] = useState(false);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [renewing, setRenewing] = useState<Item | null>(null);
  const [suggest, setSuggest] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";

  useEffect(() => {
    let active = true;
    intranetFetch<Data>(`/api/compliance${archived ? "?archived=1" : ""}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [archived, tick]);

  const refresh = () => {
    setEditing(null);
    setRenewing(null);
    setSuggest(false);
    setTick((t) => t + 1);
  };

  const archive = async (it: Item) => {
    if (!it.archived && !window.confirm(`¿Archivar "${it.title}"? Deja de avisar.`)) return;
    await intranetFetch(`/api/compliance/${it.id}`, { method: "PATCH", body: JSON.stringify({ archived: !it.archived }) }).catch((e: Error) => window.alert(e.message));
    refresh();
  };

  const upload = async (it: Item, file: File | undefined) => {
    if (!file) return;
    setUploading(it.id);
    try {
      await uploadFile(it.id, file);
      refresh();
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setUploading(null);
    }
  };

  const count = (s: State) => data?.items.filter((i) => i.state === s).length || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl">Vencimientos legales</h1>
        <p className={`text-sm mt-1 ${muted}`}>Permisos, certificados, pólizas y renovaciones. Avisa al responsable y a Dirección 30, 15, 7 y 1 día antes.</p>
      </div>

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}

      {!data ? (
        !error && <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <>
          {!archived && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(["vencido", "por_vencer", "sin_fecha", "vigente"] as State[]).map((s) => (
                <div key={s} className={`rounded-2xl border p-4 ${surface}`}>
                  <p className={`text-[11px] uppercase tracking-wider ${muted}`}>{STATE_STYLE[s].label}</p>
                  <p className={`text-2xl font-semibold mt-1 tabular-nums ${count(s) && s === "vencido" ? "text-red-400" : count(s) && s === "por_vencer" ? "text-amber-500" : ""}`}>{count(s)}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setArchived(!archived)} className={`text-xs font-semibold underline cursor-pointer ${muted}`}>
              {archived ? "← Volver a los activos" : "Ver archivados"}
            </button>
            {!archived && (
              <span className="ml-auto flex gap-2">
                {data.suggestions.length > 0 && (
                  <button type="button" onClick={() => setSuggest(true)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer">
                    <CalendarCheck className="w-3.5 h-3.5" /> Agregar sugeridos ({data.suggestions.length})
                  </button>
                )}
                <button type="button" onClick={() => setEditing("new")} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> Nuevo trámite
                </button>
              </span>
            )}
          </div>

          {data.items.length === 0 ? (
            <div className={`rounded-2xl border p-8 text-center text-sm ${surface} ${muted}`}>
              {archived ? "No hay trámites archivados." : "Aún no hay trámites. Empieza con los sugeridos y pon la fecha de vencimiento de cada uno."}
            </div>
          ) : (
            <div className="space-y-3">
              {data.items.map((it) => (
                <div key={it.id} className={`rounded-2xl border p-4 flex flex-wrap items-start gap-3 ${surface}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold"><Bold text={it.title} /></p>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATE_STYLE[it.state].cls}`}>{STATE_STYLE[it.state].label}</span>
                    </div>
                    <p className={`text-xs mt-1 ${muted}`}>
                      {data.categories[it.category] || it.category}
                      {it.authority && ` · ${it.authority}`}
                      {it.responsibleName ? ` · a cargo de ${it.responsibleName}` : " · sin responsable"}
                    </p>
                    <p className={`text-sm mt-1 ${it.state === "vencido" ? "text-red-400 font-semibold" : it.state === "por_vencer" ? "text-amber-500 font-semibold" : ""}`}>
                      {whenLabel(it)}
                      {it.dueDate && <span className={`font-normal ${muted}`}> · {fmtDate(it.dueDate)}</span>}
                    </p>
                    {it.notes && <p className={`text-xs mt-1 whitespace-pre-line ${muted}`}><Bold text={it.notes} /></p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {it.hasFile ? (
                      <button type="button" onClick={() => void openFile(`/api/compliance/${it.id}/file`)} title={it.fileName} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#8D996E]/25 text-xs cursor-pointer">
                        <FileText className="w-3.5 h-3.5" /> Documento
                      </button>
                    ) : (
                      !it.archived && (
                        <label className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-[#8D996E]/30 text-xs cursor-pointer ${muted}`}>
                          {uploading === it.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Subir documento
                          <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void upload(it, e.target.files?.[0])} />
                        </label>
                      )
                    )}
                    {!it.archived && (
                      <button type="button" onClick={() => setRenewing(it)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#A45D41]/15 text-[#A45D41] text-xs font-semibold cursor-pointer">
                        <RefreshCw className="w-3.5 h-3.5" /> Renovado
                      </button>
                    )}
                    <button type="button" onClick={() => setEditing(it)} className={`px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${muted}`}>
                      Editar
                    </button>
                    <button type="button" onClick={() => void archive(it)} title={it.archived ? "Reactivar" : "Archivar"} className={`p-1.5 rounded-lg cursor-pointer ${muted}`} aria-label={it.archived ? "Reactivar" : "Archivar"}>
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <DataProtectionPanel isLight={isLight} isOwner={isOwner} />

      {editing && data && <ItemForm item={editing === "new" ? null : editing} data={data} team={team} isLight={isLight} onClose={() => setEditing(null)} onSaved={refresh} />}
      {renewing && data && <RenewForm item={renewing} data={data} isLight={isLight} onClose={() => setRenewing(null)} onSaved={refresh} />}
      {suggest && data && <Suggestions data={data} isLight={isLight} onClose={() => setSuggest(false)} onSaved={refresh} />}
    </div>
  );
}
