"use client";

import { useCallback, useEffect, useState } from "react";
import { BellOff, BellRing, Loader2, Smartphone, Volume2, X } from "lucide-react";
import {
  canPromptInstall,
  isMobileDevice,
  disablePush,
  enablePush,
  getPushState,
  isStandalone,
  onInstallAvailabilityChange,
  sendTestPush,
  type PushState,
} from "@/lib/push";
import { intranetFetch, type PazionartUser } from "@/lib/intranet";
import { notifySoundEnabled, setNotifySoundEnabled } from "@/lib/notifySound";
import { PazionartHeart } from "./ApazionaButton";

const DISMISS_KEY = "pz_app_card_dismissed_at";
const DISMISS_DAYS = 10;

/** Estado de instalación y notificaciones de este dispositivo. */
function useDeviceAppState() {
  const [pushState, setPushState] = useState<PushState | null>(null);
  const [installable, setInstallable] = useState(false);
  const [standalone, setStandalone] = useState(false);

  const refresh = useCallback(async () => {
    const next = await getPushState().catch(() => "unsupported" as const);
    setStandalone(isStandalone());
    setInstallable(canPromptInstall() && isMobileDevice());
    setPushState(next);
  }, []);

  useEffect(() => {
    let active = true;
    const sync = () =>
      getPushState()
        .catch(() => "unsupported" as const)
        .then((next) => {
          if (!active) return;
          setStandalone(isStandalone());
          setInstallable(canPromptInstall() && isMobileDevice());
          setPushState(next);
        });
    void sync();
    const off = onInstallAvailabilityChange(() => void sync());
    return () => {
      active = false;
      off();
    };
  }, []);

  return { pushState, setPushState, installable, standalone, refresh };
}

/** Tarjeta del Resumen: invita a instalar la app y activar las notificaciones. */
export default function AppInstallCard({ isLight }: { isLight: boolean }) {
  const { pushState, setPushState, standalone } = useDeviceAppState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return true;
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return Date.now() - at < DISMISS_DAYS * 864e5;
  });

  // La app la instala Dirección a mano en cada celular: aquí no se invita a instalar.
  // Solo dentro de la app instalada se recuerda activar las notificaciones.
  if (dismissed || !standalone || pushState !== "off") return null;

  const surface = isLight ? "bg-white border-[#1A2219]/10" : "bg-[#1B251A] border-[#8D996E]/20";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setDismissed(true);
  };

  const activate = async () => {
    setBusy(true);
    setError(null);
    try {
      setPushState(await enablePush());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron activar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`relative mb-6 rounded-2xl border p-5 overflow-hidden ${surface}`}>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Ocultar por ahora"
        className={`absolute top-3 right-3 p-1.5 rounded-lg cursor-pointer ${muted}`}
      >
        <X className="w-4 h-4" />
      </button>
      <div className="flex items-start gap-4 pr-6">
        <span className="hidden sm:inline-flex w-14 h-14 shrink-0 rounded-2xl bg-[#151D14] border border-[#8D996E]/25 items-center justify-center">
          <PazionartHeart className="w-10 h-7" />
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-base font-semibold">Activa las notificaciones en este dispositivo</p>
            <p className={`text-sm mt-0.5 ${muted}`}>
              Te avisamos al instante de tareas urgentes, menciones y comentarios, aunque tengas la app cerrada.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void activate()}
            disabled={busy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-sm font-semibold cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <BellRing className="w-4 h-4" />} Activar notificaciones
          </button>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      </div>
    </section>
  );
}

const PREF_LABELS: Array<{ key: keyof NonNullable<PazionartUser["notifyPrefs"]>; label: string }> = [
  { key: "chat", label: "Mensajes del chat" },
  { key: "task_assigned", label: "Tareas que me asignan" },
  { key: "task_done", label: "Tareas que asigné y ya terminaron" },
  { key: "mention", label: "Menciones (@)" },
  { key: "comment", label: "Comentarios y respuestas" },
  { key: "content_assigned", label: "Piezas de contenido asignadas" },
  { key: "apaziona", label: "«Me apaziona» en lo que publico" },
  { key: "reservation", label: "Reservas pagadas por la web" },
  { key: "payroll", label: "Nómina: novedades y desprendibles" },
  { key: "payables", label: "Cuentas por pagar: vencimientos" },
  { key: "receivables", label: "Cotizaciones y cobros a clientes" },
  { key: "maintenance", label: "Mantenimiento: arreglos reportados y asignados" },
  { key: "compliance", label: "Vencimientos legales" },
  { key: "inventory", label: "Insumos por acabarse" },
  { key: "chalet_order", label: "Pedidos de los chalets (mesero de turno)" },
];

