"use client";

import { Suspense, lazy, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type RealtimeKitClient from "@cloudflare/realtimekit";
import Link from "next/link";
import { CalendarClock, Loader2, Phone, Sparkles, Video, X } from "lucide-react";
import LogoTexto from "@/components/LogoTexto";
import EnergySoftSignature from "@/components/EnergySoftSignature";
import { usePreferences } from "@/context/PreferencesContext";
import { AUTH_API_BASE } from "@/lib/intranet";
import MeetingFloat, { PipButton } from "@/components/intranet/meetings/MeetingFloat";

const MeetingRoom = lazy(() => import("@/components/intranet/meetings/MeetingRoom"));

interface Info {
  state: "scheduled" | "open" | "ended";
  title?: string;
  kind?: "video" | "audio";
  host?: string;
  scheduledAt?: string | null;
}

const when = (iso: string) => new Date(iso).toLocaleString("es-CO", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

// La clave viene después del «#» del enlace.
const readKey = () => window.location.hash.slice(1);
const onHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

async function call<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${AUTH_API_BASE}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string; code?: string };
  if (!res.ok || !data.ok) throw Object.assign(new Error(data.error || "No se pudo abrir la reunión. Intenta de nuevo."), { code: data.code });
  return data;
}

/** Nombre y pase de quien ya entró, solo en esta pestaña: al recargar vuelve sin aparecer dos veces. */
const memoKey = (key: string) => `pz_visita_${key.slice(0, 10)}`;
function readMemo(key: string): { name: string; pass: string } {
  try {
    const v = JSON.parse(sessionStorage.getItem(memoKey(key)) || "{}");
    return { name: String(v.name || ""), pass: String(v.pass || "") };
  } catch {
    return { name: "", pass: "" };
  }
}

export default function ReunionPage() {
  const key = useSyncExternalStore(onHash, readKey, () => null);
  return key === null ? null : <Visit key={key} k={key} />;
}

