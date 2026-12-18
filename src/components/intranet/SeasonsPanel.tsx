"use client";

import { useEffect, useState } from "react";
import { CalendarRange, ChevronDown, Loader2, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { formatCop, intranetFetch } from "@/lib/intranet";

interface Season {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  chalets: "todos" | string[];
  pct: number;
  minNights: number;
  sourceKey: string | null;
}
interface Suggestion {
  key: string;
  name: string;
  startDate: string;
  endDate: string;
  pct: number;
  minNights: number;
}
interface Data {
  today: string;
  base: Record<string, { label: string; full: number }>;
  seasons: Season[];
  suggestions: Suggestion[];
}
interface Draft {
  id?: string;
  name: string;
  startDate: string;
  endDate: string;
  chalets: string[];
  pct: string;
  minNights: string;
}

const CHALETS = ["susurros", "aroma", "bruma"];
const fmt = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const pctLabel = (p: number) => (p > 0 ? `+${p} %` : p < 0 ? `${p} %` : "Sin recargo");
const round = (n: number) => Math.round(n / 1000) * 1000;

export default function SeasonsPanel({ isLight }: { isLight: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [showSuggest, setShowSuggest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const divider = isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]"}`;
  const btn = "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer";

  useEffect(() => {
    let active = true;
    intranetFetch<Data>("/api/price-seasons")
      .then((d) => active && setData(d))
      .catch(() => active && setData(null));
    return () => {
      active = false;
    };
  }, [tick]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setTick((t) => t + 1);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!draft) return;
    const body = JSON.stringify({ name: draft.name, startDate: draft.startDate, endDate: draft.endDate, chalets: draft.chalets, pct: Number(draft.pct), minNights: Number(draft.minNights) });
    const ok = await run(() => (draft.id ? intranetFetch(`/api/price-seasons/${draft.id}`, { method: "PATCH", body }) : intranetFetch("/api/price-seasons", { method: "POST", body })));
    if (ok) setDraft(null);
  };

  const addSuggested = async () => {
    const keys = Object.keys(picked).filter((k) => picked[k]);
    if (!keys.length) return;
    const ok = await run(() => intranetFetch("/api/price-seasons", { method: "POST", body: JSON.stringify({ suggested: keys.map((key) => ({ key })) }) }));
    if (ok) {
      setPicked({});
      setShowSuggest(false);
    }
  };

  if (!data) return null;
  const chaletNames = (c: Season["chalets"]) => (c === "todos" ? "Todos los chalets" : c.map((k) => data.base[k]?.label.replace("Chalet ", "") || k).join(", "));
  const active = data.seasons.find((s) => s.startDate <= data.today && s.endDate >= data.today);

  return (
    <div className={`rounded-2xl border ${surface}`}>
      <div className="p-4 flex items-center justify-between gap-3">
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-start gap-2 text-left cursor-pointer min-w-0">
          <CalendarRange className="w-4 h-4 mt-0.5 text-[#8D996E] shrink-0" />
          <span>
            <span className="block text-sm font-semibold">Temporadas y tarifas</span>
            <span className={`block text-xs ${muted}`}>
              {data.seasons.length ? `${data.seasons.length} temporadas programadas` : "Sin temporadas: la web cobra la tarifa base todo el año"}
              {active && ` · hoy: ${active.name} (${pctLabel(active.pct)})`}
            </span>
          </span>
        </button>
        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </div>

      {open && (
        <div className="px-4 pb-4 space-y-4">
          <div className="flex flex-wrap gap-2 text-xs">
            {CHALETS.map((c) => (
              <span key={c} className="px-2.5 py-1 rounded-full bg-[#8D996E]/12">{data.base[c].label}: <b>{formatCop(data.base[c].full)}</b> / noche</span>
            ))}
          </div>
          <p className={`text-[11px] ${muted}`}>
            La página web cobra la tarifa base más el ajuste de la temporada de cada noche, y no deja reservar menos del mínimo de noches. El abono es el 50 %. Las reservas de Airbnb y Booking no cambian: sus precios se manejan en cada plataforma.
          </p>
          {error && <p className="text-xs text-red-400">{error}</p>}

          {data.seasons.length > 0 && (
            <ul>
              {data.seasons.map((s) => (
                <li key={s.id} className={`py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t ${divider}`}>
                  <div className="flex-1 min-w-[14rem]">
                    <p className="text-sm font-medium">{s.name}</p>
                    <p className={`text-xs ${muted}`}>
                      Noches del {fmt(s.startDate)} al {fmt(s.endDate)} · {chaletNames(s.chalets)}
                      {s.minNights > 1 && ` · mínimo ${s.minNights} noches`}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${s.pct > 0 ? "bg-[#A45D41]/15 text-[#A45D41]" : s.pct < 0 ? "bg-emerald-500/15 text-emerald-500" : "bg-[#8D996E]/15"}`}>{pctLabel(s.pct)}</span>
                  {(() => { const c = s.chalets === "todos" ? "susurros" : s.chalets[0]; return <span className={`text-[11px] ${muted} hidden md:inline`}>{data.base[c].label.replace("Chalet ", "")} {formatCop(round(data.base[c].full * (1 + s.pct / 100)))}</span>; })()}
                  <button type="button" aria-label={`Editar ${s.name}`} onClick={() => setDraft({ id: s.id, name: s.name, startDate: s.startDate, endDate: s.endDate, chalets: s.chalets === "todos" ? CHALETS : s.chalets, pct: String(s.pct), minNights: String(s.minNights) })} className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                  <button type="button" aria-label={`Borrar ${s.name}`} onClick={() => window.confirm(`¿Borrar la temporada "${s.name}"?`) && run(() => intranetFetch(`/api/price-seasons/${s.id}`, { method: "DELETE" }))} className="p-1.5 rounded-lg hover:bg-red-500/15 hover:text-red-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setDraft({ name: "", startDate: data.today, endDate: data.today, chalets: CHALETS, pct: "20", minNights: "1" })} className={`${btn} bg-[#A45D41] text-white`}><Plus className="w-3.5 h-3.5" /> Nueva temporada</button>
            {data.suggestions.length > 0 && (
              <button type="button" onClick={() => setShowSuggest((v) => !v)} className={`${btn} border border-[#8D996E]/25`}><Sparkles className="w-3.5 h-3.5" /> Puentes y temporadas sugeridas ({data.suggestions.length})</button>
            )}
          </div>

          {showSuggest && (
            <div className={`rounded-xl border ${divider} p-3 space-y-2`}>
              <p className={`text-xs ${muted}`}>Calculadas con los festivos de Colombia. Marca las que quieras; después puedes cambiar el porcentaje y el mínimo de noches.</p>
              <ul className="max-h-72 overflow-y-auto space-y-1">
                {data.suggestions.map((s) => (
                  <li key={s.key}>
                    <label className="flex items-start gap-2.5 text-sm cursor-pointer py-1">
                      <input type="checkbox" checked={Boolean(picked[s.key])} onChange={(e) => setPicked({ ...picked, [s.key]: e.target.checked })} className="mt-1 accent-[#A45D41]" />
                      <span className="flex-1">
                        {s.name} <span className={`text-xs ${muted}`}>· {fmt(s.startDate)} a {fmt(s.endDate)} · {pctLabel(s.pct)}{s.minNights > 1 ? ` · mín. ${s.minNights} noches` : ""}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPicked(Object.fromEntries(data.suggestions.map((s) => [s.key, true])))} className={`${btn} border border-[#8D996E]/25`}>Marcar todas</button>
                <button type="button" disabled={busy || !Object.values(picked).some(Boolean)} onClick={addSuggested} className={`${btn} bg-[#A45D41] text-white disabled:opacity-50`}>{busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Agregar marcadas</button>
              </div>
            </div>
          )}
        </div>
      )}

      {draft && (
        <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Temporada">
          <div className={`w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="text-lg font-semibold font-sans">{draft.id ? "Editar temporada" : "Nueva temporada"}</p>
              <button type="button" onClick={() => setDraft(null)} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <label className="block text-xs space-y-1"><span className={muted}>Nombre</span><input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={field} placeholder="Feria de las Flores" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs space-y-1"><span className={muted}>Primera noche</span><input type="date" value={draft.startDate} onChange={(e) => setDraft({ ...draft, startDate: e.target.value })} className={field} /></label>
              <label className="text-xs space-y-1"><span className={muted}>Última noche</span><input type="date" value={draft.endDate} min={draft.startDate} onChange={(e) => setDraft({ ...draft, endDate: e.target.value })} className={field} /></label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs space-y-1"><span className={muted}>Ajuste por noche (%)</span><input type="number" min={-50} max={200} step={5} value={draft.pct} onChange={(e) => setDraft({ ...draft, pct: e.target.value })} className={field} /></label>
              <label className="text-xs space-y-1"><span className={muted}>Mínimo de noches</span><input type="number" min={1} max={14} value={draft.minNights} onChange={(e) => setDraft({ ...draft, minNights: e.target.value })} className={field} /></label>
            </div>
            <fieldset className="text-xs space-y-1.5">
              <legend className={muted}>Chalets</legend>
              <div className="flex flex-wrap gap-3">
                {CHALETS.map((c) => (
                  <label key={c} className="flex items-center gap-1.5 text-sm cursor-pointer">
                    <input type="checkbox" checked={draft.chalets.includes(c)} onChange={(e) => setDraft({ ...draft, chalets: e.target.checked ? [...draft.chalets, c] : draft.chalets.filter((x) => x !== c) })} className="accent-[#A45D41]" />
                    {data.base[c].label.replace("Chalet ", "")}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className={`text-xs rounded-xl p-3 bg-[#8D996E]/10 space-y-0.5`}>
              {CHALETS.filter((c) => draft.chalets.includes(c)).map((c) => (
                <p key={c}>{data.base[c].label}: {formatCop(data.base[c].full)} → <b>{formatCop(round(data.base[c].full * (1 + (Number(draft.pct) || 0) / 100)))}</b> por noche</p>
              ))}
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
            <div className="flex justify-end">
              <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] text-white text-sm font-medium disabled:opacity-50 cursor-pointer">{busy && <Loader2 className="w-4 h-4 animate-spin" />} Guardar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
