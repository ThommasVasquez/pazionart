"use client";

import Bold from "./Bold";
import ImageViewer, { saveImage, type SendDrawing } from "./ImageViewer";
import { useEffect, useState } from "react";
import { AlertTriangle, Camera, Check, CheckCircle2, ChevronDown, ChevronUp, Loader2, Plus, Sparkles, X } from "lucide-react";
import { getApiBase, getStoredToken, intranetFetch, type TeamMember } from "@/lib/intranet";

interface Turnover {
  id: string;
  chalet: string;
  checkoutDate: string;
  guestName: string;
  status: "pendiente" | "en_proceso" | "listo";
  checklist: Array<{ key: string; label: string; done: boolean }>;
  assigneeId: string | null;
  assigneeName: string;
  notes: string;
  issues: string;
  photos: number;
  completedByName: string;
  completedAt: string | null;
  nextArrival: { date: string; guestName: string; time: string } | null;
  /** Pedido a mano, sin reserva detrás. */
  manual?: boolean;
  requestedByName?: string;
  requestNote?: string;
}

interface Data {
  today: string;
  turnovers: Turnover[];
  canAssign: boolean;
}

const CHALETS = ["Chalet Susurros", "Chalet Aroma", "Chalet Bruma"];

function fmt(iso: string, today: string) {
  if (iso === today) return "hoy";
  const d = new Date(iso + "T12:00:00Z");
  const t = new Date(today + "T12:00:00Z");
  const diff = Math.round((d.getTime() - t.getTime()) / 86400000);
  if (diff === 1) return "mañana";
  if (diff === -1) return "ayer";
  return d.toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** Reduce la foto del celular a máximo 1600 px en JPEG antes de subirla. */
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

function Photo({ id, index, onDraw }: { id: string; index: number; onDraw?: SendDrawing }) {
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    fetch(`${getApiBase()}/api/turnovers/${id}/photos/${index}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } })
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

function Card({ t, data, team, isLight, onChange }: { t: Turnover; data: Data; team: TeamMember[]; isLight: boolean; onChange: () => void }) {
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
    isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]"
  }`;
  const [open, setOpen] = useState(t.checkoutDate <= data.today && t.status !== "listo");
  const [checks, setChecks] = useState<Record<string, boolean>>(Object.fromEntries(t.checklist.map((c) => [c.key, c.done])));
  const [notes, setNotes] = useState(t.notes);
  const [issues, setIssues] = useState(t.issues);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = Object.values(checks).filter(Boolean).length;
  const total = t.checklist.length;
  const late = t.status !== "listo" && t.checkoutDate < data.today;
  const sameDay = t.nextArrival?.date === t.checkoutDate;

  const patch = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(`/api/turnovers/${t.id}`, { method: "PATCH", body: JSON.stringify(body) });
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const toggle = (key: string) => {
    const next = { ...checks, [key]: !checks[key] };
    setChecks(next);
    void patch({ checklist: { [key]: next[key] } });
  };

  const uploadOne = async (f: File) => {
    const res = await fetch(`${getApiBase()}/api/turnovers/${t.id}/photos`, {
      method: "POST",
      headers: { Authorization: `Bearer ${getStoredToken() || ""}` },
      body: await compress(f),
    });
    const d = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !d.ok) throw new Error(d.error || "No se pudo subir la foto.");
  };
  /** La foto rayada se agrega como otra foto del alistamiento. */
  const drawOn: SendDrawing = async (blob) => {
    await uploadOne(new File([blob], "dibujo.jpg", { type: "image/jpeg" }));
    onChange();
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      for (const f of Array.from(files)) await uploadOne(f);
      onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    if (await patch({ status: "listo", notes, issues, checklist: checks })) onChange();
  };

  const cancel = async () => {
    if (!window.confirm(`¿Cancelar el alistamiento de ${t.chalet}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(`/api/turnovers/${t.id}`, { method: "DELETE" });
      onChange();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className={`rounded-2xl border ${isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]"} ${late ? "!border-red-500/40" : ""}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full text-left p-4 flex items-start justify-between gap-3 cursor-pointer">
        <div className="min-w-0">
          <p className="text-sm font-semibold flex items-center gap-2 flex-wrap">
            {t.chalet}
            {t.status === "listo" ? (
              <span className="text-[11px] text-emerald-500 inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Listo</span>
            ) : late ? (
              <span className="text-[11px] text-red-400 inline-flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Atrasado</span>
            ) : (
              <span className={`text-[11px] ${muted}`}>{done}/{total}</span>
            )}
          </p>
          <p className={`text-xs ${muted}`}>
            {t.manual
              ? `Pedido por ${t.requestedByName || "Dirección"} · para ${fmt(t.checkoutDate, data.today)}`
              : `Sale ${t.guestName || "huésped"} ${fmt(t.checkoutDate, data.today)}`}
            {t.assigneeName ? ` · ${t.assigneeName}` : " · sin asignar"}
          </p>
          {t.manual && t.requestNote && <p className="text-xs">{t.requestNote}</p>}
          <p className={`text-xs ${sameDay && t.status !== "listo" ? "text-amber-500 font-semibold" : muted}`}>
            {t.nextArrival
              ? `Próxima llegada ${fmt(t.nextArrival.date, data.today)}${t.nextArrival.time ? ` a las ${t.nextArrival.time}` : ""} · ${t.nextArrival.guestName}`
              : "Sin próxima llegada"}
          </p>
        </div>
        {open ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4">
          {data.canAssign && t.status !== "listo" && (
            <label className="block">
              <span className={`block text-[11px] mb-1 ${muted}`}>Responsable</span>
              <select
                value={t.assigneeId || ""}
                onChange={(e) => void patch({ assigneeId: e.target.value || null }).then((ok) => ok && onChange())}
                className={field}
              >
                <option value="">Sin asignar</option>
                {team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                    {m.jobTitle ? ` · ${m.jobTitle}` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="space-y-1">
            {t.checklist.map((c) => (
              <button
                key={c.key}
                type="button"
                disabled={t.status === "listo"}
                onClick={() => toggle(c.key)}
                className={`w-full flex items-center gap-3 text-left text-sm px-2 py-2 rounded-lg cursor-pointer disabled:cursor-default ${checks[c.key] ? "" : "hover:bg-[#8D996E]/8"}`}
              >
                <span className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${checks[c.key] ? "bg-[#8D996E] border-[#8D996E] text-[#151D14]" : "border-[#8D996E]/40"}`}>
                  {checks[c.key] && <Check className="w-3.5 h-3.5" />}
                </span>
                <span className={checks[c.key] ? `line-through ${muted}` : ""}>{c.label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {Array.from({ length: t.photos }, (_, i) => (
              <Photo key={i} id={t.id} index={i} onDraw={t.status !== "listo" && t.photos < 6 ? drawOn : undefined} />
            ))}
            {t.status !== "listo" && t.photos < 6 && (
              <label className={`w-20 h-20 rounded-lg border border-dashed border-[#8D996E]/40 flex flex-col items-center justify-center gap-1 text-[10px] cursor-pointer ${muted}`}>
                <Camera className="w-4 h-4" /> Foto
                <input type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => void upload(e.target.files)} />
              </label>
            )}
          </div>

          {t.status === "listo" ? (
            <div className={`text-xs space-y-1 ${muted}`}>
              <p>
                Alistado por {t.completedByName}
                {t.completedAt && ` · ${new Date(t.completedAt).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" })}`}
              </p>
              {t.issues && <p className="text-amber-500">Novedades: {t.issues}</p>}
              {t.notes && <p>Nota: <Bold text={t.notes} /></p>}
            </div>
          ) : (
            <>
              <label className="block">
                <span className={`block text-[11px] mb-1 ${muted}`}>Daños, faltantes u objetos olvidados</span>
                <textarea value={issues} onChange={(e) => setIssues(e.target.value)} rows={2} placeholder="Ej: bombillo del baño quemado" className={field} />
              </label>
              <label className="block">
                <span className={`block text-[11px] mb-1 ${muted}`}>{done < total ? "Nota (obligatoria si queda algo sin marcar)" : "Nota"}</span>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={field} />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => void finish()}
                className="w-full inline-flex justify-center items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Chalet listo
              </button>
            </>
          )}
          {t.manual && data.canAssign && t.status !== "listo" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void cancel()}
              className="inline-flex items-center gap-1 text-xs text-red-400 cursor-pointer disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5" /> Cancelar pedido
            </button>
          )}
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      )}
    </div>
  );
}

/** Pedir un alistamiento en cualquier momento, haya o no reservas. */
function RequestForm({
  initialChalet,
  today,
  team,
  isLight,
  onClose,
  onCreated,
}: {
  initialChalet: string;
  today: string;
  team: TeamMember[];
  isLight: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
    isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED] [color-scheme:dark]"
  }`;
  const [chalet, setChalet] = useState(initialChalet);
  const [date, setDate] = useState(today);
  const [assigneeId, setAssigneeId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = (text: string) => <span className={`block text-[11px] mb-1 ${muted}`}>{text}</span>;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await intranetFetch("/api/turnovers", { method: "POST", body: JSON.stringify({ chalet, date, assigneeId: assigneeId || null, note }) });
      onCreated();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className={`rounded-2xl border p-5 space-y-4 ${isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold">Pedir alistamiento</p>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          {label("Chalet")}
          <select value={chalet} onChange={(e) => setChalet(e.target.value)} className={field}>
            {CHALETS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {label("Para el día")}
          <input type="date" required value={date} min={today} onChange={(e) => setDate(e.target.value)} className={field} />
        </label>
        <label className="block">
          {label("Responsable")}
          <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={field}>
            <option value="">Sin asignar</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
                {m.jobTitle ? ` · ${m.jobTitle}` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        {label("Motivo o instrucciones (opcional)")}
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Ej: visita de fotógrafo, revisión general" className={field} />
      </label>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${muted}`}>
          Cancelar
        </button>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Pedir alistamiento
        </button>
      </div>
    </form>
  );
}

export default function TurnoversSection({ team, isLight }: { team: TeamMember[]; isLight: boolean }) {
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const [scope, setScope] = useState<"abiertos" | "listos">("abiertos");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [requestFor, setRequestFor] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    intranetFetch<Data>(`/api/turnovers${scope === "listos" ? "?scope=listos" : ""}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [scope, tick]);

  const status = (name: string) => {
    if (!data || scope !== "abiertos") return null;
    const due = data.turnovers.find((t) => t.chalet === name && t.checkoutDate <= data.today);
    if (!due) return { label: "Listo", cls: "bg-emerald-500/15 text-emerald-500" };
    return due.checkoutDate < data.today
      ? { label: "Atrasado", cls: "bg-red-500/15 text-red-400" }
      : { label: "Por alistar", cls: "bg-amber-500/15 text-amber-500" };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl sm:text-4xl">Alistamiento de chalets</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Cada salida de huésped crea la limpieza del chalet con su lista de chequeo, y también puedes pedir un alistamiento cuando lo necesites. Se avisa a las 8 a. m. del día.
          </p>
        </div>
        {data?.canAssign && requestFor === null && (
          <button
            type="button"
            onClick={() => setRequestFor(CHALETS[0])}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" /> Pedir alistamiento
          </button>
        )}
      </div>

      {data?.canAssign && requestFor !== null && (
        <RequestForm
          key={requestFor}
          initialChalet={requestFor}
          today={data.today}
          team={team}
          isLight={isLight}
          onClose={() => setRequestFor(null)}
          onCreated={() => {
            setRequestFor(null);
            if (scope !== "abiertos") {
              setData(null);
              setScope("abiertos");
            } else setTick((x) => x + 1);
          }}
        />
      )}

      {scope === "abiertos" && data && (
        <div className="grid gap-3 sm:grid-cols-3">
          {CHALETS.map((c) => {
            const s = status(c);
            return (
              <div key={c} className={`rounded-2xl border p-4 flex items-center justify-between gap-2 ${surface}`}>
                <span className="text-sm font-semibold">{c}</span>
                <span className="flex items-center gap-2">
                  {s && <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>}
                  {data.canAssign && (
                    <button
                      type="button"
                      onClick={() => setRequestFor(c)}
                      aria-label={`Pedir alistamiento de ${c}`}
                      title="Pedir alistamiento"
                      className={`p-1 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer ${muted}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex gap-1 border-b border-[#8D996E]/20">
        {[
          { id: "abiertos" as const, label: "Por hacer" },
          { id: "listos" as const, label: "Hechos" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setData(null);
              setScope(t.id);
            }}
            className={`px-3.5 py-2 text-sm font-semibold border-b-2 -mb-px cursor-pointer ${scope === t.id ? "border-[#A45D41] text-[#A45D41]" : `border-transparent ${muted}`}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}
      {!data ? (
        !error && <Loader2 className="w-4 h-4 animate-spin" />
      ) : data.turnovers.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${surface} ${muted}`}>
          {scope === "abiertos"
            ? `No hay alistamientos pendientes ni salidas de huéspedes en los próximos 14 días.${data.canAssign ? " Usa «Pedir alistamiento» si necesitas uno." : ""}`
            : "Aún no hay alistamientos terminados."}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 items-start gap-3">
          {data.turnovers.map((t) => (
            <Card key={`${t.id}-${t.status}-${t.photos}-${t.assigneeId}`} t={t} data={data} team={team} isLight={isLight} onChange={() => setTick((x) => x + 1)} />
          ))}
        </div>
      )}
    </div>
  );
}
