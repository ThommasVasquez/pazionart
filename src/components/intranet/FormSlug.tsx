"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Pencil } from "lucide-react";
import { cleanFormSlug, intranetFetch } from "@/lib/intranet";

/** Editar el link de un formulario (pazionart.com/lo-que-quieras), con aviso en vivo de si está ocupado. */
export default function FormSlug({ formId, slug, isLight, onSaved }: { formId: string; slug: string | null; isLight: boolean; onSaved: (slug: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(slug || "");
  const [check, setCheck] = useState<{ slug: string; free: boolean; reason: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const line = isLight ? "border-[#1A2219]/15" : "border-[#8D996E]/25";
  const clean = cleanFormSlug(value);
  const changed = clean !== (slug || "");
  const status = check?.slug === clean ? check : null;

  useEffect(() => {
    if (!open || !clean || !changed) return;
    let active = true;
    const timer = setTimeout(() => {
      intranetFetch<{ slug: string; free: boolean; reason: string }>(`/api/forms/${formId}/slug?value=${encodeURIComponent(clean)}`)
        .then((r) => active && setCheck({ slug: clean, free: r.free, reason: r.reason }))
        .catch(() => {});
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, clean, changed, formId]);

  const save = async (next: string) => {
    setSaving(true);
    setError(null);
    try {
      const r = await intranetFetch<{ slug: string | null }>(`/api/forms/${formId}/slug`, { method: "PUT", body: JSON.stringify({ slug: next }) });
      onSaved(r.slug ?? null);
      setValue(r.slug || "");
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  };

  if (!open)
    return (
      <button
        type="button"
        onClick={() => { setValue(slug || ""); setError(null); setOpen(true); }}
        className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${muted} hover:opacity-80`}
      >
        <Pencil className="w-3.5 h-3.5" /> {slug ? "Cambiar link" : "Personalizar link"}
      </button>
    );

  return (
    <form
      className="basis-full space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        void save(clean);
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className={`flex items-center flex-1 min-w-[15rem] max-w-md rounded-xl border overflow-hidden ${line} ${isLight ? "bg-white" : "bg-[#151D14]"}`}>
          <span className={`pl-3 text-xs shrink-0 ${muted}`}>pazionart.com/</span>
          <input
            autoFocus
            value={value}
            maxLength={60}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => { setValue(e.target.value); setError(null); }}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            placeholder="mi-encuesta"
            aria-label="Link del formulario"
            className={`flex-1 min-w-0 pr-3 py-2 text-sm bg-transparent focus:outline-none ${isLight ? "text-[#1A2219]" : "text-[#F5F2ED]"}`}
          />
        </label>
        <button
          type="submit"
          disabled={saving || !clean || !changed || status?.free === false}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar link
        </button>
        <button type="button" onClick={() => setOpen(false)} className={`text-xs underline cursor-pointer ${muted}`}>Cancelar</button>
      </div>
      <p aria-live="polite" className="text-xs">
        {error ? (
          <span className="text-red-500">{error}</span>
        ) : clean && changed ? (
          !status ? (
            <span className={muted}>Revisando si está libre…</span>
          ) : status.free ? (
            <span className={`inline-flex items-center gap-1 ${isLight ? "text-[#1a7e3f]" : "text-emerald-400"}`}>
              <Check className="w-3.5 h-3.5" /> <span>Libre:</span> <span>{`pazionart.com/${clean}`}</span>
            </span>
          ) : (
            <span className="text-red-500">{status.reason}</span>
          )
        ) : (
          <span className={muted}>Usa letras, números y guiones.</span>
        )}
      </p>
      {slug && (
        <p className={`text-[11px] ${muted}`}>
          <span>Si lo cambias, el link anterior y sus códigos QR dejan de funcionar.</span>{" "}
          <button type="button" disabled={saving} onClick={() => void save("")} className="text-red-500 underline cursor-pointer">Quitar link propio</button>
        </p>
      )}
    </form>
  );
}
