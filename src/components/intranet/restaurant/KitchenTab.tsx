"use client";

import Bold from "../Bold";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Bell, BellOff, Check, ChefHat, CircleSlash, Flame, Loader2, PackageX, Play, WifiOff } from "lucide-react";
import { REST_RECIPE_CATEGORIES } from "@/lib/intranet";
import type { RestStyles } from "@/lib/restaurantChef";
import {
  STATION_LABELS,
  ding,
  formatTimeBogota,
  minutesSince,
  serviceRequest,
  unlockAudio,
  useNow,
  useServiceState,
  waitTone,
  isChaletTable,
  tableLabel,
  type ServiceItem,
  type ServiceStation,
} from "@/lib/restaurantService";

interface Props {
  styles: RestStyles;
  kiosk?: boolean;
}

type Column = "nueva" | "preparando" | "lista";

interface Comanda {
  key: string;
  ticketId: string;
  tableNo: number;
  waiter: string;
  batchNo: number;
  sentAt: string;
  items: ServiceItem[];
  column: Column;
}

const STATION_KEY = "pazionart_kitchen_station";
const COLUMNS: { id: Column; label: string; hint: string; tone: string }[] = [
  { id: "nueva", label: "Nuevas", hint: "Toca «Empezar» al arrancar", tone: "text-sky-400" },
  { id: "preparando", label: "En preparación", hint: "Toca cada plato cuando esté listo", tone: "text-amber-500" },
  { id: "lista", label: "Listas para servir", hint: "El mesero ya recibió el aviso", tone: "text-emerald-500" },
];

const isAllergy = (notes: string) => /alerg|cel[ií]ac|sin gluten/i.test(notes);

