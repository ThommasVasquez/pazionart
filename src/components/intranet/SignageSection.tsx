"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Film,
  ImageIcon,
  ListVideo,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Tv,
  Upload,
  Wifi,
  WifiOff,
} from "lucide-react";
import { formatBytes, type PazionartUser } from "@/lib/intranet";
import {
  SIGNAGE_DAYS,
  SIGNAGE_MAX_UPLOAD,
  isScreenOnline,
  signageFetch,
  signageMediaUrl,
  signageTvUrl,
  uploadSignageMedia,
  type SignageItem,
  type SignageMedia,
  type SignagePlaylist,
  type SignagePlaylistDetail,
  type SignageScreen,
} from "@/lib/signage";

interface SignageSectionProps {
  user: PazionartUser;
  isLight: boolean;
}

type Tab = "screens" | "playlists" | "media";

const TABS: Array<{ id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "screens", label: "Pantallas", icon: Tv },
  { id: "playlists", label: "Playlists", icon: ListVideo },
  { id: "media", label: "Archivos", icon: ImageIcon },
];

function Thumb({ type, mediaKey, className = "" }: { type: string; mediaKey: string; className?: string }) {
  const src = signageMediaUrl(mediaKey);
  return type === "video" ? (
    <video src={`${src}#t=1`} muted preload="metadata" playsInline className={`object-cover bg-black ${className}`} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" className={`object-cover bg-black ${className}`} />
  );
}

type SignageData = { media: SignageMedia[]; playlists: SignagePlaylist[]; screens: SignageScreen[] };

async function loadSignage(): Promise<SignageData> {
  const [media, playlists, screens] = await Promise.all([
    signageFetch<SignageMedia[]>("/media"),
    signageFetch<SignagePlaylist[]>("/playlists"),
    signageFetch<SignageScreen[]>("/screens"),
  ]);
  return { media, playlists, screens };
}

