"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Plus, Star, Trash2 } from "lucide-react";
import LogoTexto from "@/components/LogoTexto";
import { usePreferences } from "@/context/PreferencesContext";
import { getApiBase } from "@/lib/intranet";

interface Guest {
  firstName: string;
  lastName: string;
  docType: string;
  docNumber: string;
  nationality: string;
  birthDate: string;
  residenceCity: string;
  residenceCountry: string;
}
interface Portal {
  stage: "antes" | "durante" | "despues" | "cancelada";
  reservation: { space: string; checkIn: string; checkOut: string; guestsCount: number; guestName: string; source: string };
  checkin: (Omit<Guest, never> & Record<string, unknown> & { guests: Guest[] }) | null;
  surveyDone: boolean;
  info: { checkinTime: string; checkoutTime: string; arrivalInfo: string; reviewGoogle: string; reviewTripadvisor: string };
  docTypes: Record<string, string>;
  tripReasons: string[];
  transports: string[];
  ratingKeys: string[];
}

const T = {
  es: {
    loading: "Cargando tu reserva…",
    invalid: "Este enlace no es válido o ya expiró. Escríbenos por WhatsApp y te ayudamos.",
    home: "Ir a Pazionart",
    hello: (n: string) => (n ? `Hola, ${n.split(" ")[0]}` : "Hola"),
    stay: "Tu estadía",
    arrival: "Llegada",
    departure: "Salida",
    from: "desde las",
    until: "hasta las",
    checkinTitle: "Check-in en línea",
    checkinIntro: "Ahorra tiempo al llegar. La ley colombiana nos pide registrar a cada huésped (Tarjeta de Registro Hotelero y, para extranjeros, Migración Colombia).",
    person: (i: number) => (i === 0 ? "Titular" : `Acompañante ${i}`),
    firstName: "Nombres",
    lastName: "Apellidos",
    docType: "Tipo de documento",
    docNumber: "Número de documento",
    nationality: "Nacionalidad",
    birthDate: "Fecha de nacimiento",
    residenceCity: "Ciudad de residencia",
    residenceCountry: "País de residencia",
    addPerson: "Agregar acompañante",
    remove: "Quitar",
    contact: "Contacto",
    phone: "Teléfono o WhatsApp",
    email: "Correo (opcional)",
    trip: "Sobre tu viaje",
    originCity: "¿Desde qué ciudad vienes?",
    nextDestination: "¿Hacia dónde sigues después?",
    reason: "Motivo del viaje",
    transport: "¿Cómo llegas?",
    plate: "Placa del vehículo (si traes)",
    arrivalTime: "Hora estimada de llegada",
    requests: "¿Algo que debamos saber? (alergias, celebración, mascota…)",
    consent: "Autorizo a Pazionart a tratar mis datos y los de mis acompañantes para el registro hotelero y los reportes que exige la ley, según la",
    policy: "política de privacidad",
    choose: "Elige…",
    save: "Enviar check-in",
    update: "Guardar cambios",
    savedTitle: "¡Check-in listo!",
    savedText: "Gracias. Ya tenemos tus datos; al llegar solo te entregamos las llaves.",
    edit: "Corregir datos",
    howToArrive: "Cómo llegar",
    surveyTitle: "¿Cómo te fue?",
    surveyIntro: "Tu opinión nos ayuda a mejorar. Es solo un minuto.",
    overall: "Calificación general",
    aspects: "Cuéntanos un poco más (opcional)",
    recommend: "¿Qué tan probable es que nos recomiendes? (0 a 10)",
    comment: "¿Algo que quieras contarnos?",
    send: "Enviar",
    thanks: "¡Gracias por tu opinión!",
    thanksLow: "Lamentamos que algo no haya salido bien. Ya le avisamos a la administración y te vamos a contactar.",
    reviewAsk: "Si quieres, también puedes contarlo en:",
    platformNote: (p: string) => `Si reservaste por ${p}, allá también te llegará la invitación para calificarnos.`,
    alreadySurvey: "Ya recibimos tu encuesta. ¡Gracias y vuelve pronto!",
    cancelled: "Esta reserva está cancelada.",
    ratings: { limpieza: "Limpieza", atencion: "Atención", comodidad: "Comodidad", ubicacion: "Ubicación", restaurante: "Restaurante" } as Record<string, string>,
    reasons: { vacaciones: "Vacaciones", negocios: "Negocios", visita_familiar: "Visita familiar", evento: "Evento", salud: "Salud", otro: "Otro" } as Record<string, string>,
    transports: { carro_propio: "Carro propio", carro_alquilado: "Carro alquilado", taxi_app: "Taxi o app", bus: "Bus", moto: "Moto", avion: "Avión", otro: "Otro" } as Record<string, string>,
    error: "No se pudo enviar. Revisa tu conexión e intenta de nuevo.",
  },
  en: {
    loading: "Loading your booking…",
    invalid: "This link is not valid or has expired. Message us on WhatsApp and we'll help you.",
    home: "Go to Pazionart",
    hello: (n: string) => (n ? `Hi, ${n.split(" ")[0]}` : "Hi"),
    stay: "Your stay",
    arrival: "Arrival",
    departure: "Departure",
    from: "from",
    until: "until",
    checkinTitle: "Online check-in",
    checkinIntro: "Save time on arrival. Colombian law requires us to register every guest (Hotel Registration Card and, for foreigners, Migración Colombia).",
    person: (i: number) => (i === 0 ? "Main guest" : `Companion ${i}`),
    firstName: "First name(s)",
    lastName: "Last name(s)",
    docType: "ID type",
    docNumber: "ID number",
    nationality: "Nationality",
    birthDate: "Date of birth",
    residenceCity: "City of residence",
    residenceCountry: "Country of residence",
    addPerson: "Add companion",
    remove: "Remove",
    contact: "Contact",
    phone: "Phone or WhatsApp",
    email: "Email (optional)",
    trip: "About your trip",
    originCity: "Which city are you coming from?",
    nextDestination: "Where are you going next?",
    reason: "Purpose of trip",
    transport: "How are you arriving?",
    plate: "Vehicle plate (if any)",
    arrivalTime: "Estimated arrival time",
    requests: "Anything we should know? (allergies, celebration, pet…)",
    consent: "I authorize Pazionart to process my data and my companions' data for hotel registration and legally required reports, according to the",
    policy: "privacy policy",
    choose: "Choose…",
    save: "Submit check-in",
    update: "Save changes",
    savedTitle: "Check-in complete!",
    savedText: "Thank you. We have your details; when you arrive we'll just hand you the keys.",
    edit: "Edit details",
    howToArrive: "How to get here",
    surveyTitle: "How was your stay?",
    surveyIntro: "Your feedback helps us improve. It takes one minute.",
    overall: "Overall rating",
    aspects: "Tell us a bit more (optional)",
    recommend: "How likely are you to recommend us? (0 to 10)",
    comment: "Anything you'd like to tell us?",
    send: "Send",
    thanks: "Thank you for your feedback!",
    thanksLow: "We're sorry something didn't go well. We've let management know and will contact you.",
    reviewAsk: "If you like, you can also share it on:",
    platformNote: (p: string) => `If you booked through ${p}, you'll also get an invitation to review us there.`,
    alreadySurvey: "We already received your survey. Thank you, and come back soon!",
    cancelled: "This booking has been cancelled.",
    ratings: { limpieza: "Cleanliness", atencion: "Service", comodidad: "Comfort", ubicacion: "Location", restaurante: "Restaurant" } as Record<string, string>,
    reasons: { vacaciones: "Vacation", negocios: "Business", visita_familiar: "Visiting family", evento: "Event", salud: "Health", otro: "Other" } as Record<string, string>,
    transports: { carro_propio: "Own car", carro_alquilado: "Rental car", taxi_app: "Taxi or ride app", bus: "Bus", moto: "Motorbike", avion: "Plane", otro: "Other" } as Record<string, string>,
    error: "Could not send. Check your connection and try again.",
  },
};
const DOC_EN: Record<string, string> = { CC: "Colombian ID (CC)", CE: "Foreigner ID (CE)", PA: "Passport", TI: "Identity card (TI)", RC: "Birth registry (RC)", PEP: "PEP", PPT: "PPT", DE: "Foreign ID document" };

