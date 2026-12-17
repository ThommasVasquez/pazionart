"use client";

import { useCallback, useEffect, useState } from "react";
import { BellOff, BellRing, Download, Loader2, Plus, Share, Smartphone, X } from "lucide-react";
import {
  canPromptInstall,
  isMobileDevice,
  disablePush,
  enablePush,
  getPushState,
  isStandalone,
  onInstallAvailabilityChange,
  promptInstall,
  sendTestPush,
  type PushState,
} from "@/lib/push";
import { intranetFetch, type PazionartUser } from "@/lib/intranet";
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

function IosSteps({ muted }: { muted: string }) {
  return (
    <ol className={`space-y-1.5 text-[13px] ${muted}`}>
      <li className="flex items-start gap-2">
        <span className="w-5 h-5 shrink-0 rounded-full bg-[#8D996E]/20 text-[#8D996E] text-[11px] font-bold inline-flex items-center justify-center">1</span>
        <span>
          Abre esta página en <b>Safari</b> y toca <Share className="w-4 h-4 inline align-text-bottom text-[#8D996E]" aria-label="Compartir" /> <b>Compartir</b>.
        </span>
      </li>
      <li className="flex items-start gap-2">
        <span className="w-5 h-5 shrink-0 rounded-full bg-[#8D996E]/20 text-[#8D996E] text-[11px] font-bold inline-flex items-center justify-center">2</span>
        <span>
          Elige <Plus className="w-4 h-4 inline align-text-bottom text-[#8D996E]" aria-hidden="true" /> <b>Agregar a inicio</b> y luego <b>Agregar</b>.
        </span>
      </li>
      <li className="flex items-start gap-2">
        <span className="w-5 h-5 shrink-0 rounded-full bg-[#8D996E]/20 text-[#8D996E] text-[11px] font-bold inline-flex items-center justify-center">3</span>
        <span>
          Abre <b>Pazionart</b> desde el ícono y activa las notificaciones.
        </span>
      </li>
    </ol>
  );
}

/** Tarjeta del Resumen: invita a instalar la app y activar las notificaciones. */
export default function AppInstallCard({ isLight }: { isLight: boolean }) {
  const { pushState, setPushState, installable, standalone, refresh } = useDeviceAppState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return true;
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return Date.now() - at < DISMISS_DAYS * 864e5;
  });

  if (dismissed || pushState === null) return null;
  const needsInstall = !standalone && (installable || pushState === "needs-install");
  const needsPush = pushState === "off";
  if (!needsInstall && !needsPush) return null;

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

  const install = async () => {
    setBusy(true);
    await promptInstall().catch(() => false);
    setBusy(false);
    void refresh();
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
            <p className="text-base font-semibold">
              {needsInstall ? "Lleva la intranet en tu celular" : "Activa las notificaciones en este dispositivo"}
            </p>
            <p className={`text-sm mt-0.5 ${muted}`}>
              {needsInstall
                ? "Instálala como app: abre de una, sin barra del navegador, y te avisa de tareas urgentes, menciones y comentarios aunque esté cerrada."
                : "Te avisamos al instante de tareas urgentes, menciones y comentarios, aunque tengas la app cerrada."}
            </p>
          </div>

          {needsInstall && pushState === "needs-install" && !installable && <IosSteps muted={muted} />}

          {((needsInstall && installable) || needsPush) && (
          <div className="flex flex-wrap gap-2">
            {needsInstall && installable && (
              <button
                type="button"
                onClick={() => void install()}
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-sm font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" /> Instalar app
              </button>
            )}
            {needsPush && (
              <button
                type="button"
                onClick={() => void activate()}
                disabled={busy}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
                  needsInstall && installable ? "border border-[#8D996E]/40 text-[#8D996E]" : "bg-[#8D996E] text-[#151D14]"
                }`}
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <BellRing className="w-4 h-4" />} Activar notificaciones
              </button>
            )}
          </div>
          )}
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      </div>
    </section>
  );
}

const PREF_LABELS: Array<{ key: keyof NonNullable<PazionartUser["notifyPrefs"]>; label: string }> = [
  { key: "task_assigned", label: "Tareas que me asignan" },
  { key: "mention", label: "Menciones (@)" },
  { key: "comment", label: "Comentarios y respuestas" },
  { key: "content_assigned", label: "Piezas de contenido asignadas" },
  { key: "apaziona", label: "«Me apaziona» en lo que publico" },
  { key: "reservation", label: "Reservas pagadas por la web" },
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
  const { pushState, setPushState, installable, standalone, refresh } = useDeviceAppState();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [prefs, setPrefs] = useState(user.notifyPrefs || {});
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
          ? { text: "En iPhone primero instala la app en la pantalla de inicio", tone: muted }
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

      {pushState === "needs-install" && <IosSteps muted={muted} />}

      <div className="flex flex-wrap gap-2">
        {!standalone && installable && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(async () => {
              await promptInstall();
              await refresh();
            })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Instalar app
          </button>
        )}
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
