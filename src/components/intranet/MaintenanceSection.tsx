"use client";

import Bold from "./Bold";
import ImageViewer, { saveImage, type SendDrawing } from "./ImageViewer";
import { useEffect, useState } from "react";
import { Camera, Loader2, Plus, Receipt, X } from "lucide-react";
import { formatCop, getApiBase, getStoredToken, intranetFetch, type TeamMember } from "@/lib/intranet";
import Attachments from "./Attachments";

type Priority = "baja" | "media" | "alta" | "urgente";
type Status = "abierto" | "en_proceso" | "esperando" | "resuelto" | "descartado";

interface Ticket {
  id: string;
  location: string;
  title: string;
  description: string;
  priority: Priority;
  status: Status;
  blocksRental: boolean;
  assigneeId: string | null;
  assigneeName: string;
  reportedBy: string;
  reporterName: string;
  source: string;
  dueDate: string | null;
  vendor: string;
  costCop: number;
  payableId: string | null;
  resolution: string;
  resolvedByName: string;
  resolvedAt: string | null;
  photos: number;
  createdAt: string;
}

interface Data {
  today: string;
  tickets: Ticket[];
  locations: Record<string, string>;
  canManage: boolean;
  canExpense: boolean;
  myId: string;
  monthSpent: number;
  monthResolved: number;
}

const PRIORITY: Record<Priority, { label: string; cls: string }> = {
  urgente: { label: "Urgente", cls: "bg-red-500/15 text-red-400 border-red-500/30" },
  alta: { label: "Alta", cls: "bg-amber-500/15 text-amber-500 border-amber-500/30" },
  media: { label: "Media", cls: "bg-[#8D996E]/15 text-[#8D996E] border-[#8D996E]/30" },
  baja: { label: "Baja", cls: "bg-[#8D996E]/8 text-[#8D996E] border-[#8D996E]/20" },
};

const STATUS_LABELS: Record<Status, string> = {
  abierto: "Abierto",
  en_proceso: "En proceso",
  esperando: "Esperando repuesto o técnico",
  resuelto: "Resuelto",
  descartado: "Descartado",
};

const CHALETS = ["susurros", "aroma", "bruma"];

async function compress(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo leer la foto."))), "image/jpeg", 0.82));
  } catch {
    return file;
  }
}

