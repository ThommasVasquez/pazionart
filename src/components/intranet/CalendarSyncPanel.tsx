"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, Copy, Link2, Loader2, RefreshCw } from "lucide-react";
import { intranetFetch } from "@/lib/intranet";

interface IcalFeed {
  id: string;
  chalet: string;
  chaletName: string;
  platform: "airbnb" | "booking";
  platformName: string;
  exportUrl: string;
  importUrl: string;
  lastSyncAt: string | null;
  lastStatus: string;
  lastError: string;
  eventsCount: number;
}

const HELP: Record<IcalFeed["platform"], { exportWhere: string; importWhere: string }> = {
  airbnb: {
    exportWhere: "Airbnb → Calendario del anuncio → Disponibilidad → Sincronizar calendarios → Exportar calendario",
    importWhere: "Airbnb → … → Sincronizar calendarios → Importar calendario",
  },
  booking: {
    exportWhere: "Extranet de Booking → Tarifas y disponibilidad → Sincronizar calendarios → Exportar",
    importWhere: "Extranet de Booking → … → Sincronizar calendarios → Importar calendario",
  },
};

function syncLabel(f: IcalFeed): { text: string; tone: "ok" | "error" | "idle" } {
  if (!f.importUrl) return { text: "Sin conectar", tone: "idle" };
  if (f.lastStatus === "error") return { text: f.lastError || "Error al sincronizar", tone: "error" };
  if (!f.lastSyncAt) return { text: "Pendiente", tone: "idle" };
  const d = new Date(f.lastSyncAt);
  return {
    text: `Sincronizado ${d.toLocaleString("es-CO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ${f.eventsCount} fechas`,
    tone: "ok",
  };
}

export default function CalendarSyncPanel({ isLight, onSynced }: { isLight: boolean; onSynced: () => void }) {
  const [open, setOpen] = useState(false);
  const [feeds, setFeeds] = useState<IcalFeed[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await intranetFetch<{ feeds: IcalFeed[] }>("/api/ical/feeds");
    setFeeds(data.feeds);
    setDrafts(Object.fromEntries(data.feeds.map((f) => [f.id, f.importUrl])));
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    intranetFetch<{ feeds: IcalFeed[] }>("/api/ical/feeds")
      .then((data) => {
        if (!active) return;
        setFeeds(data.feeds);
        setDrafts(Object.fromEntries(data.feeds.map((f) => [f.id, f.importUrl])));
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [open]);

  const save = async (f: IcalFeed) => {
    setBusy(f.id);
    setError(null);
    try {
      const res = await intranetFetch<{ result?: { ok: boolean; error?: string } }>(`/api/ical/feeds/${f.id}`, {
        method: "PATCH",
        body: JSON.stringify({ importUrl: drafts[f.id] || "" }),
      });
      if (res.result && !res.result.ok) setError(`${f.chaletName} · ${f.platformName}: ${res.result.error}`);
      await load();
      onSynced();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const syncNow = async () => {
    setBusy("all");
    setError(null);
    try {
      await intranetFetch("/api/ical/sync", { method: "POST" });
      await load();
      onSynced();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const copy = async (f: IcalFeed) => {
    await navigator.clipboard.writeText(f.exportUrl).catch(() => {});
    setCopied(f.id);
    setTimeout(() => setCopied((c) => (c === f.id ? null : c)), 1800);
  };

  const surface = isLight ? "bg-white border-[#1A2219]/10" : "bg-[#1B251A] border-[#8D996E]/15";
  const sub = isLight ? "bg-[#F7F5EE] border-[#1A2219]/8" : "bg-[#151D14] border-[#8D996E]/12";
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]";

  const chalets = Array.from(new Set(feeds.map((f) => f.chaletName)));

  return (
    <div className={`rounded-2xl border ${surface}`}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-3 p-4 text-left cursor-pointer"
      >
        <span className="flex items-center gap-2.5">
          <Link2 className="w-4 h-4 text-[#A45D41]" />
          <span>
            <span className="block text-sm font-semibold">Calendarios de Airbnb y Booking</span>
            <span className={`block text-xs ${muted}`}>
              Une las reservas de Airbnb, Booking, la página web y la intranet en un solo calendario.
            </span>
          </span>
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4">
          <div className={`text-xs rounded-xl border p-3 leading-relaxed ${sub}`}>
            <b>Cómo conectarlo (una vez por chalet y plataforma):</b>
            <br />1. <b>Copia nuestro enlace</b> y pégalo en la plataforma, en «Importar calendario». Así Airbnb y Booking
            bloquean las fechas vendidas por la web o registradas aquí.
            <br />2. <b>Trae el enlace de la plataforma</b> («Exportar calendario») y pégalo aquí. Revisamos cada 15 minutos.
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>
          )}

          {feeds.length === 0 && !error && (
            <div className={`flex items-center gap-2 text-xs ${muted}`}>
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando…
            </div>
          )}

          {chalets.map((name) => (
            <div key={name} className="space-y-2">
              <p className="text-sm font-semibold">{name}</p>
              <div className="grid gap-2 lg:grid-cols-2">
                {feeds
                  .filter((f) => f.chaletName === name)
                  .map((f) => {
                    const st = syncLabel(f);
                    const dirty = (drafts[f.id] || "") !== f.importUrl;
                    return (
                      <div key={f.id} className={`rounded-xl border p-3 space-y-2.5 ${sub}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{f.platformName}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full truncate max-w-[65%] ${
                              st.tone === "ok"
                                ? "bg-emerald-500/15 text-emerald-500"
                                : st.tone === "error"
                                ? "bg-red-500/15 text-red-400"
                                : "bg-[#8D996E]/15 " + muted
                            }`}
                            title={st.text}
                          >
                            {st.text}
                          </span>
                        </div>

                        <div>
                          <p className={`text-[11px] mb-1 ${muted}`}>1. Nuestro enlace → pégalo en {f.platformName}</p>
                          <button
                            type="button"
                            onClick={() => copy(f)}
                            title={HELP[f.platform].importWhere}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-[11px] font-semibold cursor-pointer"
                          >
                            {copied === f.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copied === f.id ? "Copiado" : "Copiar enlace"}
                          </button>
                        </div>

                        <div>
                          <p className={`text-[11px] mb-1 ${muted}`} title={HELP[f.platform].exportWhere}>
                            2. Enlace de {f.platformName} («Exportar calendario»)
                          </p>
                          <div className="flex gap-2">
                            <input
                              type="url"
                              inputMode="url"
                              autoComplete="off"
                              placeholder={f.platform === "airbnb" ? "https://www.airbnb.com/calendar/ical/…" : "https://ical.booking.com/v1/export?t=…"}
                              value={drafts[f.id] ?? ""}
                              onChange={(e) => setDrafts({ ...drafts, [f.id]: e.target.value })}
                              className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-[11px] focus:outline-none ${field}`}
                            />
                            <button
                              type="button"
                              disabled={!dirty || busy !== null}
                              onClick={() => save(f)}
                              className="px-3 py-1.5 rounded-lg bg-[#5B6D49] hover:bg-[#6c8057] disabled:opacity-40 text-[#F5F2ED] text-[11px] font-semibold cursor-pointer disabled:cursor-default"
                            >
                              {busy === f.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Guardar"}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          ))}

          {feeds.some((f) => f.importUrl) && (
            <button
              type="button"
              onClick={syncNow}
              disabled={busy !== null}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy === "all" ? "animate-spin" : ""}`} />
              Sincronizar ahora
            </button>
          )}
        </div>
      )}
    </div>
  );
}
