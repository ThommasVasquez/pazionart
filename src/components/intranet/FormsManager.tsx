"use client";

import Bold from "./Bold";
import FormRules from "./FormRules";
import FormShare from "./FormShare";
import FormSlug from "./FormSlug";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  Split,
  Trash2,
} from "lucide-react";
import {
  intranetFetch,
  formatDateTimeBogota,
  formLink,
  type FormDef,
  type FormField,
  type FormFieldType,
  type FormResponseRow,
  type FormRule,
  type FormStatus,
  type FormSummary,
} from "@/lib/intranet";

const uid = () => Math.random().toString(36).slice(2, 10);

const FIELD_TYPES: { type: FormFieldType; label: string; options: boolean }[] = [
  { type: "short_text", label: "Texto corto", options: false },
  { type: "long_text", label: "Párrafo", options: false },
  { type: "single_choice", label: "Opción única", options: true },
  { type: "multiple_choice", label: "Casillas", options: true },
  { type: "dropdown", label: "Lista desplegable", options: true },
  { type: "number", label: "Número", options: false },
  { type: "date", label: "Fecha", options: false },
  { type: "email", label: "Correo", options: false },
  { type: "phone", label: "Teléfono", options: false },
  { type: "yes_no", label: "Sí / No", options: false },
  { type: "rating", label: "Calificación (1-5)", options: false },
  { type: "section", label: "Título de sección", options: false },
];
const typeHasOptions = (t: FormFieldType) => FIELD_TYPES.find((f) => f.type === t)?.options ?? false;

const STATUS_META: Record<FormStatus, { label: string; cls: string }> = {
  draft: { label: "Borrador", cls: "bg-[#8D996E]/20 text-[#5A6258]" },
  open: { label: "Abierto", cls: "bg-[#25D366]/15 text-[#1a7e3f]" },
  closed: { label: "Cerrado", cls: "bg-[#A45D41]/15 text-[#A45D41]" },
};

const newField = (type: FormFieldType): FormField => ({
  id: uid(),
  type,
  label: type === "section" ? "Nueva sección" : "Pregunta sin título",
  help: "",
  required: false,
  options: typeHasOptions(type) ? [{ id: uid(), label: "Opción 1" }] : undefined,
});

/** Pregunta lista para saber por dónde llegó la gente. Al agregarla, sus opciones se cambian como en cualquier otra. */
const sourceField = (): FormField => ({
  ...newField("single_choice"),
  label: "¿Por dónde llegaste a nosotros?",
  options: ["Instagram", "Facebook", "TikTok", "Página web"].map((label) => ({ id: uid(), label })),
});

