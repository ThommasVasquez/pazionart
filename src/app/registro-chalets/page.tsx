"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, ChevronDown, Loader2, Plus, Trash2 } from "lucide-react";
import LogoTexto from "@/components/LogoTexto";
import EnergySoftSignature from "@/components/EnergySoftSignature";
import StayMenuPicker, { type MenuPick } from "@/components/StayMenuPicker";
import { usePreferences } from "@/context/PreferencesContext";
import { getApiBase } from "@/lib/intranet";
import { PRIVACY_POLICY_PATH } from "@/lib/legal";
import { CODIGO_ESCNNA, REGLAMENTO } from "@/lib/reglamento";
import { BUSINESS } from "@/lib/seo";
import { useCountries } from "@/lib/useCountries";

/*
 * Registro de huéspedes. Lo que se llena aquí llega a Reservas en la intranet, y de ahí salen la reserva
 * y el check-in (TRA y SIRE) sin volver a escribir nada. Reemplaza el formulario de Google.
 */
interface Person { firstName: string; lastName: string; docType: string; docNumber: string; nationality: string; birthDate: string; residenceCity: string; residenceCountry: string }
const person = (): Person => ({ firstName: "", lastName: "", docType: "", docNumber: "", nationality: "CO", birthDate: "", residenceCity: "", residenceCountry: "" });
const CHALETS = [["aroma", "Chalet Aroma"], ["bruma", "Chalet Bruma"], ["susurros", "Chalet Susurros"]] as const;
const REASONS = ["vacaciones", "evento", "visita_familiar", "negocios", "salud", "otro"] as const;
/** Se editan en Formularios → Registro chalets; estas quedan si no se pueden leer. */
const HEARD = ["Instagram", "Facebook", "TikTok", "Página web", "Otro"];
const HEARD_EN: Record<string, string> = { "Página web": "Website", Otro: "Other" };
const MAX_PEOPLE = 12;

