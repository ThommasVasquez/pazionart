"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import { Flag, Heart, Award, BadgeCheck, CalendarHeart, ChevronDown, ClipboardCheck, FileSignature, FileText, GraduationCap, HardHat, Loader2, Palmtree, Stethoscope, Briefcase, LogOut, Sparkles, AlertTriangle } from "lucide-react";
import { intranetFetch } from "@/lib/intranet";
import { LETTERHEAD_CSS, docNumberLine, letterheadFoot, letterheadTop, verificationBlock } from "@/lib/letterhead";
import { printTrainingCertificate } from "./trainingCertificate";
import { openCertificate } from "./PayrollSettlement";
import type { Tone } from "./PayrollPeriods";

interface Todo { kind: string; urgent: boolean; date: string | null; title: string; section: string | null }
interface LifeEvent { date: string; kind: string; title: string; detail: string; certCode?: string }
interface Life {
  today: string;
  todo: Todo[];
  events: LifeEvent[];
  certs: Array<{ title: string; number: string; code: string; date: string; expiresOn: string | null; vigente: boolean }>;
  employment: { status: string; startDate: string; contractType: string };
  stats: { recognitions: number; goalsDone: number; goalsOpen: number; requestsPending: number; trainings: number; hours: number; certsValid: number; lastReview: number | null; docsSigned: number };
}

const fmt = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const ICON: Record<string, typeof Award> = { recognition: Heart, goal: Flag, start: Briefcase, anniversary: CalendarHeart, training: GraduationCap, doc: FileSignature, review: ClipboardCheck, exam: Stethoscope, delivery: HardHat, vacation: Palmtree, exit: LogOut, contract: FileText, credential: BadgeCheck };

const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const longDate = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

interface WorkCert { holder: string; docType: string; doc: string; jobTitle: string; contract: string; start: string; end: string | null; active: boolean; pay: number | null; prestacion: boolean; issuedOn: string; number: string; code: string }

