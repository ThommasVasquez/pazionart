"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Briefcase,
  Landmark,
  Loader2,
  Plus,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import {
  CONTRACT_TYPE_LABELS,
  formatCop,
  getTodayBogota,
  intranetFetch,
  type EmployeeRecord,
  type PazionartUser,
  type TeamMember,
} from "@/lib/intranet";
import { MyPayrollPanel, NoveltiesTab, PeriodTab, SettingsTab, type Tone } from "./PayrollPeriods";
import { BenefitsTab } from "./PayrollBenefits";
import { MyFichaExtras } from "./MyFichaExtras";
import { SettlementTab } from "./PayrollSettlement";
import { ElectronicPayrollTab } from "./PayrollElectronic";
import { MyWorkCard } from "./MyWorkCard";
import { MyWorkLife } from "./MyWorkLife";
import { MyTalentPanel, MyCareerFromFicha } from "./TalentSection";
import { TipsTab } from "./PayrollTips";
import Attachments from "./Attachments";

const TABS = [
  { id: "fichas", label: "Fichas" },
  { id: "novedades", label: "Novedades" },
  { id: "quincena", label: "Quincena y desprendibles" },
  { id: "prestaciones", label: "Prestaciones" },
  { id: "propinas", label: "Propinas" },
  { id: "retiros", label: "Liquidación y certificados" },
  { id: "electronica", label: "Nómina electrónica" },
  { id: "parametros", label: "Parámetros" },
] as const;
type TabId = (typeof TABS)[number]["id"];

interface PayrollSectionProps {
  user: PazionartUser;
  team: TeamMember[];
  isLight: boolean;
}

type Draft = Partial<Record<keyof EmployeeRecord, string>>;

const EMPTY_DRAFT: Draft = {
  fullName: "",
  documentType: "CC",
  documentNumber: "",
  contractType: "indefinido",
  jobTitle: "",
  area: "",
  startDate: "",
  monthlyPayCop: "",
  status: "activo",
};

function formatShortDate(iso: string) {
  const d = new Date(iso + "T12:00:00Z");
  return d.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function daysBetween(fromIso: string, toIso: string) {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86400000);
}

function seniority(startIso: string, today: string) {
  const days = daysBetween(startIso, today);
  if (days < 0) return "Ingresa pronto";
  const months = Math.floor(days / 30.44);
  if (months < 1) return `${days} días`;
  if (months < 12) return `${months} ${months === 1 ? "mes" : "meses"}`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return `${y} ${y === 1 ? "año" : "años"}${m ? ` y ${m} ${m === 1 ? "mes" : "meses"}` : ""}`;
}

/** Datos que el contador necesita y todavía faltan en la ficha. */
function missingFields(e: EmployeeRecord): string[] {
  const miss: string[] = [];
  if (!e.documentNumber) miss.push("documento");
  if (!e.monthlyPayCop) miss.push(e.contractType === "prestacion" ? "honorarios" : "salario");
  if (!e.bankAccountNumber) miss.push("cuenta de pago");
  if (e.contractType !== "prestacion") {
    if (!e.eps) miss.push("EPS");
    if (!e.pensionFund) miss.push("pensión");
    if (!e.severanceFund) miss.push("cesantías");
    if (!e.arlRiskLevel) miss.push("riesgo ARL");
  }
  if (e.contractType === "fijo" && !e.endDate) miss.push("fecha de vencimiento");
  return miss;
}

export default function PayrollSection({ user, team, isLight }: PayrollSectionProps) {
  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";

  if (!user.canManagePayroll) return <MyEmployeeRecord surface={surface} muted={muted} isLight={isLight} canViewAll={Boolean(user.canViewAllRecords)} />;
  return <PayrollManager team={team} isLight={isLight} surface={surface} muted={muted} />;
}

/** «Mi ficha laboral» aparte, para quien administra nómina y además tiene ficha propia. */
export function MyPayrollRecord({ isLight, canViewAll = false }: { isLight: boolean; canViewAll?: boolean }) {
  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  return <MyEmployeeRecord surface={surface} muted={muted} isLight={isLight} canViewAll={canViewAll} />;
}