const T = {
  es: {
    title: "Registro de huéspedes", intro: "Llena tus datos y los de quienes te acompañan. Así, al llegar, solo te entregamos las llaves.",
    stay: "Tu estadía", chalet: "¿Qué chalet reservaste?", arrival: "Llegada", departure: "Salida", nights: (n: number) => (n === 1 ? "1 noche" : `${n} noches`),
    hours: "La entrada es desde las 3:00 p.m. y la salida hasta la 1:00 p.m.",
    busy: "Ese chalet ya aparece reservado en esas fechas. Si la reserva es tuya, sigue sin problema. Si todavía no has reservado, escríbenos por WhatsApp.",
    main: "Titular de la reserva", companion: (i: number) => `Acompañante ${i}`, firstName: "Nombres", lastName: "Apellidos", docType: "Tipo de documento", docNumber: "Número de documento", birth: "Fecha de nacimiento", nationality: "Nacionalidad",
    city: "Ciudad de residencia", cityOther: "Ciudad de residencia (si es otra)", country: "País de residencia", add: "Agregar acompañante", remove: "Quitar", choose: "Elige…",
    minor: "Es menor de edad: trae su registro civil o tarjeta de identidad. Si no viene con sus padres, también necesita una autorización firmada en notaría.",
    phone: "WhatsApp", email: "Correo (opcional)", contact: "¿Cómo te contactamos?",
    extras: "Para recibirte mejor", decoration: "¿Quieres decoración?", deco: { no: "No", estandar: "Estándar", especial: "Especial" }, decoNote: "¿Qué celebran y cómo la imaginas?", breakfast: "¿Quieres desayuno?", menu: "¿Quieres algo de la carta?", yes: "Sí", no: "No",
    price: "Te confirmamos el valor por WhatsApp.", time: "¿A qué hora llegas? (opcional)", reason: "Motivo del viaje", next: "¿Hacia dónde sigues después?",
    reasons: { vacaciones: "Vacaciones o descanso", evento: "Celebración o evento", visita_familiar: "Visita familiar", negocios: "Trabajo", salud: "Salud", otro: "Otro" }, requests: "¿Algo más? Alergias, mascota, placa del carro (opcional)", heard: "¿Por dónde llegaste a nosotros? (opcional)",
    rules: "Lo importante", points: ["La reserva se confirma con el pago del 100% por anticipado.", "Tu mascota es bienvenida, siempre bajo tu cuidado.", "Todos los huéspedes deben traer su documento."],
    fullRules: "Leer el reglamento y el código de conducta", never: "Queda prohibido", cancel: "Si cancelas", code: "Prevención de la explotación sexual de menores (ESCNNA)",
    acceptRules: "Leí y acepto el reglamento y el código de conducta contra la explotación sexual de niñas, niños y adolescentes.",
    consent: "Autorizo a Pazionart a tratar mis datos, y los de mis acompañantes con su permiso, para la reserva y los registros que exige la ley (Tarjeta de Registro de Alojamiento y Migración Colombia), según la", policy: "política de privacidad",
    send: "Enviar registro", sending: "Enviando…", error: "No se pudo enviar. Revisa tu conexión e intenta de nuevo.",
    done: (n: string) => `¡Listo, ${n}!`, doneText: "Recibimos tu registro. Si falta algo, te escribimos por WhatsApp.", write: "Escribirnos por WhatsApp",
    docs: { CC: "Cédula de ciudadanía", CE: "Cédula de extranjería", PA: "Pasaporte", TI: "Tarjeta de identidad", RC: "Registro civil", PPT: "PPT", PEP: "PEP", DE: "Documento extranjero" },
  },
  en: {
    title: "Guest registration", intro: "Fill in your details and those of everyone staying with you. When you arrive, we'll just hand you the keys.",
    stay: "Your stay", chalet: "Which chalet did you book?", arrival: "Arrival", departure: "Departure", nights: (n: number) => (n === 1 ? "1 night" : `${n} nights`),
    hours: "Check-in is from 3:00 p.m. and check-out is by 1:00 p.m.",
    busy: "That chalet already shows as booked on those dates. If the booking is yours, just carry on. If you haven't booked yet, message us on WhatsApp.",
    main: "Main guest", companion: (i: number) => `Companion ${i}`, firstName: "First name(s)", lastName: "Last name(s)", docType: "ID type", docNumber: "ID number", birth: "Date of birth", nationality: "Nationality",
    city: "City of residence", cityOther: "City of residence (if different)", country: "Country of residence", add: "Add companion", remove: "Remove", choose: "Choose…",
    minor: "This guest is a minor: bring their birth certificate or ID. If their parents aren't coming, they also need a notarized authorization.",
    phone: "WhatsApp", email: "Email (optional)", contact: "How can we reach you?",
    extras: "So we can welcome you", decoration: "Would you like decoration?", deco: { no: "No", estandar: "Standard", especial: "Special" }, decoNote: "What are you celebrating, and how do you picture it?", breakfast: "Would you like breakfast?", menu: "Would you like anything from our menu?", yes: "Yes", no: "No",
    price: "We'll confirm the price on WhatsApp.", time: "What time will you arrive? (optional)", reason: "Purpose of trip", next: "Where are you going next?",
    reasons: { vacaciones: "Vacation", evento: "Celebration or event", visita_familiar: "Visiting family", negocios: "Work", salud: "Health", otro: "Other" }, requests: "Anything else? Allergies, pet, vehicle plate (optional)", heard: "How did you find us? (optional)",
    rules: "Good to know", points: ["Your booking is confirmed once 100% is paid in advance.", "Your pet is welcome, always under your care.", "Every guest must bring their ID."],
    fullRules: "Read the house rules and code of conduct (in Spanish)", never: "Queda prohibido", cancel: "Si cancelas", code: "Prevención de la explotación sexual de menores (ESCNNA)",
    acceptRules: "I have read and accept the house rules and the code of conduct against the sexual exploitation of children and adolescents.",
    consent: "I authorize Pazionart to process my data, and my companions' data with their permission, for the booking and the records required by law (Lodging Registration Card and Migración Colombia), according to the", policy: "privacy policy",
    send: "Send registration", sending: "Sending…", error: "Could not send. Check your connection and try again.",
    done: (n: string) => `All set, ${n}!`, doneText: "We received your registration. If anything is missing, we'll message you on WhatsApp.", write: "Message us on WhatsApp",
    docs: { CC: "Colombian ID (CC)", CE: "Foreigner ID (CE)", PA: "Passport", TI: "Identity card (TI)", RC: "Birth certificate (RC)", PPT: "PPT", PEP: "PEP", DE: "Foreign ID document" },
  },
};

