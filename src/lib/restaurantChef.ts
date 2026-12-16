// Módulos de chef del restaurante: Sanidad BPM (Res. 2674 de 2013),
// pedidos a proveedor, toma física e ingeniería de menú.
// API: workers/pazionart-auth/worker.js (bloque «MÓDULOS DE CHEF»).

import type { RestRecipe } from "@/lib/intranet";

// ---------------------------------------------------------------- estilos
export function restStyles(isLight: boolean) {
  return {
    surface: isLight
      ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
      : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    subSurface: isLight
      ? "bg-[#F7F5EE] border-[#1A2219]/10"
      : "bg-[#151D14]/80 border-[#8D996E]/15",
    muted: isLight ? "text-[#5A6258]" : "text-[#B8B3A8]",
    inputCls: isLight
      ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
      : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]",
  };
}
export type RestStyles = ReturnType<typeof restStyles>;

// -------------------------------------------------------------------- BPM
export type BpmItemKind = "equipo" | "limpieza" | "manipulador";
export type BpmLogKind = "temperatura" | "recepcion" | "limpieza" | "lote" | "plagas";

export interface BpmEquipoData {
  type: "refrigeracion" | "congelacion" | "caliente";
  min: number;
  max: number;
  location: string;
}
export interface BpmLimpiezaData {
  area: string;
  frequency: "diaria" | "semanal" | "mensual";
  method: string;
}
export interface BpmManipuladorData {
  role: string;
  document: string;
  courseDate: string;
  medicalDate: string;
}

export interface BpmItem {
  id: string;
  kind: BpmItemKind;
  name: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  created_at: string;
}

export interface BpmLog {
  id: string;
  kind: BpmLogKind;
  item_id: string | null;
  item_name: string;
  log_date: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  alert: boolean;
  status: string;
  actor_name: string;
  created_at: string;
}

export interface BpmData {
  today: string;
  since: string;
  items: BpmItem[];
  logs: BpmLog[];
}

export const EQUIPO_TYPES: Record<BpmEquipoData["type"], { label: string; min: number; max: number; hint: string }> = {
  refrigeracion: { label: "Refrigeración", min: 0, max: 4, hint: "0 °C a 4 °C" },
  congelacion: { label: "Congelación", min: -25, max: -18, hint: "−18 °C o menos" },
  caliente: { label: "Mantenimiento en caliente", min: 60, max: 100, hint: "60 °C o más" },
};

export const LIMPIEZA_FREQ: Record<BpmLimpiezaData["frequency"], string> = {
  diaria: "Diaria",
  semanal: "Semanal",
  mensual: "Mensual",
};

/** Días que dura vigente cada documento del manipulador (práctica usual: anual). */
export const MANIPULADOR_VIGENCIA_DIAS = 365;

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(fromStr: string, toStr: string): number {
  const a = Date.parse(fromStr + "T00:00:00Z");
  const b = Date.parse(toStr + "T00:00:00Z");
  return Math.round((b - a) / 864e5);
}

/** Inicio de la semana (lunes) y del mes para una fecha YYYY-MM-DD. */
export function periodStart(today: string, frequency: BpmLimpiezaData["frequency"]): string {
  if (frequency === "diaria") return today;
  if (frequency === "mensual") return today.slice(0, 8) + "01";
  const [y, m, d] = today.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = domingo
  return addDays(today, -((dow + 6) % 7));
}

export type DocStatus = { label: string; tone: "ok" | "warn" | "bad" };

export function documentStatus(dateStr: string, today: string): DocStatus {
  if (!dateStr) return { label: "Sin registrar", tone: "bad" };
  const expires = addDays(dateStr, MANIPULADOR_VIGENCIA_DIAS);
  const left = daysBetween(today, expires);
  if (left < 0) return { label: `Vencido hace ${-left} d`, tone: "bad" };
  if (left <= 30) return { label: `Vence en ${left} d`, tone: "warn" };
  return { label: `Vigente hasta ${expires}`, tone: "ok" };
}

// ---------------------------------------------------- pedidos y conteos
export interface RestOrderItem {
  ingredientId: string;
  ingredientName: string;
  unit: string;
  qty: number;
  estUnitCostCop: number;
  estCop: number;
}
export interface RestOrder {
  id: string;
  supplier_id: string | null;
  supplier_name: string;
  status: "enviado" | "recibido" | "cancelado";
  items: RestOrderItem[];
  est_total_cop: number;
  expected_date: string;
  notes: string;
  purchase_id: string | null;
  created_by_name: string;
  received_by_name: string;
  created_at: string;
}
export interface RestCountItem {
  ingredientId: string;
  ingredientName: string;
  unit: string;
  system: number;
  counted: number;
  diff: number;
  diffCop: number;
}
export interface RestCount {
  id: string;
  status: "pendiente" | "aplicado" | "descartado";
  scope_label: string;
  items: RestCountItem[];
  diff_value_cop: number;
  notes: string;
  created_by_name: string;
  reviewed_by_name: string;
  reviewed_at: string | null;
  created_at: string;
}