function PayrollManager({
  team,
  isLight,
  surface,
  muted,
}: {
  team: TeamMember[];
  isLight: boolean;
  surface: string;
  muted: string;
}) {
  const [employees, setEmployees] = useState<EmployeeRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"activo" | "retirado">("activo");
  const [tab, setTab] = useState<TabId>("fichas");
  const tone: Tone = {
    isLight,
    surface,
    muted,
    field: isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]",
  };
  const [editing, setEditing] = useState<EmployeeRecord | "new" | null>(null);
  const [today] = useState(getTodayBogota);

  const load = useCallback(async () => {
    try {
      const data = await intranetFetch<{ employees: EmployeeRecord[] }>("/api/payroll/employees");
      setEmployees(data.employees);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    let active = true;
    intranetFetch<{ employees: EmployeeRecord[] }>("/api/payroll/employees")
      .then((data) => active && setEmployees(data.employees))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, []);

  const active = useMemo(() => (employees || []).filter((e) => e.status === "activo"), [employees]);
  const shown = (employees || []).filter((e) => e.status === filter);
  const laborales = active.filter((e) => e.contractType !== "prestacion");
  const contratistas = active.filter((e) => e.contractType === "prestacion");
  const baseMonthly = active.reduce((sum, e) => sum + (e.monthlyPayCop || 0), 0);
  const expiring = active.filter(
    (e) => e.contractType === "fijo" && e.endDate && daysBetween(today, e.endDate) <= 45
  );
  const incomplete = active.filter((e) => missingFields(e).length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Nómina</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            La intranet prepara fichas, novedades y quincenas; el contador valida y reporta la nómina electrónica a la DIAN.
          </p>
        </div>
        {tab === "fichas" && <button
          type="button"
          onClick={() => setEditing("new")}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Nueva ficha
        </button>}
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-[#8D996E]/20">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px cursor-pointer ${
              tab === t.id ? "border-[#A45D41] text-[#A45D41]" : `border-transparent ${muted}`
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "novedades" && <NoveltiesTab tone={tone} employees={employees || []} />}
      {tab === "quincena" && <PeriodTab tone={tone} />}
      {tab === "prestaciones" && <BenefitsTab tone={tone} />}
      {tab === "propinas" && <TipsTab tone={tone} />}
      {tab === "retiros" && <SettlementTab tone={tone} employees={employees || []} />}
      {tab === "electronica" && <ElectronicPayrollTab tone={tone} />}
      {tab === "parametros" && <SettingsTab tone={tone} />}

      {tab === "fichas" && (<>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Personas activas", value: String(active.length) },
          { label: "Con contrato laboral", value: String(laborales.length) },
          { label: "Prestación de servicios", value: String(contratistas.length) },
          { label: "Salarios y honorarios / mes", value: formatCop(baseMonthly), hint: "Base, sin prestaciones ni seguridad social" },
        ].map((k) => (
          <div key={k.label} className={`rounded-2xl border p-4 ${surface}`} title={k.hint}>
            <p className={`text-[11px] uppercase tracking-wider ${muted}`}>{k.label}</p>
            <p className="text-xl font-semibold mt-1">{employees ? k.value : "…"}</p>
          </div>
        ))}
      </div>

      {(expiring.length > 0 || incomplete.length > 0) && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-1.5 text-xs">
          {expiring.map((e) => {
            const d = daysBetween(today, e.endDate as string);
            return (
              <p key={"x" + e.id} className="flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-amber-500 shrink-0" />
                <span>
                  <b>{e.fullName}</b>: su contrato a término fijo{" "}
                  {d < 0 ? `venció el ${formatShortDate(e.endDate as string)}` : `vence el ${formatShortDate(e.endDate as string)} (en ${d} días)`}.
                  {d >= 30 ? " Si no se renueva, hay que avisarle por escrito con 30 días de anticipación." : " Ya pasó el plazo de preaviso de 30 días: revisa con el contador."}
                </span>
              </p>
            );
          })}
          {incomplete.length > 0 && (
            <p className="flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-amber-500 shrink-0" />
              <span>
                {incomplete.length === 1 ? "A 1 ficha le faltan datos" : `A ${incomplete.length} fichas les faltan datos`} que el contador necesita para liquidar.
              </span>
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>
      )}

      <div className="flex gap-2">
        {(["activo", "retirado"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
              filter === f ? "bg-[#5B6D49] text-[#F5F2ED] border-[#5B6D49]" : `border-[#8D996E]/25 ${muted}`
            }`}
          >
            {f === "activo" ? "Activos" : "Retirados"}
          </button>
        ))}
      </div>

      {!employees ? (
        <div className={`flex items-center gap-2 text-sm ${muted}`}>
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando…
        </div>
      ) : shown.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${surface} ${muted}`}>
          {filter === "activo" ? "Todavía no hay fichas. Crea la primera con «Nueva ficha»." : "No hay personas retiradas."}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {shown.map((e) => {
            const miss = missingFields(e);
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => setEditing(e)}
                className={`text-left flex flex-col justify-start items-stretch rounded-2xl border p-4 space-y-2 cursor-pointer hover:border-[#A45D41]/50 transition-colors ${surface}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{e.fullName}</p>
                    <p className={`text-xs truncate ${muted}`}>
                      {[e.jobTitle, e.area].filter(Boolean).join(" · ") || "Sin cargo"}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                      e.contractType === "prestacion" ? "bg-[#A45D41]/15 text-[#A45D41]" : "bg-[#8D996E]/18 text-[#8D996E]"
                    }`}
                  >
                    {CONTRACT_TYPE_LABELS[e.contractType]}
                  </span>
                </div>
                <div className={`flex flex-wrap gap-x-3 gap-y-1 text-xs ${muted}`}>
                  <span>Desde {formatShortDate(e.startDate)} · {seniority(e.startDate, today)}</span>
                  {e.monthlyPayCop > 0 && <span className="font-medium text-current">{formatCop(e.monthlyPayCop)}/mes</span>}
                  {e.userName && <span>· Cuenta: {e.userName}</span>}
                </div>
                {miss.length > 0 && e.status === "activo" && (
                  <p className="text-[11px] text-amber-500">Falta: {miss.join(", ")}</p>
                )}
              </button>
            );
          })}
        </div>
      )}

      </>)}

      {editing && (
        <EmployeeForm
          record={editing === "new" ? null : editing}
          team={team}
          takenUserIds={new Set((employees || []).filter((e) => e.userId && (editing === "new" || e.id !== editing.id)).map((e) => e.userId as string))}
          isLight={isLight}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function toDraft(r: EmployeeRecord | null): Draft {
  if (!r) return { ...EMPTY_DRAFT };
  const d: Draft = {};
  for (const [k, v] of Object.entries(r)) d[k as keyof EmployeeRecord] = v === null || v === undefined ? "" : String(v);
  return d;
}

function EmployeeForm({
  record,
  team,
  takenUserIds,
  isLight,
  onClose,
  onSaved,
}: {
  record: EmployeeRecord | null;
  team: TeamMember[];
  takenUserIds: Set<string>;
  isLight: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(record));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof EmployeeRecord) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));
  const isContractor = draft.contractType === "prestacion";

  const field = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED] [color-scheme:dark]";
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";

  const save = async () => {
    setSaving(true);
    setError(null);
    const original = toDraft(record);
    const body: Record<string, string | number | null> = {};
    for (const [k, v] of Object.entries(draft)) {
      if (["id", "userName", "updatedAt"].includes(k)) continue;
      if (record && original[k as keyof EmployeeRecord] === v) continue;
      if (k === "monthlyPayCop") body[k] = Number(String(v).replace(/\D/g, "")) || 0;
      else if (["weeklyHours", "arlRiskLevel"].includes(k)) body[k] = v ? Number(v) : null;
      else if (["rfHousingCop", "rfHealthCop", "rfVoluntaryCop"].includes(k)) body[k] = Number(String(v).replace(/\D/g, "")) || 0;
      else if (["birthDate", "endDate", "exitDate", "userId"].includes(k)) body[k] = v || null;
      else body[k] = v ?? "";
    }
    try {
      if (record) {
        await intranetFetch(`/api/payroll/employees/${record.id}`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        await intranetFetch("/api/payroll/employees", { method: "POST", body: JSON.stringify(body) });
      }
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const input = (k: keyof EmployeeRecord, label: string, opts: { type?: string; placeholder?: string; span?: boolean; inputMode?: "numeric" | "tel" | "email" } = {}) => (
    <label className={`block ${opts.span ? "sm:col-span-2" : ""}`}>
      <span className={`block text-[11px] mb-1 ${muted}`}>{label}</span>
      <input
        type={opts.type || "text"}
        inputMode={opts.inputMode}
        placeholder={opts.placeholder}
        value={draft[k] ?? ""}
        onChange={(e) => set(k)(e.target.value)}
        className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:border-[#A45D41]/60 ${field}`}
      />
    </label>
  );
  const select = (k: keyof EmployeeRecord, label: string, options: Array<[string, string]>) => (
    <label className="block">
      <span className={`block text-[11px] mb-1 ${muted}`}>{label}</span>
      <select
        value={draft[k] ?? ""}
        onChange={(e) => set(k)(e.target.value)}
        className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${field}`}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
  const group = (icon: React.ReactNode, title: string, children: React.ReactNode, hint?: string) => (
    <fieldset className="space-y-3">
      <legend className="flex items-center gap-2 text-sm font-semibold mb-2">
        {icon} {title}
      </legend>
      {hint && <p className={`text-[11px] -mt-1 ${muted}`}>{hint}</p>}
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );

  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Ficha laboral">
      <div className={`w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border p-5 sm:p-6 space-y-6 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold font-sans">{record ? record.fullName : "Nueva ficha laboral"}</p>
            <p className={`text-xs ${muted}`}>La ven quien lleva la nómina y quienes tienen «Ver la ficha laboral de todos». Cada persona ve la suya.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {group(<UserRound className="w-4 h-4 text-[#A45D41]" />, "Persona", <>
          {input("fullName", "Nombre completo *", { span: true })}
          {select("documentType", "Tipo de documento", [["CC", "Cédula de ciudadanía"], ["CE", "Cédula de extranjería"], ["PPT", "Permiso por Protección Temporal"], ["PA", "Pasaporte"], ["NIT", "NIT"], ["TI", "Tarjeta de identidad"]])}
          {input("documentNumber", "Número de documento", { inputMode: "numeric" })}
          {input("birthDate", "Fecha de nacimiento", { type: "date" })}
          {input("phone", "Celular", { inputMode: "tel" })}
          {input("email", "Correo", { type: "email", inputMode: "email" })}
          {input("address", "Dirección")}
          {input("emergencyName", "Contacto de emergencia")}
          {input("emergencyPhone", "Teléfono de emergencia", { inputMode: "tel" })}
          {select("userId", "Cuenta de la intranet", [["", "Sin cuenta"], ...team.filter((t) => !takenUserIds.has(t.id)).map((t) => [t.id, t.name] as [string, string])])}
        </>)}

        {group(<Briefcase className="w-4 h-4 text-[#A45D41]" />, "Contrato", <>
          {select("contractType", "Tipo de vinculación *", [["indefinido", CONTRACT_TYPE_LABELS.indefinido], ["fijo", CONTRACT_TYPE_LABELS.fijo], ["prestacion", CONTRACT_TYPE_LABELS.prestacion]])}
          {input("jobTitle", "Cargo", { placeholder: "Ej: Mesero, Housekeeping" })}
          {input("area", "Área (a ella se carga su nómina)", { placeholder: "Restaurante, Chalets, Tienda…" })}
          {input("startDate", "Fecha de ingreso *", { type: "date" })}
          {draft.contractType !== "indefinido" && input("endDate", draft.contractType === "fijo" ? "Fecha de vencimiento" : "Fin del contrato", { type: "date" })}
          {input("monthlyPayCop", isContractor ? "Honorarios mensuales (COP)" : "Salario mensual (COP)", { inputMode: "numeric", placeholder: "Ej: 1800000" })}
          {!isContractor && input("weeklyHours", "Horas semanales", { inputMode: "numeric", placeholder: "Ej: 44" })}
        </>)}

        {group(<ShieldCheck className="w-4 h-4 text-[#A45D41]" />, "Seguridad social", <>
          {input("eps", "EPS")}
          {input("pensionFund", "Fondo de pensión")}
          {!isContractor && input("severanceFund", "Fondo de cesantías")}
          {select("arlRiskLevel", "Riesgo ARL", [["", "Sin definir"], ["1", "Riesgo I (mínimo)"], ["2", "Riesgo II"], ["3", "Riesgo III"], ["4", "Riesgo IV"], ["5", "Riesgo V"]])}
          {!isContractor && input("compensationFund", "Caja de compensación")}
        </>, isContractor ? "Los contratistas pagan su propia seguridad social; aquí queda a cuál están afiliados para verificar su planilla." : undefined)}

        {!isContractor && group(<Landmark className="w-4 h-4 text-[#A45D41]" />, "Retención en la fuente", <>
          {select("rfDependents", "¿Tiene dependientes económicos?", [["0", "No"], ["1", "Sí (deduce el 10 %, hasta 32 UVT al mes)"]])}
          {input("rfHousingCop", "Intereses de crédito de vivienda al mes (COP)", { inputMode: "numeric" })}
          {input("rfHealthCop", "Medicina prepagada o póliza de salud al mes (COP)", { inputMode: "numeric" })}
          {input("rfVoluntaryCop", "Aportes voluntarios a pensión o AFC al mes (COP)", { inputMode: "numeric" })}
        </>, "Solo cuentan con el certificado que entregue la persona: adjúntalo en sus documentos. Si gana menos de unos 95 UVT al mes, no tiene retención.")}

        {group(<Landmark className="w-4 h-4 text-[#A45D41]" />, "Cuenta de pago", <>
          {input("bankName", "Banco o billetera")}
          {select("bankAccountType", "Tipo de cuenta", [["", "Sin definir"], ["ahorros", "Ahorros"], ["corriente", "Corriente"], ["nequi", "Nequi"], ["daviplata", "Daviplata"]])}
          {input("bankAccountNumber", "Número de cuenta", { inputMode: "numeric", span: true })}
        </>)}

        {record && group(<BadgeCheck className="w-4 h-4 text-[#A45D41]" />, "Estado", <>
          {select("status", "Estado", [["activo", "Activo"], ["retirado", "Retirado"]])}
          {draft.status === "retirado" && input("exitDate", "Fecha de retiro", { type: "date" })}
          {draft.status === "retirado" && input("exitReason", "Motivo del retiro", { span: true, placeholder: "Ej: Renuncia, terminación de contrato" })}
        </>)}

        {record && (
          <Attachments kind="employee" entityId={record.id} isLight={isLight} title="Documentos de la persona" hint="Contrato firmado, cédula, RUT, certificados de EPS, pensión y cesantías, hoja de vida, certificaciones…" />
        )}

        <label className="block">
          <span className={`block text-[11px] mb-1 ${muted}`}>Notas internas (no las ve la persona)</span>
          <textarea
            rows={3}
            value={draft.notes ?? ""}
            onChange={(e) => set("notes")(e.target.value)}
            className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${field}`}
          />
        </label>

        {error && <div className="p-2.5 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${muted}`}>
            Cancelar
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] disabled:opacity-50 text-[#F5F2ED] text-xs font-semibold cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {record ? "Guardar cambios" : "Crear ficha"}
          </button>
        </div>
      </div>
    </div>
  );
}

function MyEmployeeRecord({ surface, muted, isLight, canViewAll = false }: { surface: string; muted: string; isLight: boolean; canViewAll?: boolean }) {
  const [state, setState] = useState<{ loading: boolean; employee: EmployeeRecord | null; error?: string }>({ loading: true, employee: null });
  // Con «Ver la ficha laboral de todos»: selector para mirar la de cualquiera (solo lectura).
  const [others, setOthers] = useState<EmployeeRecord[] | null>(null);
  const [viewId, setViewId] = useState("");

  useEffect(() => {
    if (!canViewAll) return;
    let active = true;
    intranetFetch<{ employees: EmployeeRecord[] }>("/api/payroll/records")
      .then((d) => active && setOthers(d.employees))
      .catch(() => active && setOthers([]));
    return () => {
      active = false;
    };
  }, [canViewAll]);

  useEffect(() => {
    let active = true;
    intranetFetch<{ employee: EmployeeRecord | null }>("/api/payroll/me")
      .then((d) => active && setState({ loading: false, employee: d.employee }))
      .catch((e: Error) => active && setState({ loading: false, employee: null, error: e.message }));
    return () => {
      active = false;
    };
  }, []);

  const own = state.employee;
  const viewing = viewId ? (others || []).find((o) => o.id === viewId) || null : null;
  const e = viewing || own;
  const tone = {
    isLight,
    surface,
    muted,
    field: isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]",
  };
  const rows: Array<[string, string]> = e
    ? [
        ["Vinculación", CONTRACT_TYPE_LABELS[e.contractType]],
        ["Cargo", [e.jobTitle, e.area].filter(Boolean).join(" · ")],
        ["Fecha de ingreso", formatShortDate(e.startDate)],
        ...(e.endDate ? [["Vence", formatShortDate(e.endDate)] as [string, string]] : []),
        [e.contractType === "prestacion" ? "Honorarios mensuales" : "Salario mensual", e.monthlyPayCop ? formatCop(e.monthlyPayCop) : ""],
        ["EPS", e.eps],
        ["Pensión", e.pensionFund],
        ...(e.contractType !== "prestacion" ? [["Cesantías", e.severanceFund] as [string, string]] : []),
        ["Cuenta de pago", [e.bankName, e.bankAccountType, e.bankAccountNumber ? (viewing ? e.bankAccountNumber : "••••" + e.bankAccountNumber.slice(-4)) : ""].filter(Boolean).join(" · ")],
        ...(viewing
          ? ([
              ["Documento", [e.documentType, e.documentNumber].filter(Boolean).join(" ")],
              ["Celular", e.phone],
              ["Correo", e.email],
              ["Dirección", e.address],
              ["Contacto de emergencia", [e.emergencyName, e.emergencyPhone].filter(Boolean).join(" · ")],
              ["Riesgo ARL", e.arlRiskLevel ? `Riesgo ${e.arlRiskLevel}` : ""],
              ...(e.contractType !== "prestacion" ? [["Caja de compensación", e.compensationFund] as [string, string]] : []),
              ["Estado", e.status === "retirado" ? `Retirado${e.exitDate ? " el " + formatShortDate(e.exitDate) : ""}${e.exitReason ? " · " + e.exitReason : ""}` : "Activo"],
              ["Cuenta de la intranet", e.userName || ""],
            ] as Array<[string, string]>)
          : []),
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl">{viewing ? viewing.fullName : "Mi ficha laboral"}</h1>
        <p className={`text-sm mt-1 ${muted}`}>
          {viewing ? "Ficha laboral en solo lectura. Para cambiarla, la edita quien lleva la nómina." : "Todo tu camino en Pazionart: contrato, pagos, capacitaciones, certificados, documentos y evaluaciones. Si algo está mal, avísale a Dirección."}
        </p>
      </div>
      {canViewAll && (
        <label className="block max-w-sm">
          <span className={`block text-[11px] mb-1 ${muted}`}>Ver la ficha de</span>
          <select
            value={viewId}
            onChange={(ev) => setViewId(ev.target.value)}
            className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field}`}
          >
            <option value="">{own ? "Mi ficha" : "Mi ficha (no tengo)"}</option>
            {(others || [])
              .filter((o) => o.id !== own?.id)
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.fullName}
                  {o.contractType === "prestacion" ? " · prestación de servicios" : ""}
                  {o.status === "retirado" ? " · retirado" : ""}
                </option>
              ))}
          </select>
          {others === null && <span className={`block text-[11px] mt-1 ${muted}`}>Cargando fichas…</span>}
        </label>
      )}
      {state.loading ? (
        <div className={`flex items-center gap-2 text-sm ${muted}`}>
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando…
        </div>
      ) : state.error ? (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{state.error}</div>
      ) : !e ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${surface} ${muted}`}>
          Todavía no tienes ficha laboral. Dirección la crea y aquí la verás.
        </div>
      ) : (
        <div className={`rounded-2xl border overflow-hidden grid lg:grid-cols-2 lg:gap-x-6 ${surface}`}>
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 mx-4 py-3 text-sm border-b border-[#8D996E]/12">
              <span className={muted}>{k}</span>
              <span className="text-right font-medium">{v || "—"}</span>
            </div>
          ))}
        </div>
      )}
      {!viewing && e && <MyWorkLife tone={tone} />}
      {!viewing && e && <MyCareerFromFicha isLight={isLight} />}
      {!viewing && e && (
        <div id="lo-mio" className="scroll-mt-4 space-y-2">
          <h2 className="text-xl">Capacitaciones, documentos y evaluaciones</h2>
          <MyTalentPanel isLight={isLight} />
        </div>
      )}
      {e && <Attachments key={e.id} kind="employee" entityId={e.id} isLight={isLight} title={viewing ? "Documentos" : "Mis documentos"} hint={viewing ? undefined : "Tu contrato y certificados. Los sube quien lleva la nómina."} />}
      {!viewing && e && <MyWorkCard tone={tone} />}
      {!viewing && e && <MyFichaExtras tone={tone} contractType={e.contractType} />}
      {!viewing && e && <MyPayrollPanel contractType={e.contractType} tone={tone} />}
    </div>
  );
}