/** Ajustes de «Mi perfil»: este dispositivo + qué notificaciones llegan al celular. */
export function PushSettings({
  user,
  isLight,
  onSaved,
}: {
  user: PazionartUser;
  isLight: boolean;
  onSaved: (u: PazionartUser) => void;
}) {
  const { pushState, setPushState } = useDeviceAppState();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [prefs, setPrefs] = useState(user.notifyPrefs || {});
  const [soundOn, setSoundOn] = useState(() => {
    if (typeof window === "undefined") return true;
    return notifySoundEnabled();
  });
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const box = isLight ? "bg-[#F7F5EE] border-[#1A2219]/8" : "bg-[#151D14] border-[#8D996E]/15";

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Algo salió mal.");
    } finally {
      setBusy(false);
    }
  };

  const togglePref = (key: (typeof PREF_LABELS)[number]["key"]) =>
    run(async () => {
      const next = { ...prefs, [key]: prefs[key] === false };
      setPrefs(next);
      const res = await intranetFetch<{ ok: boolean; user: PazionartUser }>("/api/me/profile", {
        method: "PATCH",
        body: JSON.stringify({ notifyPrefs: next }),
      });
      onSaved(res.user);
    });

  const status =
    pushState === "on"
      ? { text: "Este dispositivo recibe notificaciones", tone: "text-emerald-500" }
      : pushState === "denied"
        ? { text: "Bloqueaste las notificaciones: actívalas en los ajustes del navegador o del celular", tone: "text-amber-500" }
        : pushState === "needs-install"
          ? { text: "En iPhone las notificaciones funcionan desde la app instalada", tone: muted }
          : pushState === "unsupported"
            ? { text: "Este navegador no permite notificaciones push", tone: muted }
            : { text: "Las notificaciones están apagadas en este dispositivo", tone: muted };

  return (
    <div className={`rounded-2xl border p-4 space-y-3 ${box}`}>
      <div className="flex items-start gap-3">
        <Smartphone className="w-5 h-5 text-[#8D996E] shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Notificaciones en el celular</p>
          <p className={`text-xs mt-0.5 ${status.tone}`}>{pushState === null ? "Revisando..." : status.text}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {pushState === "off" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(async () => setPushState(await enablePush()))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
          >
            <BellRing className="w-3.5 h-3.5" /> Activar en este dispositivo
          </button>
        )}
        {pushState === "on" && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(async () => {
                const r = await sendTestPush();
                setMsg(r.sent ? "¡Enviada! Debería llegarte en unos segundos." : "No se pudo entregar: desactiva y vuelve a activar.");
              })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#8D996E]/40 text-[#8D996E] text-xs font-semibold cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" /> Enviar una de prueba
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(async () => {
                await disablePush();
                setPushState("off");
              })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer ${muted}`}
            >
              <BellOff className="w-3.5 h-3.5" /> Desactivar aquí
            </button>
          </>
        )}
        {busy && <Loader2 className="w-4 h-4 animate-spin text-[#8D996E] self-center" />}
      </div>
      {msg && <p className={`text-xs ${muted}`}>{msg}</p>}

      <label className="flex items-center justify-between gap-3 text-[13px] cursor-pointer pt-1">
        <span className="inline-flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-[#8D996E] shrink-0" /> Sonar al llegar algo (con la app abierta)
        </span>
        <input
          type="checkbox"
          checked={soundOn}
          onChange={() => {
            const next = !soundOn;
            setSoundOn(next);
            setNotifySoundEnabled(next);
          }}
          className="w-4 h-4 accent-[#8D996E] cursor-pointer"
        />
      </label>

      <div className="pt-2 border-t border-[#8D996E]/15 space-y-1.5">
        <p className={`text-[11px] font-semibold uppercase tracking-wide ${muted}`}>Qué me llega al celular</p>
        {PREF_LABELS.map((p) => (
          <label key={p.key} className="flex items-center justify-between gap-3 text-[13px] cursor-pointer">
            <span>{p.label}</span>
            <input
              type="checkbox"
              checked={prefs[p.key] !== false}
              onChange={() => void togglePref(p.key)}
              disabled={busy}
              className="w-4 h-4 accent-[#8D996E] cursor-pointer"
            />
          </label>
        ))}
        <p className={`text-[11px] ${muted}`}>Las tareas urgentes siempre llegan. Todo sigue apareciendo en la campana.</p>
      </div>
    </div>
  );
}