/** Número de WhatsApp en formato internacional (Colombia por defecto). */
export function waNumber(phone: string): string | null {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 10 && digits.startsWith("3")) return "57" + digits;
  if (digits.length >= 11) return digits;
  return null;
}

export function fmtQty(n: number): string {
  return new Intl.NumberFormat("es-CO", { maximumFractionDigits: 3 }).format(n);
}

/** Descarga un CSV que Excel abre bien en español («;» y BOM). */
export function downloadCsv(fileName: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "﻿" + [headers, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// --------------------------------------------------- ingeniería de menú
export interface MenuSale {
  recipe_id: string;
  recipe_name: string;
  units: number;
  revenue_cop: number;
  cost_cop: number;
}
export interface PricePoint {
  date: string;
  unitCostCop: number;
  supplier: string;
}
export interface MenuEngineeringData {
  days: number;
  since: string;
  sales: MenuSale[];
  priceHistory: Record<string, PricePoint[]>;
}

export type MenuClass = "estrella" | "caballo" | "rompecabezas" | "perro";

export const MENU_CLASS_INFO: Record<MenuClass, { label: string; tone: string; advice: string }> = {
  estrella: {
    label: "Estrella",
    tone: "#D4A94A",
    advice: "Se vende mucho y deja buen margen. No le cambies la receta; dale el mejor lugar de la carta y cuida que nunca falte.",
  },
  caballo: {
    label: "Caballo de batalla",
    tone: "#8D996E",
    advice: "Se vende mucho pero deja poco. Revisa porciones e insumos caros, o súbele un poco el precio: el cliente ya lo quiere.",
  },
  rompecabezas: {
    label: "Rompecabezas",
    tone: "#6E8FA4",
    advice: "Deja buen margen pero se vende poco. Muévelo a un lugar visible, que los meseros lo recomienden o cámbiale el nombre o la foto.",
  },
  perro: {
    label: "Perro",
    tone: "#A45D41",
    advice: "Se vende poco y deja poco. Piensa en sacarlo de la carta o reformularlo por completo.",
  },
};

export interface MenuRow {
  recipe: RestRecipe;
  units: number;
  revenue: number;
  mixPct: number;
  unitMargin: number;
  totalMargin: number;
  highPopularity: boolean;
  highMargin: boolean;
  cls: MenuClass;
}

/** Matriz de Kasavana y Smith: popularidad (70 % del mix esperado) vs. margen ponderado. */
export function classifyMenu(recipes: RestRecipe[], sales: MenuSale[]) {
  const byRecipe = new Map(sales.map((s) => [s.recipe_id, s]));
  const items = recipes.filter((r) => r.sale_price_cop > 0);
  const totalUnits = items.reduce((a, r) => a + (byRecipe.get(r.id)?.units || 0), 0);
  const n = items.length;
  const popThreshold = n > 0 ? (1 / n) * 0.7 : 0;
  const avgMargin =
    totalUnits > 0
      ? items.reduce((a, r) => a + (r.sale_price_cop - r.recipe_cost_cop) * (byRecipe.get(r.id)?.units || 0), 0) / totalUnits
      : 0;
  const rows: MenuRow[] = items.map((recipe) => {
    const s = byRecipe.get(recipe.id);
    const units = s?.units || 0;
    const mixPct = totalUnits > 0 ? units / totalUnits : 0;
    const unitMargin = recipe.sale_price_cop - recipe.recipe_cost_cop;
    const highPopularity = mixPct >= popThreshold && units > 0;
    const highMargin = unitMargin >= avgMargin;
    const cls: MenuClass = highPopularity
      ? highMargin ? "estrella" : "caballo"
      : highMargin ? "rompecabezas" : "perro";
    return {
      recipe,
      units,
      revenue: s?.revenue_cop || 0,
      mixPct,
      unitMargin,
      totalMargin: unitMargin * units,
      highPopularity,
      highMargin,
      cls,
    };
  });
  rows.sort((a, b) => b.totalMargin - a.totalMargin || b.units - a.units);
  return { rows, totalUnits, avgMargin, popThreshold };
}

/** Precio sugerido para llegar al food cost objetivo, redondeado a $1.000. */
export function suggestedPrice(costCop: number, targetPct: number): number {
  if (!(costCop > 0) || !(targetPct > 0)) return 0;
  return Math.ceil(costCop / (targetPct / 100) / 1000) * 1000;
}

export interface PriceAlert {
  ingredientId: string;
  last: PricePoint;
  previous: PricePoint;
  changePct: number;
}

/** Insumos cuyo último precio de compra subió más que `minPct` frente al anterior. */
export function priceAlerts(history: Record<string, PricePoint[]>, minPct = 5): PriceAlert[] {
  const out: PriceAlert[] = [];
  for (const [ingredientId, points] of Object.entries(history)) {
    if (points.length < 2) continue;
    const last = points[points.length - 1];
    const previous = points[points.length - 2];
    if (!(previous.unitCostCop > 0)) continue;
    const changePct = ((last.unitCostCop - previous.unitCostCop) / previous.unitCostCop) * 100;
    if (changePct >= minPct) out.push({ ingredientId, last, previous, changePct });
  }
  return out.sort((a, b) => b.changePct - a.changePct);
}