const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const bogotaToday = () => new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);
const field = "w-full min-w-0 rounded-xl border border-[#F5F2ED]/20 bg-[#0F0B09]/60 px-3.5 py-2.5 text-base sm:text-sm text-[#F5F2ED] placeholder:text-[#F5F2ED]/40 focus:outline-none focus:border-[#D48B6A] [color-scheme:dark]";
const label = "block text-xs text-[#F5F2ED]/75 mb-1";
const box = "p-4 rounded-2xl border border-[#F5F2ED]/12 space-y-3 min-w-0";
const legend = "px-2 text-sm font-semibold text-[#D48B6A]";

function Choice({ name, title, options, value, onChange }: { name: string; title: string; options: ReadonlyArray<readonly [string, string]>; value: string; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label={title}>
      <span className={label}>{title}</span>
      <div className="flex gap-2">
        {options.map(([k, text]) => (
          <label key={k} className={`flex-1 min-w-0 rounded-xl border px-2 py-2.5 text-center text-sm cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#D48B6A] ${value === k ? "bg-[#A45D41] border-[#A45D41] font-semibold" : "border-[#F5F2ED]/20 text-[#F5F2ED]/80"}`}>
            <input type="radio" name={name} required value={k} checked={value === k} onChange={() => onChange(k)} className="sr-only" />
            {text}
          </label>
        ))}
      </div>
    </div>
  );
}

