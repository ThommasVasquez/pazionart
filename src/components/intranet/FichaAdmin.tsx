"use client";

import Bold from "./Bold";
import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, CheckCircle2, HeartPulse, Loader2, Paperclip, Pencil, Plus, Printer, Search } from "lucide-react";
import { intranetFetch } from "@/lib/intranet";
import Attachments from "./Attachments";
import { CRED_STATE, CredentialForm, fmtDay, type Credential, type Health } from "./MyFichaExtras";
import type { Tone } from "./PayrollPeriods";

const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";
const primary = `${btn} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`;
const outline = `${btn} border border-[#8D996E]/30`;

interface CredData {
  today: string;
  kinds: Record<string, string>;
  credentials: Credential[];
  employees: Array<{ id: string; name: string; area: string; jobTitle: string }>;
}

/** Talento humano › Documentos y vencimientos: lo de todo el equipo, con verificación y aviso antes de vencer. */
export function CredentialsAdmin({ tone, field }: { tone: Tone; field: string }) {
  const [data, setData] = useState<CredData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [filter, setFilter] = useState<"todos" | "atencion" | "sin_verificar">("atencion");
  const [q, setQ] = useState("");
  const [modal, setModal] = useState<{ cred: Credential | null } | null>(null);
  const [files, setFiles] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    intranetFetch<CredData>("/api/ficha/credentials")
      .then((d) => active && setData(d))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tick]);
  const list = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    return data.credentials.filter(
      (c) =>
        (filter === "todos" || (filter === "atencion" ? c.state !== "vigente" : !c.verifiedAt)) &&
        (!term || `${c.employeeName} ${c.title} ${c.kindLabel}`.toLowerCase().includes(term)),
    );
  }, [data, filter, q]);
  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!data) return <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  const count = (st: Credential["state"]) => data.credentials.filter((c) => c.state === st).length;
  const unverified = data.credentials.filter((c) => !c.verifiedAt).length;
  const verify = async (c: Credential) => {
    setBusy(c.id);
    try {
      await intranetFetch(`/api/ficha/credentials/${c.id}/verify`, { method: "POST", body: "{}" });
      setTick((t) => t + 1);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  // Manipulación de alimentos: quién del equipo no lo tiene registrado (lo exige la Resolución 2674 de 2013).
  const withFood = new Set(data.credentials.filter((c) => c.kind === "manipulacion" && c.state !== "vencido").map((c) => c.employeeId));
  const foodMissing = data.employees.filter((e) => !withFood.has(e.id) && /cocin|chef|mesa|bar|restaur|aliment|serv/i.test(`${e.area} ${e.jobTitle}`));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className={`text-sm max-w-2xl ${tone.muted}`}>
          Cédulas, carnés de manipulación de alimentos, cursos y licencias del equipo. Cada persona puede subir los suyos desde su ficha. Aquí los verificas, y a la persona y a ti les avisamos 30 y 7 días antes de que venzan.
        </p>
        <button type="button" onClick={() => setModal({ cred: null })} className={primary}>
          <Plus className="w-4 h-4" /> Agregar documento
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ["Vencidos", count("vencido"), "text-red-400"],
          ["Por vencer (30 días)", count("por_vencer"), "text-amber-500"],
          ["Vigentes", count("vigente"), "text-emerald-500"],
          ["Sin verificar", unverified, ""],
        ].map(([k, n, cls]) => (
          <div key={k as string} className={`rounded-2xl border p-3 ${tone.surface}`}>
            <p className={`text-2xl font-semibold tabular-nums ${cls}`}>{n as number}</p>
            <p className={`text-[11px] ${tone.muted}`}>{k as string}</p>
          </div>
        ))}
      </div>
      {foodMissing.length > 0 && (
        <p className="text-xs p-3 rounded-xl bg-[#E2B862]/12 text-[#E2B862]">
          Sin carné de manipulación de alimentos vigente registrado: {foodMissing.map((e) => e.name).join(", ")}.
        </p>
      )}
      <div className="flex flex-wrap gap-2 items-center">
        {(
          [
            ["atencion", "Vencidos y por vencer"],
            ["sin_verificar", "Sin verificar"],
            ["todos", "Todos"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`${btn} ${filter === k ? "bg-[#A45D41] text-[#F5F2ED]" : "border border-[#8D996E]/30"}`}>
            {l}
          </button>
        ))}
        <label className="relative ml-auto w-full sm:w-64">
          <Search className={`w-4 h-4 absolute left-2.5 top-2.5 ${tone.muted}`} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar persona o documento" className={`${field} pl-8`} />
        </label>
      </div>
      <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
        {list.length === 0 && <p className={`p-4 text-sm ${tone.muted}`}>{filter === "atencion" ? "Nada vencido ni por vencer." : "No hay documentos con ese filtro."}</p>}
        {list.map((c) => (
          <div key={c.id} className="px-4 py-3 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-3 text-sm">
              <span>
                <span className="font-medium">{c.employeeName}</span> · {c.title}
                <span className={`block text-[11px] ${tone.muted}`}>
                  {[c.title !== c.kindLabel ? c.kindLabel : "", c.number && `N.º ${c.number}`, c.issuer, c.expiresOn ? `vence el ${fmtDay(c.expiresOn)}` : "no vence", c.verifiedAt ? `verificó ${c.verifiedBy}` : `lo subió ${c.createdBy}`].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className={`text-[11px] px-2 py-0.5 rounded-full ${CRED_STATE[c.state].cls}`}>{CRED_STATE[c.state].label}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setFiles(files === c.id ? null : c.id)} className={outline}>
                <Paperclip className="w-3.5 h-3.5" /> Archivo
              </button>
              <button type="button" onClick={() => setModal({ cred: c })} className={outline}>
                <Pencil className="w-3.5 h-3.5" /> Editar
              </button>
              {!c.verifiedAt && (
                <button type="button" disabled={busy === c.id} onClick={() => verify(c)} className={outline}>
                  {busy === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Verificar
                </button>
              )}
            </div>
            {files === c.id && <Attachments kind="credential" entityId={c.id} isLight={tone.isLight} title="Foto o PDF" />}
          </div>
        ))}
      </div>
      {modal && (
        <CredentialForm
          tone={tone}
          kinds={data.kinds}
          initial={modal.cred}
          employees={modal.cred ? undefined : data.employees.map((e) => ({ id: e.id, name: e.name }))}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            setTick((t) => t + 1);
          }}
        />
      )}
    </div>
  );
}

