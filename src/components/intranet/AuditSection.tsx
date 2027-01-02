"use client";

import { useEffect, useState } from "react";
import { History, Loader2, RefreshCw } from "lucide-react";
import {
  AUDIT_ACTION_LABELS,
  formatDateTimeBogota,
  intranetFetch,
  type AuditLogItem,
} from "@/lib/intranet";
import { INVITADOS_PEDIDOS, hayInvitadosPedidos, olvidarInvitados } from "./abrirBitacora";
import { ActivityPanel, DevicesPanel } from "./SecurityPanels";

interface AuditSectionProps {
  isLight: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  all: "Todo",
  guests: "Invitados",
  auth: "Sesiones",
  security: "Seguridad informática",
  channels: "Plataformas",
  users: "Usuarios",
  operations: "Operación",
  reservations: "Reservas",
  payroll: "Nómina",
  payables: "Cuentas por pagar",
  accounting: "Contabilidad",
  sst: "SG-SST",
  compliance: "Vencimientos legales",
  vault: "Documentos de la empresa",
  reports: "Reportes",
  library: "Manual corporativo",
  cena: "Cena",
  phones: "Números",
  signage: "Pantallas TV",
};

export default function AuditSection({ isLight }: AuditSectionProps) {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState(() => (hayInvitadosPedidos() ? "guests" : "all"));
  // Abre directo en Dispositivos (ahí llegan las solicitudes de acceso).
  const [tab, setTab] = useState<"devices" | "activity" | "events">(() => (hayInvitadosPedidos() ? "events" : "devices"));

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";

  const loadLogs = async (cat: string) => {
    setLoading(true);
    setError(null);
    try {
      const q = cat && cat !== "all" ? `?category=${encodeURIComponent(cat)}` : "";
      const data = await intranetFetch<{ ok: boolean; logs: AuditLogItem[] }>(
        `/api/audit${q}`
      );
      setLogs(data.logs || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error cargando la bitácora."
      );
    } finally {
      setLoading(false);
    }
  };

  // Con la Bitácora ya abierta, el aviso de un invitado cambia a esa vista.
  useEffect(() => {
    const onGuests = () => {
      olvidarInvitados();
      setTab("events");
      setCategory("guests");
      void loadLogs("guests");
    };
    window.addEventListener(INVITADOS_PEDIDOS, onGuests);
    return () => window.removeEventListener(INVITADOS_PEDIDOS, onGuests);
  }, []);

  useEffect(() => {
    let active = true;
    const guests = hayInvitadosPedidos();
    (async () => {
      try {
        const data = await intranetFetch<{ ok: boolean; logs: AuditLogItem[] }>(
          guests ? "/api/audit?category=guests" : "/api/audit"
        );
        if (active) setLogs(data.logs || []);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Error cargando la bitácora."
          );
        }
      } finally {
        if (active) {
          olvidarInvitados();
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Bitácora de auditoría</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            {tab === "devices"
              ? "Quién entra, desde qué dispositivo y ciudad aproximada. Tú autorizas cada dispositivo nuevo."
              : tab === "activity"
              ? "Todo lo que hace cada persona en la app y la web, con dispositivo y ubicación aproximada."
              : category === "guests"
              ? "Cuándo entra cada invitado, qué secciones abre y qué intenta crear, cambiar o borrar. El nombre es el del enlace que le diste."
              : "Historial completo de inicios de sesión, plataformas y acciones de todo el equipo."}
            {" "}Solo la ves tú.
          </p>
        </div>

        {tab === "events" && (
        <button
          type="button"
          onClick={() => void loadLogs(category)}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer self-start sm:self-auto ${surface}`}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Actualizar
        </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          ["devices", "Dispositivos"],
          ["activity", "Actividad"],
          ["events", "Eventos"],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
              tab === k ? "bg-[#A45D41] text-[#F5F2ED] border-[#A45D41]" : `${surface} ${muted}`
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "devices" && <DevicesPanel isLight={isLight} />}
      {tab === "activity" && <ActivityPanel isLight={isLight} />}

      {tab === "events" && (
      <>
      <div className="flex flex-wrap gap-2">
        {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setCategory(k);
              void loadLogs(k);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              category === k
                ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]"
                : `${surface} ${muted}`
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
          {error}
        </div>
      )}

      <div className={`rounded-2xl border overflow-hidden ${surface}`}>
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
            <span className={muted}>Cargando eventos...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className={`py-12 text-center text-xs ${muted}`}>
            <History className="w-6 h-6 mx-auto mb-2 opacity-60" />
            {category === "guests" ? "Ningún invitado ha entrado desde que se anota lo que hacen." : "Todavía no hay eventos registrados en esta vista."}
          </div>
        ) : (
          <div className="divide-y divide-[#8D996E]/12">
            {logs.map((log) => (
              <div
                key={log.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold">
                      {AUDIT_ACTION_LABELS[log.action] || log.action}
                    </span>
                    {log.target_label && (
                      <span className={`text-xs ${muted}`}>
                        — {log.target_label}
                      </span>
                    )}
                  </div>
                  <p className={`text-xs ${muted}`}>
                    {log.actor_name} ({log.category === "guests" ? "invitado" : log.actor_email})
                    {log.details ? ` · ${log.details}` : ""}
                  </p>
                </div>
                <span className={`text-[11px] shrink-0 ${muted}`}>
                  {formatDateTimeBogota(log.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}
