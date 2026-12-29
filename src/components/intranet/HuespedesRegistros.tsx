"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Loader2, Mail, RefreshCw, Search, X } from "lucide-react";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { formatDateTimeBogota, intranetFetch, type RegistroHospedaje } from "@/lib/intranet";

type Column = {
  key: string;
  label: string;
  width: string;
  value: (r: RegistroHospedaje) => string;
};

const yesNo = (v: boolean) => (v ? "Sí" : "No");
const fechaCorta = (iso: string) => (iso ? iso.slice(0, 10) : "");

const COLUMNS: Column[] = [
  { key: "created_at", label: "Recibido", width: "min-w-[150px]", value: (r) => formatDateTimeBogota(r.created_at) },
  { key: "full_name", label: "Nombre completo", width: "min-w-[190px]", value: (r) => r.full_name },
  { key: "doc", label: "Documento", width: "min-w-[150px]", value: (r) => [r.doc_type, r.doc_number].filter(Boolean).join(" ") },
  { key: "phone", label: "Celular / WhatsApp", width: "min-w-[140px]", value: (r) => r.phone },
  { key: "email", label: "Correo", width: "min-w-[210px]", value: (r) => r.email },
  { key: "city", label: "Ciudad", width: "min-w-[120px]", value: (r) => r.city },
  { key: "chalet", label: "Chalet", width: "min-w-[130px]", value: (r) => r.chalet },
  { key: "check_in", label: "Llegada", width: "min-w-[110px]", value: (r) => fechaCorta(r.check_in) },
  { key: "check_out", label: "Salida", width: "min-w-[110px]", value: (r) => fechaCorta(r.check_out) },
  { key: "guests", label: "Huéspedes", width: "min-w-[90px]", value: (r) => (r.guests == null ? "" : String(r.guests)) },
  { key: "accept_rules", label: "Acepta reglamento", width: "min-w-[130px]", value: (r) => yesNo(r.accept_rules) },
  { key: "data_consent", label: "Autoriza datos", width: "min-w-[120px]", value: (r) => yesNo(r.data_consent) },
  { key: "source", label: "Origen", width: "min-w-[160px]", value: (r) => r.source },
];

/** CSV con «;» y BOM: Excel en español lo abre en columnas y con tildes. */
function downloadCsv(rows: RegistroHospedaje[]) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = [
    COLUMNS.map((c) => esc(c.label)).join(";"),
    ...rows.map((r) => COLUMNS.map((c) => esc(c.value(r))).join(";")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `Registro_Huespedes_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function HuespedesRegistros({ isLight }: { isLight: boolean }) {
  const [rows, setRows] = useState<RegistroHospedaje[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<RegistroHospedaje | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await intranetFetch<{ ok: boolean; registros: RegistroHospedaje[] }>(
          "/api/formularios/hospedaje"
        );
        if (active) {
          setRows(data.registros || []);
          setError(null);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Error cargando los registros.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => COLUMNS.some((c) => c.value(r).toLowerCase().includes(q)));
  }, [rows, query]);

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";
  const headCls = isLight ? "bg-[#EEF0E6] text-[#1A2219]" : "bg-[#243022] text-[#F5F2ED]";
  const rowCls = isLight
    ? "odd:bg-white even:bg-[#F7F5EE] hover:bg-[#E9EDDD]"
    : "odd:bg-[#1B251A] even:bg-[#182117] hover:bg-[#2A3627]";
  const gridLine = isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15";

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
        <label className={`flex items-center gap-2 flex-1 rounded-xl border px-3 ${inputCls}`}>
          <Search className={`w-4 h-4 shrink-0 ${muted}`} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, documento, celular, chalet…"
            className="w-full bg-transparent py-2.5 text-sm focus:outline-none"
          />
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReloadKey((k) => k + 1);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${inputCls}`}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
          </button>
          <button
            type="button"
            disabled={visible.length === 0}
            onClick={() => downloadCsv(visible)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-40 ${inputCls}`}
          >
            <Download className="w-4 h-4" /> Exportar a Excel
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-400" role="alert">
          {error}
        </p>
      )}

      <div className={`rounded-2xl border overflow-hidden ${surface}`}>
        <div className="overflow-auto max-h-[70vh]" data-lenis-prevent>
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead className="sticky top-0 z-20">
              <tr>
                <th className={`sticky left-0 z-30 w-10 px-2 py-2.5 text-center font-mono font-normal border-b border-r ${headCls} ${gridLine}`}>
                  #
                </th>
                {COLUMNS.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className={`${c.width} px-3 py-2.5 text-left font-semibold whitespace-nowrap border-b border-r ${headCls} ${gridLine}`}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 1} className={`px-4 py-10 text-center ${muted}`}>
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Cargando registros…
                  </td>
                </tr>
              )}
              {!loading && visible.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 1} className={`px-4 py-10 text-center ${muted}`}>
                    {rows.length === 0
                      ? "Todavía no hay registros de huéspedes."
                      : "Ningún registro coincide con la búsqueda."}
                  </td>
                </tr>
              )}
              {visible.map((r, i) => (
                <tr key={r.id} onClick={() => setSelected(r)} className={`cursor-pointer ${rowCls}`}>
                  <td className={`sticky left-0 z-10 px-2 py-2 text-center font-mono border-b border-r ${headCls} ${gridLine}`}>
                    {i + 1}
                  </td>
                  {COLUMNS.map((c) => (
                    <td
                      key={c.key}
                      className={`${c.width} max-w-[320px] px-3 py-2 align-top border-b border-r truncate ${gridLine}`}
                      title={c.value(r)}
                    >
                      {c.value(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`px-4 py-2 text-[11px] border-t ${muted} ${gridLine}`}>
          {visible.length} de {rows.length} registros · Toca una fila para ver la ficha completa.
        </p>
      </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Ficha de ${selected.full_name}`}
          data-lenis-prevent
          className="fixed inset-0 z-[120] flex items-stretch sm:items-center justify-center bg-black/60 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className={`w-full max-w-lg sm:rounded-2xl border flex flex-col h-[100dvh] sm:h-auto sm:max-h-[90dvh] ${surface}`}>
            <div className={`flex items-start justify-between gap-3 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3 border-b ${gridLine}`}>
              <div>
                <h3 className="text-base font-semibold">{selected.full_name}</h3>
                <p className={`text-xs ${muted}`}>{formatDateTimeBogota(selected.created_at)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Cerrar ficha"
                className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center hover:bg-black/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
              <div className="flex flex-wrap gap-2">
                {selected.phone && (
                  <a
                    href={`https://wa.me/${selected.phone.length === 10 ? `57${selected.phone}` : selected.phone}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#25D366] text-[#121B12] text-xs font-semibold"
                  >
                    <WhatsAppIcon className="w-4 h-4" /> WhatsApp
                  </a>
                )}
                {selected.email && (
                  <a
                    href={`mailto:${selected.email}`}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold ${inputCls}`}
                  >
                    <Mail className="w-4 h-4" /> Correo
                  </a>
                )}
              </div>
              <dl className="space-y-2.5">
                {COLUMNS.filter((c) => c.key !== "full_name" && c.key !== "created_at").map((c) => {
                  const v = c.value(selected);
                  if (!v) return null;
                  return (
                    <div key={c.key} className={`pb-2.5 border-b ${gridLine}`}>
                      <dt className={`text-[11px] uppercase tracking-wider font-mono ${muted}`}>{c.label}</dt>
                      <dd className="text-sm whitespace-pre-wrap break-words">{v}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
