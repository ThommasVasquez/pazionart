"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Download,
  ExternalLink,
  Images,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { CENA_GALLERY_PATH } from "@/lib/cena";
import {
  formatDateTimeBogota,
  intranetFetch,
  type CenaRegistro,
  type PazionartUser,
} from "@/lib/intranet";
import HuespedesRegistros from "./HuespedesRegistros";
import FormsManager from "./FormsManager";

interface CenaSectionProps {
  user: PazionartUser;
  isLight: boolean;
}

type Column = {
  key: keyof CenaRegistro;
  label: string;
  width: string;
  format?: (r: CenaRegistro) => string;
};

const yesNo = (v: boolean) => (v ? "Sí" : "No");
const withOther = (main: string, other: string) =>
  [main, other && `Otro: ${other}`].filter(Boolean).join(" · ");

/** Columnas en el mismo orden que el CSV que se guarda en Powermail Drive. */
const COLUMNS: Column[] = [
  { key: "created_at", label: "Fecha", width: "min-w-[150px]", format: (r) => formatDateTimeBogota(r.created_at) },
  { key: "full_name", label: "Nombre completo", width: "min-w-[190px]" },
  { key: "phone", label: "Celular / WhatsApp", width: "min-w-[140px]" },
  { key: "email", label: "Correo", width: "min-w-[210px]" },
  { key: "city", label: "Ciudad", width: "min-w-[120px]" },
  { key: "participation_types", label: "¿Cómo participó?", width: "min-w-[170px]", format: (r) => withOther(r.participation_types, r.participation_other) },
  { key: "company_name", label: "Empresa", width: "min-w-[160px]" },
  { key: "company_role", label: "Cargo", width: "min-w-[130px]" },
  { key: "company_supports", label: "Apoyo (empresa)", width: "min-w-[170px]", format: (r) => withOther(r.company_supports, r.company_support_other) },
  { key: "volunteer_areas", label: "Área (voluntario)", width: "min-w-[190px]", format: (r) => withOther(r.volunteer_areas, r.volunteer_area_other) },
  { key: "participate_again", label: "¿Repetiría?", width: "min-w-[100px]" },
  { key: "contact_preference", label: "Contacto preferido", width: "min-w-[130px]" },
  { key: "comments", label: "Comentarios", width: "min-w-[260px]" },
  { key: "data_consent", label: "Autoriza datos", width: "min-w-[110px]", format: (r) => yesNo(r.data_consent) },
  { key: "photo_consent", label: "Autoriza fotos", width: "min-w-[110px]", format: (r) => yesNo(r.photo_consent) },
  { key: "source", label: "Origen", width: "min-w-[150px]" },
];

const cellText = (col: Column, r: CenaRegistro) =>
  col.format ? col.format(r) : String(r[col.key] ?? "");

const FILTERS = [
  { id: "all", label: "Todos" },
  { id: "voluntario", label: "Voluntarios" },
  { id: "empresa", label: "Empresas" },
  { id: "invitado", label: "Invitados" },
] as const;

const TABS = [
  { id: "forms", label: "Formularios" },
  { id: "huespedes", label: "Registro de huéspedes" },
  { id: "cena", label: "Cena bajo las estrellas" },
] as const;

