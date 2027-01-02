"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Loader2, Plus, Search } from "lucide-react";
import { IntranetApiError, PAZIONART_SPACES, formatShortDate, getTodayBogota, intranetFetch, type PazionartUser, type ReservationItem } from "@/lib/intranet";
import CalendarSyncPanel from "./CalendarSyncPanel";
import GuestMessagesPanel from "./GuestMessagesPanel";
import GuestRegistryPanel, { type GuestCheckin } from "./GuestRegistryPanel";
import ReservationCard from "./ReservationCard";
import { ReservationFormModal, ReservationPaymentsModal } from "./ReservationDialogs";
import ReservationPricePanel, { needsPrice } from "./ReservationPricePanel";
import SeasonsPanel from "./SeasonsPanel";
import StayRequestsPanel, { type StayRequest } from "./StayRequestsPanel";
import { checkReservation, isBlock } from "./reservationCheck";
import { primary } from "./talentUi";

type Tab = "reservas" | "confirmar" | "mensajes" | "huespedes" | "ajustes";
type View = "proximas" | "faltan" | "pasadas" | "canceladas";
interface RegistryItem { reservationId: string; link: string | null; checkin: GuestCheckin | null }

const PAGE = 24;
const plus = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const weekday = (iso: string) => "DLMMJVS"[new Date(iso + "T12:00:00Z").getUTCDay()];
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Hasta cuándo ocupa: la noche de salida ya no cuenta. */
const endOf = (r: ReservationItem) => (r.check_out && r.check_out > r.check_in ? r.check_out : plus(r.check_in, 1));
const lastDay = (r: ReservationItem) => r.check_out || r.check_in;

