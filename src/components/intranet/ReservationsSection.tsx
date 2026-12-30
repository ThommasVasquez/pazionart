"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  Home,
  Loader2,
  Plus,
  Trash2,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import {
  PAZIONART_SPACES,
  RESERVATION_STATUS_LABELS,
  formatCop,
  formatShortDate,
  getTodayBogota,
  intranetFetch,
  type PazionartUser,
  type ReservationItem,
} from "@/lib/intranet";
import CalendarSyncPanel from "./CalendarSyncPanel";
import ReservationPricePanel from "./ReservationPricePanel";
import GuestMessagesPanel from "./GuestMessagesPanel";
import GuestRegistryPanel from "./GuestRegistryPanel";
import SeasonsPanel from "./SeasonsPanel";

interface ReservationsSectionProps {
  user: PazionartUser;
  isLight: boolean;
}

export default function ReservationsSection({
  user,
  isLight,
}: ReservationsSectionProps) {
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [filterType, setFilterType] = useState<"all" | "chalet" | "restaurante">("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);

  // Formulario nueva reserva
  const [type, setType] = useState<"chalet" | "restaurante">("chalet");
  const [spaceName, setSpaceName] = useState<string>(PAZIONART_SPACES.chalet[0].name);
  const [guestName, setGuestName] = useState("");
  const [guestContact, setGuestContact] = useState("");
  const [guestsCount, setGuestsCount] = useState(2);
  const [checkIn, setCheckIn] = useState(getTodayBogota());
  const [checkOut, setCheckOut] = useState("");
  const [timeSlot, setTimeSlot] = useState("15:00");
  const [source, setSource] = useState<ReservationItem["source"]>("directo");
  const [status, setStatus] = useState<ReservationItem["status"]>("confirmada");
  const [totalCop, setTotalCop] = useState<string>("280000");
  const [notes, setNotes] = useState("");

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const subSurface = isLight
    ? "bg-[#F7F5EE] border-[#1A2219]/8"
    : "bg-[#151D14]/80 border-[#8D996E]/12";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";

  const loadReservations = async () => {
    try {
      const data = await intranetFetch<{
        ok: boolean;
        reservations: ReservationItem[];
      }>("/api/reservations");
      setReservations(data.reservations || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error cargando reservas."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await intranetFetch<{
          ok: boolean;
          reservations: ReservationItem[];
        }>("/api/reservations");
        if (active) setReservations(data.reservations || []);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Error cargando reservas."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleTypeChange = (nextType: "chalet" | "restaurante") => {
    setType(nextType);
    const first = PAZIONART_SPACES[nextType][0];
    setSpaceName(first.name);
    setTotalCop(first.rate ? String(first.rate) : "");
    setTimeSlot(nextType === "chalet" ? "15:00" : "19:30");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/reservations", {
        method: "POST",
        body: JSON.stringify({
          type,
          spaceName,
          guestName,
          guestContact,
          guestsCount,
          checkIn,
          checkOut: type === "chalet" ? checkOut || null : null,
          timeSlot,
          source,
          status,
          totalCop: Number(totalCop) || 0,
          notes,
        }),
      });
      setGuestName("");
      setGuestContact("");
      setNotes("");
      setShowForm(false);
      await loadReservations();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la reserva."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (
    id: string,
    nextStatus: ReservationItem["status"]
  ) => {
    try {
      await intranetFetch(`/api/reservations/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadReservations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await intranetFetch(`/api/reservations/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await loadReservations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  };

  const today = getTodayBogota();
  const chaletsToday = PAZIONART_SPACES.chalet.map((ch) => {
    const active = reservations.find(
      (r) =>
        r.type === "chalet" &&
        r.space_name === ch.name &&
        r.status !== "cancelada" &&
        r.status !== "check_out" &&
        r.check_in <= today &&
        (!r.check_out || r.check_out >= today)
    );
    return { ...ch, active };
  });

  // Reservas de chalet activas que se cruzan con otra (Airbnb, Booking, web o manual).
  const crossIds = new Set<string>();
  const activeChalet = reservations.filter(
    (r) => r.type === "chalet" && r.status !== "cancelada" && !(r.created_by === "ical" && r.guest_name.startsWith("Bloqueo "))
  );
  const endOf = (r: ReservationItem) => r.check_out && r.check_out > r.check_in ? r.check_out : r.check_in + "~";
  for (let i = 0; i < activeChalet.length; i++) {
    for (let j = i + 1; j < activeChalet.length; j++) {
      const a = activeChalet[i];
      const b = activeChalet[j];
      if (a.space_name === b.space_name && a.check_in < endOf(b) && b.check_in < endOf(a)) {
        crossIds.add(a.id);
        crossIds.add(b.id);
      }
    }
  }

  const filtered = reservations.filter((r) => {
    if (filterType !== "all" && r.type !== filterType) return false;
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Reservas y disponibilidad</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Control interno de Chalet Susurros, Aroma, Bruma y mesas de Restaurante Pazionart.
          </p>
        </div>

        {user.canManageReservations && (
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            {showForm ? "Cerrar formulario" : "Registrar reserva"}
          </button>
        )}
      </div>

      {/* Estado de los 3 chalets hoy */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {chaletsToday.map((ch) => (
          <div
            key={ch.name}
            className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${surface}`}
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold">{ch.name}</p>
              <p className={`text-xs mt-0.5 truncate ${muted}`}>
                {ch.active
                  ? `${ch.active.guest_name} (${ch.active.guests_count} huésp.)`
                  : "Disponible hoy"}
              </p>
            </div>
            <span
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${
                ch.active
                  ? "bg-[#A45D41]/15 text-[#A45D41]"
                  : "bg-emerald-500/15 text-emerald-500"
              }`}
            >
              {ch.active ? "Ocupado" : "Libre"}
            </span>
          </div>
        ))}
      </div>

      {user.canManageReservations && (
        <CalendarSyncPanel isLight={isLight} onSynced={() => void loadReservations()} />
      )}

      {user.canManageReservations && (
        <ReservationPricePanel reservations={reservations} isLight={isLight} onSaved={() => void loadReservations()} />
      )}

      {user.canManageReservations && <SeasonsPanel isLight={isLight} />}

      {user.canManageReservations && <GuestMessagesPanel isLight={isLight} refreshKey={reservations.length} />}

      {user.canManageReservations && <GuestRegistryPanel isLight={isLight} refreshKey={reservations.length} />}

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
          {error}
        </div>
      )}

      {/* Formulario crear reserva */}
      {showForm && user.canManageReservations && (
        <form
          onSubmit={handleCreate}
          className={`rounded-2xl border p-5 space-y-4 ${surface}`}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-sm font-semibold">Nueva reserva interna</p>
            <div className={`inline-flex p-1 rounded-xl border ${subSurface}`}>
              <button
                type="button"
                onClick={() => handleTypeChange("chalet")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  type === "chalet"
                    ? "bg-[#8D996E] text-[#151D14]"
                    : muted
                }`}
              >
                <Home className="w-3.5 h-3.5" /> Chalet
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("restaurante")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  type === "restaurante"
                    ? "bg-[#A45D41] text-[#F5F2ED]"
                    : muted
                }`}
              >
                <UtensilsCrossed className="w-3.5 h-3.5" /> Restaurante
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <select
              value={spaceName}
              onChange={(e) => {
                setSpaceName(e.target.value);
                const found = PAZIONART_SPACES[type].find(
                  (s) => s.name === e.target.value
                );
                if (found && found.rate) setTotalCop(String(found.rate));
              }}
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            >
              {PAZIONART_SPACES[type].map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Nombre completo del huésped"
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            />

            <input
              type="text"
              value={guestContact}
              onChange={(e) => setGuestContact(e.target.value)}
              placeholder="Celular / WhatsApp o correo"
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            />

            <div>
              <label className={`block text-[11px] mb-1 ${muted}`}>
                {type === "chalet" ? "Check-in" : "Fecha de reserva"}
              </label>
              <input
                type="date"
                required
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
              />
            </div>

            {type === "chalet" ? (
              <div>
                <label className={`block text-[11px] mb-1 ${muted}`}>
                  Check-out
                </label>
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                />
              </div>
            ) : (
              <div>
                <label className={`block text-[11px] mb-1 ${muted}`}>
                  Hora
                </label>
                <input
                  type="time"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={`block text-[11px] mb-1 ${muted}`}>
                  Personas
                </label>
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={guestsCount}
                  onChange={(e) => setGuestsCount(Number(e.target.value) || 1)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                />
              </div>
              <div>
                <label className={`block text-[11px] mb-1 ${muted}`}>
                  Valor (COP)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={totalCop}
                  onChange={(e) => setTotalCop(e.target.value)}
                  placeholder="0"
                  className={`w-full px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                />
              </div>
            </div>

            <select
              value={source}
              onChange={(e) =>
                setSource(e.target.value as ReservationItem["source"])
              }
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            >
              <option value="directo">Canal: Directo / Web</option>
              <option value="whatsapp">Canal: WhatsApp</option>
              <option value="airbnb">Canal: Airbnb</option>
              <option value="booking">Canal: Booking</option>
              <option value="instagram">Canal: Instagram</option>
            </select>

            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as ReservationItem["status"])
              }
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            >
              {Object.entries(RESERVATION_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  Estado: {v}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas (decoración, alergias, horario llegada...)"
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? "Guardando..." : "Guardar reserva"}
            </button>
          </div>
        </form>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "chalet", "restaurante"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              filterType === t
                ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]"
                : `${surface} ${muted}`
            }`}
          >
            {t === "all" ? "Todas" : t === "chalet" ? "Chalets" : "Restaurante"}
          </button>
        ))}

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className={`px-3 py-1.5 rounded-lg border text-xs ${inputCls}`}
        >
          <option value="all">Todos los estados</option>
          {Object.entries(RESERVATION_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      {/* Lista de reservas */}
      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Cargando reservas...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
          <CalendarDays className="w-6 h-6 mx-auto mb-2 opacity-60" />
          No hay reservas que coincidan con este filtro.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <div
              key={r.id}
              className={`rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${surface}`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                      r.type === "chalet"
                        ? "bg-[#8D996E]/15 text-[#8D996E]"
                        : "bg-[#A45D41]/15 text-[#A45D41]"
                    }`}
                  >
                    {r.type === "chalet" ? (
                      <Home className="w-3 h-3" />
                    ) : (
                      <UtensilsCrossed className="w-3 h-3" />
                    )}
                    {r.space_name}
                  </span>
                  <p className="text-sm font-semibold">{r.guest_name}</p>
                  <span className={`text-xs ${muted}`}>
                    · Canal: {r.source}
                  </span>
                  {crossIds.has(r.id) && (
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-red-500/15 text-red-400"
                      title="Estas fechas se cruzan con otra reserva del mismo chalet"
                    >
                      ⚠️ Fechas cruzadas
                    </span>
                  )}
                </div>

                <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${muted}`}>
                  <span>
                    {formatShortDate(r.check_in)}
                    {r.check_out ? ` al ${formatShortDate(r.check_out)}` : ""}
                    {r.time_slot ? ` · ${r.time_slot}` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> {r.guests_count}
                  </span>
                  {r.guest_contact && <span>· {r.guest_contact}</span>}
                  {r.total_cop > 0 && (
                    <span className="font-medium text-current">
                      · {formatCop(r.total_cop)}
                    </span>
                  )}
                </div>

                {r.notes && (
                  <p className={`text-xs pt-1 ${muted}`}>Nota: <Bold text={r.notes} /></p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {user.canManageReservations ? (
                  <>
                    <select
                      value={r.status}
                      onChange={(e) =>
                        handleStatusChange(
                          r.id,
                          e.target.value as ReservationItem["status"]
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${inputCls}`}
                    >
                      {Object.entries(RESERVATION_STATUS_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDelete(r.id)}
                      title="Eliminar reserva"
                      className="p-2 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#8D996E]/15 text-[#8D996E]">
                    {RESERVATION_STATUS_LABELS[r.status] || r.status}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