const emptyGuest = (): Guest => ({ firstName: "", lastName: "", docType: "", docNumber: "", nationality: "", birthDate: "", residenceCity: "", residenceCountry: "" });

function useCountries(lang: string) {
  return useMemo(() => {
    const dn = new Intl.DisplayNames([lang], { type: "region", fallback: "none" });
    const out: Array<[string, string]> = [];
    const A = 65;
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 26; j++) {
        const code = String.fromCharCode(A + i, A + j);
        if (["AA", "QM", "QN", "QO", "QP", "QQ", "QR", "QS", "QT", "QU", "QV", "QW", "QX", "QY", "QZ", "XA", "XB", "XK", "ZZ", "EU", "UN", "EZ"].includes(code)) continue;
        const name = dn.of(code);
        if (name && name !== code) out.push([code, name]);
      }
    out.sort((a, b) => a[1].localeCompare(b[1], lang));
    const co = out.findIndex(([c]) => c === "CO");
    if (co > 0) out.unshift(out.splice(co, 1)[0]);
    return out;
  }, [lang]);
}

function Stars({ value, onChange, size = "w-8 h-8", label }: { value: number; onChange: (n: number) => void; size?: string; label: string }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n}/5`} onClick={() => onChange(n)} className="cursor-pointer p-0.5">
          <Star className={`${size} transition-colors ${n <= value ? "fill-[#D48B6A] text-[#D48B6A]" : "text-[#F5F2ED]/25"}`} />
        </button>
      ))}
    </div>
  );
}

function PortalContent() {
  const params = useSearchParams();
  const token = params.get("t") || "";
  const { lang, setLang } = usePreferences();
  const t = T[lang === "en" ? "en" : "es"];
  const countries = useCountries(lang === "en" ? "en" : "es");
  const [data, setData] = useState<Portal | null>(null);
  const [failed, setFailed] = useState(false);
  const [guests, setGuests] = useState<Guest[]>([emptyGuest()]);
  const [extra, setExtra] = useState({ phone: "", email: "", originCity: "", nextDestination: "", tripReason: "", transport: "", vehiclePlate: "", arrivalTime: "", requests: "" });
  const [consent, setConsent] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [recommend, setRecommend] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [surveyResult, setSurveyResult] = useState<{ low: boolean; google: string; tripadvisor: string } | null>(null);

  useEffect(() => {
    if (!token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sin enlace no hay nada que cargar
      setFailed(true);
      return;
    }
    fetch(`${getApiBase()}/api/public/guest/${encodeURIComponent(token)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Portal) => {
        setData(d);
        const c = d.checkin as unknown as (Record<string, string> & { guests: Guest[] }) | null;
        if (c) {
          setGuests(c.guests);
          setExtra({ phone: c.phone || "", email: c.email || "", originCity: c.originCity || "", nextDestination: c.nextDestination || "", tripReason: c.tripReason || "", transport: c.transport || "", vehiclePlate: c.vehiclePlate || "", arrivalTime: c.arrivalTime || "", requests: c.requests || "" });
          setConsent(true);
        } else {
          const n = Math.max(1, Math.min(12, d.reservation.guestsCount || 1));
          setGuests(Array.from({ length: n }, emptyGuest));
          const [first, ...rest] = (d.reservation.guestName || "").split(" ");
          if (first) setGuests((g) => [{ ...g[0], firstName: first, lastName: rest.join(" ") }, ...g.slice(1)]);
        }
      })
      .catch(() => setFailed(true));
  }, [token]);

  const fmtDate = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString(lang === "en" ? "en-US" : "es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const field = "w-full rounded-xl border border-[#F5F2ED]/15 bg-[#0F0B09]/60 px-3.5 py-2.5 text-sm text-[#F5F2ED] placeholder:text-[#F5F2ED]/35 focus:outline-none focus:border-[#D48B6A]";
  const label = "block text-[11px] font-mono uppercase tracking-wider text-[#F5F2ED]/60 mb-1";
  const setG = (i: number, k: keyof Guest, v: string) => setGuests((gs) => gs.map((g, j) => (j === i ? { ...g, [k]: v } : g)));

  const submitCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${getApiBase()}/api/public/guest/${encodeURIComponent(token)}/checkin`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guests, ...extra, consent }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ok) throw new Error(d.error || t.error);
      setData((x) => x && { ...x, checkin: { guests, ...extra } as unknown as Portal["checkin"] });
      setEditing(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.error);
    } finally {
      setBusy(false);
    }
  };

  const submitSurvey = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${getApiBase()}/api/public/guest/${encodeURIComponent(token)}/survey`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ score, ratings, recommend, comment }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ok) throw new Error(d.error || t.error);
      setSurveyResult({ low: score <= 3, google: d.reviewGoogle || "", tripadvisor: d.reviewTripadvisor || "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.error);
    } finally {
      setBusy(false);
    }
  };

  const header = (
    <div className="flex flex-col items-center text-center mb-6">
      <div className="w-12 h-12 relative mb-3">
        <Image src="/brand/simbolo-pazionart.svg" alt="Pazionart" fill className="object-contain" />
      </div>
      <div className="h-6 flex items-center mb-1">
        <LogoTexto className="h-full w-auto" fill="#F5F2ED" />
      </div>
      <span className="text-[10px] font-mono tracking-[0.25em] text-[#D48B6A] uppercase">Santa Elena · Medellín · Antioquia</span>
      <div className="mt-4 inline-flex rounded-full border border-[#F5F2ED]/15 p-0.5 text-[11px] font-mono">
        {(["es", "en"] as const).map((l) => (
          <button key={l} type="button" onClick={() => setLang(l)} className={`px-3 py-1 rounded-full cursor-pointer ${lang === l ? "bg-[#A45D41] text-[#F5F2ED]" : "text-[#F5F2ED]/60"}`}>
            {l === "es" ? "Español" : "English"}
          </button>
        ))}
      </div>
    </div>
  );

  if (failed)
    return (
      <Card>
        {header}
        <div className="text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-[#D48B6A] mx-auto" />
          <p className="text-sm text-[#F5F2ED]/80">{t.invalid}</p>
          <Link href="/" className="inline-flex px-6 py-3 rounded-full text-xs font-mono uppercase tracking-wider bg-[#A45D41] text-[#F5F2ED]">{t.home}</Link>
        </div>
      </Card>
    );
  if (!data)
    return (
      <Card>
        {header}
        <div className="flex items-center justify-center gap-3 py-10 text-sm text-[#D48B6A] font-mono"><Loader2 className="w-5 h-5 animate-spin" /> {t.loading}</div>
      </Card>
    );

  const r = data.reservation;
  const platform = r.source === "airbnb" ? "Airbnb" : r.source === "booking" ? "Booking" : "";
  const docLabel = (k: string) => (lang === "en" ? DOC_EN[k] : data.docTypes[k]) || k;
  const showSurvey = data.stage === "despues";

  return (
    <Card>
      {header}
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-light">{t.hello(r.guestName)} 🌿</h1>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-2xl bg-[#F5F2ED]/5 border border-[#F5F2ED]/10">
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#D48B6A]">{t.arrival}</p>
              <p className="first-letter:uppercase">{fmtDate(r.checkIn)}</p>
              <p className="text-xs text-[#F5F2ED]/60">{t.from} {data.info.checkinTime}</p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F5F2ED]/5 border border-[#F5F2ED]/10">
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#D48B6A]">{t.departure}</p>
              <p className="first-letter:uppercase">{fmtDate(r.checkOut)}</p>
              <p className="text-xs text-[#F5F2ED]/60">{t.until} {data.info.checkoutTime}</p>
            </div>
          </div>
          <p className="mt-2 text-xs text-[#F5F2ED]/60">{r.space}</p>
        </div>

        {data.stage === "cancelada" && <p className="text-sm text-[#D48B6A]">{t.cancelled}</p>}

        {/* Check-in */}
        {(data.stage === "antes" || data.stage === "durante") &&
          (data.checkin && !editing ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#25D366]/10 border border-[#25D366]/30 flex gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#25D366] shrink-0" />
                  <div>
                    <p className="font-medium">{t.savedTitle}</p>
                    <p className="text-xs text-[#F5F2ED]/75">{t.savedText}</p>
                    <button type="button" onClick={() => setEditing(true)} className="mt-2 text-xs underline underline-offset-2 text-[#D48B6A] cursor-pointer">{t.edit}</button>
                  </div>
                </div>
                {data.info.arrivalInfo && (
                  <div className="p-4 rounded-2xl bg-[#F5F2ED]/5 border border-[#F5F2ED]/10">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#D48B6A] mb-1">{t.howToArrive}</p>
                    <p className="text-sm whitespace-pre-wrap break-words">{data.info.arrivalInfo}</p>
                  </div>
                )}
              </div>
          ) : (
            <form onSubmit={submitCheckin} className="space-y-5">
              <div>
                <p role="heading" aria-level={2} className="text-lg font-medium">{t.checkinTitle}</p>
                <p className="text-xs text-[#F5F2ED]/65 mt-1">{t.checkinIntro}</p>
              </div>
              {guests.map((g, i) => (
                <fieldset key={i} className="p-4 rounded-2xl border border-[#F5F2ED]/10 space-y-3">
                  <legend className="px-2 text-xs font-mono uppercase tracking-wider text-[#D48B6A]">{t.person(i)}</legend>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label><span className={label}>{t.firstName}</span><input required value={g.firstName} onChange={(e) => setG(i, "firstName", e.target.value)} className={field} autoComplete={i === 0 ? "given-name" : "off"} /></label>
                    <label><span className={label}>{t.lastName}</span><input required value={g.lastName} onChange={(e) => setG(i, "lastName", e.target.value)} className={field} autoComplete={i === 0 ? "family-name" : "off"} /></label>
                    <label>
                      <span className={label}>{t.docType}</span>
                      <select required value={g.docType} onChange={(e) => setG(i, "docType", e.target.value)} className={field}>
                        <option value="">{t.choose}</option>
                        {Object.keys(data.docTypes).map((k) => <option key={k} value={k}>{docLabel(k)}</option>)}
                      </select>
                    </label>
                    <label><span className={label}>{t.docNumber}</span><input required value={g.docNumber} onChange={(e) => setG(i, "docNumber", e.target.value)} onFocus={() => g.docNumber.startsWith("•") && setG(i, "docNumber", "")} className={field} autoComplete="off" /></label>
                    <label>
                      <span className={label}>{t.nationality}</span>
                      <select required value={g.nationality} onChange={(e) => setG(i, "nationality", e.target.value)} className={field}>
                        <option value="">{t.choose}</option>
                        {countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                      </select>
                    </label>
                    <label><span className={label}>{t.birthDate}</span><input required type="date" max={new Date().toISOString().slice(0, 10)} value={g.birthDate} onChange={(e) => setG(i, "birthDate", e.target.value)} className={field} /></label>
                    <label><span className={label}>{t.residenceCity}</span><input value={g.residenceCity} onChange={(e) => setG(i, "residenceCity", e.target.value)} className={field} /></label>
                    <label>
                      <span className={label}>{t.residenceCountry}</span>
                      <select value={g.residenceCountry} onChange={(e) => setG(i, "residenceCountry", e.target.value)} className={field}>
                        <option value="">{t.choose}</option>
                        {countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                      </select>
                    </label>
                  </div>
                  {i > 0 && (
                    <button type="button" onClick={() => setGuests((gs) => gs.filter((_, j) => j !== i))} className="inline-flex items-center gap-1.5 text-xs text-[#F5F2ED]/60 hover:text-red-300 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" /> {t.remove}
                    </button>
                  )}
                </fieldset>
              ))}
              {guests.length < 12 && (
                <button type="button" onClick={() => setGuests((gs) => [...gs, emptyGuest()])} className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D48B6A] cursor-pointer">
                  <Plus className="w-4 h-4" /> {t.addPerson}
                </button>
              )}

              <fieldset className="p-4 rounded-2xl border border-[#F5F2ED]/10 space-y-3">
                <legend className="px-2 text-xs font-mono uppercase tracking-wider text-[#D48B6A]">{t.contact}</legend>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label><span className={label}>{t.phone}</span><input required type="tel" value={extra.phone} onChange={(e) => setExtra({ ...extra, phone: e.target.value })} className={field} autoComplete="tel" /></label>
                  <label><span className={label}>{t.email}</span><input type="email" value={extra.email} onChange={(e) => setExtra({ ...extra, email: e.target.value })} className={field} autoComplete="email" /></label>
                </div>
              </fieldset>

              <fieldset className="p-4 rounded-2xl border border-[#F5F2ED]/10 space-y-3">
                <legend className="px-2 text-xs font-mono uppercase tracking-wider text-[#D48B6A]">{t.trip}</legend>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label><span className={label}>{t.originCity}</span><input value={extra.originCity} onChange={(e) => setExtra({ ...extra, originCity: e.target.value })} className={field} /></label>
                  <label><span className={label}>{t.nextDestination}</span><input value={extra.nextDestination} onChange={(e) => setExtra({ ...extra, nextDestination: e.target.value })} className={field} /></label>
                  <label>
                    <span className={label}>{t.reason}</span>
                    <select value={extra.tripReason} onChange={(e) => setExtra({ ...extra, tripReason: e.target.value })} className={field}>
                      <option value="">{t.choose}</option>
                      {data.tripReasons.map((k) => <option key={k} value={k}>{t.reasons[k] || k}</option>)}
                    </select>
                  </label>
                  <label>
                    <span className={label}>{t.transport}</span>
                    <select value={extra.transport} onChange={(e) => setExtra({ ...extra, transport: e.target.value })} className={field}>
                      <option value="">{t.choose}</option>
                      {data.transports.map((k) => <option key={k} value={k}>{t.transports[k] || k}</option>)}
                    </select>
                  </label>
                  {["carro_propio", "carro_alquilado", "moto"].includes(extra.transport) && (
                    <label><span className={label}>{t.plate}</span><input value={extra.vehiclePlate} onChange={(e) => setExtra({ ...extra, vehiclePlate: e.target.value })} className={field} /></label>
                  )}
                  <label><span className={label}>{t.arrivalTime}</span><input type="time" value={extra.arrivalTime} onChange={(e) => setExtra({ ...extra, arrivalTime: e.target.value })} className={field} /></label>
                </div>
                <label className="block"><span className={label}>{t.requests}</span><textarea rows={3} value={extra.requests} onChange={(e) => setExtra({ ...extra, requests: e.target.value })} className={field} /></label>
              </fieldset>

              <label className="flex gap-3 items-start text-xs text-[#F5F2ED]/80">
                <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#A45D41]" />
                <span>
                  {t.consent}{" "}
                  <Link href="/politica-de-privacidad" target="_blank" className="underline underline-offset-2 text-[#D48B6A]">{t.policy}</Link>.
                </span>
              </label>
              {error && <p className="text-sm text-red-300">{error}</p>}
              <button type="submit" disabled={busy || !consent} className="w-full inline-flex justify-center items-center gap-2 px-6 py-3.5 rounded-full text-xs font-mono uppercase tracking-wider bg-[#A45D41] text-[#F5F2ED] hover:bg-[#bd7356] disabled:opacity-50 cursor-pointer">
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} {data.checkin ? t.update : t.save}
              </button>
            </form>
          ))}

        {/* Encuesta */}
        {showSurvey &&
          (data.surveyDone ? (
            <p className="text-sm text-center text-[#F5F2ED]/80">{t.alreadySurvey}</p>
          ) : surveyResult ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-[#25D366] mx-auto" />
              <p className="text-lg">{t.thanks}</p>
              {surveyResult.low && <p className="text-sm text-[#F5F2ED]/75">{t.thanksLow}</p>}
              {(surveyResult.google || surveyResult.tripadvisor) && (
                <div className="space-y-2">
                  <p className="text-xs text-[#F5F2ED]/65">{t.reviewAsk}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {surveyResult.google && <a href={surveyResult.google} target="_blank" rel="noopener noreferrer" className="px-5 py-2.5 rounded-full text-xs font-mono uppercase tracking-wider border border-[#D48B6A]/50 text-[#D48B6A]">Google</a>}
                    {surveyResult.tripadvisor && <a href={surveyResult.tripadvisor} target="_blank" rel="noopener noreferrer" className="px-5 py-2.5 rounded-full text-xs font-mono uppercase tracking-wider border border-[#D48B6A]/50 text-[#D48B6A]">TripAdvisor</a>}
                  </div>
                </div>
              )}
              {platform && <p className="text-xs text-[#F5F2ED]/55">{t.platformNote(platform)}</p>}
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <p role="heading" aria-level={2} className="text-lg font-medium">{t.surveyTitle}</p>
                <p className="text-xs text-[#F5F2ED]/65 mt-1">{t.surveyIntro}</p>
              </div>
              <div className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-[#F5F2ED]/5 border border-[#F5F2ED]/10">
                <span className={label}>{t.overall}</span>
                <Stars value={score} onChange={setScore} label={t.overall} />
              </div>
              {score > 0 && (
                <>
                  <div className="space-y-2">
                    <span className={label}>{t.aspects}</span>
                    {data.ratingKeys.map((k) => (
                      <div key={k} className="flex items-center justify-between gap-3">
                        <span className="text-sm">{t.ratings[k] || k}</span>
                        <Stars value={ratings[k] || 0} onChange={(n) => setRatings({ ...ratings, [k]: n })} size="w-5 h-5" label={t.ratings[k] || k} />
                      </div>
                    ))}
                  </div>
                  <div>
                    <span className={label}>{t.recommend}</span>
                    <div className="grid grid-cols-11 gap-1">
                      {Array.from({ length: 11 }, (_, n) => (
                        <button key={n} type="button" onClick={() => setRecommend(n)} aria-pressed={recommend === n} className={`py-2 rounded-lg text-xs font-mono cursor-pointer border ${recommend === n ? "bg-[#A45D41] border-[#A45D41] text-[#F5F2ED]" : "border-[#F5F2ED]/15 text-[#F5F2ED]/70"}`}>
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block"><span className={label}>{t.comment}</span><textarea rows={4} value={comment} onChange={(e) => setComment(e.target.value)} className={field} /></label>
                  {error && <p className="text-sm text-red-300">{error}</p>}
                  <button type="button" onClick={submitSurvey} disabled={busy} className="w-full inline-flex justify-center items-center gap-2 px-6 py-3.5 rounded-full text-xs font-mono uppercase tracking-wider bg-[#A45D41] text-[#F5F2ED] hover:bg-[#bd7356] disabled:opacity-50 cursor-pointer">
                    {busy && <Loader2 className="w-4 h-4 animate-spin" />} {t.send}
                  </button>
                </>
              )}
            </div>
          ))}
      </div>
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="w-full max-w-xl mx-auto p-6 sm:p-8 rounded-3xl bg-[#1C1512]/95 border border-[#A45D41]/35 shadow-2xl backdrop-blur-xl text-[#F5F2ED]">{children}</div>;
}

export default function HuespedPage() {
  return (
    <div className="min-h-screen w-full bg-[#151D14] flex flex-col items-center py-10 sm:py-16 px-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-[#1C1512] via-[#151D14] to-[#140D0B] opacity-90" />
      <div className="relative z-10 w-full">
        <Suspense fallback={null}>
          <PortalContent />
        </Suspense>
      </div>
    </div>
  );
}
