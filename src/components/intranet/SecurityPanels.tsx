"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, MapPin, ShieldOff, Smartphone, X } from "lucide-react";
import {
  formatDateTimeBogota,
  formatPlace,
  intranetFetch,
  type ActivityItem,
  type DeviceItem,
} from "@/lib/intranet";

interface PanelProps {
  isLight: boolean;
}

function useTheme(isLight: boolean) {
  return {
    surface: isLight
      ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
      : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    muted: isLight ? "text-[#5A6258]" : "text-[#B8B3A8]",
    inputCls: isLight
      ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
      : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]",
  };
}

const STATUS_LABELS: Record<DeviceItem["status"], string> = {
  pending: "Esperando tu autorización",
  approved: "Autorizado",
  rejected: "Rechazado",
  revoked: "Bloqueado",
};

const STATUS_CLS: Record<DeviceItem["status"], string> = {
  pending: "bg-[#A45D41]/15 text-[#A45D41]",
  approved: "bg-[#8D996E]/18 text-[#8D996E]",
  rejected: "bg-red-500/12 text-red-400",
  revoked: "bg-red-500/12 text-red-400",
};

/** Dispositivos de todo el equipo: Sergio autoriza los nuevos y bloquea los que quiera. */
export function DevicesPanel({ isLight }: PanelProps) {
  const { surface, muted } = useTheme(isLight);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [legacy, setLegacy] = useState<{ user_id: string; user_name: string; sessions: number }[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await intranetFetch<{
        ok: boolean;
        devices: DeviceItem[];
        legacySessions: { user_id: string; user_name: string; sessions: number }[];
        currentDeviceId: string | null;
      }>("/api/devices");
      setDevices(data.devices || []);
      setLegacy(data.legacySessions || []);
      setCurrentId(data.currentDeviceId);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los dispositivos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await load();
    })();
    // Las solicitudes nuevas aparecen solas mientras la pantalla está abierta.
    const t = window.setInterval(() => document.visibilityState === "visible" && void load(), 15000);
    return () => window.clearInterval(t);
  }, [load]);

  const act = async (d: DeviceItem, action: "approve" | "block") => {
    if (action === "block") {
      const msg =
        d.status === "pending"
          ? `¿Rechazar el acceso de ${d.user_name} desde ${d.label}?`
          : `¿Bloquear ${d.label} de ${d.user_name}? Se cerrará su sesión en ese dispositivo.`;
      if (!window.confirm(msg)) return;
    }
    setBusy(d.id);
    setError(null);
    try {
      await intranetFetch(`/api/devices/${encodeURIComponent(d.id)}/${action}`, { method: "POST" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el dispositivo.");
    } finally {
      setBusy(null);
    }
  };

  const closeLegacy = async (userId: string, name: string) => {
    if (!window.confirm(`¿Cerrar las sesiones anteriores de ${name}? Al volver a entrar, cada dispositivo nuevo te pedirá autorización.`)) return;
    setBusy(userId);
    try {
      await intranetFetch(`/api/devices/legacy/${encodeURIComponent(userId)}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cerrar las sesiones.");
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
        <span className={muted}>Cargando dispositivos...</span>
      </div>
    );
  }

  const pending = devices.filter((d) => d.status === "pending");
  const others = devices.filter((d) => d.status !== "pending");

  const row = (d: DeviceItem) => {
    const lastPlace = formatPlace({ city: d.last_city, region: d.last_region, country: d.last_country });
    const firstPlace = formatPlace(d);
    return (
      <div key={d.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Smartphone className="w-4 h-4 text-[#8D996E] shrink-0" />
            <span className="text-sm font-semibold">{d.user_name}</span>
            <span className={`text-xs ${muted}`}>· {d.label || "Dispositivo"}</span>
            <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${STATUS_CLS[d.status]}`}>
              {STATUS_LABELS[d.status]}
            </span>
            {d.id === currentId && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#8D996E]/18 text-[#8D996E]">
                Este dispositivo
              </span>
            )}
          </div>
          <p className={`text-xs ${muted} inline-flex items-center gap-1`}>
            <MapPin className="w-3 h-3" />
            {lastPlace}
            {d.last_ip ? ` · IP ${d.last_ip}` : ""}
            {d.last_seen_at ? ` · última vez ${formatDateTimeBogota(d.last_seen_at)}` : ""}
          </p>
          <p className={`text-[11px] ${muted}`}>
            {d.source === "legacy" ? "Ya tenía sesión antes de la autorización por dispositivo" : `Pidió acceso ${formatDateTimeBogota(d.created_at)} desde ${firstPlace}`}
            {d.decided_by && d.source !== "legacy" ? ` · ${d.status === "approved" ? "autorizado" : "decidido"} por ${d.decided_by}` : ""}
            {d.active_sessions > 0 ? ` · ${d.active_sessions} sesión${d.active_sessions === 1 ? "" : "es"} abierta${d.active_sessions === 1 ? "" : "s"}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {d.status !== "approved" && (
            <button
              type="button"
              disabled={busy === d.id}
              onClick={() => void act(d, "approve")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#8D996E] text-[#151D14] cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              Autorizar
            </button>
          )}
          {(d.status === "pending" || d.status === "approved") && d.id !== currentId && (
            <button
              type="button"
              disabled={busy === d.id}
              onClick={() => void act(d, "block")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-400 border border-red-500/30 hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
            >
              {d.status === "pending" ? <X className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
              {d.status === "pending" ? "Rechazar" : "Bloquear"}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>
      )}

      <div className={`rounded-2xl border overflow-hidden ${surface}`}>
        <div className="px-4 py-3 border-b border-[#8D996E]/12">
          <h2 className="text-sm font-semibold">Solicitudes de acceso</h2>
          <p className={`text-xs ${muted}`}>
            Aunque la contraseña sea correcta, nadie entra desde un dispositivo nuevo hasta que tú lo autorices.
          </p>
        </div>
        {pending.length === 0 ? (
          <div className={`py-8 text-center text-xs ${muted}`}>No hay solicitudes pendientes.</div>
        ) : (
          <div className="divide-y divide-[#8D996E]/12">{pending.map(row)}</div>
        )}
      </div>

      <div className={`rounded-2xl border overflow-hidden ${surface}`}>
        <div className="px-4 py-3 border-b border-[#8D996E]/12">
          <h2 className="text-sm font-semibold">Dispositivos del equipo</h2>
        </div>
        {others.length === 0 ? (
          <div className={`py-8 text-center text-xs ${muted}`}>Todavía no hay dispositivos registrados.</div>
        ) : (
          <div className="divide-y divide-[#8D996E]/12">{others.map(row)}</div>
        )}
      </div>

      {legacy.length > 0 && (
        <div className={`rounded-2xl border overflow-hidden ${surface}`}>
          <div className="px-4 py-3 border-b border-[#8D996E]/12">
            <h2 className="text-sm font-semibold">Sesiones anteriores sin identificar</h2>
            <p className={`text-xs ${muted}`}>
              Sesiones abiertas antes de este control que aún no abren la app actualizada. Se registran como autorizadas
              cuando la abren; si no reconoces alguna, ciérralas.
            </p>
          </div>
          <div className="divide-y divide-[#8D996E]/12">
            {legacy.map((l) => (
              <div key={l.user_id} className="p-4 flex items-center justify-between gap-3">
                <span className="text-sm">
                  {l.user_name}{" "}
                  <span className={`text-xs ${muted}`}>
                    · {l.sessions} sesión{l.sessions === 1 ? "" : "es"}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={busy === l.user_id}
                  onClick={() => void closeLegacy(l.user_id, l.user_name)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-400 border border-red-500/30 hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
                >
                  Cerrar sesiones
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Nombre de cada parte de la intranet según la ruta de la API.
const AREA_LABELS: Record<string, string> = {
  announcements: "Anuncios", chat: "Chat", meetings: "Reuniones", realtime: "Reuniones", mail: "Correo",
  phones: "Números y WhatsApp", content: "Biblioteca de contenido", channels: "Gestión social y plataformas", operations: "Tareas", pages: "Páginas",
  tasks: "Tareas", shifts: "Turnos", reservations: "Reservas", ical: "Calendarios", "price-seasons": "Temporadas y precios",
  turnovers: "Alistamiento de chalets", maintenance: "Mantenimiento", restaurant: "Restaurante", shop: "Tienda y ventas",
  cash: "Caja", tips: "Propinas", library: "Manual corporativo", payroll: "Nómina", reports: "Reportes",
  payables: "Cuentas por pagar", compliance: "Vencimientos legales", vault: "Documentos de la empresa", audit: "Bitácora", admin: "Equipo y cuentas",
  team: "Equipo", cena: "Cena", guests: "Huéspedes", "guest-messages": "Mensajes de huéspedes", assistant: "Asistente Apaziona",
  notifications: "Notificaciones", push: "Notificaciones", dashboard: "Resumen", me: "Sesión", avatars: "Foto de perfil",
  "change-password": "Contraseña", logout: "Cierre de sesión", devices: "Dispositivos", activity: "Bitácora",
  device: "Autorización", public: "Sitio público",
};

const VERB: Record<string, string> = { GET: "Consultó", POST: "Creó o envió", PUT: "Guardó", PATCH: "Editó", DELETE: "Eliminó" };

function describeActivity(a: ActivityItem): string {
  if (a.kind === "view") return `Abrió ${a.detail || "una sección"}`;
  if (a.kind === "login") return a.detail || "Inicio de sesión";
  const seg = a.path.replace(/^\/api\//, "").split("/")[0] || "";
  return `${VERB[a.method] || a.method} · ${AREA_LABELS[seg] || seg || a.path}`;
}

/** Todo lo que hace cada persona: secciones, consultas y cambios, con dispositivo y ciudad. */
export function ActivityPanel({ isLight }: PanelProps) {
  const { surface, muted, inputCls } = useTheme(isLight);
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]);
  const [person, setPerson] = useState("");
  const [kind, setKind] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPage = useCallback(
    async (before?: number) => {
      const q = new URLSearchParams();
      if (person) q.set("user", person);
      if (kind) q.set("kind", kind);
      if (before) q.set("before", String(before));
      return intranetFetch<{ ok: boolean; activity: ActivityItem[]; people: { id: string; name: string }[] }>(
        `/api/activity?${q.toString()}`
      );
    },
    [person, kind]
  );

  useEffect(() => {
    let alive = true;
    fetchPage()
      .then((data) => {
        if (!alive) return;
        setItems(data.activity || []);
        setPeople(data.people || []);
        setHasMore((data.activity || []).length === 200);
        setError(null);
      })
      .catch((err) => alive && setError(err instanceof Error ? err.message : "No se pudo cargar la actividad."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [fetchPage]);

  const loadMore = async () => {
    const last = items[items.length - 1];
    if (!last) return;
    setLoadingMore(true);
    try {
      const data = await fetchPage(last.id);
      setItems((prev) => [...prev, ...(data.activity || [])]);
      setHasMore((data.activity || []).length === 200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar la actividad.");
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select
          value={person}
          onChange={(e) => {
            setLoading(true);
            setPerson(e.target.value);
          }}
          className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
        >
          <option value="">Todo el equipo</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          value={kind}
          onChange={(e) => {
            setLoading(true);
            setKind(e.target.value);
          }}
          className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
        >
          <option value="">Todos los movimientos</option>
          <option value="changes">Solo cambios (crear, editar, borrar)</option>
          <option value="view">Secciones abiertas</option>
          <option value="login">Inicios de sesión</option>
          <option value="api">Consultas y cambios</option>
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>
      )}

      <div className={`rounded-2xl border overflow-hidden ${surface}`}>
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
            <span className={muted}>Cargando actividad...</span>
          </div>
        ) : items.length === 0 ? (
          <div className={`py-12 text-center text-xs ${muted}`}>Todavía no hay actividad registrada con este filtro.</div>
        ) : (
          <div className="divide-y divide-[#8D996E]/12">
            {items.map((a) => (
              <div key={a.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="min-w-0">
                  <p className="text-xs">
                    <span className="font-semibold">{a.user_name || "Sin nombre"}</span>{" "}
                    <span>{describeActivity(a)}</span>
                    {a.status && a.status >= 400 ? <span className="text-red-400"> · rechazado ({a.status})</span> : null}
                  </p>
                  <p className={`text-[11px] ${muted}`}>
                    {a.device_label || "Dispositivo"} · {formatPlace(a)}
                    {a.ip ? ` · IP ${a.ip}` : ""}
                    {a.kind === "api" ? ` · ${a.method} ${a.path}` : ""}
                  </p>
                </div>
                <span className={`text-[11px] shrink-0 ${muted}`}>{formatDateTimeBogota(a.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {hasMore && !loading && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void loadMore()}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${surface}`}
          >
            {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Ver más antiguos
          </button>
        </div>
      )}
    </div>
  );
}