export default function ReservationsSection({ user, isLight }: { user: PazionartUser; isLight: boolean }) {
  const canManage = Boolean(user.canManageReservations);
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [registry, setRegistry] = useState<Map<string, RegistryItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("reservas");
  const [view, setView] = useState<View>("proximas");
  const [type, setType] = useState<"all" | "chalet" | "restaurante">("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [newRequests, setNewRequests] = useState<string[]>([]);
  const [messages, setMessages] = useState(0);
  const [toFollow, setToFollow] = useState(0);

  // Ventanas: «nueva» crea una reserva; los pagos se siguen por id para que se actualicen al recargar.
  const [editing, setEditing] = useState<ReservationItem | "nueva" | null>(null);
  const [startAt, setStartAt] = useState<{ spaceName: string; checkIn: string } | undefined>();
  const [request, setRequest] = useState<StayRequest | null>(null);
  const [tick, setTick] = useState(0);
  const [payingId, setPayingId] = useState<string | null>(null);

  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const field = isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";
  const tone = { isLight, muted, surface: isLight ? "bg-[#F7F5EE] border-[#1A2219]/8" : "bg-[#151D14]/80 border-[#8D996E]/12", field };
  const today = getTodayBogota();

  const load = useCallback(async () => {
    await Promise.all([
      intranetFetch<{ reservations: ReservationItem[] }>("/api/reservations").then((d) => setReservations(d.reservations || [])).catch((e) => setError(e instanceof Error ? e.message : "Error cargando reservas.")),
      // Sin estos datos la lista funciona igual; solo no se dice si está lista para el check-in.
      canManage ? intranetFetch<{ items: RegistryItem[] }>(`/api/guests/registry?from=${plus(getTodayBogota(), -60)}&to=${plus(getTodayBogota(), 730)}`).then((d) => setRegistry(new Map(d.items.map((i) => [i.reservationId, i])))).catch(() => setRegistry(null)) : null,
    ]);
    setLoading(false);
    setTick((n) => n + 1);
  }, [canManage]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial
    void load();
    // El huésped puede llenar su formulario con esta sección ya abierta.
    const again = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [load]);

  const update = async (id: string, body: Record<string, unknown>, allowClash = false): Promise<void> => {
    setError(null);
    try {
      await intranetFetch(`/api/reservations/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ ...body, ...(allowClash ? { allowClash: true } : {}) }) });
      await load();
    } catch (e) {
      if (e instanceof IntranetApiError && e.data.clash && !allowClash && window.confirm(`${e.message}\n\n¿Guardar de todas formas?`)) return update(id, body, true);
      setError(e instanceof Error ? e.message : "No se pudo actualizar.");
    }
  };
  const remove = async (r: ReservationItem) => {
    if (!window.confirm(`¿Eliminar la reserva de ${r.guest_name}?`)) return;
    setError(null);
    try {
      await intranetFetch(`/api/reservations/${encodeURIComponent(r.id)}`, { method: "DELETE" });
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo eliminar."); }
  };
  const formLink = async (id: string) => registry?.get(id)?.link || (await intranetFetch<{ url: string }>(`/api/guests/link/${encodeURIComponent(id)}`, { method: "POST" })).url;

  // Reservas de chalet activas que se cruzan con otra (Airbnb, Booking, web o manual).
  const crossed = useMemo(() => {
    const ids = new Set<string>();
    const act = reservations.filter((r) => r.type === "chalet" && r.status !== "cancelada" && !isBlock(r));
    act.forEach((a, i) => act.slice(i + 1).forEach((b) => {
      if (a.space_name === b.space_name && a.check_in < endOf(b) && b.check_in < endOf(a)) { ids.add(a.id); ids.add(b.id); }
    }));
    return ids;
  }, [reservations]);
  const checks = useMemo(() => new Map(reservations.filter((r) => !isBlock(r) && (r.type === "restaurante" || registry)).map((r) => [r.id, checkReservation(r, registry?.get(r.id)?.checkin || null, crossed.has(r.id))])), [reservations, registry, crossed]);

  const upcoming = (r: ReservationItem) => r.status === "check_in" || (r.status !== "cancelada" && r.status !== "check_out" && lastDay(r) >= today);
  const lacking = (r: ReservationItem) => upcoming(r) && r.status !== "check_in" && !isBlock(r) && Boolean(checks.get(r.id)?.missing.length);
  const inType = reservations.filter((r) => type === "all" || r.type === type);
  const words = plain(query).split(/\s+/).filter(Boolean);
  const matches = (r: ReservationItem) => { const t = plain(`${r.guest_name} ${r.guest_contact} ${r.space_name} ${r.notes}`); return words.every((w) => t.includes(w)); };
  const inView = (v: View) => (r: ReservationItem) => v === "canceladas" ? r.status === "cancelada" : v === "pasadas" ? r.status !== "cancelada" && !upcoming(r) : v === "faltan" ? lacking(r) : upcoming(r);
  // Al buscar se mira en todas, también en las pasadas.
  const shown = inType.filter(words.length ? matches : inView(view));
  const byDate = (a: ReservationItem, b: ReservationItem) => a.check_in.localeCompare(b.check_in) || a.time_slot.localeCompare(b.time_slot);
  const old = !words.length && (view === "pasadas" || view === "canceladas");
  const sorted = [...shown].sort(old || words.length ? (a, b) => byDate(b, a) : byDate);
  const week = plus(today, 7);
  const groupOf = (r: ReservationItem) => r.status === "check_in" || r.check_in < today ? 0 : r.check_in === today ? 1 : r.check_in === plus(today, 1) ? 2 : r.check_in <= week ? 3 : 4;
  const groups: [string, ReservationItem[]][] = old || words.length
    ? [[words.length ? "Resultados" : view === "pasadas" ? "Pasadas" : "Canceladas", sorted]]
    : ["En casa", "Llegan hoy", "Llegan mañana", "Próximos 7 días", "Más adelante"].map((name, i) => [name, sorted.filter((r) => groupOf(r) === i)]);

  const chalets = PAZIONART_SPACES.chalet.map((ch) => {
    const list = reservations.filter((r) => r.type === "chalet" && r.space_name === ch.name && r.status !== "cancelada" && r.status !== "check_out");
    const at = (day: string) => list.find((r) => r.check_in <= day && day < endOf(r));
    const now = list.find((r) => r.status === "check_in") || at(today) || null;
    const next = [...list].sort(byDate).find((r) => r.check_in >= today && r !== now);
    return { name: ch.name as string, now, next, days: Array.from({ length: 14 }, (_, i) => { const day = plus(today, i); return { day, r: at(day) }; }) };
  });

  const priceless = canManage ? reservations.filter(needsPrice).length : 0;
  const pending = newRequests.length + priceless;
  const tabs: [Tab, string, number][] = [["reservas", "Reservas", 0], ["confirmar", "Por confirmar", pending], ["mensajes", "Mensajes", messages], ["huespedes", "Huéspedes y encuestas", toFollow], ["ajustes", "Ajustes", 0]];
  const views: [View, string][] = [["proximas", "Próximas"], ...(canManage ? [["faltan", "Les falta algo"] as [View, string]] : []), ["pasadas", "Pasadas"], ["canceladas", "Canceladas"]];
  const chip = (on: boolean) => `min-h-9 px-3 py-1.5 rounded-lg text-sm font-semibold border cursor-pointer ${on ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : surface}`;
  const openNew = (at?: { spaceName: string; checkIn: string }) => { setStartAt(at); setEditing("nueva"); };
  let left = limit;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Reservas</h1>
          <p className={`text-sm mt-1 ${muted}`}>Quién llega, quién está y qué falta para recibirlos.</p>
        </div>
        {canManage && <button type="button" onClick={() => openNew()} className={`${primary} !text-sm !px-4 !py-2.5 self-start sm:self-auto`}><Plus className="w-4 h-4" /> Registrar reserva</button>}
      </div>

      {canManage && (
        <div role="tablist" aria-label="Partes de Reservas" className="flex gap-1 overflow-x-auto border-b border-[#8D996E]/25">
          {tabs.map(([id, name, n]) => (
            <button key={id} type="button" role="tab" id={`res-tab-${id}`} aria-controls={`res-${id}`} aria-selected={tab === id} onClick={() => setTab(id)} className={`shrink-0 min-h-11 px-3 sm:px-4 text-sm font-semibold border-b-2 cursor-pointer ${tab === id ? "border-[#A45D41]" : `border-transparent ${muted}`}`}>
              {name}{n > 0 && <span className="ml-2 px-1.5 py-0.5 rounded-full bg-[#A45D41] text-[#F5F2ED] text-[11px]">{n}</span>}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-sm text-red-400">{error}</p>}

      <div id="res-reservas" role={canManage ? "tabpanel" : undefined} aria-labelledby={canManage ? "res-tab-reservas" : undefined} hidden={tab !== "reservas"} className="space-y-5">
        {newRequests.length > 0 && (
          <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 border-[#A45D41]/50 ${isLight ? "bg-[#A45D41]/8" : "bg-[#A45D41]/20"}`}>
            <p className="text-sm min-w-0"><b data-no-i18n>{newRequests.slice(0, 2).join(", ")}</b>{newRequests.length > 2 && <span>{` y ${newRequests.length - 2} más`}</span>} <span>{newRequests.length === 1 ? "ya llenó el formulario. Falta registrar su reserva." : "ya llenaron el formulario. Falta registrar sus reservas."}</span></p>
            <button type="button" onClick={() => setTab("confirmar")} className={primary}>Registrar</button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {loading ? chalets.map((c) => <div key={c.name} className={`rounded-2xl border p-4 min-h-44 ${surface}`}><p className="text-base font-semibold">{c.name}</p></div>) : chalets.map((c) => (
            <div key={c.name} className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-base font-semibold">{c.name}</p>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${c.now?.status === "pendiente" ? isLight ? "bg-amber-500/20 text-amber-900" : "bg-amber-500/20 text-amber-300" : c.now ? "bg-[#A45D41] text-[#F5F2ED]" : isLight ? "bg-emerald-600/12 text-emerald-800" : "bg-emerald-500/15 text-emerald-400"}`}>{c.now?.status === "pendiente" ? "Por confirmar" : c.now ? "Ocupado" : "Libre"}</span>
                </div>
                <p className={`text-sm mt-0.5 ${muted}`}>{c.now ? <><span data-no-i18n>{c.now.guest_name}</span> <span>{`${c.now.check_in === today && c.now.status !== "check_in" ? "llega hoy y " : ""}sale ${formatShortDate(lastDay(c.now))}`}</span></> : c.next ? <span>{`Próxima llegada: ${formatShortDate(c.next.check_in)}`}</span> : "Sin próximas llegadas"}</p>
              </div>
              <div className="grid grid-cols-7 gap-1" role="group" aria-label={`Próximos 14 días de ${c.name}`}>
                {c.days.map(({ day, r }) => {
                  const cls = `h-10 rounded-md text-[11px] leading-tight flex flex-col items-center justify-center tabular-nums ${r?.status === "pendiente" ? "border-2 border-dashed border-[#A45D41] bg-[#A45D41]/15" : r ? "bg-[#A45D41] text-[#F5F2ED]" : "border border-[#8D996E]/40"}`;
                  const body = <><span aria-hidden="true" className="opacity-75">{weekday(day)}</span><span aria-hidden="true">{Number(day.slice(8))}</span></>;
                  const label = `${formatShortDate(day)}: ${r?.status === "pendiente" ? "por confirmar" : r ? "ocupado" : "libre"}`;
                  return canManage && !r
                    ? <button key={day} type="button" title={label} aria-label={label} onClick={() => openNew({ spaceName: c.name, checkIn: day })} className={`${cls} cursor-pointer hover:bg-[#8D996E]/20`}>{body}</button>
                    : <span key={day} role="img" title={label} aria-label={label} className={cls}>{body}</span>;
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Buscar reserva</span>
            <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
            <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} placeholder="Buscar por nombre o celular" className={`w-full pl-9 pr-3 py-2 rounded-lg border text-base sm:text-sm ${field}`} />
          </label>
          {views.map(([v, name]) => { const n = v === "faltan" ? inType.filter(lacking).length : 0; return <button key={v} type="button" aria-pressed={!words.length && view === v} onClick={() => { setView(v); setQuery(""); setLimit(PAGE); }} className={chip(!words.length && view === v)}>{name}{n > 0 && ` (${n})`}</button>; })}
          <select aria-label="Chalets o restaurante" value={type} onChange={(e) => { setType(e.target.value as typeof type); setLimit(PAGE); }} className={`min-h-9 px-3 py-1.5 rounded-lg border text-sm sm:ml-auto ${field}`}>
            <option value="all">Chalets y restaurante</option><option value="chalet">Solo chalets</option><option value="restaurante">Solo restaurante</option>
          </select>
        </div>

        {loading ? (
          <p className={`py-12 flex items-center justify-center gap-2 text-sm ${muted}`}><Loader2 className="w-4 h-4 animate-spin" /> Cargando reservas…</p>
        ) : !sorted.length ? (
          <div className={`rounded-2xl border p-10 text-center text-sm ${surface}`}>
            <CalendarDays className="w-6 h-6 mx-auto mb-2 opacity-60" />
            <p>{words.length ? "No encontramos esa reserva." : view === "faltan" ? "A ninguna reserva le falta nada." : view === "proximas" ? "No hay reservas próximas." : "No hay reservas aquí."}</p>
          </div>
        ) : groups.map(([name, list]) => {
          const part = list.slice(0, Math.max(0, left));
          left -= part.length;
          return part.length > 0 && (
            <section key={name} className="space-y-2">
              <p role="heading" aria-level={2} className="text-base font-semibold">{name} <span className={`font-normal ${muted}`}>{list.length}</span></p>
              <ul className="grid grid-cols-1 min-[1280px]:grid-cols-2 min-[2200px]:grid-cols-3 items-start gap-3">
                {part.map((r) => (
                  <ReservationCard key={r.id} r={r} check={checks.get(r.id) || null} checkin={registry?.get(r.id)?.checkin || null} today={today} canManage={canManage} tone={tone} surface={surface}
                    onEdit={() => setEditing(r)} onPay={() => setPayingId(r.id)} onDelete={() => void remove(r)} onStatus={(s) => void update(r.id, { status: s })} onUpdate={(body) => void update(r.id, body)} onFormLink={() => formLink(r.id)} />
                ))}
              </ul>
            </section>
          );
        })}
        {sorted.length > limit && <button type="button" onClick={() => setLimit((n) => n + PAGE)} className={`w-full min-h-11 rounded-xl border text-sm font-semibold cursor-pointer ${surface}`}>{`Ver más (${sorted.length - limit})`}</button>}
      </div>

      {/* Las demás partes se quedan cargadas para que los números de las pestañas estén siempre al día. */}
      {canManage && <>
        <div id="res-confirmar" role="tabpanel" aria-labelledby="res-tab-confirmar" hidden={tab !== "confirmar"} className="space-y-4">
          <StayRequestsPanel tone={tone} surface={surface} refreshKey={tick} onRegister={setRequest} onLinked={() => void load()} onList={setNewRequests} />
          <ReservationPricePanel reservations={reservations} isLight={isLight} onSaved={() => void load()} />
        </div>
        <div id="res-mensajes" role="tabpanel" aria-labelledby="res-tab-mensajes" hidden={tab !== "mensajes"}><GuestMessagesPanel isLight={isLight} refreshKey={tick} onCount={setMessages} /></div>
        <div id="res-huespedes" role="tabpanel" aria-labelledby="res-tab-huespedes" hidden={tab !== "huespedes"}><GuestRegistryPanel isLight={isLight} refreshKey={tick} onCount={setToFollow} /></div>
        <div id="res-ajustes" role="tabpanel" aria-labelledby="res-tab-ajustes" hidden={tab !== "ajustes"} className="space-y-4">
          <CalendarSyncPanel isLight={isLight} onSynced={() => void load()} />
          <SeasonsPanel isLight={isLight} />
        </div>
      </>}

      {editing && <ReservationFormModal reservation={editing === "nueva" ? null : editing} startAt={editing === "nueva" ? startAt : undefined} tone={tone} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />}
      {request && <ReservationFormModal reservation={null} request={request} tone={tone} onClose={() => { setRequest(null); setTick((n) => n + 1); }} onSaved={() => { setRequest(null); void load(); }} />}
      {payingId && reservations.filter((r) => r.id === payingId).map((r) => <ReservationPaymentsModal key={r.id} reservation={r} tone={tone} onClose={() => setPayingId(null)} onChanged={load} />)}
    </div>
  );
}