export default function SignageSection({ isLight }: SignageSectionProps) {
  const [tab, setTab] = useState<Tab>("screens");
  const [media, setMedia] = useState<SignageMedia[]>([]);
  const [playlists, setPlaylists] = useState<SignagePlaylist[]>([]);
  const [screens, setScreens] = useState<SignageScreen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 3000);
  }, []);

  const apply = useCallback((data: SignageData) => {
    setMedia(data.media);
    setPlaylists(data.playlists);
    setScreens(data.screens);
    setError(null);
  }, []);
  const fail = useCallback((err: unknown) => {
    setError(err instanceof Error ? err.message : "No se pudo cargar Pantallas TV.");
  }, []);

  // Recarga todo tras un cambio; el indicador de carga lo activa el botón «Actualizar».
  const refresh = useCallback(
    () => loadSignage().then(apply, fail).finally(() => setLoading(false)),
    [apply, fail]
  );

  useEffect(() => {
    let active = true;
    loadSignage()
      .then((d) => active && apply(d), (e) => active && fail(e))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [apply, fail]);

  // Refresca el estado «en línea» de los TVs cada minuto mientras la sección está abierta.
  useEffect(() => {
    const t = setInterval(() => {
      signageFetch<SignageScreen[]>("/screens").then(setScreens).catch(() => {});
    }, 60_000);
    return () => clearInterval(t);
  }, []);

  const run = useCallback(
    async (fn: () => Promise<unknown>, okMsg?: string) => {
      try {
        await fn();
        if (okMsg) flash(okMsg);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Algo salió mal.");
        return false;
      }
    },
    [flash]
  );

  const ui = {
    surface: isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    muted: isLight ? "text-[#5A6258]" : "text-[#B8B3A8]",
    input: isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]",
    line: isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15",
    primary: "bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]",
  };

  const onlineCount = screens.filter((s) => isScreenOnline(s.last_seen)).length;

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-4 sm:p-5 ${ui.surface}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Pantallas TV</h2>
            <p className={`text-xs sm:text-sm ${ui.muted}`}>
              Anuncios en los televisores del restaurante. Los cambios llegan a cada TV en menos de 1 minuto
              y quedan en la bitácora.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void refresh();
            }}
            className={`self-start inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${ui.input}`}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
          </button>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2.5">
          {[
            ["TVs en línea", `${onlineCount} / ${screens.length}`],
            ["Playlists", playlists.length],
            ["Archivos", media.length],
          ].map(([label, value]) => (
            <div key={label} className={`rounded-xl border px-3.5 py-2.5 ${ui.line}`}>
              <dt className={`text-[11px] uppercase tracking-wider font-mono ${ui.muted}`}>{label}</dt>
              <dd className="text-xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex gap-1.5 overflow-x-auto" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border cursor-pointer ${
              tab === t.id ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : ui.input
            }`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-400" role="alert">
          {error}
          <button type="button" onClick={() => setError(null)} className="ml-3 underline cursor-pointer">
            Cerrar
          </button>
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-[#8D996E]/40 bg-[#8D996E]/15 px-4 py-3 text-sm" role="status">
          {notice}
        </p>
      )}

      {loading && screens.length === 0 && media.length === 0 && !error ? (
        <p className={`py-10 text-center ${ui.muted}`}>
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Cargando pantallas…
        </p>
      ) : (
        <>
          {tab === "screens" && (
            <ScreensTab screens={screens} playlists={playlists} ui={ui} run={run} refresh={refresh} />
          )}
          {tab === "playlists" && (
            <PlaylistsTab playlists={playlists} media={media} ui={ui} run={run} refresh={refresh} goToMedia={() => setTab("media")} />
          )}
          {tab === "media" && <MediaTab media={media} ui={ui} run={run} refresh={refresh} setError={setError} />}
        </>
      )}
    </div>
  );
}

type Ui = { surface: string; muted: string; input: string; line: string; primary: string };
type Run = (fn: () => Promise<unknown>, okMsg?: string) => Promise<boolean>;

/* ---------------- Pantallas ---------------- */

function ScreensTab({
  screens,
  playlists,
  ui,
  run,
  refresh,
}: {
  screens: SignageScreen[];
  playlists: SignagePlaylist[];
  ui: Ui;
  run: Run;
  refresh: () => Promise<void>;
}) {
  const [newId, setNewId] = useState("");
  const [newName, setNewName] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const save = (s: SignageScreen, patch: Partial<SignageScreen>) => {
    const next = { ...s, ...patch };
    return run(
      () =>
        signageFetch(`/screens/${encodeURIComponent(s.id)}`, {
          method: "PUT",
          body: JSON.stringify({ name: next.name, playlist_id: next.playlist_id, orientation: next.orientation, fit: next.fit }),
        }).then(refresh),
      "Guardado · el TV se actualiza en menos de 1 minuto."
    );
  };

  const add = async () => {
    const id = newId.trim().toLowerCase();
    if (!/^[a-z0-9-]{1,40}$/.test(id)) {
      await run(() => Promise.reject(new Error("El id solo admite minúsculas, números y guiones (ej. salon-1).")));
      return;
    }
    const ok = await run(
      () => signageFetch(`/screens/${id}`, { method: "PUT", body: JSON.stringify({ name: newName.trim() || id }) }).then(refresh),
      "Pantalla creada. Abre su enlace en el TV."
    );
    if (ok) {
      setNewId("");
      setNewName("");
    }
  };

  const copy = async (id: string) => {
    await navigator.clipboard.writeText(signageTvUrl(id)).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 ${ui.surface}`}>
        <h3 className="text-sm font-semibold mb-2">Nueva pantalla</h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={newId}
            onChange={(e) => setNewId(e.target.value.toLowerCase())}
            placeholder="id (ej. salon-1)"
            aria-label="Id de la pantalla"
            className={`rounded-xl border px-3 py-2.5 text-sm sm:w-48 ${ui.input}`}
          />
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nombre (ej. Salón principal)"
            aria-label="Nombre de la pantalla"
            className={`rounded-xl border px-3 py-2.5 text-sm flex-1 ${ui.input}`}
          />
          <button
            type="button"
            onClick={() => void add()}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${ui.primary}`}
          >
            <Plus className="w-4 h-4" /> Agregar
          </button>
        </div>
        <p className={`mt-2 text-xs ${ui.muted}`}>
          En el TV (Fully Kiosk Browser) usa como URL de inicio el enlace de cada pantalla.
        </p>
      </div>

      {screens.length === 0 ? (
        <p className={`py-8 text-center ${ui.muted}`}>Aún no hay pantallas.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {screens.map((s) => {
            const online = isScreenOnline(s.last_seen);
            return (
              <div key={s.id} className={`rounded-2xl border p-4 space-y-3 ${ui.surface}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{s.name}</p>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs ${online ? "text-[#8D996E]" : ui.muted}`}
                    >
                      {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                      {online ? "En línea" : "Sin señal"}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Eliminar pantalla ${s.name}`}
                    onClick={() => {
                      if (!confirm(`¿Eliminar la pantalla "${s.name}"?`)) return;
                      void run(
                        () => signageFetch(`/screens/${encodeURIComponent(s.id)}`, { method: "DELETE" }).then(refresh),
                        "Pantalla eliminada."
                      );
                    }}
                    className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-mono ${ui.line}`}>
                  <span className="truncate flex-1" title={signageTvUrl(s.id)}>
                    /tv/{s.id}
                  </span>
                  <button type="button" onClick={() => void copy(s.id)} aria-label="Copiar enlace del TV" className="cursor-pointer">
                    {copied === s.id ? <Check className="w-4 h-4 text-[#8D996E]" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <a href={signageTvUrl(s.id)} target="_blank" rel="noopener noreferrer" aria-label="Abrir vista del TV">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className={ui.muted}>Playlist</span>
                    <select
                      value={s.playlist_id ?? ""}
                      onChange={(e) => void save(s, { playlist_id: Number(e.target.value) || null })}
                      className={`w-full rounded-xl border px-2.5 py-2 ${ui.input}`}
                    >
                      <option value="">— Ninguna —</option>
                      {playlists.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className={ui.muted}>Orientación</span>
                    <select
                      value={s.orientation}
                      onChange={(e) => void save(s, { orientation: e.target.value as SignageScreen["orientation"] })}
                      className={`w-full rounded-xl border px-2.5 py-2 ${ui.input}`}
                    >
                      <option value="landscape">Horizontal</option>
                      <option value="portrait">Vertical</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className={ui.muted}>Ajuste</span>
                    <select
                      value={s.fit}
                      onChange={(e) => void save(s, { fit: e.target.value as SignageScreen["fit"] })}
                      className={`w-full rounded-xl border px-2.5 py-2 ${ui.input}`}
                    >
                      <option value="contain">Completo</option>
                      <option value="cover">Llenar pantalla</option>
                    </select>
                  </label>
                </div>
                {!s.playlist_id && (
                  <p className="text-xs text-[#A45D41]">Sin playlist: este TV no mostrará anuncios todavía.</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------- Playlists ---------------- */

function PlaylistsTab({
  playlists,
  media,
  ui,
  run,
  refresh,
  goToMedia,
}: {
  playlists: SignagePlaylist[];
  media: SignageMedia[];
  ui: Ui;
  run: Run;
  refresh: () => Promise<void>;
  goToMedia: () => void;
}) {
  const [newName, setNewName] = useState("");
  const [current, setCurrent] = useState<SignagePlaylistDetail | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const open = async (id: number) => {
    if (dirty && !confirm("Hay cambios sin guardar. ¿Descartarlos?")) return;
    if (!id) {
      setCurrent(null);
      setDirty(false);
      return;
    }
    await run(async () => {
      setCurrent(await signageFetch<SignagePlaylistDetail>(`/playlists/${id}`));
      setDirty(false);
    });
  };

  const create = async () => {
    const name = newName.trim();
    if (!name) return;
    await run(async () => {
      const p = await signageFetch<SignagePlaylist>("/playlists", { method: "POST", body: JSON.stringify({ name }) });
      setNewName("");
      await refresh();
      setCurrent({ id: p.id, name: p.name, items: [] });
      setDirty(false);
    }, "Playlist creada. Agrégale archivos.");
  };

  const update = (fn: (items: SignageItem[]) => SignageItem[]) => {
    setCurrent((c) => (c ? { ...c, items: fn(c.items) } : c));
    setDirty(true);
  };
  const patchItem = (i: number, patch: Partial<SignageItem>) =>
    update((items) => items.map((it, j) => (j === i ? { ...it, ...patch } : it)));

  const save = async () => {
    if (!current) return;
    setSaving(true);
    const ok = await run(async () => {
      await signageFetch(`/playlists/${current.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: current.name,
          items: current.items.map(({ media_key, duration, start_time, end_time, days }) => ({
            media_key,
            duration,
            start_time,
            end_time,
            days,
          })),
        }),
      });
      await refresh();
    }, "Playlist guardada · los TVs la toman en menos de 1 minuto.");
    if (ok) setDirty(false);
    setSaving(false);
  };

  const remove = () => {
    if (!current || !confirm(`¿Eliminar la playlist "${current.name}"? Los TVs que la usan quedarán sin anuncios.`)) return;
    void run(async () => {
      await signageFetch(`/playlists/${current.id}`, { method: "DELETE" });
      setCurrent(null);
      setDirty(false);
      await refresh();
    }, "Playlist eliminada.");
  };

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 flex flex-col lg:flex-row gap-3 ${ui.surface}`}>
        <select
          value={current?.id ?? ""}
          onChange={(e) => void open(Number(e.target.value))}
          aria-label="Elegir playlist"
          className={`rounded-xl border px-3 py-2.5 text-sm flex-1 ${ui.input}`}
        >
          <option value="">Selecciona una playlist…</option>
          {playlists.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.item_count})
            </option>
          ))}
        </select>
        <div className="flex gap-2 flex-1">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void create();
            }}
            placeholder="Nombre de nueva playlist"
            aria-label="Nombre de nueva playlist"
            className={`rounded-xl border px-3 py-2.5 text-sm flex-1 min-w-0 ${ui.input}`}
          />
          <button
            type="button"
            onClick={() => void create()}
            disabled={!newName.trim()}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40 ${ui.primary}`}
          >
            <Plus className="w-4 h-4" /> Crear
          </button>
        </div>
      </div>

      {current && (
        <div className={`rounded-2xl border p-4 space-y-4 ${ui.surface}`}>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={current.name}
              onChange={(e) => {
                setCurrent({ ...current, name: e.target.value });
                setDirty(true);
              }}
              aria-label="Nombre de la playlist"
              className={`rounded-xl border px-3 py-2.5 text-sm font-semibold flex-1 ${ui.input}`}
            />
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving || !dirty}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40 ${ui.primary}`}
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {dirty ? "Guardar cambios" : "Guardado"}
            </button>
            <button
              type="button"
              onClick={remove}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-red-400/40 text-red-400 hover:bg-red-500/10 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> Eliminar
            </button>
          </div>

          <p className={`text-xs ${ui.muted}`}>
            Se reproduce en orden y en bucle. Duración en segundos (en videos, 0 = completo). Desde/Hasta y días son
            opcionales; sin días marcados se muestra todos los días.
          </p>

          {current.items.length === 0 ? (
            <p className={`py-4 text-center text-sm ${ui.muted}`}>Vacía. Agrega archivos desde abajo.</p>
          ) : (
            <ol className="space-y-2">
              {current.items.map((it, i) => {
                const days = it.days ? it.days.split(",").map(Number) : [];
                return (
                  <li key={`${it.media_key}-${i}`} className={`rounded-xl border p-2.5 flex flex-col sm:flex-row gap-3 ${ui.line}`}>
                    <Thumb type={it.media_type} mediaKey={it.media_key} className="w-full sm:w-32 aspect-video rounded-lg" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <p className="text-sm font-semibold truncate">
                        {i + 1}. {it.media_name}{" "}
                        <span className={`font-normal text-xs ${ui.muted}`}>{it.media_type === "video" ? "video" : "imagen"}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
                        <label className="inline-flex items-center gap-1.5">
                          Duración
                          <input
                            type="number"
                            min={0}
                            max={3600}
                            value={it.duration}
                            onChange={(e) => patchItem(i, { duration: Number(e.target.value) || 0 })}
                            className={`w-16 rounded-lg border px-2 py-1 ${ui.input}`}
                          />
                          s
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                          Desde
                          <input
                            type="time"
                            value={it.start_time || ""}
                            onChange={(e) => patchItem(i, { start_time: e.target.value || null })}
                            className={`rounded-lg border px-2 py-1 ${ui.input}`}
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                          Hasta
                          <input
                            type="time"
                            value={it.end_time || ""}
                            onChange={(e) => patchItem(i, { end_time: e.target.value || null })}
                            className={`rounded-lg border px-2 py-1 ${ui.input}`}
                          />
                        </label>
                        <span className="inline-flex gap-1" role="group" aria-label="Días">
                          {SIGNAGE_DAYS.map((d, n) => {
                            const on = days.includes(n);
                            return (
                              <button
                                key={n}
                                type="button"
                                aria-pressed={on}
                                onClick={() => {
                                  const next = on ? days.filter((x) => x !== n) : [...days, n].sort();
                                  patchItem(i, { days: next.length && next.length < 7 ? next.join(",") : null });
                                }}
                                className={`w-7 h-7 rounded-full border text-[11px] font-semibold cursor-pointer ${
                                  on ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : ui.input
                                }`}
                              >
                                {d}
                              </button>
                            );
                          })}
                        </span>
                      </div>
                    </div>
                    <div className="flex sm:flex-col gap-1 justify-end">
                      <button
                        type="button"
                        aria-label="Subir"
                        disabled={i === 0}
                        onClick={() => update((items) => { const n = [...items]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })}
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/10 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Bajar"
                        disabled={i === current.items.length - 1}
                        onClick={() => update((items) => { const n = [...items]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; return n; })}
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/10 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Quitar de la playlist"
                        onClick={() => update((items) => items.filter((_, j) => j !== i))}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <div className={`pt-3 border-t ${ui.line}`}>
            <h4 className="text-sm font-semibold mb-2">Agregar archivos</h4>
            {media.length === 0 ? (
              <p className={`text-sm ${ui.muted}`}>
                Primero sube imágenes o videos.{" "}
                <button type="button" onClick={goToMedia} className="underline cursor-pointer">
                  Ir a Archivos
                </button>
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {media.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() =>
                      update((items) => [
                        ...items,
                        {
                          media_key: m.key,
                          media_name: m.name,
                          media_type: m.type,
                          duration: m.type === "video" ? 0 : 10,
                          start_time: null,
                          end_time: null,
                          days: null,
                        },
                      ])
                    }
                    className={`text-left rounded-xl border overflow-hidden hover:border-[#8D996E] cursor-pointer ${ui.line}`}
                  >
                    <Thumb type={m.type} mediaKey={m.key} className="w-full aspect-video" />
                    <span className="flex items-center gap-1 px-2 py-1.5 text-xs">
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{m.name}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Archivos ---------------- */

function MediaTab({
  media,
  ui,
  run,
  refresh,
  setError,
}: {
  media: SignageMedia[];
  ui: Ui;
  run: Run;
  refresh: () => Promise<void>;
  setError: (msg: string | null) => void;
}) {
  const [progress, setProgress] = useState<{ index: number; total: number; name: string; fraction: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const totalSize = useMemo(() => media.reduce((a, m) => a + m.size, 0), [media]);

  const onFiles = async (files: File[]) => {
    const failures: string[] = [];
    for (const [i, f] of files.entries()) {
      if (f.size > SIGNAGE_MAX_UPLOAD) {
        failures.push(`${f.name}: supera 100 MB; comprímelo (1080p H.264 basta para TV).`);
        continue;
      }
      setProgress({ index: i + 1, total: files.length, name: f.name, fraction: 0 });
      try {
        await uploadSignageMedia(f, (fraction) => setProgress((p) => (p ? { ...p, fraction } : p)));
      } catch (err) {
        failures.push(`${f.name}: ${err instanceof Error ? err.message : "error"}`);
      }
    }
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
    if (failures.length) setError(failures.join(" · "));
    await refresh();
  };

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 ${ui.surface}`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            disabled={!!progress}
            onClick={() => inputRef.current?.click()}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 ${ui.primary}`}
          >
            {progress ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Subir imágenes o videos
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*,video/mp4,video/webm"
            className="hidden"
            onChange={(e) => void onFiles(Array.from(e.target.files || []))}
          />
          <p className={`text-xs ${ui.muted}`}>
            Imágenes JPG/PNG/WebP 1920×1080 · Videos MP4 H.264 1080p, máx. 100 MB · {formatBytes(totalSize)} usados
          </p>
        </div>
        {progress && (
          <div className="mt-3 space-y-1">
            <p className="text-xs truncate">
              Subiendo {progress.index}/{progress.total}: {progress.name}
            </p>
            <div className={`h-2 rounded-full overflow-hidden border ${ui.line}`}>
              <div className="h-full bg-[#8D996E] transition-[width]" style={{ width: `${Math.round(progress.fraction * 100)}%` }} />
            </div>
          </div>
        )}
      </div>

      {media.length === 0 ? (
        <p className={`py-8 text-center ${ui.muted}`}>Sube tu primera imagen o video.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {media.map((m) => (
            <div key={m.key} className={`rounded-xl border overflow-hidden ${ui.surface}`}>
              <Thumb type={m.type} mediaKey={m.key} className="w-full aspect-video" />
              <div className="flex items-center gap-2 px-2.5 py-2">
                {m.type === "video" ? <Film className="w-4 h-4 shrink-0" /> : <ImageIcon className="w-4 h-4 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate" title={m.name}>
                    {m.name}
                  </p>
                  <p className={`text-[11px] ${ui.muted}`}>{formatBytes(m.size)}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Eliminar ${m.name}`}
                  onClick={() => {
                    if (!confirm(`¿Eliminar "${m.name}"? También se quitará de las playlists.`)) return;
                    void run(
                      () => signageFetch(`/media/${encodeURIComponent(m.key)}`, { method: "DELETE" }).then(refresh),
                      "Archivo eliminado."
                    );
                  }}
                  className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-red-400 hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