interface HealthRow extends Health {
  employeeId: string;
  name: string;
  area: string;
  jobTitle: string;
  eps: string;
  emergencyName: string;
  emergencyPhone: string;
}

const escHtml = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/** SG-SST › Salud para emergencias: lo que cada persona autorizó, para la brigada y el botiquín. */
export function HealthAdmin({ tone }: { tone: Tone }) {
  const [data, setData] = useState<{ total: number; people: HealthRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    intranetFetch<{ total: number; people: HealthRow[] }>("/api/ficha/health")
      .then((d) => active && setData(d))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, []);
  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!data) return <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  const print = () => {
    const w = window.open("", "_blank", "width=900,height=1000");
    if (!w) return;
    const rows = data.people
      .map((p) => `<tr><td><b>${escHtml(p.name)}</b><br><small>${escHtml([p.jobTitle, p.area].filter(Boolean).join(" · "))}</small></td><td class="c">${escHtml(p.bloodType || "—")}</td><td>${escHtml(p.allergies || "—")}</td><td>${escHtml([p.conditions, p.medications && "Toma: " + p.medications, p.notes].filter(Boolean).join(" · ") || "—")}</td><td>${escHtml(p.eps || "—")}</td><td>${escHtml([p.emergencyName, p.emergencyPhone].filter(Boolean).join(" · ") || "—")}</td></tr>`)
      .join("");
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Salud para emergencias</title><style>body{font-family:system-ui,sans-serif;color:#1A2219;padding:24px;font-size:12px}h1{font-size:18px;margin:0 0 4px}p{color:#666;margin:0 0 14px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px;text-align:left;vertical-align:top}th{background:#f3f1ec}.c{text-align:center;font-weight:700}small{color:#666}</style></head><body><h1>Salud para emergencias · Pazionart</h1><p>Confidencial: datos sensibles autorizados por cada persona (Ley 1581 de 2012). Uso exclusivo de la brigada y SG-SST. Impreso el ${new Date().toLocaleDateString("es-CO")}.</p><table><thead><tr><th>Persona</th><th>Sangre</th><th>Alergias</th><th>Condiciones y medicamentos</th><th>EPS</th><th>Contacto de emergencia</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    w.document.close();
    w.focus();
    w.print();
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className={`text-sm max-w-2xl ${tone.muted}`}>
          Datos que cada persona autorizó desde su ficha: {data.people.length} de {data.total}. Son datos sensibles: úsalos solo para atender una emergencia. Cada vez que se abre esta lista queda en la bitácora.
        </p>
        {data.people.length > 0 && (
          <button type="button" onClick={print} className={outline}>
            <Printer className="w-4 h-4" /> Imprimir para el botiquín
          </button>
        )}
      </div>
      {data.people.length === 0 ? (
        <div className={`rounded-2xl border p-6 text-center text-sm ${tone.surface} ${tone.muted}`}>
          <HeartPulse className="w-6 h-6 mx-auto mb-2 text-[#8D996E]" />
          Nadie ha llenado todavía sus datos de salud. Cada persona lo hace desde su ficha laboral, en «Salud para emergencias».
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {data.people.map((p) => (
            <div key={p.employeeId} className={`rounded-2xl border p-4 space-y-1.5 text-sm ${tone.surface}`}>
              <div className="flex items-start justify-between gap-3">
                <p>
                  <span className="font-semibold">{p.name}</span>
                  <span className={`block text-[11px] ${tone.muted}`}>{[p.jobTitle, p.area, p.eps && `EPS ${p.eps}`].filter(Boolean).join(" · ")}</span>
                </p>
                {p.bloodType && <span className="text-sm font-bold px-2 py-0.5 rounded-lg bg-red-500/15 text-red-400">{p.bloodType}</span>}
              </div>
              {p.allergies && <p><span className={tone.muted}>Alergias:</span> {p.allergies}</p>}
              {p.conditions && <p><span className={tone.muted}>Condiciones:</span> {p.conditions}</p>}
              {p.medications && <p><span className={tone.muted}>Medicamentos:</span> {p.medications}</p>}
              {p.notes && <p><span className={tone.muted}>Indicación:</span> <Bold text={p.notes} /></p>}
              {(p.emergencyName || p.emergencyPhone) && (
                <p><span className={tone.muted}>Contacto:</span> {[p.emergencyName, p.emergencyPhone].filter(Boolean).join(" · ")}</p>
              )}
              <p className={`text-[11px] ${tone.muted} inline-flex items-center gap-1`}><BadgeCheck className="w-3 h-3" /> Actualizado el {fmtDay(p.updatedAt)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