export default function RegistroChaletsPage() {
  const { lang, setLang } = usePreferences();
  const en = lang === "en";
  const t = T[en ? "en" : "es"];
  const allCountries = useCountries(en ? "en" : "es");
  const [today, setToday] = useState("");
  // Los nombres de los países dependen del navegador: la lista completa aparece cuando la página ya abrió.
  const countries: [string, string][] = today ? allCountries : [["CO", "Colombia"]];
  const [f, setF] = useState({ chalet: "", checkIn: "", checkOut: "", phone: "", email: "", decoration: "no", decorationNote: "", breakfast: "no", arrivalTime: "", tripReason: "", nextDestination: "", requests: "", heardFrom: "", website: "" });
  const [heard, setHeard] = useState(HEARD);
  const [people, setPeople] = useState<Person[]>([person()]);
  const [wantsMenu, setWantsMenu] = useState("no");
  const [picks, setPicks] = useState<MenuPick[]>([]);
  const [rules, setRules] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busyDates, setBusyDates] = useState<{ chalet: string; list: { start: string; end: string }[] }>({ chalet: "", list: [] });
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const key = useRef("");

  // La fecha sale del reloj de quien abre la página, no del momento en que se publicó el sitio.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- solo se conoce en el navegador
  useEffect(() => setToday(bogotaToday()), []);
  useEffect(() => {
    let active = true;
    fetch(`${getApiBase()}/api/public/stay-request`).then((r) => r.json()).then((d) => active && Array.isArray(d.heard) && setHeard(d.heard)).catch(() => {});
    return () => { active = false; };
  }, []);
  const slug = CHALETS.find(([, name]) => name === f.chalet)?.[0] || "";
  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch(`${getApiBase()}/api/public/availability?chalet=${slug}`).then((r) => r.json()).then((d) => active && setBusyDates({ chalet: slug, list: d.busy || [] })).catch(() => {});
    return () => { active = false; };
  }, [slug]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const setP = (i: number, p: Partial<Person>) => setPeople((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const nights = f.checkIn && f.checkOut > f.checkIn ? Math.round((Date.parse(f.checkOut) - Date.parse(f.checkIn)) / 864e5) : 0;
  const busy = nights > 0 && busyDates.chalet === slug && busyDates.list.some((b) => b.start < f.checkOut && b.end > f.checkIn);
  // Si cambian las fechas, no se envía lo elegido para un día que ya no es de la estadía.
  const stayPicks = wantsMenu === "si" ? picks.filter((p) => p.date >= f.checkIn && p.date <= f.checkOut) : [];
  const foreign = people.some((p) => p.nationality !== "CO");
  const isMinor = (p: Person) => {
    if (!p.birthDate) return false;
    const at = f.checkIn || today;
    return `${Number(p.birthDate.slice(0, 4)) + 18}${p.birthDate.slice(4)}` > at;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setError(null);
    key.current ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    try {
      const res = await fetch(`${getApiBase()}/api/public/stay-request`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, breakfast: f.breakfast === "si", nextDestination: foreign ? f.nextDestination : "", guests: people, menu: stayPicks.map(({ date, id, choice, qty }) => ({ date, id, choice, qty })), rules, consent, lang: en ? "en" : "es", key: key.current }),
      });
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !d.ok) throw new Error(d.error || t.error);
      setStatus("done");
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error && !(err instanceof TypeError) ? err.message : t.error);
      setStatus("idle");
    }
  };

  return (
    <main className="min-h-screen w-full bg-gradient-to-b from-[#1C1512] via-[#151D14] to-[#140D0B] text-[#F5F2ED] py-8 sm:py-14 px-3 sm:px-6">
      <div className="w-full max-w-4xl mx-auto p-4 sm:p-8 rounded-3xl bg-[#1C1512]/95 border border-[#A45D41]/35 shadow-2xl">
        <header className="flex flex-col items-center text-center mb-6">
          <Link href="/" aria-label="Pazionart" className="flex flex-col items-center">
            <span className="w-12 h-12 relative mb-3"><Image src="/brand/simbolo-pazionart.svg" alt="" fill className="object-contain" /></span>
            <span className="h-6 flex items-center"><LogoTexto className="h-full w-auto" fill="#F5F2ED" /></span>
          </Link>
          <div className="mt-4 inline-flex rounded-full border border-[#F5F2ED]/15 p-0.5 text-xs">
            {(["es", "en"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={`px-3 py-1.5 rounded-full cursor-pointer ${lang === l ? "bg-[#A45D41]" : "text-[#F5F2ED]/70"}`}>{l === "es" ? "Español" : "English"}</button>
            ))}
          </div>
        </header>

        {status === "done" ? (
          <div className="text-center space-y-4 py-4" role="status">
            <CheckCircle2 className="w-14 h-14 text-[#25D366] mx-auto" />
            <p role="heading" aria-level={1} className="font-sans font-semibold text-2xl">{t.done(people[0].firstName.trim().split(" ")[0])}</p>
            <p className="text-sm text-[#F5F2ED]/80">{t.doneText}</p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <a href={BUSINESS.whatsapp} target="_blank" rel="noopener noreferrer" className="px-5 py-3 rounded-full text-sm font-semibold border border-[#D48B6A]/50 text-[#D48B6A]">{t.write}</a>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <div className="text-center">
              <p role="heading" aria-level={1} className="font-sans font-semibold text-2xl sm:text-3xl">{t.title}</p>
              <p className="text-sm text-[#F5F2ED]/75 mt-1.5 max-w-xl mx-auto">{t.intro}</p>
            </div>

            <fieldset className={box}>
              <legend className={legend}>{t.stay}</legend>
              <Choice name="chalet" title={t.chalet} options={CHALETS.map(([, name]) => [name, name.replace("Chalet ", "")] as const)} value={f.chalet} onChange={(chalet) => setF((x) => ({ ...x, chalet }))} />
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <label><span className={label}>{t.arrival}</span><input type="date" required min={today || undefined} value={f.checkIn} onChange={(e) => { const v = e.target.value; setF((x) => ({ ...x, checkIn: v, checkOut: v && x.checkOut <= v ? addDays(v, 1) : x.checkOut })); }} className={field} /></label>
                <label><span className={label}>{t.departure}</span><input type="date" required min={f.checkIn ? addDays(f.checkIn, 1) : today || undefined} value={f.checkOut} onChange={set("checkOut")} className={field} /></label>
              </div>
              <p className="text-xs text-[#F5F2ED]/70">{nights > 0 ? `${t.nights(nights)}. ${t.hours}` : t.hours}</p>
              {busy && <p role="status" className="text-sm rounded-xl border border-amber-400/40 bg-amber-400/10 p-3">{t.busy}</p>}
            </fieldset>

            {people.map((p, i) => (
              <fieldset key={i} className={box}>
                <legend className={legend}>{i === 0 ? t.main : t.companion(i)}</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label><span className={label}>{t.firstName}</span><input required maxLength={60} value={p.firstName} onChange={(e) => setP(i, { firstName: e.target.value })} autoComplete={i ? "off" : "given-name"} className={field} /></label>
                  <label><span className={label}>{t.lastName}</span><input required maxLength={60} value={p.lastName} onChange={(e) => setP(i, { lastName: e.target.value })} autoComplete={i ? "off" : "family-name"} className={field} /></label>
                  <label><span className={label}>{t.docType}</span>
                    <select required value={p.docType} onChange={(e) => setP(i, { docType: e.target.value })} className={field}>
                      <option value="">{t.choose}</option>
                      {Object.entries(t.docs).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </label>
                  <label><span className={label}>{t.docNumber}</span><input required maxLength={30} value={p.docNumber} onChange={(e) => setP(i, { docNumber: e.target.value })} autoComplete="off" className={field} /></label>
                  <label><span className={label}>{t.birth}</span><input type="date" required min="1900-01-01" max={today || undefined} value={p.birthDate} onChange={(e) => setP(i, { birthDate: e.target.value })} autoComplete={i ? "off" : "bday"} className={field} /></label>
                  <label><span className={label}>{t.nationality}</span>
                    <select required value={p.nationality} onChange={(e) => setP(i, { nationality: e.target.value, residenceCountry: e.target.value === "CO" ? "" : p.residenceCountry || e.target.value })} className={field}>
                      {countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                    </select>
                  </label>
                  <label className={p.nationality === "CO" ? "sm:col-span-2" : ""}><span className={label}>{i ? t.cityOther : t.city}</span><input required={i === 0} maxLength={60} value={p.residenceCity} onChange={(e) => setP(i, { residenceCity: e.target.value })} autoComplete={i ? "off" : "address-level2"} className={field} /></label>
                  {p.nationality !== "CO" && (
                    <label><span className={label}>{t.country}</span>
                      <select required value={p.residenceCountry} onChange={(e) => setP(i, { residenceCountry: e.target.value })} className={field}>
                        {countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                      </select>
                    </label>
                  )}
                </div>
                {isMinor(p) && <p role="status" className="text-sm rounded-xl border border-[#D48B6A]/40 bg-[#A45D41]/15 p-3">{t.minor}</p>}
                {i > 0 && <button type="button" onClick={() => setPeople((l) => l.filter((_, j) => j !== i))} className="inline-flex items-center gap-1.5 py-1 text-sm text-[#F5F2ED]/70 hover:text-red-300 cursor-pointer"><Trash2 className="w-4 h-4" /> {t.remove}</button>}
              </fieldset>
            ))}
            {people.length < MAX_PEOPLE && (
              <button type="button" onClick={() => setPeople((l) => [...l, person()])} className="w-full inline-flex justify-center items-center gap-2 py-3 rounded-2xl border border-dashed border-[#D48B6A]/50 text-sm font-semibold text-[#D48B6A] cursor-pointer"><Plus className="w-4 h-4" /> {t.add}</button>
            )}

            <fieldset className={box}>
              <legend className={legend}>{t.contact}</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label><span className={label}>{t.phone}</span><input required type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={f.phone} onChange={set("phone")} className={field} /></label>
                <label><span className={label}>{t.email}</span><input type="email" autoComplete="email" maxLength={120} value={f.email} onChange={set("email")} className={field} /></label>
              </div>
            </fieldset>

            <fieldset className={box}>
              <legend className={legend}>{t.extras}</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Choice name="decoration" title={t.decoration} options={Object.entries(t.deco)} value={f.decoration} onChange={(decoration) => setF((x) => ({ ...x, decoration }))} />
                <Choice name="breakfast" title={t.breakfast} options={[["no", t.no], ["si", t.yes]]} value={f.breakfast} onChange={(breakfast) => setF((x) => ({ ...x, breakfast }))} />
              </div>
              {f.decoration === "especial" && <label className="block"><span className={label}>{t.decoNote}</span><input maxLength={200} value={f.decorationNote} onChange={set("decorationNote")} className={field} /></label>}
              <Choice name="menu" title={t.menu} options={[["no", t.no], ["si", t.yes]]} value={wantsMenu} onChange={setWantsMenu} />
              {wantsMenu === "si" && <StayMenuPicker lang={en ? "en" : "es"} checkIn={f.checkIn} checkOut={f.checkOut} picks={stayPicks} onChange={setPicks} />}
              {(f.decoration !== "no" || f.breakfast === "si" || stayPicks.length > 0) && <p className="text-xs text-[#F5F2ED]/70">{t.price}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label><span className={label}>{t.reason}</span>
                  <select required value={f.tripReason} onChange={set("tripReason")} className={field}>
                    <option value="">{t.choose}</option>
                    {REASONS.map((k) => <option key={k} value={k}>{t.reasons[k]}</option>)}
                  </select>
                </label>
                <label><span className={label}>{t.time}</span><input type="time" value={f.arrivalTime} onChange={set("arrivalTime")} className={field} /></label>
                {foreign && <label className="sm:col-span-2"><span className={label}>{t.next}</span><input required maxLength={80} value={f.nextDestination} onChange={set("nextDestination")} className={field} /></label>}
              </div>
              {heard.length > 0 && <label className="block"><span className={label}>{t.heard}</span>
                <select value={f.heardFrom} onChange={set("heardFrom")} className={field}>
                  <option value="">{t.choose}</option>
                  {heard.map((k) => <option key={k} value={k}>{(en && HEARD_EN[k]) || k}</option>)}
                </select>
              </label>}
              <label className="block"><span className={label}>{t.requests}</span><textarea rows={2} maxLength={300} value={f.requests} onChange={set("requests")} className={field} /></label>
            </fieldset>

            <section className={box}>
              <p role="heading" aria-level={2} className="text-sm font-semibold text-[#D48B6A]">{t.rules}</p>
              <ul className="list-disc pl-5 space-y-1 text-sm text-[#F5F2ED]/85">{t.points.map((x) => <li key={x}>{x}</li>)}</ul>
              <details className="group rounded-xl border border-[#F5F2ED]/12">
                <summary className="flex items-center justify-between gap-3 px-3.5 py-3 text-sm font-semibold cursor-pointer list-none">{t.fullRules}<ChevronDown className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180" /></summary>
                <div lang="es" className="px-3.5 pb-4 space-y-4 text-sm text-[#F5F2ED]/80 max-h-96 overflow-y-auto" tabIndex={0}>
                  <ul className="list-disc pl-5 space-y-1.5">{REGLAMENTO.recomendaciones.map((x) => <li key={x}>{x}</li>)}</ul>
                  <p role="heading" aria-level={3} className="font-semibold">{t.never}</p>
                  <ul className="list-disc pl-5 space-y-1.5">{REGLAMENTO.normas.map((x) => <li key={x}>{x}</li>)}</ul>
                  <p role="heading" aria-level={3} className="font-semibold">{t.cancel}</p>
                  <p>{REGLAMENTO.cancelacion.intro}</p>
                  <ul className="list-disc pl-5 space-y-1.5">{REGLAMENTO.cancelacion.tiers.map((x) => <li key={x.cuando}>{x.cuando}: {x.valor}</li>)}</ul>
                  <p>{REGLAMENTO.cancelacion.alojado}</p>
                  <p>{REGLAMENTO.cancelacion.desastres}</p>
                  <p role="heading" aria-level={3} className="font-semibold">{t.code}</p>
                  <p>{CODIGO_ESCNNA.marco}</p>
                  <p>{CODIGO_ESCNNA.queEs}</p>
                  <ul className="list-disc pl-5 space-y-1.5">{CODIGO_ESCNNA.compromisos.map((x) => <li key={x}>{x}</li>)}</ul>
                  <ul className="space-y-1">{CODIGO_ESCNNA.autoridades.map((a) => <li key={a.num}><b>{a.num}</b> · {a.who}</li>)}</ul>
                  <p>{CODIGO_ESCNNA.incumplimiento}</p>
                </div>
              </details>
              <label className="flex gap-3 items-start text-sm cursor-pointer"><input type="checkbox" required checked={rules} onChange={(e) => setRules(e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0 accent-[#A45D41]" /><span>{t.acceptRules}</span></label>
              <label className="flex gap-3 items-start text-sm cursor-pointer"><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0 accent-[#A45D41]" /><span>{t.consent} <Link href={PRIVACY_POLICY_PATH} target="_blank" className="underline underline-offset-2 text-[#D48B6A]">{t.policy}</Link>.</span></label>
            </section>

            <input type="text" name="website" value={f.website} onChange={set("website")} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] w-px h-px" />
            {error && <p role="alert" className="text-sm rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-red-200">{error}</p>}
            <button type="submit" disabled={status === "sending"} className="w-full inline-flex justify-center items-center gap-2 px-6 py-3.5 rounded-full text-base font-semibold bg-[#A45D41] hover:bg-[#bd7356] disabled:opacity-60 cursor-pointer">
              {status === "sending" && <Loader2 className="w-4 h-4 animate-spin" />} {status === "sending" ? t.sending : t.send}
            </button>
          </form>
        )}
        <div className="flex justify-center pt-6"><EnergySoftSignature /></div>
      </div>
    </main>
  );
}
