"use client";

/** Piezas compartidas de Talento humano. */
export interface Tone {
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
}
export type Row = Record<string, string | number | null>;
export interface Employee {
  id: string;
  name: string;
  area: string;
  jobTitle: string;
  hasUser: boolean;
  hasDoc: boolean;
}
export const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";
export const primary = `${btn} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`;
export const outline = `${btn} border border-[#8D996E]/30`;
export const fmt = (iso: string | number | null) => (iso ? new Date(String(iso).length > 10 ? String(iso) : String(iso) + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" }) : "—");
export const fmtTime = (iso: string | number | null) => (iso ? new Date(String(iso)).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }) : "—");

export function Field({ label, muted, children, wide }: { label: string; muted: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className={`block text-[11px] mb-1 ${muted}`}>{label}</span>
      {children}
    </label>
  );
}

export function Modal({ title, tone, onClose, children }: { title: string; tone: Tone; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-3 ${tone.isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-base font-semibold">{title}</p>
          <button type="button" onClick={onClose} className={`text-sm cursor-pointer ${tone.muted}`} aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function People({ employees, value, onChange, tone, needSign }: { employees: Employee[]; value: string[]; onChange: (v: string[]) => void; tone: Tone; needSign?: boolean }) {
  return (
    <div className={`rounded-xl border p-2 max-h-48 overflow-y-auto ${tone.surface}`}>
      <label className="flex items-center gap-2 text-xs px-1 pb-1 border-b border-[#8D996E]/15 cursor-pointer">
        <input type="checkbox" checked={value.length === employees.length && employees.length > 0} onChange={(e) => onChange(e.target.checked ? employees.filter((x) => !needSign || (x.hasUser && x.hasDoc)).map((x) => x.id) : [])} /> Todo el equipo
      </label>
      {employees.map((x) => {
        const blocked = needSign && (!x.hasUser || !x.hasDoc);
        return (
          <label key={x.id} className={`flex items-center gap-2 text-xs px-1 py-0.5 ${blocked ? "opacity-50" : "cursor-pointer"}`}>
            <input type="checkbox" disabled={blocked} checked={value.includes(x.id)} onChange={(e) => onChange(e.target.checked ? [...value, x.id] : value.filter((v) => v !== x.id))} />
            {x.name} <span className={tone.muted}>{x.jobTitle || x.area}{blocked ? (!x.hasUser ? " · sin cuenta" : " · sin documento en la ficha") : ""}</span>
          </label>
        );
      })}
    </div>
  );
}
