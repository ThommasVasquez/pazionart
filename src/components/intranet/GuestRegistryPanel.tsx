"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, ClipboardCheck, Copy, Download, Loader2, Settings2, Star, X } from "lucide-react";
import { getApiBase, getStoredToken, intranetFetch } from "@/lib/intranet";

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
export interface GuestCheckin {
  guests: Guest[];
  email: string;
  phone: string;
  originCity: string;
  nextDestination: string;
  tripReason: string;
  transport: string;
  vehiclePlate: string;
  arrivalTime: string;
  requests: string;
  completedAt: string;
  reportedSireAt: string | null;
  reportedTraAt: string | null;
  reportedByName: string;
}
interface Survey {
  score: number;
  ratings: Record<string, number>;
  comment: string;
  recommend: number | null;
  createdAt: string;
  followedUpAt: string | null;
  followedUpByName: string;
  followUpNote: string;
}
interface Item {
  reservationId: string;
  space: string;
  guestName: string;
  guestsCount: number;
  checkIn: string;
  checkOut: string;
  source: string;
  stage: "antes" | "durante" | "despues";
  link: string | null;
  checkin: GuestCheckin | null;
  survey: Survey | null;
}
interface Settings {
  review_google: string;
  review_tripadvisor: string;
  checkin_time: string;
  checkout_time: string;
  arrival_info: string;
  sire_hotel_code?: string;
  sire_city_code?: string;
  sire_codes?: string;
}
interface SireMissing {
  doc: string[];
  country: string[];
  place: string[];
  setup?: boolean;
}
interface Data {
  from: string;
  to: string;
  today: string;
  items: Item[];
  settings: Settings;
  docTypes: Record<string, string>;
  summary: { surveys: number; avgScore: number | null; pendingFollowUp: number };
}

const RATING_LABELS: Record<string, string> = { limpieza: "Limpieza", atencion: "Atención", comodidad: "Comodidad", ubicacion: "Ubicación", restaurante: "Restaurante" };
const REASONS: Record<string, string> = { vacaciones: "Vacaciones", negocios: "Negocios", visita_familiar: "Visita familiar", evento: "Evento", salud: "Salud", otro: "Otro" };
const TRANSPORTS: Record<string, string> = { carro_propio: "Carro propio", carro_alquilado: "Carro alquilado", taxi_app: "Taxi o app", bus: "Bus", moto: "Moto", avion: "Avión", otro: "Otro" };
const PLATFORM: Record<string, string> = { airbnb: "Airbnb", booking: "Booking", web: "Web" };