export default function KitchenTab({ styles, kiosk = false }: Props) {
  const { surface, subSurface, muted } = styles;
  const { state, error, refresh, offsetMs } = useServiceState(3000);
  const now = useNow(offsetMs, 10000);
  const [station, setStation] = useState<"all" | ServiceStation>(() => {
    if (typeof window === "undefined") return "all";
    const v = window.localStorage.getItem(STATION_KEY);
    return v === "cocina" || v === "bar" ? v : "all";
  });
  const [soundOn, setSoundOn] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showSoldOut, setShowSoldOut] = useState(false);

  const comandas = useMemo<Comanda[]>(() => {
    if (!state) return [];
    const out: Comanda[] = [];
    for (const t of state.tickets) {
      const byBatch = new Map<number, ServiceItem[]>();
      for (const i of t.items) {
        if (station !== "all" && i.station !== station) continue;
        // Cargos como el domicilio al chalet no son trabajo de cocina: se cobran, no se preparan.
        if (i.category === "cargos") continue;
        if (!byBatch.has(i.batch_no)) byBatch.set(i.batch_no, []);
        byBatch.get(i.batch_no)!.push(i);
      }
      for (const [batchNo, items] of byBatch) {
        const live = items.filter((i) => i.status !== "anulado");
        if (!live.length || live.every((i) => i.status === "entregado")) continue;
        const active = live.filter((i) => i.status !== "entregado");
        const column: Column = active.some((i) => i.status === "en_cocina")
          ? "nueva"
          : active.some((i) => i.status === "preparando")
          ? "preparando"
          : "lista";
        out.push({
          key: `${t.id}-${batchNo}`,
          ticketId: t.id,
          tableNo: t.table_no,
          waiter: items[0].created_by_name || t.waiter_name,
          batchNo,
          sentAt: items.reduce((min, i) => (i.sent_at < min ? i.sent_at : min), items[0].sent_at),
          items,
          column,
        });
      }
    }
    return out.sort((a, b) => a.sentAt.localeCompare(b.sentAt));
  }, [state, station]);

  // Timbre cuando entra una comanda nueva.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!state) return;
    const ids = new Set<string>();
    for (const t of state.tickets) for (const i of t.items) if (i.status === "en_cocina") ids.add(i.id);
    if (seen.current && soundOn && [...ids].some((id) => !seen.current!.has(id))) ding("nuevo");
    seen.current = ids;
  }, [state, soundOn]);

  const act = async (key: string, fn: () => Promise<unknown>) => {
    setBusyKey(key);
    setErr(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "No se pudo actualizar.");
    } finally {
      setBusyKey(null);
    }
  };

  const batchTo = (c: Comanda, status: "preparando" | "listo" | "entregado") =>
    act(c.key, () =>
      serviceRequest("/batch", "POST", {
        ticketId: c.ticketId,
        batchNo: c.batchNo,
        status,
        station: station === "all" ? undefined : station,
      })
    );

  const toggleItem = (c: Comanda, i: ServiceItem) =>
    act(c.key, () => serviceRequest(`/items/${i.id}`, "PATCH", { status: i.status === "listo" ? "preparando" : "listo" }));

  const toggleAvailable = (id: string, available: boolean) =>
    act(`menu-${id}`, () => serviceRequest(`/menu/${id}`, "PATCH", { available }));

  if (!state) {
    return (
      <div className={`py-14 flex items-center justify-center gap-2 text-xs ${muted}`}>
        {error ? <><WifiOff className="w-4 h-4 text-red-400" /> {error}</> : <><Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" /> Cargando comandas...</>}
      </div>
    );
  }

  const soldOut = state.menu.filter((m) => !m.available);
  const itemText = kiosk ? "text-lg" : "text-base";

  return (
    <div className="space-y-4">
      {/* Controles */}
      <div className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${surface}`}>
        <div className="flex items-center gap-2 flex-wrap">
          <ChefHat className="w-5 h-5 text-[#A45D41]" />
          <div className={`flex rounded-xl border p-0.5 ${subSurface}`}>
            {(["all", "cocina", "bar"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStation(s);
                  try {
                    window.localStorage.setItem(STATION_KEY, s);
                  } catch {}
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${station === s ? "bg-[#8D996E] text-[#151D14]" : muted}`}
              >
                {s === "all" ? "Todo" : STATION_LABELS[s]}
              </button>
            ))}
          </div>
          <span className={`text-xs ${muted}`}>
            {comandas.filter((c) => c.column !== "lista").length} en curso
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {error ? (
            <span className="inline-flex items-center gap-1 text-xs text-red-400"><WifiOff className="w-3.5 h-3.5" /> Sin conexión</span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-500"><span className="w-2 h-2 rounded-full bg-emerald-500" /> En vivo</span>
          )}
          <button
            type="button"
            onClick={() => setShowSoldOut((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${soldOut.length ? "border-red-500/40 text-red-400" : subSurface}`}
          >
            <PackageX className="w-4 h-4" /> Agotados{soldOut.length ? ` (${soldOut.length})` : ""}
          </button>
          <button
            type="button"
            onClick={() => {
              if (soundOn) setSoundOn(false);
              else if (unlockAudio()) {
                setSoundOn(true);
                setTimeout(() => ding("nuevo"), 50);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${soundOn ? "bg-[#8D996E] text-[#151D14]" : "bg-[#A45D41] text-[#F5F2ED] animate-pulse"}`}
          >
            {soundOn ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            {soundOn ? "Sonido activo" : "Activar sonido"}
          </button>
        </div>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-sm text-red-400">{err}</div>}

      {showSoldOut && (
        <section className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
          <p className="text-sm font-semibold">Marca lo que se acabó: desaparece del menú del mesero al instante.</p>
          {[...new Set([...Object.keys(REST_RECIPE_CATEGORIES), ...state.menu.map((m) => m.category)])]
            .filter((cat) => state.menu.some((m) => m.category === cat))
            .map((cat) => (
              <div key={cat} className="space-y-1.5">
                <p className={`text-[11px] uppercase tracking-wide ${muted}`}>{REST_RECIPE_CATEGORIES[cat] || cat}</p>
                <div className="flex flex-wrap gap-1.5">
                  {state.menu.filter((m) => m.category === cat).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={busyKey === `menu-${m.id}`}
                      onClick={() => toggleAvailable(m.id, !m.available)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm cursor-pointer ${m.available ? subSurface : "border-red-500/50 bg-red-500/15 text-red-400 line-through"}`}
                    >
                      {!m.available && <CircleSlash className="w-3.5 h-3.5" />}
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
        </section>
      )}

      {/* Tablero */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {COLUMNS.map((col) => {
          const list = comandas.filter((c) => c.column === col.id);
          return (
            <div key={col.id} className="space-y-3">
              <div className="flex items-baseline justify-between px-1">
                <p className={`text-sm font-semibold ${col.tone}`}>
                  {col.label} <span className="ml-1 text-xs opacity-80">({list.length})</span>
                </p>
                <p className={`text-[11px] ${muted}`}>{col.hint}</p>
              </div>
              {list.length === 0 && (
                <div className={`rounded-2xl border border-dashed p-6 text-center text-xs ${muted} ${subSurface}`}>Nada por aquí</div>
              )}
              {list.map((c) => {
                const mins = minutesSince(c.sentAt, now);
                const fresh = mins < 1 && c.column === "nueva";
                const busy = busyKey === c.key;
                const live = c.items.filter((i) => i.status !== "anulado" && i.status !== "entregado");
                return (
                  <article
                    key={c.key}
                    className={`rounded-2xl border-2 overflow-hidden ${surface} ${fresh ? "ring-4 ring-sky-400/60" : ""} ${c.column === "lista" ? "border-emerald-500/50" : mins >= 20 ? "border-red-500/60" : "border-transparent"}`}
                  >
                    {isChaletTable(c.tableNo) && (
                      <p className="px-4 py-1 bg-[#A45D41] text-[#F5F2ED] text-[11px] font-bold tracking-wider uppercase">Llevar al chalet · cobrar al entregar</p>
                    )}
                    <header className={`px-4 py-2.5 flex items-center justify-between gap-2 border-b ${subSurface}`}>
                      <div>
                        <p className={`${kiosk ? "text-2xl" : "text-xl"} font-bold leading-none ${isChaletTable(c.tableNo) ? "text-[#D48B6A]" : ""}`}>
                          {isChaletTable(c.tableNo) ? <>🏡 {tableLabel(c.tableNo)}</> : <>Mesa {c.tableNo}</>}
                          {fresh && <span className="ml-2 align-middle text-[10px] px-1.5 py-0.5 rounded bg-sky-500 text-[#151D14] animate-pulse">NUEVA</span>}
                        </p>
                        <p className={`text-[11px] mt-1 ${muted}`}>
                          Comanda {c.batchNo} · {c.waiter} · {formatTimeBogota(c.sentAt)}
                        </p>
                      </div>
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-sm font-bold ${waitTone(mins)}`}>
                        {mins >= 20 && <Flame className="w-3.5 h-3.5" />}
                        {mins} min
                      </span>
                    </header>
                    <ul className="px-2 py-2">
                      {c.items.map((i) => {
                        const canTap = c.column === "preparando" && (i.status === "preparando" || i.status === "listo");
                        const allergy = i.notes && isAllergy(i.notes);
                        return (
                          <li key={i.id}>
                            <button
                              type="button"
                              disabled={!canTap || busy}
                              onClick={() => toggleItem(c, i)}
                              className={`w-full text-left flex items-start gap-3 px-2 py-2 rounded-xl ${canTap ? "cursor-pointer hover:bg-[#8D996E]/10" : "cursor-default"} ${i.status === "anulado" ? "opacity-50" : ""}`}
                            >
                              <span
                                className={`mt-0.5 w-6 h-6 shrink-0 rounded-md border-2 inline-flex items-center justify-center ${
                                  i.status === "listo" || i.status === "entregado" ? "bg-emerald-500 border-emerald-500 text-[#151D14]" : "border-current/30"
                                }`}
                              >
                                {(i.status === "listo" || i.status === "entregado") && <Check className="w-4 h-4" />}
                              </span>
                              <span className="flex-1 min-w-0">
                                <span className={`${itemText} font-semibold ${i.status === "anulado" ? "line-through" : ""} ${i.status === "listo" ? "opacity-60" : ""}`}>
                                  {i.qty}× {i.name}
                                </span>
                                {station === "all" && i.station === "bar" && (
                                  <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 align-middle">Bar</span>
                                )}
                                {i.status === "anulado" && <span className="ml-2 text-[10px] font-bold text-red-400 align-middle">ANULADO</span>}
                                {i.notes && (
                                  <span
                                    className={`mt-1 block text-sm font-semibold rounded-md px-2 py-1 ${
                                      allergy ? "bg-red-500/20 text-red-400" : "bg-amber-500/15 text-amber-500"
                                    }`}
                                  >
                                    {allergy && <AlertTriangle className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />}
                                    <Bold text={i.notes} />
                                  </span>
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <footer className="px-3 pb-3">
                      {c.column === "nueva" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => batchTo(c, "preparando")}
                          className="w-full py-3 rounded-xl bg-sky-500 text-[#151D14] text-base font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
                        >
                          <Play className="w-4 h-4" /> Empezar
                        </button>
                      )}
                      {c.column === "preparando" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => batchTo(c, "listo")}
                          className="w-full py-3 rounded-xl bg-emerald-500 text-[#151D14] text-base font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
                        >
                          <Check className="w-4 h-4" /> Todo listo ({live.filter((i) => i.status === "listo").length}/{live.length})
                        </button>
                      )}
                      {c.column === "lista" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => batchTo(c, "entregado")}
                          className={`w-full py-2.5 rounded-xl border text-sm font-semibold cursor-pointer disabled:opacity-50 ${subSurface}`}
                        >
                          Ya salió · quitar del tablero
                        </button>
                      )}
                    </footer>
                  </article>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