/** CSV con «;» y BOM: Excel en español lo abre en columnas y con tildes. */
function downloadCsv(rows: CenaRegistro[]) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = [
    COLUMNS.map((c) => esc(c.label)).join(";"),
    ...rows.map((r) => COLUMNS.map((c) => esc(cellText(c, r))).join(";")),
  ];
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `Inscritos_Cena_Bajo_Las_Estrellas_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function CenaSection({ isLight }: CenaSectionProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("forms");
  const [rows, setRows] = useState<CenaRegistro[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [selected, setSelected] = useState<CenaRegistro | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await intranetFetch<{ ok: boolean; registros: CenaRegistro[] }>(
          "/api/cena/registros"
        );
        if (active) {
          setRows(data.registros || []);
          setError(null);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Error cargando los inscritos.");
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
    return rows.filter((r) => {
      if (filter !== "all" && !r.participation_types.toLowerCase().includes(filter)) return false;
      if (!q) return true;
      return COLUMNS.some((c) => cellText(c, r).toLowerCase().includes(q));
    });
  }, [rows, query, filter]);

  const counts = useMemo(
    () => ({
      total: rows.length,
      voluntario: rows.filter((r) => r.participation_types.toLowerCase().includes("voluntario")).length,
      empresa: rows.filter((r) => r.participation_types.toLowerCase().includes("empresa")).length,
      repetiria: rows.filter((r) => r.participate_again === "Sí").length,
    }),
    [rows]
  );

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
      {/* Cabecera: título + pestañas de formularios */}
      <div className={`rounded-2xl border p-4 sm:p-5 ${surface}`}>
        <h2 className="text-lg font-semibold">Formularios</h2>
        <p className={`text-xs sm:text-sm ${muted}`}>
          Crea formularios y consulta sus respuestas; también los registros que llegan desde pazionart.com. Solo visible para el equipo; cada consulta queda en la bitácora.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {TABS.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                tab === tb.id ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : inputCls
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "forms" && <FormsManager isLight={isLight} />}

      {tab === "huespedes" && <HuespedesRegistros isLight={isLight} />}

      {tab === "cena" && (
        <>
      {/* Encabezado y acciones de la cena */}
      <div className={`rounded-2xl border p-4 sm:p-5 ${surface}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold">Cena bajo las estrellas</h3>
            <p className={`text-xs sm:text-sm ${muted}`}>
              Registros de pazionart.com y elarcadelaalianza.org.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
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
            <Link
              href={CENA_GALLERY_PATH}
              target="_blank"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold"
            >
              <Images className="w-4 h-4" /> Galería pública
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </Link>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            ["Inscritos", counts.total],
            ["Voluntarios", counts.voluntario],
            ["Empresas", counts.empresa],
            ["Repetirían", counts.repetiria],
          ].map(([label, value]) => (
            <div key={label} className={`rounded-xl border px-3.5 py-2.5 ${gridLine}`}>
              <dt className={`text-[11px] uppercase tracking-wider font-mono ${muted}`}>{label}</dt>
              <dd className="text-xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Búsqueda y filtros */}
      <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
        <label className={`flex items-center gap-2 flex-1 rounded-xl border px-3 ${inputCls}`}>
          <Search className={`w-4 h-4 shrink-0 ${muted}`} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, correo, celular, empresa…"
            className="w-full bg-transparent py-2.5 text-sm focus:outline-none"
          />
        </label>
        <div className="flex gap-1.5 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                filter === f.id ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : inputCls
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-400" role="alert">
          {error}
        </p>
      )}

      {/* Hoja de cálculo */}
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
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Cargando inscritos…
                  </td>
                </tr>
              )}
              {!loading && visible.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 1} className={`px-4 py-10 text-center ${muted}`}>
                    {rows.length === 0 ? "Todavía no hay inscritos." : "Ningún inscrito coincide con la búsqueda."}
                  </td>
                </tr>
              )}
              {visible.map((r, i) => (
                <tr
                  key={r.id}
                  onClick={() => setSelected(r)}
                  className={`cursor-pointer ${rowCls}`}
                >
                  <td className={`sticky left-0 z-10 px-2 py-2 text-center font-mono border-b border-r ${headCls} ${gridLine}`}>
                    {i + 1}
                  </td>
                  {COLUMNS.map((c) => (
                    <td
                      key={c.key}
                      className={`${c.width} max-w-[320px] px-3 py-2 align-top border-b border-r truncate ${gridLine}`}
                      title={cellText(c, r)}
                    >
                      {cellText(c, r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`px-4 py-2 text-[11px] border-t ${muted} ${gridLine}`}>
          {visible.length} de {rows.length} inscritos · Toca una fila para ver la ficha completa.
        </p>
      </div>
        </>
      )}

      {/* Ficha del inscrito */}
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
                  const v = cellText(c, selected);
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
