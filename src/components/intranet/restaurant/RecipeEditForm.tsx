"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { intranetFetch, type RestRecipe } from "@/lib/intranet";

function parseOptions(raw?: string): { label: string; values: string[] } {
  try {
    const o = JSON.parse(raw || "");
    if (o && Array.isArray(o.values)) return { label: String(o.label || ""), values: o.values.map(String) };
  } catch {}
  return { label: "", values: [] };
}

/** Edita lo que ve el cliente de un plato: nombre, precio, descripción, grupo y opciones a elegir. */
export default function RecipeEditForm({ recipe, isLight, onDone }: { recipe: RestRecipe; isLight: boolean; onDone: (saved: boolean) => void }) {
  const opts = parseOptions(recipe.options_json);
  const [name, setName] = useState(recipe.name);
  const [price, setPrice] = useState(String(recipe.sale_price_cop || ""));
  const [description, setDescription] = useState(recipe.description || "");
  const [group, setGroup] = useState(recipe.menu_group || "");
  const [optLabel, setOptLabel] = useState(opts.label || "Sabor");
  const [optValues, setOptValues] = useState(opts.values.join(", "));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = `w-full rounded-lg border px-3 py-2 text-sm ${isLight ? "bg-white border-[#212B20]/15" : "bg-black/20 border-[#F5F2ED]/15"} focus:outline-none focus:border-[#A45D41]`;
  const label = "block text-[11px] font-semibold opacity-70 mb-1";

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(`/api/restaurant/recipes/${encodeURIComponent(recipe.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ name, salePriceCop: Number(price) || 0, description, menuGroup: group, options: { label: optLabel, values: optValues } }),
      });
      onDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <label className="col-span-2">
          <span className={label}>Nombre</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className={input} required />
        </label>
        <label>
          <span className={label}>Precio carta</span>
          <input value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="0" className={input} />
        </label>
      </div>
      <label className="block">
        <span className={label}>Descripción para el cliente (opcional)</span>
        <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="Ej.: Soda de mango biche" className={input} />
      </label>
      <div className="grid grid-cols-3 gap-2">
        <label>
          <span className={label}>Grupo en la carta</span>
          <input value={group} onChange={(e) => setGroup(e.target.value)} maxLength={40} placeholder="Ej.: Infusiones" className={input} />
        </label>
        <label>
          <span className={label}>El cliente elige</span>
          <input value={optLabel} onChange={(e) => setOptLabel(e.target.value)} maxLength={30} placeholder="Sabor" className={input} />
        </label>
        <label>
          <span className={label}>Opciones (con comas)</span>
          <input value={optValues} onChange={(e) => setOptValues(e.target.value)} placeholder="Mora, Mango…" className={input} />
        </label>
      </div>
      <p className="text-[11px] opacity-60">Precio en 0 = no aparece en la carta ni en Tomar pedido. Sin opciones = no pide elegir.</p>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#A45D41] text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
        </button>
        <button type="button" onClick={() => onDone(false)} className="px-4 py-2 rounded-lg border text-xs cursor-pointer border-current/20 opacity-80">
          Cancelar
        </button>
      </div>
    </form>
  );
}