/** Certificado laboral en la hoja membrete, con número y QR para verificarlo. */
async function printWorkCertificate(salary: boolean) {
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) return;
  w.document.write("<p style='font-family:sans-serif;color:#666;padding:24px'>Preparando el certificado…</p>");
  try {
    const { certificate: c } = await intranetFetch<{ certificate: WorkCert }>("/api/talent/me/work-certificate", { method: "POST", body: JSON.stringify({ salary }) });
    const issued = { number: c.number, code: c.code, issuedAt: c.issuedOn };
    const verify = await verificationBlock(issued);
    const verb = c.prestacion ? (c.active ? "presta sus servicios" : "prestó sus servicios") : c.active ? "labora" : "laboró";
    const pay = c.pay ? `, con ${c.prestacion ? "honorarios" : "un salario"} mensual${c.prestacion ? "es" : ""} de <b>$${Math.round(c.pay).toLocaleString("es-CO")}</b>` : "";
    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Certificado laboral ${esc(c.number)}</title><style>
body{font-family:Georgia,'Times New Roman',serif;color:#1A2219;margin:0}
.wc{padding:30px 18px 0;font-size:15px;line-height:1.8}
.wc .k{font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:.28em;text-transform:uppercase;color:#8D996E;text-align:center;margin:0}
.wc h1{text-align:center;font-weight:normal;color:#A45D41;font-size:28px;margin:6px 0 2px}
.wc .center{text-align:center}
.wc p.t{margin:28px 0 0;text-align:justify}
.sign{margin:60px 0 0;width:260px;border-top:1px solid #1A2219;padding-top:6px;font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#5A6258}
${LETTERHEAD_CSS}</style></head><body>${letterheadTop()}<div class="lh-body"><div class="wc">
<p class="k">Pazionart</p><h1>Certificado laboral</h1><div class="center">${docNumberLine(issued)}</div>
<p class="t">Pazionart certifica que <b>${esc(c.holder)}</b>, identificado(a) con ${esc(c.docType)} <b>${esc(c.doc)}</b>, ${verb} en la empresa mediante contrato <b>${esc(c.contract)}</b>${c.jobTitle ? `, en el cargo de <b>${esc(c.jobTitle)}</b>` : ""}, desde el <b>${esc(longDate(c.start))}</b>${c.active ? " hasta la fecha" : c.end ? ` hasta el <b>${esc(longDate(c.end))}</b>` : ""}${pay}.</p>
<p class="t">Se expide a solicitud de la persona interesada el ${esc(longDate(c.issuedOn))}. La autenticidad de este certificado se puede verificar en línea con el código o el QR.</p>
<div class="sign">Pazionart · Talento humano</div>
</div>${verify}</div>${letterheadFoot()}</body></html>`;
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 400);
  } catch (e) {
    w.close();
    window.alert((e as Error).message);
  }
}

/** Centro de la vida laboral: pendientes, cifras, certificados y línea de tiempo. */
export function MyWorkLife({ tone }: { tone: Tone }) {
  const [life, setLife] = useState<Life | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let active = true;
    const load = () =>
      intranetFetch<{ life: Life | null }>("/api/talent/me/life")
        .then((d) => active && setLife(d.life))
        .catch((e: Error) => active && setError(e.message));
    void load();
    window.addEventListener("pz-talent-changed", load);
    return () => {
      active = false;
      window.removeEventListener("pz-talent-changed", load);
    };
  }, []);
  if (error) return <p className="text-xs text-red-400">{error}</p>;
  if (life === undefined) return <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  if (!life) return null;
  const go = (t: Todo) => {
    if (t.section?.startsWith("#")) document.getElementById(t.section.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
    else if (t.section === "sst") window.dispatchEvent(new CustomEvent("pz-go", { detail: { section: "sst" } }));
    else if (t.section === "career") document.getElementById("carrera")?.scrollIntoView({ behavior: "smooth", block: "start" });
    else document.getElementById("lo-mio")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const tile = `rounded-2xl border p-3 ${tone.surface}`;
  const thisYear = Number(life.today.slice(0, 4));
  const incomeYears = Array.from({ length: Math.max(0, thisYear - Number(life.employment.startDate.slice(0, 4))) }, (_, i) => String(thisYear - 1 - i)).slice(0, 6);
  const events = all ? life.events : life.events.slice(0, 8);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          ["Capacitaciones terminadas", String(life.stats.trainings), `${life.stats.hours.toLocaleString("es-CO")} h de formación`],
          ["Certificados vigentes", String(life.stats.certsValid), "con QR verificable"],
          ["Última evaluación", life.stats.lastReview != null ? `${life.stats.lastReview.toFixed(1)} / 5` : "—", "de desempeño"],
          ["Documentos firmados", String(life.stats.docsSigned), "contratos, otrosíes y políticas"],
          ["Reconocimientos", String(life.stats.recognitions), `${life.stats.goalsDone} metas logradas · ${life.stats.goalsOpen} en curso`],
        ].map(([l, v, s]) => (
          <div key={l} className={tile}>
            <p className={`text-[11px] ${tone.muted}`}>{l}</p>
            <p className="text-lg font-semibold">{v}</p>
            <p className={`text-[11px] ${tone.muted}`}>{s}</p>
          </div>
        ))}
      </div>

      <div className={`rounded-2xl border p-4 space-y-2 ${tone.surface}`}>
        <p className="text-sm font-semibold flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#A45D41]" /> Lo que tienes pendiente</p>
        {life.todo.length === 0 ? (
          <p className={`text-xs ${tone.muted}`}>Estás al día. 🎉</p>
        ) : (
          life.todo.map((t, i) => {
            const Icon = ICON[t.kind === "doc" ? "doc" : t.kind] || FileText;
            return (
              <button key={i} type="button" onClick={() => go(t)} className="w-full flex items-center gap-2 text-left text-xs border-t border-[#8D996E]/10 pt-2 cursor-pointer">
                {t.urgent ? <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" /> : <Icon className="w-4 h-4 shrink-0 text-[#8D996E]" />}
                <span className="flex-1"><Bold text={t.title} /></span>
                {t.date && <span className={t.urgent ? "text-red-400" : tone.muted}>{t.date < life.today ? "desde el " : "antes del "}{fmt(t.date)}</span>}
              </button>
            );
          })
        )}
      </div>

      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <p className="text-sm font-semibold flex items-center gap-2"><BadgeCheck className="w-4 h-4 text-[#A45D41]" /> Certificados</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void printWorkCertificate(false)} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"><FileText className="w-4 h-4" /> Certificado laboral</button>
          <button type="button" onClick={() => void printWorkCertificate(true)} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer"><FileText className="w-4 h-4" /> Con salario</button>
        </div>
        {life.employment.contractType !== "prestacion" && incomeYears.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={tone.muted}>Ingresos y retenciones:</span>
            {incomeYears.map((y) => (
              <button key={y} type="button" onClick={() => void openCertificate("me", y)} className="px-2.5 py-1 rounded-full border border-[#8D996E]/30 cursor-pointer">{y}</button>
            ))}
          </div>
        )}
        <p className={`text-[11px] ${tone.muted}`}>Sale al instante en la hoja membrete, con número y QR para que el banco o quien lo reciba lo verifique.</p>
        {life.certs.length > 0 && (
          <div className="divide-y divide-[#8D996E]/10">
            {life.certs.map((c) => (
              <div key={c.code} className="flex flex-wrap items-center gap-2 py-1.5 text-xs">
                <Award className={`w-4 h-4 ${c.vigente ? "text-[#A45D41]" : "text-[#8D996E]/50"}`} />
                <span className="flex-1 min-w-[10rem]">{c.title}<span className={tone.muted}> · {fmt(c.date)}{c.expiresOn ? ` · ${c.expiresOn < life.today ? "venció" : "vence"} el ${fmt(c.expiresOn)}` : ""}</span></span>
                <button type="button" onClick={() => void printTrainingCertificate(c.code)} className="underline cursor-pointer">{c.number}</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`rounded-2xl border p-4 ${tone.surface}`}>
        <p className="text-sm font-semibold mb-3">Mi historia en Pazionart</p>
        <ol className="relative border-l border-[#8D996E]/25 ml-2 space-y-3">
          {events.map((ev, i) => {
            const Icon = ICON[ev.kind] || FileText;
            return (
              <li key={i} className="ml-5">
                <span className={`absolute -left-[11px] w-[22px] h-[22px] rounded-full flex items-center justify-center ${tone.isLight ? "bg-[#F5F2ED]" : "bg-[#0F150E]"} border border-[#8D996E]/30`}>
                  <Icon className="w-3 h-3 text-[#A45D41]" />
                </span>
                <p className="text-xs">
                  <b><Bold text={ev.title} /></b> <span className={tone.muted}>· {fmt(ev.date)}</span>
                </p>
                {(ev.detail || ev.certCode) && (
                  <p className={`text-[11px] ${tone.muted}`}>
                    {ev.detail}
                    {ev.certCode && <button type="button" onClick={() => void printTrainingCertificate(ev.certCode!)} className="underline cursor-pointer ml-1">ver certificado</button>}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
        {life.events.length > 8 && (
          <button type="button" onClick={() => setAll(!all)} className={`mt-3 text-xs inline-flex items-center gap-1 cursor-pointer ${tone.muted}`}>
            <ChevronDown className={`w-4 h-4 ${all ? "rotate-180" : ""}`} /> {all ? "Ver menos" : `Ver todo (${life.events.length})`}
          </button>
        )}
      </div>
    </div>
  );
}
