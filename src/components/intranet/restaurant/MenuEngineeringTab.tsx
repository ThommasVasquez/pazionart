"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Download, Loader2, TrendingUp, Trophy } from "lucide-react";
import { formatCop, formatShortDate, intranetFetch, type RestaurantOverviewData } from "@/lib/intranet";
import {
  MENU_CLASS_INFO,
  classifyMenu,
  downloadCsv,
  priceAlerts,
  suggestedPrice,
  type MenuClass,
  type MenuEngineeringData,
  type RestStyles,
} from "@/lib/restaurantChef";

interface Props {
  styles: RestStyles;
  data: RestaurantOverviewData;
}

const TARGET_KEY = "pazionart_rest_foodcost_target";
const QUADRANTS: MenuClass[] = ["caballo", "estrella", "perro", "rompecabezas"];

export default function MenuEngineeringTab({ styles, data }: Props) {
  const { surface, subSurface, muted, inputCls } = styles;
  const [days, setDays] = useState(30);
  const [me, setMe] = useState<MenuEngineeringData | null>(null);
  const [loadedDays, setLoadedDays] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<number>(() => {
    if (typeof window === "undefined") return 32;
    const v = Number(localStorage.getItem(TARGET_KEY));
    return v > 0 && v < 100 ? v : 32;
  });

  useEffect(() => {
    let active = true;
    intranetFetch<MenuEngineeringData & { ok: boolean }>(`/api/restaurant/menu-engineering?days=${days}`)
      .then((res) => {
        if (!active) return;
        setMe(res);
        setLoadedDays(days);
        setError(null);
      })
      .catch((err) => active && setError(err instanceof Error ? err.message : "No se pudo cargar la ingeniería de menú."));
    return () => {
      active = false;
    };
  }, [days]);

  useEffect(() => {
    try {
      localStorage.setItem(TARGET_KEY, String(target));
    } catch {}
  }, [target]);

  const analysis = useMemo(() => (me ? classifyMenu(data.recipes, me.sales) : null), [me, data.recipes]);
  const costAlerts = useMemo(
    () => data.recipes.filter((r) => r.sale_price_cop > 0 && r.recipe_cost_cop > 0 && r.food_cost_pct > target).sort((a, b) => b.food_cost_pct - a.food_cost_pct),
    [data.recipes, target]
  );
  const ingAlerts = useMemo(() => {
    if (!me) return [];
    const ingById = new Map(data.ingredients.map((i) => [i.id, i]));
    return priceAlerts(me.priceHistory, 5)
      .map((a) => ({
        ...a,
        ing: ingById.get(a.ingredientId),
        recipes: data.recipes.filter((r) => r.ingredients.some((l) => l.ingredientId === a.ingredientId)),
      }))
      .filter((a) => a.ing);
  }, [me, data]);

  const field = `px-3 py-1.5 rounded-lg border text-sm ${inputCls}`;
  const btn = "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer";
  const card = `rounded-2xl border p-4 sm:p-5 ${surface}`;
  const loading = loadedDays !== days && !error;

  const exportCsv = () =>
    analysis &&
    downloadCsv(
      `ingenieria-de-menu-${days}d.csv`,
      ["Plato", "Categoría", "Vendidos", "Mix %", "Precio", "Costo", "Food cost %", "Margen unitario", "Margen total", "Clasificación"],
      analysis.rows.map((r) => [
        r.recipe.name,
        r.recipe.category,
        r.units,
        (r.mixPct * 100).toFixed(1),
        r.recipe.sale_price_cop,
        r.recipe.recipe_cost_cop,
        r.recipe.food_cost_pct,
        r.unitMargin,
        r.totalMargin,
        MENU_CLASS_INFO[r.cls].label,
      ])
    );

  return (
    <div className="space-y-5">
      <section className={`${card} flex flex-col md:flex-row md:items-center justify-between gap-3`}>
        <div>
          <p className="text-sm font-semibold flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#D4A94A]" />
            Ingeniería de menú
          </p>
          <p className={`text-xs mt-0.5 ${muted}`}>
            Cruza lo que más se vende con lo que más deja (método Kasavana-Smith). Usa las ventas registradas en «Ventas y Kardex» y el costo actual de cada receta.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[30, 60, 90, 180].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`${btn} ${days === d ? "bg-[#8D996E] text-[#151D14]" : `border ${subSurface}`}`}
            >
              {d} días
            </button>
          ))}
          <label className={`text-xs ${muted} inline-flex items-center gap-1.5`}>
            Food cost meta
            <input
              type="number"
              min={10}
              max={80}
              value={target}
              onChange={(e) => setTarget(Math.max(10, Math.min(80, Number(e.target.value) || 32)))}
              className={`${field} !w-16 text-right`}
            />
            %
          </label>
        </div>
      </section>

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}

      {loading || !analysis ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Analizando ventas...</span>
        </div>
      ) : (
        <>
          {analysis.totalUnits === 0 ? (
            <section className={card}>
              <p className={`text-xs ${muted}`}>
                No hay ventas registradas en los últimos {days} días. La matriz se llena sola a medida que el equipo registra ventas en «Ventas y Kardex».
              </p>
            </section>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Kpi label="Platos vendidos" value={String(analysis.totalUnits)} muted={muted} card={card} />
                <Kpi label="Ventas del periodo" value={formatCop(analysis.rows.reduce((a, r) => a + r.revenue, 0))} muted={muted} card={card} />
                <Kpi label="Margen promedio por plato" value={formatCop(Math.round(analysis.avgMargin))} muted={muted} card={card} />
                <Kpi label="Margen total" value={formatCop(analysis.rows.reduce((a, r) => a + r.totalMargin, 0))} muted={muted} card={card} />
              </div>

              <section className={card}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Matriz del menú</p>
                  <span className={`text-[11px] ${muted}`}>↑ más vendidos · → más margen</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  {QUADRANTS.map((q) => {
                    const info = MENU_CLASS_INFO[q];
                    const rows = analysis.rows.filter((r) => r.cls === q);
                    return (
                      <div key={q} className={`rounded-xl border p-3 ${subSurface}`} style={{ borderColor: info.tone + "55" }}>
                        <p className="text-sm font-semibold" style={{ color: info.tone }}>
                          {info.label} <span className={`text-xs font-normal ${muted}`}>({rows.length})</span>
                        </p>
                        <p className={`text-[11px] mt-1 ${muted}`}>{info.advice}</p>
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {rows.map((r) => (
                            <li key={r.recipe.id} className="px-2 py-0.5 rounded-full text-[11px] border border-current/15">
                              {r.recipe.name} · {r.units}
                            </li>
                          ))}
                          {rows.length === 0 && <li className={`text-[11px] ${muted}`}>Ninguno</li>}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className={card}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Detalle por plato</p>
                  <button type="button" onClick={exportCsv} className={`${btn} border ${subSurface}`}>
                    <Download className="w-3.5 h-3.5" /> Excel
                  </button>
                </div>
                <div className="mt-3 overflow-x-auto" data-lenis-prevent>
                  <table className="w-full text-xs min-w-[720px]">
                    <thead className={muted}>
                      <tr>
                        {["Plato", "Vendidos", "Mix", "Precio", "Costo", "Food cost", "Margen u.", "Margen total", "Clase"].map((h, i) => (
                          <th key={h} className={`py-2 px-2 font-semibold ${i === 0 ? "text-left" : "text-right"}`}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {analysis.rows.map((r) => {
                        const info = MENU_CLASS_INFO[r.cls];
                        return (
                          <tr key={r.recipe.id} className="border-t border-current/5">
                            <td className="py-2 px-2 font-medium">{r.recipe.name}</td>
                            <td className="py-2 px-2 text-right tabular-nums">{r.units}</td>
                            <td className="py-2 px-2 text-right tabular-nums">{(r.mixPct * 100).toFixed(1)}%</td>
                            <td className="py-2 px-2 text-right tabular-nums">{formatCop(r.recipe.sale_price_cop)}</td>
                            <td className="py-2 px-2 text-right tabular-nums">{formatCop(r.recipe.recipe_cost_cop)}</td>
                            <td className={`py-2 px-2 text-right tabular-nums ${r.recipe.food_cost_pct > target ? "text-red-400 font-semibold" : ""}`}>
                              {r.recipe.food_cost_pct}%
                            </td>
                            <td className="py-2 px-2 text-right tabular-nums">{formatCop(r.unitMargin)}</td>
                            <td className="py-2 px-2 text-right tabular-nums">{formatCop(r.totalMargin)}</td>
                            <td className="py-2 px-2 text-right font-semibold" style={{ color: info.tone }}>
                              {info.label}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          <div className="grid lg:grid-cols-2 gap-4">
            <section className={card}>
              <p className="text-sm font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Platos por encima de la meta ({target}%)
              </p>
              {costAlerts.length === 0 ? (
                <p className="text-xs mt-3 text-emerald-500">Todos los platos con precio están dentro de la meta.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {costAlerts.map((r) => (
                    <li key={r.id} className={`p-3 rounded-xl border ${subSurface} text-xs flex flex-wrap justify-between gap-2`}>
                      <span>
                        <strong>{r.name}</strong> · costo {formatCop(r.recipe_cost_cop)} · precio {formatCop(r.sale_price_cop)} ·{" "}
                        <span className="text-red-400 font-semibold">{r.food_cost_pct}%</span>
                      </span>
                      <span className="text-[#8D996E] font-semibold">Precio sugerido: {formatCop(suggestedPrice(r.recipe_cost_cop, target))}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={card}>
              <p className="text-sm font-semibold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-red-400" />
                Insumos que subieron de precio
              </p>
              <p className={`text-[11px] mt-0.5 ${muted}`}>Última compra frente a la anterior (subidas de 5 % o más, último año).</p>
              {ingAlerts.length === 0 ? (
                <p className={`text-xs mt-3 ${muted}`}>Sin subidas detectadas en los mercados registrados.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {ingAlerts.map((a) => (
                    <li key={a.ingredientId} className={`p-3 rounded-xl border ${subSurface} text-xs space-y-1`}>
                      <p>
                        <strong>{a.ing!.name}</strong>{" "}
                        <span className="text-red-400 font-semibold">+{a.changePct.toFixed(1)}%</span>
                      </p>
                      <p className={muted}>
                        {formatCop(a.previous.unitCostCop)}/{a.ing!.unit} ({formatShortDate(a.previous.date)}) → {formatCop(a.last.unitCostCop)}/{a.ing!.unit} (
                        {formatShortDate(a.last.date)}
                        {a.last.supplier ? ` · ${a.last.supplier}` : ""})
                      </p>
                      {a.recipes.length > 0 && <p>Afecta: {a.recipes.map((r) => r.name).join(", ")}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({ label, value, muted, card }: { label: string; value: string; muted: string; card: string }) {
  return (
    <div className={card}>
      <p className="text-lg sm:text-xl font-semibold tabular-nums">{value || "—"}</p>
      <p className={`text-xs mt-0.5 ${muted}`}>{label}</p>
    </div>
  );
}