async function uploadPhoto(id: string, file: File) {
  const res = await fetch(`${getApiBase()}/api/maintenance/${id}/photos`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getStoredToken() || ""}` },
    body: await compress(file),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo subir la foto.");
}

function Photo({ id, index, onDraw }: { id: string; index: number; onDraw?: SendDrawing }) {
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    fetch(`${getApiBase()}/api/maintenance/${id}/photos/${index}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (b) {
          url = URL.createObjectURL(b);
          setSrc(url);
        }
      })
      .catch(() => {});
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, index]);
  return src ? (
    <>
      <button type="button" onClick={() => setOpen(true)} className="cursor-zoom-in" aria-label={`Ver foto ${index + 1}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`Foto ${index + 1}`} className="w-20 h-20 object-cover rounded-lg" />
      </button>
      {open && <ImageViewer src={src} title={`Foto ${index + 1}`} onClose={() => setOpen(false)} onDraw={onDraw} onDownload={() => saveImage(src, `foto-${index + 1}.jpg`)} />}
    </>
  ) : (
    <div className="w-20 h-20 rounded-lg bg-[#8D996E]/10 animate-pulse" />
  );
}

function Shell({ title, isLight, onClose, children }: { title: string; isLight: boolean; onClose: () => void; children: React.ReactNode }) {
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

function NewTicket({ data, isLight, onClose, onSaved }: { data: Data; isLight: boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ location: "susurros", title: "", description: "", priority: "media" as Priority, blocksRental: false });
  const [photos, setPhotos] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20 [color-scheme:dark]"}`;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await intranetFetch<{ id: string }>("/api/maintenance", { method: "POST", body: JSON.stringify(f) });
      for (const p of photos.slice(0, 6)) await uploadPhoto(r.id, p);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Shell title="Reportar un arreglo" isLight={isLight} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={`block text-[11px] mb-1 ${muted}`}>Dónde</span>
          <select value={f.location} onChange={(e) => setF({ ...f, location: e.target.value, blocksRental: CHALETS.includes(e.target.value) && f.blocksRental })} className={field}>
            {Object.entries(data.locations).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={`block text-[11px] mb-1 ${muted}`}>Prioridad</span>
          <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Priority })} className={field}>
            {(Object.keys(PRIORITY) as Priority[]).map((p) => (
              <option key={p} value={p}>
                {PRIORITY[p].label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        <span className={`block text-[11px] mb-1 ${muted}`}>Qué hay que arreglar</span>
        <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={field} placeholder="Ej.: La ducha no calienta" />
      </label>
      <label className="block">
        <span className={`block text-[11px] mb-1 ${muted}`}>Detalles</span>
        <textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={3} className={field} />
      </label>
      {CHALETS.includes(f.location) && (
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={f.blocksRental} onChange={(e) => setF({ ...f, blocksRental: e.target.checked })} className="accent-[#A45D41]" />
          El chalet no se puede ocupar hasta arreglarlo
        </label>
      )}
      <label className="block">
        <span className={`block text-[11px] mb-1 ${muted}`}>Fotos (hasta 6)</span>
        <input type="file" accept="image/*" multiple onChange={(e) => setPhotos(Array.from(e.target.files || []))} className="text-xs" />
      </label>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${muted}`}>
          Cancelar
        </button>
        <button type="button" disabled={busy} onClick={() => void save()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50">
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Reportar
        </button>
      </div>
    </Shell>
  );
}

function Detail({ t, data, team, isLight, onClose, onSaved }: { t: Ticket; data: Data; team: TeamMember[]; isLight: boolean; onClose: () => void; onSaved: () => void }) {
  const mine = t.assigneeId === data.myId;
  const canWork = data.canManage || mine;
  const closed = t.status === "resuelto" || t.status === "descartado";
  const [f, setF] = useState({
    assigneeId: t.assigneeId || "",
    priority: t.priority,
    dueDate: t.dueDate || "",
    blocksRental: t.blocksRental,
    vendor: t.vendor,
    cost: t.costCop ? String(t.costCop) : "",
    resolution: t.resolution,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expense, setExpense] = useState<{ mode: "pagado" | "por_pagar"; method: string; dueDate: string } | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none disabled:opacity-60 ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20 [color-scheme:dark]"}`;
  const label = (x: string) => <span className={`block text-[11px] mb-1 ${muted}`}>{x}</span>;

  const patch = async (extra: Record<string, unknown> = {}) => {
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = { ...extra };
      if (data.canManage) Object.assign(body, { assigneeId: f.assigneeId || null, priority: f.priority, dueDate: f.dueDate || null, blocksRental: f.blocksRental });
      if (canWork) {
        Object.assign(body, { vendor: f.vendor, resolution: f.resolution });
        if (!t.payableId) body.costCop = Number(f.cost.replace(/\D/g, "")) || 0;
      }
      await intranetFetch(`/api/maintenance/${t.id}`, { method: "PATCH", body: JSON.stringify(body) });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const p of Array.from(files).slice(0, 6 - t.photos)) await uploadPhoto(t.id, p);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  /** La foto rayada se agrega como otra foto del arreglo. */
  const drawOn: SendDrawing = async (blob) => {
    await uploadPhoto(t.id, new File([blob], "dibujo.jpg", { type: "image/jpeg" }));
    onSaved();
  };

  const registerExpense = async () => {
    if (!expense) return;
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(`/api/maintenance/${t.id}/expense`, { method: "POST", body: JSON.stringify(expense) });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Shell title={t.title} isLight={isLight} onClose={onClose}>
      <p className={`text-xs ${muted}`}>
        {data.locations[t.location] || t.location} · reportado por {t.reporterName || "—"} el {new Date(t.createdAt).toLocaleDateString("es-CO")}
        {t.source === "alistamiento" && " · desde el alistamiento"}
      </p>
      {t.description && <p className="text-sm whitespace-pre-line"><Bold text={t.description} /></p>}
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: t.photos }, (_, i) => (
          <Photo key={i} id={t.id} index={i} onDraw={!closed && t.photos < 6 ? drawOn : undefined} />
        ))}
        {!closed && t.photos < 6 && (
          <label className={`w-20 h-20 rounded-lg border border-dashed border-[#8D996E]/30 flex flex-col items-center justify-center text-[10px] cursor-pointer ${muted}`}>
            <Camera className="w-4 h-4 mb-1" /> Foto
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => void addPhotos(e.target.files)} />
          </label>
        )}
      </div>
      <Attachments kind="maintenance" entityId={t.id} isLight={isLight} title="Cotizaciones, facturas y documentos" hint="Cotización del técnico, factura del arreglo, garantía, manual del equipo…" />

      {data.canManage && (
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            {label("Encargado")}
            <select value={f.assigneeId} onChange={(e) => setF({ ...f, assigneeId: e.target.value })} className={field}>
              <option value="">Sin asignar</option>
              {team.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            {label("Prioridad")}
            <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Priority })} className={field}>
              {(Object.keys(PRIORITY) as Priority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY[p].label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            {label("Arreglar a más tardar")}
            <input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} className={field} />
          </label>
          {CHALETS.includes(t.location) && (
            <label className="flex items-end gap-2 text-xs pb-2 cursor-pointer">
              <input type="checkbox" checked={f.blocksRental} onChange={(e) => setF({ ...f, blocksRental: e.target.checked })} className="accent-[#A45D41]" />
              No se puede ocupar
            </label>
          )}
        </div>
      )}
      {!data.canManage && (
        <p className="text-xs">
          Encargado: <strong>{t.assigneeName || "sin asignar"}</strong>
          {t.dueDate && ` · para el ${new Date(t.dueDate + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "long", timeZone: "UTC" })}`}
        </p>
      )}

      {canWork && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              {label("Quién lo arregla (técnico o proveedor)")}
              <input value={f.vendor} onChange={(e) => setF({ ...f, vendor: e.target.value })} className={field} />
            </label>
            <label className="block">
              {label("Costo (COP)")}
              <input inputMode="numeric" disabled={Boolean(t.payableId)} value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value.replace(/\D/g, "") })} className={field} />
            </label>
          </div>
          <label className="block">
            {label("Qué se hizo")}
            <textarea value={f.resolution} onChange={(e) => setF({ ...f, resolution: e.target.value })} rows={2} className={field} />
          </label>
        </>
      )}
      {!canWork && t.resolution && <p className="text-sm"><strong>Qué se hizo:</strong> {t.resolution}</p>}

      {t.payableId ? (
        <p className="text-xs text-emerald-500">Gasto registrado en Cuentas por pagar ({formatCop(t.costCop)}).</p>
      ) : (
        data.canExpense &&
        t.costCop > 0 &&
        (expense ? (
          <div className="rounded-xl border border-[#8D996E]/25 p-3 space-y-2 text-xs">
            <div className="flex gap-3">
              {(["pagado", "por_pagar"] as const).map((m) => (
                <label key={m} className="flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" checked={expense.mode === m} onChange={() => setExpense({ ...expense, mode: m })} className="accent-[#A45D41]" />
                  {m === "pagado" ? "Ya se pagó" : "Queda por pagar"}
                </label>
              ))}
            </div>
            {expense.mode === "pagado" ? (
              <select value={expense.method} onChange={(e) => setExpense({ ...expense, method: e.target.value })} className={field}>
                {[["efectivo", "Efectivo"], ["transferencia", "Transferencia"], ["tarjeta", "Tarjeta"], ["pse", "PSE"], ["otro", "Otro"]].map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            ) : (
              <label className="block">
                {label("Vence el")}
                <input type="date" value={expense.dueDate} onChange={(e) => setExpense({ ...expense, dueDate: e.target.value })} className={field} />
              </label>
            )}
            <button type="button" disabled={busy} onClick={() => void registerExpense()} className="px-3 py-1.5 rounded-lg bg-[#A45D41] text-[#F5F2ED] font-semibold cursor-pointer disabled:opacity-50">
              Registrar {formatCop(t.costCop)}
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setExpense({ mode: "pagado", method: "efectivo", dueDate: data.today })} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A45D41] cursor-pointer">
            <Receipt className="w-3.5 h-3.5" /> Registrar el gasto en Cuentas por pagar
          </button>
        ))
      )}

      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {canWork && !closed && (
          <>
            {t.status !== "en_proceso" && (
              <button type="button" disabled={busy} onClick={() => void patch({ status: "en_proceso" })} className="px-3 py-2 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer disabled:opacity-50">
                En proceso
              </button>
            )}
            {t.status !== "esperando" && (
              <button type="button" disabled={busy} onClick={() => void patch({ status: "esperando" })} className="px-3 py-2 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer disabled:opacity-50">
                Esperando
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => void patch({ status: "resuelto" })} className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
              Resuelto
            </button>
          </>
        )}
        {data.canManage && !closed && (
          <button type="button" disabled={busy} onClick={() => window.confirm("¿Descartar este arreglo?") && void patch({ status: "descartado" })} className={`px-3 py-2 text-xs font-semibold cursor-pointer ${muted}`}>
            Descartar
          </button>
        )}
        {data.canManage && closed && (
          <button type="button" disabled={busy} onClick={() => void patch({ status: "abierto" })} className="px-3 py-2 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer disabled:opacity-50">
            Reabrir
          </button>
        )}
        {(data.canManage || canWork) && (
          <button type="button" disabled={busy} onClick={() => void patch()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50">
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
          </button>
        )}
      </div>
    </Shell>
  );
}

