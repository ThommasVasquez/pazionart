"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronDown, Loader2, ShieldCheck } from "lucide-react";
import LogoTexto from "@/components/LogoTexto";
import EnergySoftSignature from "@/components/EnergySoftSignature";
import { usePreferences } from "@/context/PreferencesContext";
import { CENA_API_BASE } from "@/lib/cena";
import { BUSINESS } from "@/lib/seo";
import { PRIVACY_POLICY_PATH } from "@/lib/legal";
import { CODIGO_ESCNNA, REGLAMENTO } from "@/lib/reglamento";

const DOC_TYPES = [
  { v: "CC", label: "Cédula de ciudadanía" },
  { v: "CE", label: "Cédula de extranjería" },
  { v: "TI", label: "Tarjeta de identidad" },
  { v: "PA", label: "Pasaporte" },
  { v: "NIT", label: "NIT" },
];
const CHALETS = ["Chalet Susurros", "Chalet Aroma", "Chalet Bruma"];

export default function RegistroPage() {
  const { theme } = usePreferences();
  const isLight = theme === "light";

  const [fullName, setFullName] = useState("");
  const [docType, setDocType] = useState("CC");
  const [docNumber, setDocNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [chalet, setChalet] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("");
  const [acceptRules, setAcceptRules] = useState(false);
  const [dataConsent, setDataConsent] = useState(false);

  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  const page = isLight ? "bg-[#F5F2ED] text-[#1A2219]" : "bg-[#212B20] text-[#F5F2ED]";
  const card = isLight ? "bg-white border-[#1A2219]/10" : "bg-[#1B251A] border-[#8D996E]/20";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const field = isLight
    ? "bg-white border-[#1A2219]/20 text-[#1A2219] placeholder-[#1A2219]/35"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED] placeholder-[#F5F2ED]/30";
  const rule = isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/20";
  const sectionTitle = "text-[11px] font-mono uppercase tracking-[0.18em] text-[#A45D41] font-bold";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) {
      setError("Escribe tu nombre completo.");
      return;
    }
    if (!acceptRules || !dataConsent) {
      setError("Debes aceptar el reglamento y el código, y autorizar el tratamiento de tus datos.");
      return;
    }
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch(`${CENA_API_BASE}/api/registro-hospedaje`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          doc_type: docType,
          doc_number: docNumber.trim(),
          phone: phone.trim(),
          email: email.trim(),
          city: city.trim(),
          chalet,
          check_in: checkIn,
          check_out: checkOut,
          guests: guests ? Number(guests) : null,
          accept_rules: true,
          data_consent: true,
          source: "pazionart.com/registro",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo guardar el registro.");
      setStatus("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el registro. Intenta de nuevo.");
      setStatus("idle");
    }
  }

  const labelCls = `block text-xs font-mono uppercase tracking-wider mb-1.5 ${muted}`;
  const inputCls = (extra = "") =>
    `w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A45D41]/40 ${field} ${extra}`;

  return (
    <main className={`min-h-screen transition-colors ${page}`}>
      <div className="mx-auto max-w-3xl px-5 sm:px-8 py-10 sm:py-14 space-y-8">
        <Link href="/" className="inline-block text-xs tracking-widest uppercase font-mono opacity-80 hover:opacity-100">
          ← Pazionart
        </Link>

        {/* Cabecera de marca */}
        <header className="space-y-4">
          <LogoTexto
            className="h-10 sm:h-12 w-auto"
            fill={isLight ? "#212B20" : "#F5F2ED"}
          />
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-semibold">Registro y aceptación del huésped</h1>
            <p className={`text-sm ${muted}`}>
              Antes de tu estadía en <strong>Pazionart Chalet&apos;s</strong> te pedimos leer y aceptar nuestro
              reglamento y nuestro código de conducta para la protección de la niñez. Es rápido y queda registrado
              de forma segura.
            </p>
          </div>
        </header>

        {status === "done" ? (
          <section className={`rounded-2xl border p-6 sm:p-8 text-center space-y-3 ${card}`} aria-live="polite">
            <CheckCircle2 className="w-12 h-12 mx-auto text-[#8D996E]" />
            <h2 className="text-xl font-semibold">¡Registro recibido!</h2>
            <p className={`text-sm ${muted}`}>
              Gracias, {fullName.trim().split(" ")[0] || "huésped"}. Tu registro y aceptación quedaron guardados.
              Nuestro equipo te espera. Si necesitas algo, escríbenos por{" "}
              <a
                className="underline underline-offset-2 text-[#A45D41]"
                href={BUSINESS.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp
              </a>
              .
            </p>
            <Link
              href="/"
              className="inline-block mt-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] px-5 py-2.5 text-sm font-semibold"
            >
              Volver a Pazionart
            </Link>
          </section>
        ) : (
          <>
            {/* Reglamento */}
            <details open className={`group rounded-2xl border overflow-hidden ${card}`}>
              <summary className="flex items-center justify-between gap-3 cursor-pointer select-none px-5 py-4 list-none">
                <span className="text-base font-semibold">Reglamento y recomendaciones</span>
                <ChevronDown className="w-5 h-5 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <div className={`px-5 pb-6 pt-1 space-y-6 text-sm leading-relaxed border-t ${rule}`}>
                <p className={muted}>{REGLAMENTO.intro}</p>

                <div className="space-y-3">
                  <h3 className={sectionTitle}>Reglamento y recomendaciones</h3>
                  <ol className="space-y-2.5 list-decimal pl-5 marker:text-[#A45D41] marker:font-semibold">
                    {REGLAMENTO.recomendaciones.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-3">
                  <h3 className={sectionTitle}>Queda terminantemente prohibido</h3>
                  <ol className="space-y-2.5 list-decimal pl-5 marker:text-[#A45D41] marker:font-semibold">
                    {REGLAMENTO.normas.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-3">
                  <h3 className={sectionTitle}>Políticas de reserva y cancelación</h3>
                  <p className={muted}>{REGLAMENTO.cancelacion.intro}</p>
                  <ul className="space-y-2">
                    {REGLAMENTO.cancelacion.tiers.map((t, i) => (
                      <li key={i} className={`flex flex-wrap justify-between gap-x-4 gap-y-0.5 border-b pb-2 ${rule}`}>
                        <span>{t.cuando}</span>
                        <span className="font-semibold">{t.valor}</span>
                      </li>
                    ))}
                  </ul>
                  <p className={muted}>{REGLAMENTO.cancelacion.alojado}</p>
                  <p className={muted}>{REGLAMENTO.cancelacion.desastres}</p>
                </div>
              </div>
            </details>

            {/* Código ESCNNA */}
            <details open className={`group rounded-2xl border overflow-hidden ${card}`}>
              <summary className="flex items-center justify-between gap-3 cursor-pointer select-none px-5 py-4 list-none">
                <span className="flex items-center gap-2 text-base font-semibold">
                  <ShieldCheck className="w-5 h-5 text-[#8D996E]" />
                  Código de conducta · Prevención de la ESCNNA
                </span>
                <ChevronDown className="w-5 h-5 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <div className={`px-5 pb-6 pt-1 space-y-6 text-sm leading-relaxed border-t ${rule}`}>
                <p className={muted}>{CODIGO_ESCNNA.marco}</p>

                <div className="space-y-2">
                  <h3 className={sectionTitle}>¿Qué es la ESCNNA?</h3>
                  <p className={muted}>{CODIGO_ESCNNA.queEs}</p>
                </div>

                <div className="space-y-3">
                  <h3 className={sectionTitle}>Nuestros compromisos</h3>
                  <ol className="space-y-2.5 list-decimal pl-5 marker:text-[#A45D41] marker:font-semibold">
                    {CODIGO_ESCNNA.compromisos.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-3">
                  <h3 className={sectionTitle}>¿A quién reportar?</h3>
                  <p className={muted}>
                    Ante cualquier caso o sospecha, reporta de inmediato y conserva la evidencia. Líneas de atención en
                    Colombia:
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CODIGO_ESCNNA.autoridades.map((a) => (
                      <div key={a.num} className={`rounded-xl border px-3 py-2.5 ${rule}`}>
                        <div className="text-lg font-bold leading-none">{a.num}</div>
                        <div className={`mt-1 text-xs ${muted}`}>{a.who}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className={sectionTitle}>Incumplimiento</h3>
                  <p className={muted}>{CODIGO_ESCNNA.incumplimiento}</p>
                </div>
              </div>
            </details>

            {/* Formulario */}
            <form onSubmit={onSubmit} className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${card}`} noValidate>
              <div>
                <h2 className="text-lg font-semibold">Tus datos</h2>
                <p className={`text-xs ${muted}`}>Los campos con * son obligatorios.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className={labelCls} htmlFor="fullName">Nombre completo *</label>
                  <input
                    id="fullName"
                    className={inputCls()}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    required
                  />
                </div>

                <div>
                  <label className={labelCls} htmlFor="docType">Tipo de documento</label>
                  <select id="docType" className={inputCls()} value={docType} onChange={(e) => setDocType(e.target.value)}>
                    {DOC_TYPES.map((d) => (
                      <option key={d.v} value={d.v}>{d.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="docNumber">Número de documento</label>
                  <input
                    id="docNumber"
                    className={inputCls()}
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                  />
                </div>

                <div>
                  <label className={labelCls} htmlFor="phone">Celular / WhatsApp</label>
                  <input
                    id="phone"
                    className={inputCls()}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="300 000 0000"
                  />
                </div>
                <div>
                  <label className={labelCls} htmlFor="email">Correo electrónico</label>
                  <input
                    id="email"
                    type="email"
                    className={inputCls()}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </div>

                <div>
                  <label className={labelCls} htmlFor="city">Ciudad de residencia</label>
                  <input
                    id="city"
                    className={inputCls()}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    autoComplete="address-level2"
                  />
                </div>
                <div>
                  <label className={labelCls} htmlFor="chalet">Chalet</label>
                  <select id="chalet" className={inputCls()} value={chalet} onChange={(e) => setChalet(e.target.value)}>
                    <option value="">Sin especificar</option>
                    {CHALETS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelCls} htmlFor="checkIn">Fecha de llegada</label>
                  <input id="checkIn" type="date" className={inputCls()} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls} htmlFor="checkOut">Fecha de salida</label>
                  <input id="checkOut" type="date" className={inputCls()} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
                </div>

                <div className="sm:col-span-2 sm:w-40">
                  <label className={labelCls} htmlFor="guests">N.º de huéspedes</label>
                  <input
                    id="guests"
                    type="number"
                    min={1}
                    max={99}
                    className={inputCls()}
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                  />
                </div>
              </div>

              <div className={`space-y-3 pt-2 border-t ${rule}`}>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1 w-4 h-4 shrink-0 accent-[#A45D41]"
                    checked={acceptRules}
                    onChange={(e) => setAcceptRules(e.target.checked)}
                  />
                  <span className="text-sm">
                    He leído y acepto el <strong>Reglamento de Pazionart Chalet&apos;s</strong> y el{" "}
                    <strong>Código de conducta para la prevención de la ESCNNA</strong>. *
                  </span>
                </label>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1 w-4 h-4 shrink-0 accent-[#A45D41]"
                    checked={dataConsent}
                    onChange={(e) => setDataConsent(e.target.checked)}
                  />
                  <span className="text-sm">
                    Autorizo a Pazionart el tratamiento de mis datos personales conforme a la Ley 1581 de 2012 y a su{" "}
                    <Link href={PRIVACY_POLICY_PATH} target="_blank" className="underline underline-offset-2 text-[#A45D41]">
                      Política de Tratamiento de Datos
                    </Link>
                    . *
                  </span>
                </label>
              </div>

              {error && (
                <p className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-500" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={status === "sending"}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] disabled:opacity-60 text-[#F5F2ED] px-5 py-3 text-sm font-semibold cursor-pointer"
              >
                {status === "sending" ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Enviando…
                  </>
                ) : (
                  "Registrarme y aceptar"
                )}
              </button>
            </form>
          </>
        )}

        {/* Pie con datos del negocio */}
        <footer className={`pt-6 border-t ${rule} text-xs ${muted} space-y-1`}>
          <p className="font-semibold text-[#A45D41]">{BUSINESS.slogan}</p>
          <p>
            {BUSINESS.legalName} · {BUSINESS.locality}, {BUSINESS.city}, {BUSINESS.region}
          </p>
          <p>
            <a className="underline underline-offset-2" href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
            {" · "}
            <a className="underline underline-offset-2" href={BUSINESS.whatsapp} target="_blank" rel="noopener noreferrer">
              {BUSINESS.phoneDisplay}
            </a>
          </p>
        </footer>

        <div className="flex justify-center pt-2">
          <EnergySoftSignature />
        </div>
      </div>
    </main>
  );
}
