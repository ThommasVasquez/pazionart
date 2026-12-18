"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Pencil, X } from "lucide-react";
import { formatCop, intranetFetch } from "@/lib/intranet";

type Item = "restaurante" | "tienda" | "chalets" | "mercado" | "proveedores" | "servicios" | "nomina" | "prestaciones" | "otros";

interface BudgetData {
  month: string;
  today: string;
  daysInMonth: number;
  daysElapsed: number;
  budget: Partial<Record<Item, number>>;
  previousBudget: Partial<Record<Item, number>>;
  actual: Record<Item, number> | null;
}

const INCOME: Array<{ key: Item; label: string }> = [
  { key: "restaurante", label: "Restaurante" },
  { key: "tienda", label: "Tienda" },
  { key: "chalets", label: "Chalets" },
];
const EXPENSES: Array<{ key: Item; label: string }> = [
  { key: "mercado", label: "Mercado del restaurante" },
  { key: "proveedores", label: "Proveedores" },
  { key: "servicios", label: "Servicios públicos" },
  { key: "nomina", label: "Nómina" },
  { key: "prestaciones", label: "Prestaciones" },
  { key: "otros", label: "Otros gastos" },
];

function shiftMonth(m: string, n: number) {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

function monthLabel(m: string) {
  const t = new Date(m + "-15T12:00:00Z").toLocaleDateString("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

interface Tone {
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
}

function Row({ label, actual, target, kind, pace, tone }: { label: string; actual: number; target: number; kind: "income" | "expense"; pace: number; tone: Tone }) {
  const ratio = target ? actual / target : 0;
  const projected = Math.round(actual / Math.max(pace, 0.01));
  let state: { text: string; cls: string };
  if (kind === "income") {
    state = ratio >= 1 ? { text: "Meta cumplida", cls: "text-emerald-500" } : projected >= target ? { text: "Va bien", cls: "text-emerald-500" } : { text: `Al ritmo actual cerraría en ${formatCop(projected)}`, cls: "text-amber-500" };
  } else {
    state = ratio > 1 ? { text: `Pasado por ${formatCop(actual - target)}`, cls: "text-red-400" } : ratio > pace + 0.1 ? { text: "Va más rápido que el mes", cls: "text-amber-500" } : { text: "Dentro del tope", cls: "text-emerald-500" };
  }
  const track = tone.isLight ? "bg-[#1A2219]/6" : "bg-[#F5F2ED]/6";
  const bar = kind === "expense" && ratio > 1 ? "#E5484D" : "#A45D41";
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
        <span className="font-semibold text-sm">{label}</span>
        <span className="tabular-nums">
          {formatCop(actual)} <span className={tone.muted}>de {formatCop(target)}</span>
        </span>
      </div>
      <div className={`relative mt-1.5 h-2 rounded-full ${track}`}>
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, ratio * 100)}%`, background: bar }} />
        <div
          className={`absolute -top-1 w-px h-4 ${tone.isLight ? "bg-[#1A2219]/50" : "bg-[#F5F2ED]/60"}`}
          style={{ left: `${Math.min(100, pace * 100)}%` }}
          title="Lo que va del mes"
        />
      </div>
      <p className={`text-[11px] mt-1 ${state.cls}`}>
        {Math.round(ratio * 100)}% · {state.text}
      </p>
    </div>
  );
}

function Editor({ data, tone, onClose, onSaved }: { data: BudgetData; tone: Tone; onClose: () => void; onSaved: () => void }) {
  const init = (src: Partial<Record<Item, number>>) => Object.fromEntries([...INCOME, ...EXPENSES].map(({ key }) => [key, src[key] ? String(src[key]) : ""])) as Record<Item, string>;
  const [values, setValues] = useState<Record<Item, string>>(init(data.budget));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasPrev = Object.keys(data.previousBudget).length > 0;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const items = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v.replace(/\D/g, "")) || 0]));
      await intranetFetch(`/api/reports/budget?month=${data.month}`, { method: "PUT", body: JSON.stringify({ items }) });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const field = (key: Item, label: string) => (
    <label key={key} className="block">
      <span className={`block text-[11px] mb-1 ${tone.muted}`}>{label}</span>
      <input inputMode="numeric" value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} placeholder="Sin presupuesto" className={`w-full rounded-lg border px-3 py-2 text-sm tabular-nums focus:outline-none ${tone.field}`} />
    </label>
  );

  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Presupuesto">
      <div className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${tone.isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold font-sans">Presupuesto de {monthLabel(data.month).toLowerCase()}</p>
            <p className={`text-xs ${tone.muted}`}>Metas de venta y topes de gasto en pesos. Deja en blanco lo que no quieras medir.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {hasPrev && (
          <button type="button" onClick={() => setValues(init(data.previousBudget))} className="text-xs font-semibold text-[#A45D41] underline cursor-pointer">
            Copiar el presupuesto del mes anterior
          </button>
        )}
        <p className="text-sm font-semibold">Metas de ventas</p>
        <div className="grid grid-cols-3 gap-3">{INCOME.map((i) => field(i.key, i.label))}</div>
        <p className="text-sm font-semibold">Topes de gasto</p>
        <div className="grid grid-cols-2 gap-3">{EXPENSES.map((i) => field(i.key, i.label))}</div>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${tone.muted}`}>
            Cancelar
          </button>
          <button type="button" disabled={busy} onClick={() => void save()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50">
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

export default function BudgetPanel({ tone, initialMonth }: { tone: Tone; initialMonth: string }) {
  const [month, setMonth] = useState(initialMonth);
  const [data, setData] = useState<BudgetData | null>(null);
  const [editing, setEditing] = useState(false);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    intranetFetch<BudgetData>(`/api/reports/budget?month=${month}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [month, tick]);

  const has = data && Object.keys(data.budget).length > 0;
  const pace = data ? (data.daysElapsed ? data.daysElapsed / data.daysInMonth : 0) : 0;
  const future = data && data.month > data.today.slice(0, 7);
  const sumIncome = (src: Partial<Record<Item, number>>) => INCOME.reduce((a, i) => a + (src[i.key] || 0), 0);
  const sumExp = (src: Partial<Record<Item, number>>) => EXPENSES.reduce((a, i) => a + (src[i.key] || 0), 0);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl mr-auto">Presupuesto del mes</h2>
        <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} className="p-1.5 rounded-lg border border-[#8D996E]/25 cursor-pointer" aria-label="Mes anterior">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-sm font-semibold min-w-[130px] text-center">{monthLabel(month)}</span>
        <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} className="p-1.5 rounded-lg border border-[#8D996E]/25 cursor-pointer" aria-label="Mes siguiente">
          <ChevronRight className="w-4 h-4" />
        </button>
        {data && (
          <button type="button" onClick={() => setEditing(true)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#8D996E]/30 text-xs font-semibold cursor-pointer ${tone.muted}`}>
            <Pencil className="w-3.5 h-3.5" /> {has ? "Editar" : "Definir presupuesto"}
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      {!data ? (
        !error && <Loader2 className="w-4 h-4 animate-spin" />
      ) : !has ? (
        <div className={`rounded-2xl border p-6 text-center text-sm ${tone.surface} ${tone.muted}`}>
          Define metas de venta y topes de gasto para este mes y aquí verás cómo vas contra ellos día a día.
        </div>
      ) : (
        <div className={`rounded-2xl border p-5 space-y-5 ${tone.surface}`}>
          {!future && (
            <p className={`text-xs ${tone.muted}`}>
              Van {data.daysElapsed} de {data.daysInMonth} días ({Math.round(pace * 100)}% del mes): la línea vertical marca hasta dónde debería ir cada rubro.
            </p>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>Ventas · meta {formatCop(sumIncome(data.budget))}</p>
              {INCOME.filter((i) => data.budget[i.key]).map((i) => (
                <Row key={i.key} label={i.label} actual={data.actual?.[i.key] || 0} target={data.budget[i.key] || 0} kind="income" pace={pace} tone={tone} />
              ))}
            </div>
            <div className="space-y-4">
              <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>Gastos · tope {formatCop(sumExp(data.budget))}</p>
              {EXPENSES.filter((i) => data.budget[i.key]).map((i) => (
                <Row key={i.key} label={i.label} actual={data.actual?.[i.key] || 0} target={data.budget[i.key] || 0} kind="expense" pace={pace} tone={tone} />
              ))}
            </div>
          </div>
        </div>
      )}
      {editing && data && (
        <Editor
          data={data}
          tone={tone}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            setTick((t) => t + 1);
          }}
        />
      )}
    </section>
  );
}
