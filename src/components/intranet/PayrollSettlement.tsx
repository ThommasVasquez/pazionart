"use client";

import { useEffect, useState } from "react";
import { FileText, Loader2, Printer } from "lucide-react";
import { CONTRACT_TYPE_LABELS, formatCop, getTodayBogota, intranetFetch, type EmployeeRecord } from "@/lib/intranet";
import type { Tone } from "./PayrollPeriods";
import { LETTERHEAD_CSS, docNumberLine, letterheadFoot, letterheadTop, verificationBlock, type IssuedDoc } from "@/lib/letterhead";

interface Settlement {
  employeeId: string;
  fullName: string;
  documentType: string;
  documentNumber: string;
  jobTitle: string;
  contractType: EmployeeRecord["contractType"];
  startDate: string;
  endDate: string | null;
  date: string;
  cause: string;
  causeLabel: string;
  causes: Record<string, string>;
  monthlyPayCop: number;
  service: { years: number; months: number; days: number };
  lines: Array<{ label: string; detail: string; amount: number }>;
  total: number;
  notes: string[];
  issued?: IssuedDoc | null;
}

interface Certificate {
  year: string;
  periods: number;
  employer: { name: string; nit: string; city: string; address: string };
  employee: { fullName: string; documentType: string; documentNumber: string; contractType: string };
  values: Record<"salaries" | "fees" | "commissions" | "prestaciones" | "other" | "interests" | "severance" | "gross" | "health" | "pension" | "voluntary" | "withholding" | "tips", number>;
  issuedAt: string;
  issued?: IssuedDoc | null;
}

const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const STYLE = `body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1A2219;margin:0;font-size:13px}
h1{font-size:17px;margin:0}.sub{color:#5A6258;margin:2px 0 16px}table{width:100%;border-collapse:collapse;margin:10px 0}
th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#5A6258;border-bottom:1px solid #ccc;padding:6px 0}
td{padding:6px 0;border-bottom:1px solid #eee;vertical-align:top}.n{text-align:right;white-space:nowrap}.d{color:#777;font-size:11px}
.tot td{font-weight:700;border-bottom:none;font-size:15px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;margin-bottom:12px}
.grid b{color:#5A6258;font-weight:500;display:inline-block;min-width:120px}.note{color:#666;font-size:11px;margin:4px 0}
.sign{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:56px}.sign div{border-top:1px solid #999;padding-top:6px;color:#5A6258;font-size:11px}
h2{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#A45D41;margin:18px 0 4px}`;

