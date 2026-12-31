"use client";

import { Plus, Split, Trash2, X } from "lucide-react";
import FormRuleItems from "./FormRuleItems";
import type { FormField, FormItem, FormRule, FormRuleAction, FormRuleOp } from "@/lib/intranet";

const uid = () => Math.random().toString(36).slice(2, 10);
const ACTIONS: { id: FormRuleAction; label: string }[] = [
  { id: "show", label: "mostrar estas preguntas" },
  { id: "message", label: "mostrar un mensaje, archivo o link" },
  { id: "end", label: "terminar el formulario" },
  { id: "notify", label: "avisarme en la intranet" },
];

function opsFor(f: FormField): { id: FormRuleOp; label: string }[] {
  if (f.type === "number" || f.type === "rating")
    return [{ id: "lte", label: "o menos" }, { id: "gte", label: "o más" }, { id: "is", label: "exactamente" }];
  if (f.options) return [{ id: "is", label: "responde" }, { id: "not", label: "no responde" }];
  if (f.type === "yes_no") return [{ id: "is", label: "responde" }];
  return [{ id: "answered", label: "escribe algo" }];
}

/** Las reglas «si responde… entonces…» de una pregunta. */
export default function FormRules({ formId, field, schema, isLight, onChange }: {
  formId: string;
  field: FormField;
  schema: FormField[];
  isLight: boolean;
  onChange: (update: (rules: FormRule[]) => FormRule[]) => void;
}) {
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = `rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]"}`;
  const rules = field.rules ?? [];
  const here = schema.findIndex((f) => f.id === field.id);
  const later = schema.slice(here + 1);
  const ops = opsFor(field);
  const numeric = field.type === "number" || field.type === "rating";
  const choices = field.type === "yes_no" ? [{ id: "Sí", label: "Sí" }, { id: "No", label: "No" }] : field.options;
  // Se parte siempre de lo último: una subida puede terminar después de otros cambios.
  const patch = (id: string, change: Partial<FormRule>) => onChange((all) => all.map((r) => (r.id === id ? { ...r, ...change } : r)));
  const patchItems = (id: string, change: (items: FormItem[]) => FormItem[]) =>
    onChange((all) => all.map((r) => (r.id === id ? { ...r, items: change(r.items ?? []) } : r)));
  const name = (f: FormField) => (f.type === "section" ? `Sección: ${f.label}` : f.label);

  const add = () =>
    onChange((all) => [
      ...all,
      {
        id: uid(),
        op: ops[0].id,
        value: choices?.[0]?.id ?? (field.type === "rating" ? "3" : ""),
        action: later.length ? "show" : "message",
        targets: [],
        text: "",
      },
    ]);

  return (
    <div className="mt-3 space-y-2">
      {rules.map((r) => (
        <div key={r.id} className={`rounded-xl border p-3 space-y-2 ${isLight ? "bg-[#F7F5EE] border-[#1A2219]/10" : "bg-[#151D14]/60 border-[#8D996E]/15"}`}>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold">Si</span>
            {numeric && (
              <input
                type="number"
                value={r.value}
                min={field.type === "rating" ? 1 : undefined}
                max={field.type === "rating" ? 5 : undefined}
                onChange={(e) => patch(r.id, { value: e.target.value })}
                aria-label="Número"
                className={`w-20 ${inputCls}`}
              />
            )}
            {ops.length > 1 ? (
              <select value={r.op} onChange={(e) => patch(r.id, { op: e.target.value as FormRuleOp })} aria-label="Condición" className={inputCls}>
                {ops.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            ) : (
              <span>{ops[0].label}</span>
            )}
            {choices && (
              <select value={r.value} onChange={(e) => patch(r.id, { value: e.target.value })} aria-label="Respuesta" className={`max-w-[14rem] ${inputCls}`}>
                {choices.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            )}
            <span className="font-semibold">entonces</span>
            <select value={r.action} onChange={(e) => patch(r.id, { action: e.target.value as FormRuleAction })} aria-label="Acción" className={`max-w-full ${inputCls}`}>
              {ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
            <button
              type="button"
              onClick={() => onChange((all) => all.filter((x) => x.id !== r.id))}
              aria-label="Quitar condición"
              title="Quitar condición"
              className="ml-auto w-7 h-7 rounded-lg flex items-center justify-center text-red-500 hover:bg-black/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {r.action === "show" && (
            <div className="space-y-1.5">
              {r.targets.map((id) => {
                const at = schema.findIndex((f) => f.id === id);
                if (at < 0) return null;
                const early = at <= here;
                return (
                  <div key={id} className={`flex items-center gap-2 text-xs rounded-lg px-2.5 py-1.5 ${early ? "bg-red-500/10 text-red-500" : "bg-[#8D996E]/15"}`}>
                    <span className="flex-1 min-w-0 break-words">
                      <span>{name(schema[at])}</span>
                      {early && <span className="block">Quedó antes de esta pregunta: bájala para que la condición funcione.</span>}
                    </span>
                    <button type="button" onClick={() => patch(r.id, { targets: r.targets.filter((x) => x !== id) })} aria-label="Quitar" className="p-0.5 cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
              {later.some((f) => !r.targets.includes(f.id)) ? (
                <select
                  value=""
                  onChange={(e) => e.target.value && patch(r.id, { targets: [...r.targets, e.target.value] })}
                  aria-label="Elegir pregunta"
                  className={`w-full ${inputCls}`}
                >
                  <option value="">{r.targets.length ? "Agregar otra pregunta…" : "Elige qué pregunta mostrar…"}</option>
                  {later.filter((f) => !r.targets.includes(f.id)).map((f) => <option key={f.id} value={f.id}>{name(f)}</option>)}
                </select>
              ) : (
                !r.targets.length && <p className={`text-[11px] ${muted}`}>Agrega primero la pregunta que quieres mostrar, debajo de esta.</p>
              )}
              {r.targets.length > 0 && <p className={`text-[11px] ${muted}`}>Quedan escondidas hasta que se cumpla la condición. Una sección se muestra completa.</p>}
            </div>
          )}
          {(r.action === "message" || r.action === "end") && (
            <>
            <textarea
              rows={2}
              maxLength={500}
              value={r.text}
              onChange={(e) => patch(r.id, { text: e.target.value })}
              placeholder={r.action === "end" ? "Mensaje de despedida (opcional)" : "Escribe el mensaje"}
              className={`w-full ${inputCls}`}
            />
            <FormRuleItems
              formId={formId}
              items={r.items ?? []}
              inputCls={inputCls}
              muted={muted}
              onAdd={(item) => patchItems(r.id, (all) => [...all, item])}
              onPatch={(id, change) => patchItems(r.id, (all) => all.map((x) => (x.id === id ? ({ ...x, ...change } as FormItem) : x)))}
              onRemove={(id) => patchItems(r.id, (all) => all.filter((x) => x.id !== id))}
            />
            </>
          )}
          {r.action === "end" && <p className={`text-[11px] ${muted}`}>Las preguntas que siguen no se muestran, y la respuesta se envía hasta aquí.</p>}
          {r.action === "notify" && <p className={`text-[11px] ${muted}`}>El aviso le llega a quien creó el formulario.</p>}
        </div>
      ))}
      <button type="button" onClick={add} className={`text-xs font-semibold inline-flex items-center gap-1.5 ${muted} hover:opacity-80 cursor-pointer`}>
        {rules.length ? <Plus className="w-3.5 h-3.5" /> : <Split className="w-3.5 h-3.5" />}
        {rules.length ? "Agregar otra condición" : "Agregar condición: si responde… entonces…"}
      </button>
    </div>
  );
}
