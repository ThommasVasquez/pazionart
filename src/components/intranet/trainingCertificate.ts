import { intranetFetch } from "@/lib/intranet";
import { LETTERHEAD_CSS, docNumberLine, letterheadFoot, letterheadTop, verificationBlock } from "@/lib/letterhead";

interface Certificate {
  number: string;
  code: string;
  holder: string;
  document: string;
  jobTitle: string;
  title: string;
  kind: string;
  modality: string;
  facilitator: string;
  content: string;
  hours: number;
  completedAt: string;
  score: number | null;
  expiresOn: string | null;
}

const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const longDate = (iso: string) => new Date(iso.length > 10 ? iso : iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" });

const STYLE = `body{font-family:Georgia,'Times New Roman',serif;color:#1A2219;margin:0}
.cert{text-align:center;padding:26px 10px 0}
.cert .k{font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:.28em;text-transform:uppercase;color:#8D996E;margin:0}
.cert h1{font-size:30px;margin:8px 0 2px;font-weight:normal;color:#A45D41}
.cert .who{font-size:26px;margin:26px 0 4px;border-bottom:1px solid #d9d4c8;display:inline-block;padding:0 30px 6px}
.cert .doc{font-family:Helvetica,Arial,sans-serif;font-size:11.5px;color:#5A6258;margin:0 0 22px}
.cert .txt{font-size:15px;line-height:1.7;max-width:560px;margin:0 auto}
.cert .txt b{color:#1A2219}
.facts{display:flex;justify-content:center;gap:28px;margin:26px 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#5A6258}
.facts b{display:block;font-size:15px;color:#1A2219;margin-top:2px}
.sign{margin:44px auto 0;width:240px;border-top:1px solid #1A2219;padding-top:6px;font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#5A6258}`;

/** Abre el certificado con la hoja membrete, listo para imprimir o guardar en PDF. */
export async function printTrainingCertificate(code: string) {
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) return;
  w.document.write("<p style='font-family:sans-serif;color:#666;padding:24px'>Preparando el certificado…</p>");
  try {
    const { certificate: c } = await intranetFetch<{ certificate: Certificate }>(`/api/talent/certificates/${encodeURIComponent(code)}`);
    const issued = { number: c.number, code: c.code, issuedAt: c.completedAt };
    const verify = await verificationBlock(issued);
    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Certificado ${esc(c.number)} ${esc(c.holder)}</title><style>${STYLE}${LETTERHEAD_CSS}</style></head><body>${letterheadTop()}<div class="lh-body">
<div class="cert">
<p class="k">Certificado de ${c.modality === "virtual" ? "capacitación virtual" : "capacitación"}</p>
<h1>${esc(c.title)}</h1>
${docNumberLine(issued)}
<p class="k" style="margin-top:22px">Se certifica que</p>
<div class="who">${esc(c.holder)}</div>
<p class="doc">${c.document ? "Documento " + esc(c.document) : ""}${c.jobTitle ? " · " + esc(c.jobTitle) : ""}</p>
<p class="txt">completó y aprobó la ${esc(c.kind.toLowerCase())} <b>«${esc(c.title)}»</b>${c.facilitator ? `, a cargo de ${esc(c.facilitator)}` : ""}, con una intensidad de <b>${esc(String(c.hours))} ${c.hours === 1 ? "hora" : "horas"}</b>, el ${esc(longDate(c.completedAt))}.</p>
<div class="facts">
<div>Terminó<b>${esc(longDate(c.completedAt))}</b></div>
${c.score != null ? `<div>Puntaje<b>${c.score} %</b></div>` : ""}
<div>Vigente hasta<b>${c.expiresOn ? esc(longDate(c.expiresOn)) : "Sin vencimiento"}</b></div>
</div>
<div class="sign">Pazionart · Talento humano</div>
</div>
${verify}
</div>${letterheadFoot()}</body></html>`;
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