export default function MaintenanceSection({ team, isLight }: { team: TeamMember[]; isLight: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [closed, setClosed] = useState(false);
  const [place, setPlace] = useState("todos");
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";

  useEffect(() => {
    let active = true;
    intranetFetch<Data>(`/api/maintenance${closed ? "?scope=cerrados" : ""}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [closed, tick]);

  const refresh = () => {
    setCreating(false);
    setOpenId(null);
    setTick((x) => x + 1);
  };

  const list = (data?.tickets || []).filter((t) => place === "todos" || t.location === place);
  const blocked = (data?.tickets || []).filter((t) => t.blocksRental && t.status !== "resuelto" && t.status !== "descartado");
  const open = data?.tickets.find((t) => t.id === openId) || null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl">Mantenimiento</h1>
        <p className={`text-sm mt-1 ${muted}`}>Daños y arreglos de chalets, restaurante y zonas comunes. Cualquiera del equipo puede reportar; Dirección asigna y hace seguimiento.</p>
      </div>

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}

      {blocked.length > 0 && !closed && (
        <div className="p-4 rounded-2xl border border-red-500/30 bg-red-500/10 text-sm">
          <p className="font-semibold text-red-400">No se pueden ocupar hasta arreglarlos:</p>
          {blocked.map((t) => (
            <p key={t.id} className="text-xs mt-1">
              {data?.locations[t.location]} · <Bold text={t.title} />
            </p>
          ))}
        </div>
      )}

      {!data ? (
        !error && <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select value={place} onChange={(e) => setPlace(e.target.value)} className={`rounded-lg border px-3 py-2 text-xs ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20"}`} aria-label="Filtrar por lugar">
              <option value="todos">Todos los lugares</option>
              {Object.entries(data.locations).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setClosed(!closed)} className={`text-xs font-semibold underline cursor-pointer ${muted}`}>
              {closed ? "← Ver pendientes" : "Ver resueltos"}
            </button>
            {data.canManage && closed && data.monthResolved > 0 && (
              <span className={`text-xs ${muted}`}>
                Este mes: {data.monthResolved} resueltos · {formatCop(data.monthSpent)}
              </span>
            )}
            <button type="button" onClick={() => setCreating(true)} className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Reportar arreglo
            </button>
          </div>

          {list.length === 0 ? (
            <div className={`rounded-2xl border p-8 text-center text-sm ${surface} ${muted}`}>{closed ? "Aún no hay arreglos resueltos." : "No hay arreglos pendientes."}</div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
              {list.map((t) => {
                const late = t.dueDate && t.dueDate < data.today && !["resuelto", "descartado"].includes(t.status);
                return (
                  <button key={t.id} type="button" onClick={() => setOpenId(t.id)} className={`w-full text-left rounded-2xl border p-4 flex flex-wrap items-start gap-3 cursor-pointer hover:border-[#A45D41]/40 ${surface}`}>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold"><Bold text={t.title} /></span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${PRIORITY[t.priority].cls}`}>{PRIORITY[t.priority].label}</span>
                        {t.blocksRental && !closed && <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-red-500/15 text-red-400 border-red-500/30">No ocupar</span>}
                      </div>
                      <p className={`text-xs mt-1 ${muted}`}>
                        {data.locations[t.location]} · {STATUS_LABELS[t.status]} · {t.assigneeName ? `a cargo de ${t.assigneeName}` : "sin asignar"}
                        {t.photos > 0 && ` · ${t.photos} ${t.photos === 1 ? "foto" : "fotos"}`}
                      </p>
                      {late && t.dueDate && <p className="text-xs mt-1 text-red-400 font-semibold">Atrasado: debía estar el {new Date(t.dueDate + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "long", timeZone: "UTC" })}</p>}
                      {closed && t.resolution && <p className={`text-xs mt-1 ${muted}`}>{t.resolution}</p>}
                    </div>
                    {t.costCop > 0 && <span className="text-sm tabular-nums">{formatCop(t.costCop)}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {creating && data && <NewTicket data={data} isLight={isLight} onClose={() => setCreating(false)} onSaved={refresh} />}
      {open && data && <Detail key={open.id} t={open} data={data} team={team} isLight={isLight} onClose={() => setOpenId(null)} onSaved={refresh} />}
    </div>
  );
}