/** Abre la ventana antes de esperar al servidor (si no, el navegador la bloquea) y luego escribe el documento. */
async function printAsync(build: () => Promise<string>) {
  const w = window.open("", "_blank", "width=840,height=1000");
  if (!w) return;
  w.document.write("<p style='font-family:sans-serif;color:#666;padding:24px'>Preparando el documento…</p>");
  let html: string;
  try {
    html = await build();
  } catch (e) {
    w.close();
    window.alert((e as Error).message);
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}

function fmt(iso: string) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

async function settlementHtml(s: Settlement) {
  const verify = await verificationBlock(s.issued);
  const svc = [s.service.years && `${s.service.years} año(s)`, s.service.months && `${s.service.months} mes(es)`, `${s.service.days} día(s)`].filter(Boolean).join(", ");
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Liquidación ${esc(s.fullName)}</title><style>${STYLE}${LETTERHEAD_CSS}</style></head><body>${letterheadTop()}<div class="lh-body">
<h1>Liquidación de contrato de trabajo</h1>${docNumberLine(s.issued)}<p class="sub">Fecha de retiro: ${fmt(s.date)} · ${esc(s.causeLabel)}</p>
<div class="grid"><div><b>Nombre</b>${esc(s.fullName)}</div><div><b>Documento</b>${esc(s.documentType)} ${esc(s.documentNumber || "—")}</div>
<div><b>Cargo</b>${esc(s.jobTitle || "—")}</div><div><b>Contrato</b>${esc(CONTRACT_TYPE_LABELS[s.contractType])}</div>
<div><b>Ingreso</b>${fmt(s.startDate)}</div><div><b>Tiempo de servicio</b>${esc(svc)}</div>
<div><b>Salario mensual</b>${formatCop(s.monthlyPayCop)}</div></div>
<table><tr><th>Concepto</th><th class="n">Valor</th></tr>${s.lines.map((l) => `<tr><td>${esc(l.label)}<div class="d">${esc(l.detail)}</div></td><td class="n">${formatCop(l.amount)}</td></tr>`).join("")}
<tr class="tot"><td>Total liquidación</td><td class="n">${formatCop(s.total)}</td></tr></table>
${s.notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}
<div class="sign"><div>Firma Pazionart</div><div>Recibí a satisfacción · ${esc(s.fullName)}</div></div>${verify}</div>${letterheadFoot()}</body></html>`;
}

async function certificateHtml(c: Certificate) {
  const verify = await verificationBlock(c.issued);
  const v = c.values;
  const row = (label: string, amount: number) => `<tr><td>${esc(label)}</td><td class="n">${formatCop(amount)}</td></tr>`;
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Certificado ${c.year} ${esc(c.employee.fullName)}</title><style>${STYLE}${LETTERHEAD_CSS}</style></head><body>${letterheadTop({ legalName: c.employer.name, nit: c.employer.nit })}<div class="lh-body">
<h1>Certificado de ingresos y retenciones por rentas de trabajo y de pensiones</h1>${docNumberLine(c.issued)}<p class="sub">Año gravable ${c.year} · Formulario 220</p>
<h2>Retenedor</h2><div class="grid"><div><b>Razón social</b>${esc(c.employer.name || "____________________")}</div><div><b>NIT</b>${esc(c.employer.nit || "__________")}</div>
<div><b>Ciudad</b>${esc(c.employer.city || "—")}</div></div>
<h2>Trabajador</h2><div class="grid"><div><b>Nombre</b>${esc(c.employee.fullName)}</div><div><b>Documento</b>${esc(c.employee.documentType)} ${esc(c.employee.documentNumber || "—")}</div>
<div><b>Período</b>01/01/${c.year} a 31/12/${c.year}</div><div><b>Expedición</b>${fmt(c.issuedAt)}</div></div>
<h2>Ingresos</h2><table>${row("Pagos por salarios", v.salaries)}${v.fees ? row("Pagos por honorarios", v.fees) : ""}${row("Pagos por comisiones", v.commissions)}${row("Pagos por prestaciones sociales (prima y vacaciones)", v.prestaciones)}${row("Otros pagos (auxilio de transporte y pagos no salariales)", v.other)}${row("Cesantías e intereses pagados al trabajador", v.interests)}${row("Cesantías consignadas al fondo", v.severance)}
<tr class="tot"><td>Total ingresos brutos</td><td class="n">${formatCop(v.gross)}</td></tr></table>
<h2>Aportes y retención</h2><table>${row("Aportes obligatorios a salud", v.health)}${row("Aportes obligatorios a pensión y solidaridad pensional", v.pension)}${row("Aportes voluntarios a pensión y AFC", v.voluntary)}
<tr class="tot"><td>Valor de la retención en la fuente</td><td class="n">${formatCop(v.withholding)}</td></tr></table>
${v.tips ? `<p class="note">Propinas recibidas y repartidas en el año, que no son salario (Ley 1935 de 2018): ${formatCop(v.tips)}.</p>` : ""}
<p class="note">Calculado con ${c.periods} quincena(s) cerrada(s) y los pagos de prestaciones registrados en la intranet. La DIAN publica cada año el formato oficial del formulario 220: el contador lo valida y lo firma.</p>
<div class="sign"><div>Firma del retenedor</div><div></div></div>${verify}</div>${letterheadFoot()}</body></html>`;
}

export async function openCertificate(employeeId: string, year: string) {
  await printAsync(async () => {
    const d = await intranetFetch<{ certificate: Certificate }>(`/api/payroll/certificate/${employeeId}?year=${year}`);
    return certificateHtml(d.certificate);
  });
}

export function SettlementTab({ tone, employees }: { tone: Tone; employees: EmployeeRecord[] }) {
  const workers = employees.filter((e) => e.contractType !== "prestacion");
  const [empId, setEmpId] = useState(workers[0]?.id || "");
  const [date, setDate] = useState(getTodayBogota());
  const [cause, setCause] = useState("renuncia");
  const [loaded, setLoaded] = useState<{ key: string; data: Settlement | null; error: string | null } | null>(null);
  const thisYear = Number(getTodayBogota().slice(0, 4));
  const [year, setYear] = useState(String(thisYear - 1));
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field} ${tone.isLight ? "" : "[color-scheme:dark]"}`;

  const key = `${empId}|${date}|${cause}`;
  useEffect(() => {
    if (!empId) return;
    let active = true;
    intranetFetch<{ settlement: Settlement }>(`/api/payroll/settlement/${empId}?date=${date}&cause=${cause}`)
      .then((d) => active && setLoaded({ key: `${empId}|${date}|${cause}`, data: d.settlement, error: null }))
      .catch((e: Error) => active && setLoaded({ key: `${empId}|${date}|${cause}`, data: null, error: e.message }));
    return () => {
      active = false;
    };
  }, [empId, date, cause]);
  const busy = loaded?.key !== key;
  const data = loaded?.data || null;
  const error = busy ? null : loaded?.error || null;

  if (!workers.length) return <p className={`text-sm ${tone.muted}`}>No hay fichas de empleados con contrato laboral.</p>;
  return (
    <div className="space-y-5 max-w-3xl">
      <label className="block max-w-sm">
        <span className={`block text-[11px] mb-1 ${tone.muted}`}>Persona</span>
        <select
          value={empId}
          onChange={(e) => {
            setEmpId(e.target.value);
            const next = workers.find((w) => w.id === e.target.value);
            if (next?.status === "retirado" && next.exitDate) setDate(next.exitDate);
          }}
          className={field}
        >
          {workers.map((e) => (
            <option key={e.id} value={e.id}>
              {e.fullName}
              {e.status === "retirado" ? " (retirada)" : ""}
            </option>
          ))}
        </select>
      </label>

      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <div>
          <p className="text-sm font-semibold font-sans">Liquidación de contrato</p>
          <p className={`text-xs ${tone.muted}`}>Simula el retiro a una fecha: no cambia la ficha ni registra pagos.</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block">
            <span className={`block text-[11px] mb-1 ${tone.muted}`}>Fecha de retiro</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className={`block text-[11px] mb-1 ${tone.muted}`}>Motivo</span>
            <select value={cause} onChange={(e) => setCause(e.target.value)} className={field}>
              {Object.entries(data?.causes || { renuncia: "Renuncia voluntaria" }).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && <div className="p-2.5 rounded-lg bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}
        {busy && !data ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : data ? (
          <>
            <div className="divide-y divide-[#8D996E]/12">
              {data.lines.length === 0 && <p className={`text-xs ${tone.muted}`}>No hay valores pendientes a esta fecha.</p>}
              {data.lines.map((l) => (
                <div key={l.label} className="flex justify-between gap-3 py-2 text-sm">
                  <span>
                    {l.label}
                    <span className={`block text-[11px] ${tone.muted}`}>{l.detail}</span>
                  </span>
                  <span className="tabular-nums shrink-0">{formatCop(l.amount)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center rounded-xl bg-[#A45D41]/12 px-4 py-3">
              <span className="text-sm font-semibold">Total liquidación</span>
              <span className="text-lg font-bold tabular-nums">{formatCop(data.total)}</span>
            </div>
            {data.notes.map((n) => (
              <p key={n} className={`text-[11px] ${tone.muted}`}>
                {n}
              </p>
            ))}
            <button type="button" onClick={() =>
                void printAsync(async () => {
                  const d = await intranetFetch<{ settlement: Settlement }>(`/api/payroll/settlement/${empId}?date=${date}&cause=${cause}&issue=1`);
                  return settlementHtml(d.settlement);
                })
              } className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5B6D49] hover:bg-[#6c8057] text-[#F5F2ED] text-xs font-semibold cursor-pointer">
              <Printer className="w-4 h-4" /> Imprimir o guardar PDF
            </button>
          </>
        ) : null}
      </div>

      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <div>
          <p className="text-sm font-semibold font-sans">Certificado de ingresos y retenciones (formulario 220)</p>
          <p className={`text-xs ${tone.muted}`}>Se entrega a cada empleado cada año, antes de la fecha que fija la DIAN. Usa las quincenas cerradas y los pagos de prestaciones registrados.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="block">
            <span className={`block text-[11px] mb-1 ${tone.muted}`}>Año</span>
            <select value={year} onChange={(e) => setYear(e.target.value)} className={field}>
              {[thisYear, thisYear - 1, thisYear - 2, thisYear - 3].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => void openCertificate(empId, year)} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer">
            <FileText className="w-4 h-4" /> Generar certificado
          </button>
        </div>
      </div>
    </div>
  );
}