function Visit({ k }: { k: string }) {
  const { theme } = usePreferences();
  const isLight = theme === "light";
  const [info, setInfo] = useState<Info | null>(null);
  const [fatal, setFatal] = useState<string | null>(k ? null : "A este enlace le falta una parte. Ábrelo completo, tal como te lo enviaron.");
  const [name, setName] = useState(() => readMemo(k).name);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [room, setRoom] = useState<{ token: string; kind: "video" | "audio"; title: string } | null>(null);
  const [left, setLeft] = useState(false);
  const [live, setLive] = useState<RealtimeKitClient | null>(null);

  const load = useCallback(async () => {
    try {
      setInfo(await call<Info>("/api/public/meeting", { key: k }));
      setFatal(null);
    } catch (err) {
      const e = err as Error & { code?: string };
      if (e.code === "invalid") setFatal(e.message);
      else setInfo((cur) => cur ?? null);
    }
  }, [k]);

  // Afuera de la sala se revisa cada 10 s: así el botón se activa solo cuando empieza y se avisa si terminó.
  const inside = Boolean(room);
  const over = info?.state === "ended" || Boolean(fatal);
  useEffect(() => {
    if (!k || inside || over) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado de la reunión llega del servidor
    void load();
    const timer = window.setInterval(() => document.visibilityState === "visible" && void load(), 10000);
    return () => window.clearInterval(timer);
  }, [k, inside, over, load]);

  useEffect(() => {
    if (!inside) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [inside]);

  const enter = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const memo = readMemo(k);
      const r = await call<{ token: string; pass: string; kind: "video" | "audio"; title: string }>("/api/public/meeting/join", { key: k, name: name.trim(), consent, pass: memo.pass });
      try {
        sessionStorage.setItem(memoKey(k), JSON.stringify({ name: name.trim(), pass: r.pass }));
      } catch {}
      setRoom({ token: r.token, kind: r.kind, title: r.title });
    } catch (err) {
      const x = err as Error & { code?: string };
      if (x.code === "ended") setInfo({ state: "ended" });
      else if (x.code === "invalid") setFatal(x.message);
      else setError(x.message);
    } finally {
      setBusy(false);
    }
  };
  const leave = () => {
    setLive(null);
    setRoom(null);
    setLeft(true);
  };

  if (room) {
    return (
      <div className="fixed inset-0 z-[300] flex flex-col bg-[#0F150E] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]" role="dialog" aria-modal="true" aria-label={room.title}>
        <div className="flex items-center gap-2 px-3 py-2 text-[#F5F2ED] border-b border-[#F5F2ED]/10">
          {room.kind === "audio" ? <Phone className="w-4 h-4 text-[#D48B6A]" /> : <Video className="w-4 h-4 text-[#D48B6A]" />}
          <p className="flex-1 min-w-0 truncate text-sm font-semibold">{room.title}</p>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#F5F2ED]/60">
            <Sparkles className="w-3.5 h-3.5" /> Se transcribe para el acta
          </span>
          {live && <PipButton className="p-2 rounded-lg cursor-pointer hover:bg-[#F5F2ED]/10" />}
          <button type="button" onClick={leave} className="p-2 rounded-lg cursor-pointer hover:bg-[#F5F2ED]/10" aria-label="Salir de la reunión" title="Salir">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="relative flex-1 min-h-0">
          <Suspense
            fallback={
              <p className="h-full flex items-center justify-center gap-2 text-sm text-[#F5F2ED]/80">
                <Loader2 className="w-5 h-5 animate-spin" /> Abriendo la sala…
              </p>
            }
          >
            <MeetingRoom token={room.token} kind={room.kind} onLeft={leave} onJoined={setLive} backTo="tu enlace" />
          </Suspense>
        </div>
        {live && <MeetingFloat meeting={live} title={room.title} minimized={false} onExpand={() => null} />}
      </div>
    );
  }

  const page = isLight ? "bg-[#F5F2ED] text-[#1A2219]" : "bg-[#212B20] text-[#F5F2ED]";
  const card = isLight ? "bg-white border-[#1A2219]/10" : "bg-[#1B251A] border-[#8D996E]/20";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const field = isLight ? "bg-white border-[#1A2219]/20 text-[#1A2219] placeholder-[#1A2219]/35" : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED] placeholder-[#F5F2ED]/30";
  const open = info?.state === "open";

  return (
    <main className={`min-h-dvh transition-colors ${page}`}>
      <div className="mx-auto max-w-md min-h-dvh px-5 py-10 flex flex-col justify-center gap-7">
        <Link href="/" aria-label="Pazionart" className="self-center">
          <LogoTexto className="h-9 w-auto" fill={isLight ? "#212B20" : "#F5F2ED"} />
        </Link>

        {fatal || info?.state === "ended" ? (
          <section className={`rounded-2xl border p-8 text-center space-y-2 ${card}`} aria-live="polite">
            <p role="heading" aria-level={1} className="text-lg font-semibold">{fatal ? "No pudimos abrir este enlace" : "Esta reunión ya terminó"}</p>
            <p className={`text-sm ${muted}`}>{fatal || "El enlace dejó de servir. Si necesitas otra reunión, pídele un enlace nuevo a quien te invitó."}</p>
          </section>
        ) : !info ? (
          <div className={`rounded-2xl border p-10 text-center text-sm ${card} ${muted}`}>
            <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Buscando la reunión…
          </div>
        ) : (
          <form onSubmit={(e) => void enter(e)} className={`rounded-2xl border p-6 space-y-5 ${card}`}>
            <header className="space-y-1">
              <p className={`text-xs ${muted}`}>{left ? "Saliste de la reunión. Puedes volver a entrar." : `${info.host} te invitó a una ${info.kind === "audio" ? "llamada" : "videollamada"}`}</p>
              <p role="heading" aria-level={1} className="text-xl font-semibold leading-snug">{info.title}</p>
            </header>
            {!open && (
              <p className={`flex gap-2.5 rounded-xl px-3.5 py-3 text-sm ${isLight ? "bg-[#8D996E]/15" : "bg-[#8D996E]/18"}`} role="status">
                <CalendarClock className="w-5 h-5 shrink-0" />
                <span>
                  {info.scheduledAt ? <>Empieza el {when(info.scheduledAt)} (hora de Colombia). </> : "Todavía no empieza. "}
                  Deja esta página abierta: podrás entrar apenas la abran.
                </span>
              </p>
            )}
            <div>
              <label htmlFor="visit-name" className="block text-sm font-semibold mb-1.5">
                Nombre y apellido
              </label>
              <input
                id="visit-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                autoComplete="name"
                required
                minLength={2}
                placeholder="Así te verán los demás"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-[#A45D41]/40 ${field}`}
              />
            </div>
            <label className="flex items-start gap-3 text-sm cursor-pointer">
              <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0 accent-[#A45D41]" />
              <span className={muted}>
                Acepto que la reunión se transcriba para redactar el acta con IA (no se graba el video) y el uso de mi nombre según la{" "}
                <Link href="/politica-de-privacidad" target="_blank" className="underline underline-offset-2">
                  política de privacidad
                </Link>
                .
              </span>
            </label>
            {error && (
              <p className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-500" role="alert">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy || !open} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#A45D41] hover:bg-[#8E4F37] disabled:opacity-55 text-white px-5 py-3 text-sm font-semibold cursor-pointer disabled:cursor-default">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : info.kind === "audio" ? <Phone className="w-4 h-4" /> : <Video className="w-4 h-4" />}
              {open ? (left ? "Volver a entrar" : "Entrar a la reunión") : "Esperando a que empiece"}
            </button>
          </form>
        )}
        <div className="flex justify-center">
          <EnergySoftSignature />
        </div>
      </div>
    </main>
  );
}
