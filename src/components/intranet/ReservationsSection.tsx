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
  CircleDollarSign,
  Pencil,
} from "lucide-react";
import {
  PAZIONART_SPACES,
  RESERVATION_STATUS_LABELS,
  formatCop,
  formatShortDate,
  getTodayBogota,
  intranetFetch,
  IntranetApiError,
  type PazionartUser,
  type ReservationItem,
} from "@/lib/intranet";
import CalendarSyncPanel from "./CalendarSyncPanel";
import ReservationPricePanel from "./ReservationPricePanel";
import GuestMessagesPanel from "./GuestMessagesPanel";
import GuestRegistryPanel from "./GuestRegistryPanel";
import SeasonsPanel from "./SeasonsPanel";
import { ReservationFormModal, ReservationPaymentsModal, balanceOf } from "./ReservationDialogs";
import StayRequestsPanel, { type StayRequest } from "./StayRequestsPanel";
import { outline } from "./talentUi";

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

  const [filterType, setFilterType] = useState<"all" | "chalet" | "restaurante">("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Ventanas: «nueva» crea una reserva; los pagos se siguen por id para que se actualicen al recargar.
  const [editing, setEditing] = useState<ReservationItem | "nueva" | null>(null);
  const [request, setRequest] = useState<StayRequest | null>(null);
  const [requestsTick, setRequestsTick] = useState(0);
  const [payingId, setPayingId] = useState<string | null>(null);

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

  const handleStatusChange = async (id: string, nextStatus: ReservationItem["status"], allowClash = false): Promise<void> => {
    setError(null);
    try {
      await intranetFetch(`/api/reservations/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus, ...(allowClash ? { allowClash: true } : {}) }),
      });
      await loadReservations();
    } catch (err) {
      if (err instanceof IntranetApiError && err.data.clash && !allowClash && window.confirm(`${err.message}\n\n¿Guardar de todas formas?`)) return handleStatusChange(id, nextStatus, true);
      setError(err instanceof Error ? err.message : "No se pudo actualizar.");
    }
  };

  const handleDelete = async (r: ReservationItem) => {
    if (!window.confirm(`¿Eliminar la reserva de ${r.guest_name}?`)) return;
    setError(null);
    try {
      await intranetFetch(`/api/reservations/${encodeURIComponent(r.id)}`, { method: "DELETE" });
      setRequestsTick((n) => n + 1);
      await loadReservations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  };

  const paying = reservations.find((r) => r.id === payingId);
  const tone = { isLight, muted, surface: subSurface, field: inputCls };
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
            onClick={() => setEditing("nueva")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Registrar reserva
          </button>
        )}
      </div>

      {user.canManageReservations && <StayRequestsPanel tone={tone} surface={surface} refreshKey={requestsTick} onRegister={setRequest} onLinked={() => void loadReservations()} />}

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
        <div className="grid grid-cols-1 min-[1800px]:grid-cols-2 gap-3">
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

                {user.canManageReservations && (r.paid_cop || 0) > 0 && (
                  <p className="text-xs flex flex-wrap gap-x-3 tabular-nums">
                    <span>Abonado <b>{formatCop(r.paid_cop || 0)}</b></span>
                    {r.status === "cancelada" ? null : r.total_cop > 0 && balanceOf(r) === 0 ? (
                      <span className="font-semibold text-emerald-500">Pagada</span>
                    ) : r.total_cop > 0 ? (
                      <span className="text-amber-500">Saldo <b>{formatCop(balanceOf(r))}</b></span>
                    ) : null}
                  </p>
                )}

                {r.notes && (
                  <p className={`text-xs pt-1 ${muted}`}>Nota: <Bold text={r.notes} /></p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {user.canManageReservations ? (
                  <>
                    {!(r.created_by === "ical" && r.guest_name.startsWith("Bloqueo ")) && (
                      <button type="button" onClick={() => setPayingId(r.id)} className={outline}>
                        <CircleDollarSign className="w-4 h-4" /> {r.status === "cancelada" || (r.total_cop > 0 && balanceOf(r) === 0) ? "Ver pagos" : "Registrar pago"}
                      </button>
                    )}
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
                    <button type="button" onClick={() => setEditing(r)} title="Editar reserva" aria-label="Editar reserva" className={`p-2 rounded-lg cursor-pointer hover:bg-[#8D996E]/15 ${muted}`}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(r)}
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
      {editing && (
        <ReservationFormModal
          reservation={editing === "nueva" ? null : editing}
          tone={tone}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); setRequestsTick((n) => n + 1); void loadReservations(); }}
        />
      )}
      {request && (
        <ReservationFormModal
          reservation={null}
          request={request}
          tone={tone}
          onClose={() => { setRequest(null); setRequestsTick((n) => n + 1); }}
          onSaved={() => { setRequest(null); setRequestsTick((n) => n + 1); void loadReservations(); }}
        />
      )}
      {paying && <ReservationPaymentsModal key={paying.id} reservation={paying} tone={tone} onClose={() => setPayingId(null)} onChanged={loadReservations} />}
    </div>
  );
}