const fmt = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
const country = (code: string) => {
  try {
    return new Intl.DisplayNames(["es"], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
};
const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

function SettingsModal({ isLight, settings, onClose, onSaved }: { isLight: boolean; settings: Settings; onClose: () => void; onSaved: () => void }) {
  const [s, setS] = useState<Settings>(settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]"}`;
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await intranetFetch("/api/guests/settings", { method: "PUT", body: JSON.stringify(s) });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Ajustes del portal del huésped">
      <div className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-lg font-semibold font-sans">Lo que ve el huésped</p>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs space-y-1"><span className={muted}>Hora de check-in</span><input type="time" value={s.checkin_time} onChange={(e) => setS({ ...s, checkin_time: e.target.value })} className={field} /></label>
          <label className="text-xs space-y-1"><span className={muted}>Hora de check-out</span><input type="time" value={s.checkout_time} onChange={(e) => setS({ ...s, checkout_time: e.target.value })} className={field} /></label>
        </div>
        <label className="block text-xs space-y-1">
          <span className={muted}>Indicaciones de llegada (se muestran al terminar el check-in)</span>
          <textarea rows={4} value={s.arrival_info} onChange={(e) => setS({ ...s, arrival_info: e.target.value })} className={field} placeholder="Cómo llegar, enlace del mapa, parqueadero, a quién llamar…" />
        </label>
        <label className="block text-xs space-y-1">
          <span className={muted}>Enlace para dejar reseña en el mapa</span>
          <input value={s.review_google} onChange={(e) => setS({ ...s, review_google: e.target.value })} className={field} placeholder="https://g.page/r/…/review" />
        </label>
        <label className="block text-xs space-y-1">
          <span className={muted}>Enlace de TripAdvisor (opcional)</span>
          <input value={s.review_tripadvisor} onChange={(e) => setS({ ...s, review_tripadvisor: e.target.value })} className={field} placeholder="https://www.tripadvisor.co/…" />
        </label>
        <p className={`text-[11px] ${muted}`}>
          Los enlaces de reseña se le muestran a todos los huéspedes al terminar la encuesta, sin importar la calificación: las plataformas de reseñas prohíben pedirlas solo a los clientes contentos. Si alguien califica mal, te llega una alerta para que lo contactes.
        </p>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex justify-end">
          <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

export default function GuestRegistryPanel({ isLight, refreshKey, onCount }: { isLight: boolean; refreshKey: number; onCount: (n: number) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [open, setOpen] = useState(true);
  const [tick, setTick] = useState(0);
  const [detail, setDetail] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const divider = isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15";
  const btn = "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer";

  useEffect(() => {
    let active = true;
    intranetFetch<Data>("/api/guests/registry")
      .then((d) => active && setData(d))
      .catch(() => active && setData(null));
    return () => {
      active = false;
    };
  }, [tick, refreshKey]);

  const copyLink = async (it: Item) => {
    setError(null);
    try {
      const url = it.link || (await intranetFetch<{ url: string }>(`/api/guests/link/${encodeURIComponent(it.reservationId)}`, { method: "POST" })).url;
      await navigator.clipboard.writeText(url).catch(() => {});
      setCopied(it.reservationId);
      setTimeout(() => setCopied(null), 2000);
      if (!it.link) setTick((t) => t + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const markReported = async (it: Item, system: "sire" | "tra", done: boolean) => {
    await intranetFetch(`/api/guests/registry/${encodeURIComponent(it.reservationId)}/reported`, { method: "POST", body: JSON.stringify({ system, done }) }).catch((e) => setError((e as Error).message));
    setTick((t) => t + 1);
  };

  const followUp = async (it: Item) => {
    await intranetFetch(`/api/guests/surveys/${encodeURIComponent(it.reservationId)}/follow-up`, { method: "POST", body: JSON.stringify({ note }) }).catch((e) => setError((e as Error).message));
    setNote("");
    setTick((t) => t + 1);
  };

  const [sire, setSire] = useState<SireMissing | null>(null);
  const downloadSire = async () => {
    if (!data) return;
    setError(null);
    const res = await fetch(`${getApiBase()}/api/guests/registry?format=sire&from=${data.from}&to=${data.today}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
    if (!res.ok) {
      const d = (await res.json().catch(() => ({}))) as { error?: string; missing?: SireMissing };
      if (d.missing) return setSire(d.missing);
      return setError(d.error || "No se pudo generar el archivo del SIRE.");
    }
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `sire-${data.from}-a-${data.today}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const download = async () => {
    if (!data) return;
    const res = await fetch(`${getApiBase()}/api/guests/registry?format=csv&from=${data.from}&to=${data.today}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
    if (!res.ok) return setError("No se pudo descargar el registro.");
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `registro-huespedes-${data.from}-a-${data.today}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const toReport = (data?.items || []).filter((i) => i.checkin && i.stage !== "antes" && (!i.checkin.reportedTraAt || (i.checkin.guests.some((g) => g.nationality !== "CO") && !i.checkin.reportedSireAt))).length;
  const count = toReport + (data?.summary.pendingFollowUp || 0);
  useEffect(() => onCount(count), [count, onCount]);

  if (!data) return null;
  const done = data.items.filter((i) => i.checkin).length;
  const upcoming = data.items.filter((i) => i.stage !== "despues");
  const past = data.items.filter((i) => i.stage === "despues").reverse();
  const sel = data.items.find((i) => i.reservationId === detail) || null;

  const row = (it: Item) => {
    const foreign = it.checkin?.guests.some((g) => g.nationality && g.nationality !== "CO");
    return (
      <li key={it.reservationId} className={`py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t ${divider}`}>
        <button type="button" onClick={() => setDetail(it.reservationId)} className="flex-1 min-w-[12rem] text-left cursor-pointer">
          <span className="block text-sm font-medium truncate">{it.guestName} <span className={`font-normal ${muted}`}>· {it.space}</span></span>
          <span className={`block text-xs ${muted}`}>{fmt(it.checkIn)} – {fmt(it.checkOut)}{PLATFORM[it.source] ? ` · ${PLATFORM[it.source]}` : ""}</span>
        </button>
        <span className="flex items-center gap-1.5 flex-wrap">
          {it.checkin ? (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">Check-in ✓ · {it.checkin.guests.length} pers.</span>
          ) : it.stage !== "despues" ? (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500">Sin check-in</span>
          ) : null}
          {foreign && <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#A45D41]/15 text-[#A45D41]">Extranjeros{it.checkin?.reportedSireAt ? " · SIRE ✓" : ""}</span>}
          {it.survey && (
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${it.survey.score <= 3 ? "bg-red-500/15 text-red-400" : "bg-[#8D996E]/15 text-[#8D996E]"}`} title="Encuesta">{stars(it.survey.score)}</span>
          )}
          {it.stage !== "despues" && !it.checkin && (
            <button type="button" onClick={() => copyLink(it)} className={`${btn} border border-[#8D996E]/25`}>
              {copied === it.reservationId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied === it.reservationId ? "Copiado" : "Enlace"}
            </button>
          )}
          {it.stage === "despues" && !it.survey && (
            <button type="button" onClick={() => copyLink(it)} className={`${btn} border border-[#8D996E]/25`}>
              {copied === it.reservationId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied === it.reservationId ? "Copiado" : "Encuesta"}
            </button>
          )}
        </span>
      </li>
    );
  };

  return (
    <div className={`rounded-2xl border ${surface}`}>
      <div className="p-4 flex items-center justify-between gap-3">
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-start gap-2 text-left cursor-pointer min-w-0">
          <ClipboardCheck className="w-4 h-4 mt-0.5 text-[#8D996E] shrink-0" />
          <span>
            <span className="block text-sm font-semibold">
              Check-in y encuestas{" "}
              {(toReport > 0 || data.summary.pendingFollowUp > 0) && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#A45D41] text-[#F5F2ED] text-[10px]">{toReport + data.summary.pendingFollowUp}</span>
              )}
            </span>
            <span className={`block text-xs ${muted}`}>
              {done} de {data.items.length} reservas con check-in
              {data.summary.avgScore !== null && ` · encuestas ${data.summary.avgScore}/5 (${data.summary.surveys})`}
            </span>
          </span>
        </button>
        <span className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => setEditing(true)} className={`${btn} border border-[#8D996E]/25 ${muted}`}><Settings2 className="w-3.5 h-3.5" /> Lo que ve el huésped</button>
          <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </div>

      {open && (
        <div className="px-4 pb-4 space-y-4">
          {!data.settings.review_google && (
            <p className="text-xs p-3 rounded-xl bg-amber-500/10 border border-amber-500/25">Falta el enlace de reseñas del mapa: ponlo en <b>Lo que ve el huésped</b> para que la encuesta invite a dejar reseña.</p>
          )}
          {error && <p className="text-xs text-red-400">{error}</p>}
          <div>
            <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${muted}`}>Próximas y en curso</p>
            {upcoming.length ? <ul>{upcoming.map(row)}</ul> : <p className={`text-xs ${muted}`}>No hay reservas próximas.</p>}
          </div>
          {past.length > 0 && (
            <div>
              <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${muted}`}>Últimos 30 días</p>
              <ul>{past.map(row)}</ul>
            </div>
          )}
          <div className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t ${divider}`}>
            <p className={`text-[11px] ${muted} max-w-xl`}>
              El registro sirve para la Tarjeta de Registro Hotelero (TRA) de todos los huéspedes y para el reporte SIRE de Migración Colombia de los extranjeros. Descárgalo y márcalos como reportados al subirlos.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={download} className={`${btn} border border-[#8D996E]/25`}><Download className="w-3.5 h-3.5" /> Descargar registro (CSV)</button>
              <button type="button" onClick={() => void downloadSire()} title="Archivo de texto para el cargue masivo del SIRE (Alojamiento y hospedaje)" className={`${btn} border border-[#8D996E]/25`}><Download className="w-3.5 h-3.5" /> Archivo SIRE (TXT)</button>
              <button type="button" onClick={() => setSire({ doc: [], country: [], place: [] })} className={`${btn} ${muted}`}>Códigos SIRE</button>
            </div>
          </div>
        </div>
      )}

      {sire && data && <SireCodes isLight={isLight} settings={data.settings} docTypes={data.docTypes} missing={sire} onClose={() => setSire(null)} onSaved={() => { setSire(null); setTick((t) => t + 1); void downloadSire(); }} />}
      {sel && (
        <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Detalle del huésped">
          <div className={`w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold font-sans">{sel.guestName}</p>
                <p className={`text-xs ${muted}`}>{sel.space} · {fmt(sel.checkIn)} – {fmt(sel.checkOut)}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            {!sel.checkin ? (
              <div className="text-sm space-y-2">
                <p className={muted}>Todavía no ha hecho el check-in en línea.</p>
                <button type="button" onClick={() => copyLink(sel)} className={`${btn} border border-[#8D996E]/25`}>
                  {copied === sel.reservationId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copiar enlace para el huésped
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className={muted}>
                      <tr className="text-left"><th className="py-1 pr-3 font-medium">Nombre</th><th className="py-1 pr-3 font-medium">Documento</th><th className="py-1 pr-3 font-medium">Nacionalidad</th><th className="py-1 pr-3 font-medium">Nacimiento</th><th className="py-1 font-medium">Residencia</th></tr>
                    </thead>
                    <tbody>
                      {sel.checkin.guests.map((g, i) => (
                        <tr key={i} className={`border-t ${divider}`}>
                          <td className="py-1.5 pr-3">{g.firstName} {g.lastName}</td>
                          <td className="py-1.5 pr-3 whitespace-nowrap">{g.docType} {g.docNumber}</td>
                          <td className="py-1.5 pr-3">{country(g.nationality)}</td>
                          <td className="py-1.5 pr-3 whitespace-nowrap">{g.birthDate}</td>
                          <td className="py-1.5">{[g.residenceCity, g.residenceCountry && country(g.residenceCountry)].filter(Boolean).join(", ")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs">
                  {[
                    ["Teléfono", sel.checkin.phone],
                    ["Correo", sel.checkin.email],
                    ["Llega a las", sel.checkin.arrivalTime],
                    ["Viene de", sel.checkin.originCity],
                    ["Sigue hacia", sel.checkin.nextDestination],
                    ["Motivo", REASONS[sel.checkin.tripReason] || ""],
                    ["Transporte", TRANSPORTS[sel.checkin.transport] || ""],
                    ["Placa", sel.checkin.vehiclePlate],
                  ]
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k}><dt className={muted}>{k}</dt><dd className="break-words">{v}</dd></div>
                    ))}
                </dl>
                {sel.checkin.requests && <p className="text-xs p-3 rounded-xl bg-[#8D996E]/10"><b>Pide:</b> {sel.checkin.requests}</p>}
                <div className="flex flex-wrap gap-2">
                  {(["tra", "sire"] as const).map((sys) => {
                    const at = sys === "tra" ? sel.checkin!.reportedTraAt : sel.checkin!.reportedSireAt;
                    if (sys === "sire" && !sel.checkin!.guests.some((g) => g.nationality !== "CO")) return null;
                    return (
                      <button key={sys} type="button" onClick={() => markReported(sel, sys, !at)} className={`${btn} border ${at ? "border-emerald-500/40 text-emerald-500" : "border-[#8D996E]/25"}`}>
                        {at ? <Check className="w-3.5 h-3.5" /> : null} {sys.toUpperCase()} {at ? `reportado ${at.slice(0, 10)}` : "· marcar como reportado"}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {sel.survey && (
              <div className={`pt-3 border-t ${divider} space-y-2 text-sm`}>
                <p className="font-semibold flex items-center gap-2"><Star className="w-4 h-4 text-[#A45D41]" /> Encuesta: {stars(sel.survey.score)}{sel.survey.recommend !== null && <span className={`text-xs font-normal ${muted}`}>· recomendaría {sel.survey.recommend}/10</span>}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  {Object.entries(sel.survey.ratings).map(([k, v]) => (
                    <span key={k} className={v <= 2 ? "text-red-400" : muted}>{RATING_LABELS[k] || k}: {v}/5</span>
                  ))}
                </div>
                {sel.survey.comment && <p className="text-sm p-3 rounded-xl bg-[#8D996E]/10 whitespace-pre-wrap">“{sel.survey.comment}”</p>}
                {sel.survey.followedUpAt ? (
                  <p className={`text-xs ${muted}`}>Atendido por {sel.survey.followedUpByName} el {sel.survey.followedUpAt.slice(0, 10)}{sel.survey.followUpNote ? `: ${sel.survey.followUpNote}` : ""}</p>
                ) : sel.survey.score <= 3 ? (
                  <div className="flex gap-2">
                    <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Qué se hizo (llamada, descuento, arreglo…)" className={`flex-1 rounded-lg border px-3 py-2 text-xs focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20"}`} />
                    <button type="button" onClick={() => followUp(sel)} className={`${btn} bg-[#A45D41] text-white`}>Marcar atendido</button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}

      {editing && <SettingsModal isLight={isLight} settings={data.settings} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); setTick((t) => t + 1); }} />}
    </div>
  );
}

function SireCodes({ isLight, settings, docTypes, missing, onClose, onSaved }: { isLight: boolean; settings: Settings; docTypes: Record<string, string>; missing: SireMissing; onClose: () => void; onSaved: () => void }) {
  const parsed = (() => {
    try {
      return JSON.parse(settings.sire_codes || "{}") as { doc?: Record<string, string>; country?: Record<string, string>; place?: Record<string, string> };
    } catch {
      return {};
    }
  })();
  const [hotel, setHotel] = useState(settings.sire_hotel_code || "");
  const [city, setCity] = useState(settings.sire_city_code || "");
  const [doc, setDoc] = useState<Record<string, string>>({ ...Object.fromEntries(missing.doc.map((k) => [k, ""])), ...(parsed.doc || {}) });
  const [country, setCountry] = useState<Record<string, string>>({ ...Object.fromEntries(missing.country.map((k) => [k, ""])), ...(parsed.country || {}) });
  const [place, setPlace] = useState<Record<string, string>>({ ...Object.fromEntries(missing.place.map((k) => [k, ""])), ...(parsed.place || {}) });
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-2.5 py-1.5 text-sm focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F160E] border-[#8D996E]/25 [color-scheme:dark]"}`;
  const save = async () => {
    setError(null);
    try {
      await intranetFetch("/api/guests/settings", { method: "PUT", body: JSON.stringify({ sire_hotel_code: hotel, sire_city_code: city, sire_codes: { doc, country, place } }) });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const table = (title: string, map: Record<string, string>, set: (m: Record<string, string>) => void, label: (k: string) => string, miss: string[]) =>
    Object.keys(map).length > 0 && (
      <div>
        <p className="text-xs font-semibold mb-1">{title}</p>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
          {Object.entries(map).map(([k, v]) => (
            <label key={k} className="contents">
              <span className={`text-xs self-center ${miss.includes(k) ? "text-amber-500" : muted}`}>{label(k)}</span>
              <input value={v} onChange={(e) => set({ ...map, [k]: e.target.value })} placeholder="Código SIRE" className={field} />
            </label>
          ))}
        </div>
      </div>
    );
  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Códigos del SIRE">
      <div className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div>
          <p className="text-base font-semibold">Códigos del SIRE</p>
          <p className={`text-xs ${muted}`}>
            El cargue masivo de Migración Colombia usa sus propios códigos. Cópialos una vez de las listas del portal SIRE (Cargar información › Alojamiento y hospedaje) y quedan guardados. En amarillo, los que faltan para generar el archivo.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={`block text-[11px] mb-1 ${muted}`}>Código del establecimiento</span>
            <input value={hotel} onChange={(e) => setHotel(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className={`block text-[11px] mb-1 ${muted}`}>Código de la ciudad del hospedaje</span>
            <input value={city} onChange={(e) => setCity(e.target.value)} className={field} />
          </label>
        </div>
        {table("Tipos de documento", doc, setDoc, (k) => docTypes[k] || k, missing.doc)}
        {table("Países (nacionalidad y procedencia)", country, setCountry, (k) => k, missing.country)}
        {table("Ciudades de procedencia y destino", place, setPlace, (k) => k, missing.place)}
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg text-xs border border-[#8D996E]/30 cursor-pointer">Cancelar</button>
          <button type="button" onClick={() => void save()} className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#A45D41] text-[#F5F2ED] cursor-pointer">Guardar y generar</button>
        </div>
      </div>
    </div>
  );
}