export default function FormsManager({ isLight }: { isLight: boolean }) {
  const [view, setView] = useState<"list" | "edit" | "responses">("list");
  const [forms, setForms] = useState<FormSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [current, setCurrent] = useState<FormDef | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [sharing, setSharing] = useState<{ title: string; token: string; slug: string | null } | null>(null);
  const closeShare = useCallback(() => setSharing(null), []);
  const shareBox = sharing && <FormShare {...sharing} isLight={isLight} onClose={closeShare} />;

  const [responses, setResponses] = useState<FormResponseRow[]>([]);
  const [respLoading, setRespLoading] = useState(false);

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";
  const gridLine = isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15";
  const headCls = isLight ? "bg-[#EEF0E6] text-[#1A2219]" : "bg-[#243022] text-[#F5F2ED]";
  const btn = `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${inputCls}`;
  const btnPrimary =
    "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50";

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const data = await intranetFetch<{ ok: boolean; forms: FormSummary[] }>("/api/forms");
      setForms(data.forms || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando los formularios.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la lista llega del servidor al entrar
    if (view === "list") loadList();
  }, [view, reloadKey, loadList]);

  const openForm = async (id: string, target: "edit" | "responses") => {
    try {
      const data = await intranetFetch<{ ok: boolean; form: FormDef }>(`/api/forms/${id}`);
      setCurrent(data.form);
      if (target === "responses") {
        setView("responses");
        setRespLoading(true);
        const r = await intranetFetch<{ ok: boolean; responses: FormResponseRow[] }>(
          `/api/forms/${id}/responses`
        );
        setResponses(r.responses || []);
        setRespLoading(false);
      } else {
        setView("edit");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo abrir el formulario.");
      setRespLoading(false);
    }
  };

  const createForm = async () => {
    try {
      const data = await intranetFetch<{ ok: boolean; id: string }>("/api/forms", {
        method: "POST",
        body: JSON.stringify({ title: "Formulario sin título", schema: [], status: "draft" }),
      });
      await openForm(data.id, "edit");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el formulario.");
    }
  };

  const saveCurrent = async (patch?: Partial<FormDef>) => {
    if (!current) return;
    const next = { ...current, ...patch };
    setCurrent(next);
    setSaving(true);
    try {
      await intranetFetch(`/api/forms/${next.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: next.title,
          description: next.description,
          schema: next.schema,
          status: next.status,
        }),
      });
      setSavedAt(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  };

  const deleteForm = async (id: string, title: string) => {
    if (!window.confirm(`¿Eliminar «${title}» y todas sus respuestas? No se puede deshacer.`)) return;
    try {
      await intranetFetch(`/api/forms/${id}`, { method: "DELETE" });
      setView("list");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  };

  // ---- Edición de campos (sobre current.schema) ----
  const setSchema = (schema: FormField[]) => current && setCurrent({ ...current, schema });
  const addField = (field: FormField) => current && setSchema([...current.schema, field]);
  const patchField = (id: string, patch: Partial<FormField>) =>
    current && setSchema(current.schema.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const patchRules = (id: string, update: (rules: FormRule[]) => FormRule[]) =>
    setCurrent((c) => c && { ...c, schema: c.schema.map((f) => (f.id === id ? { ...f, rules: update(f.rules ?? []) } : f)) });
  const removeFieldById = (id: string) =>
    current &&
    setSchema(
      current.schema
        .filter((f) => f.id !== id)
        .map((f) => (f.rules ? { ...f, rules: f.rules.map((r) => ({ ...r, targets: r.targets.filter((t) => t !== id) })) } : f))
    );
  const moveField = (id: string, dir: -1 | 1) => {
    if (!current) return;
    const i = current.schema.findIndex((f) => f.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= current.schema.length) return;
    const copy = [...current.schema];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    setSchema(copy);
  };

  const copyLink = (url: string) => {
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(url);
      window.setTimeout(() => setCopied(null), 1800);
    });
  };

  // =================== LISTA ===================
  if (view === "list") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className={`text-xs sm:text-sm ${muted}`}>
            Crea formularios y compártelos por un link. Las respuestas llegan aquí.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setReloadKey((k) => k + 1)} className={btn}>
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
            </button>
            <button type="button" onClick={createForm} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Crear formulario
            </button>
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-400" role="alert">
            {error}
          </p>
        )}

        {loading && forms.length === 0 ? (
          <div className={`rounded-2xl border p-10 text-center ${surface} ${muted}`}>
            <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Cargando formularios…
          </div>
        ) : forms.length === 0 ? (
          <div className={`rounded-2xl border p-10 text-center ${surface} ${muted}`}>
            Todavía no hay formularios. Crea el primero con «Crear formulario».
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {forms.map((f) => (
              <div key={f.id} className={`rounded-2xl border p-4 ${surface}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold truncate"><Bold text={f.title} /></h3>
                    <p className={`text-xs ${muted}`}>
                      {f.response_count} {f.response_count === 1 ? "respuesta" : "respuestas"} · actualizado{" "}
                      {formatDateTimeBogota(f.updated_at)}
                    </p>
                  </div>
                  <span className={`shrink-0 text-[11px] font-semibold px-2 py-1 rounded-full ${STATUS_META[f.status].cls}`}>
                    {STATUS_META[f.status].label}
                  </span>
                </div>
                {f.status === "open" && (
                  <a
                    href={formLink(f)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`mt-2 flex items-center gap-1.5 text-xs font-mono hover:underline ${muted}`}
                  >
                    <Link2 className="w-4 h-4 shrink-0" />
                    <span className="truncate">{formLink(f).replace(/^https?:\/\//, "")}</span>
                  </a>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {f.status === "open" && (
                    <>
                      <a href={formLink(f)} target="_blank" rel="noopener noreferrer" className={btn}>
                        <ExternalLink className="w-4 h-4" /> Abrir
                      </a>
                      <button type="button" onClick={() => copyLink(formLink(f))} className={btn}>
                        {copied === formLink(f) ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied === formLink(f) ? "Copiado" : "Copiar link"}
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => openForm(f.id, "edit")} className={btn}>
                    <Pencil className="w-4 h-4" /> Editar
                  </button>
                  <button type="button" onClick={() => openForm(f.id, "responses")} className={btn}>
                    <BarChart3 className="w-4 h-4" /> Respuestas
                  </button>
                  {f.status === "open" && (
                    <button type="button" onClick={() => setSharing({ title: f.title, token: f.token, slug: f.slug })} className={btn}>
                      <Share2 className="w-4 h-4" /> Compartir
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {shareBox}
      </div>
    );
  }

  if (!current) return null;

  // =================== RESPUESTAS ===================
  if (view === "responses") {
    const fields = current.schema.filter((f) => f.type !== "section");
    const cell = (r: FormResponseRow, f: FormField) => {
      const v = r.answers[f.id];
      return Array.isArray(v) ? v.join(", ") : String(v ?? "");
    };
    const exportCsv = () => {
      const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
      const header = ["Fecha", ...fields.map((f) => f.label)];
      const lines = [
        header.map(esc).join(";"),
        ...responses.map((r) =>
          [formatDateTimeBogota(r.created_at), ...fields.map((f) => cell(r, f))].map(esc).join(";")
        ),
      ];
      const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${current.title.replace(/[^\w]+/g, "_")}_respuestas.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    };
    const choiceFields = fields.filter(
      (f) => f.type === "single_choice" || f.type === "multiple_choice" || f.type === "dropdown" || f.type === "yes_no"
    );
    const summaryFor = (f: FormField) => {
      const counts = new Map<string, number>();
      for (const r of responses) {
        const v = r.answers[f.id];
        const vals = Array.isArray(v) ? v : v ? [String(v)] : [];
        for (const val of vals) counts.set(val, (counts.get(val) || 0) + 1);
      }
      return [...counts.entries()].sort((a, b) => b[1] - a[1]);
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setView("list")} className={btn}>
              <ArrowLeft className="w-4 h-4" /> Volver
            </button>
            <div className="min-w-0">
              <h3 className="font-semibold truncate"><Bold text={current.title} /></h3>
              <p className={`text-xs ${muted}`}>{responses.length} respuestas</p>
            </div>
          </div>
          <button type="button" disabled={responses.length === 0} onClick={exportCsv} className={`${btn} disabled:opacity-40`}>
            <Download className="w-4 h-4" /> Exportar a Excel
          </button>
        </div>

        {respLoading ? (
          <div className={`rounded-2xl border p-10 text-center ${surface} ${muted}`}>
            <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Cargando respuestas…
          </div>
        ) : responses.length === 0 ? (
          <div className={`rounded-2xl border p-10 text-center ${surface} ${muted}`}>
            Todavía no hay respuestas. Comparte el link para empezar a recibirlas.
          </div>
        ) : (
          <>
            {choiceFields.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-3">
                {choiceFields.map((f) => {
                  const rows = summaryFor(f);
                  const max = Math.max(1, ...rows.map((r) => r[1]));
                  return (
                    <div key={f.id} className={`rounded-2xl border p-4 ${surface}`}>
                      <h4 className="text-sm font-semibold mb-2 truncate">{f.label}</h4>
                      <div className="space-y-1.5">
                        {rows.map(([val, n]) => (
                          <div key={val} className="text-xs">
                            <div className="flex justify-between mb-0.5">
                              <span className="truncate pr-2">{val}</span>
                              <span className={muted}>{n}</span>
                            </div>
                            <div className={`h-1.5 rounded-full overflow-hidden ${isLight ? "bg-[#1A2219]/10" : "bg-[#8D996E]/15"}`}>
                              <div className="h-full bg-[#8D996E]" style={{ width: `${(n / max) * 100}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className={`rounded-2xl border overflow-hidden ${surface}`}>
              <div className="overflow-auto max-h-[60vh]" data-lenis-prevent>
                <table className="w-full border-collapse text-xs sm:text-sm">
                  <thead className="sticky top-0 z-10">
                    <tr>
                      <th className={`px-3 py-2.5 text-left font-semibold whitespace-nowrap border-b border-r ${headCls} ${gridLine}`}>
                        Fecha
                      </th>
                      {fields.map((f) => (
                        <th key={f.id} className={`min-w-[150px] px-3 py-2.5 text-left font-semibold whitespace-nowrap border-b border-r ${headCls} ${gridLine}`}>
                          {f.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {responses.map((r) => (
                      <tr key={r.id}>
                        <td className={`px-3 py-2 align-top whitespace-nowrap border-b border-r ${gridLine} ${muted}`}>
                          {formatDateTimeBogota(r.created_at)}
                        </td>
                        {fields.map((f) => (
                          <td key={f.id} className={`max-w-[320px] px-3 py-2 align-top border-b border-r ${gridLine}`}>
                            {cell(r, f)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // =================== EDICIÓN (constructor) ===================
  const link = formLink(current);
  return (
    <div className="space-y-4">
      {/* Barra superior */}
      <div className={`rounded-2xl border p-4 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => { setView("list"); setReloadKey((k) => k + 1); }} className={btn}>
            <ArrowLeft className="w-4 h-4" /> Volver
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={current.status}
              onChange={(e) => saveCurrent({ status: e.target.value as FormStatus })}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${inputCls}`}
            >
              <option value="draft">Borrador</option>
              <option value="open">Abierto (recibe respuestas)</option>
              <option value="closed">Cerrado</option>
            </select>
            <button type="button" onClick={() => saveCurrent()} disabled={saving} className={btnPrimary}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Guardar
            </button>
            <button
              type="button"
              onClick={() => deleteForm(current.id, current.title)}
              className={`${btn} !text-red-500`}
              aria-label="Eliminar formulario"
              title="Eliminar formulario"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <input
          value={current.title}
          onChange={(e) => setCurrent({ ...current, title: e.target.value })}
          placeholder="Título del formulario"
          className={`mt-3 w-full rounded-xl border px-3.5 py-2.5 text-base font-semibold focus:outline-none ${inputCls}`}
        />
        <textarea
          value={current.description}
          onChange={(e) => setCurrent({ ...current, description: e.target.value })}
          placeholder="Descripción o instrucciones (opcional)"
          rows={2}
          className={`mt-2 w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${inputCls}`}
        />

        <div className={`mt-3 flex flex-wrap items-center gap-2 text-xs ${muted}`}>
          {current.status === "open" ? (
            <>
              <Link2 className="w-4 h-4" />
              <a href={link} target="_blank" rel="noopener noreferrer" className="font-mono break-all hover:underline">{link}</a>
              <button type="button" onClick={() => copyLink(link)} className={`${btn} !py-1`}>
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? "Copiado" : "Copiar"}
              </button>
              <button type="button" onClick={() => setSharing({ title: current.title, token: current.token, slug: current.slug })} className={`${btn} !py-1`}>
                <Share2 className="w-3.5 h-3.5" /> Compartir
              </button>
            </>
          ) : (
            <span>Pon el formulario en «Abierto» para obtener el link y recibir respuestas.</span>
          )}
          <FormSlug key={current.id} formId={current.id} slug={current.slug} isLight={isLight} onSaved={(slug) => setCurrent((c) => (c ? { ...c, slug } : c))} />
          {savedAt && <span className="ml-auto">Guardado ✓</span>}
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-400" role="alert">
          {error}
        </p>
      )}

      {/* Campos */}
      <div className="space-y-3">
        {current.schema.map((f, idx) => (
          <FieldEditor
            key={f.id}
            formId={current.id}
            field={f}
            schema={current.schema}
            first={idx === 0}
            last={idx === current.schema.length - 1}
            isLight={isLight}
            onPatch={(patch) => patchField(f.id, patch)}
            onRules={(update) => patchRules(f.id, update)}
            onRemove={() => removeFieldById(f.id)}
            onMove={(dir) => moveField(f.id, dir)}
          />
        ))}
        {current.schema.length === 0 && (
          <div className={`rounded-2xl border border-dashed p-8 text-center ${surface} ${muted}`}>
            Agrega tu primera pregunta abajo.
          </div>
        )}
      </div>

      {/* Agregar campo */}
      <div className={`rounded-2xl border p-4 ${surface}`}>
        <p className={`text-xs font-semibold mb-2 ${muted}`}>Agregar campo</p>
        <div className="flex flex-wrap gap-2">
          {FIELD_TYPES.map((t) => (
            <button key={t.type} type="button" onClick={() => addField(newField(t.type))} className={`${btn} !py-1.5`}>
              <Plus className="w-3.5 h-3.5" /> {t.label}
            </button>
          ))}
          <button type="button" onClick={() => addField(sourceField())} title="Pregunta lista: Instagram, Facebook, TikTok y página web. Las opciones se pueden cambiar." className={`${btn} !py-1.5`}>
            <Plus className="w-3.5 h-3.5" /> ¿Por dónde llegaste?
          </button>
        </div>
      </div>
      {shareBox}
    </div>
  );
}

// ---------- Editor de un campo ----------
function FieldEditor({
  formId,
  field,
  schema,
  first,
  last,
  isLight,
  onPatch,
  onRules,
  onRemove,
  onMove,
}: {
  formId: string;
  field: FormField;
  schema: FormField[];
  first: boolean;
  last: boolean;
  isLight: boolean;
  onPatch: (patch: Partial<FormField>) => void;
  onRules: (update: (rules: FormRule[]) => FormRule[]) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";
  const iconBtn = "w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/10 cursor-pointer disabled:opacity-30";
  const options = field.options ?? [];
  // Al quitar una opción se van también las condiciones que dependían de ella.
  const setOptions = (next: typeof options) =>
    onPatch({ options: next, rules: field.rules?.filter((r) => next.some((o) => o.id === r.value)) });
  const here = schema.findIndex((f) => f.id === field.id);
  const shownBy = schema.slice(0, here).filter((f) => f.rules?.some((r) => r.action === "show" && r.targets.includes(field.id)));

  return (
    <div className={`rounded-2xl border p-4 ${surface} ${shownBy.length ? "!border-l-4 !border-l-[#8D996E]" : ""}`}>
      {shownBy.length > 0 && (
        <p className="mb-2 text-[11px] font-semibold text-[#8D996E] inline-flex items-center gap-1.5">
          <Split className="w-3.5 h-3.5 shrink-0" /> <span>Aparece según la respuesta de:</span> <span>{shownBy.map((f) => f.label).join(", ")}</span>
        </p>
      )}
      <div className="flex flex-wrap sm:flex-nowrap items-start gap-2">
        <div className="flex-1 min-w-[12rem]">
          <input
            value={field.label}
            onChange={(e) => onPatch({ label: e.target.value })}
            placeholder={field.type === "section" ? "Título de la sección" : "Escribe la pregunta"}
            className={`w-full rounded-xl border px-3 py-2 text-sm font-semibold focus:outline-none ${inputCls}`}
          />
        </div>
        <select
          value={field.type}
          onChange={(e) => {
            const type = e.target.value as FormFieldType;
            onPatch({
              type,
              rules: undefined,
              options: typeHasOptions(type) ? (field.options ?? [{ id: uid(), label: "Opción 1" }]) : undefined,
            });
          }}
          className={`shrink-0 rounded-xl border px-2.5 py-2 text-xs font-semibold cursor-pointer ${inputCls}`}
        >
          {FIELD_TYPES.map((t) => (
            <option key={t.type} value={t.type}>{t.label}</option>
          ))}
        </select>
        <div className="flex shrink-0">
          <button type="button" onClick={() => onMove(-1)} disabled={first} className={iconBtn} aria-label="Subir">
            <ChevronUp className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={last} className={iconBtn} aria-label="Bajar">
            <ChevronDown className="w-4 h-4" />
          </button>
          <button type="button" onClick={onRemove} className={`${iconBtn} text-red-500`} aria-label="Eliminar campo">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {field.type !== "section" && (
        <input
          value={field.help ?? ""}
          onChange={(e) => onPatch({ help: e.target.value })}
          placeholder="Texto de ayuda (opcional)"
          className={`mt-2 w-full rounded-xl border px-3 py-1.5 text-xs focus:outline-none ${inputCls}`}
        />
      )}

      {typeHasOptions(field.type) && (
        <div className="mt-3 space-y-2">
          {options.map((opt, i) => (
            <div key={opt.id} className="flex items-center gap-2">
              <span className={`text-xs ${muted} w-5 text-right`}>{i + 1}.</span>
              <input
                value={opt.label}
                onChange={(e) => setOptions(options.map((o) => (o.id === opt.id ? { ...o, label: e.target.value } : o)))}
                className={`flex-1 rounded-lg border px-3 py-1.5 text-sm focus:outline-none ${inputCls}`}
              />
              <button
                type="button"
                onClick={() => setOptions(options.filter((o) => o.id !== opt.id))}
                disabled={options.length <= 1}
                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/10 cursor-pointer disabled:opacity-30"
                aria-label="Quitar opción"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setOptions([...options, { id: uid(), label: `Opción ${options.length + 1}` }])}
            className={`text-xs font-semibold inline-flex items-center gap-1 ${muted} hover:opacity-80 cursor-pointer`}
          >
            <Plus className="w-3.5 h-3.5" /> Agregar opción
          </button>
        </div>
      )}

      {field.type !== "section" && (
        <label className={`mt-3 inline-flex items-center gap-2 text-xs font-medium cursor-pointer ${muted}`}>
          <input
            type="checkbox"
            checked={!!field.required}
            onChange={(e) => onPatch({ required: e.target.checked })}
            className="w-4 h-4 accent-[#A45D41]"
          />
          Obligatorio
        </label>
      )}

      {field.type !== "section" && (
        <FormRules formId={formId} field={field} schema={schema} isLight={isLight} onChange={onRules} />
      )}
    </div>
  );
}
