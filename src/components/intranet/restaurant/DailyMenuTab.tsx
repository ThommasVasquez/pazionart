"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftRight,
  CalendarDays,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Pencil,
  RefreshCw,
  Settings2,
  Sparkles,
  Upload,
  UtensilsCrossed,
  X,
} from "lucide-react";
import {
  downloadDailyMenuImage,
  fetchDailyMenuImageBlobUrl,
  formatCop,
  getApiBase,
  getStoredToken,
  intranetFetch,
  type DailyMenuConfig,
  type DailyMenuResponse,
  type DailyMenuSlot,
  type PazionartUser,
} from "@/lib/intranet";
import type { RestStyles } from "@/lib/restaurantChef";

interface Props {
  user: PazionartUser;
  styles: RestStyles;
  isLight: boolean;
}

function DailyMenuThumb({
  slot,
  refreshKey,
  isLight,
  className = "",
  onOpen,
}: {
  slot: DailyMenuSlot;
  refreshKey: number;
  isLight: boolean;
  className?: string;
  onOpen?: (src: string, slot: DailyMenuSlot) => void;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!slot.has_image) return;
    let active = true;
    let created: string | null = null;
    (async () => {
      try {
        const url = await fetchDailyMenuImageBlobUrl(slot.id);
        created = url;
        if (active) {
          setSrc(url);
          setFailed(false);
        } else {
          URL.revokeObjectURL(url);
        }
      } catch {
        if (active) setFailed(true);
      }
    })();
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [slot.id, slot.has_image, slot.updated_at, refreshKey]);

  const bg = isLight ? "bg-[#EFECE3]" : "bg-[#121912]";

  if (!slot.has_image || failed) {
    return (
      <div className={`flex flex-col items-center justify-center gap-1.5 ${bg} ${className}`}>
        <ImageIcon className="w-6 h-6 opacity-35 text-[#8D996E]" />
        <span className="text-[11px] opacity-50">Sin imagen</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden group ${bg} ${className}`}>
      {src ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={`Menú del Día · ${slot.day_name} Semana ${slot.week_no}`}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
          {onOpen && (
            <button
              type="button"
              onClick={() => onOpen(src, slot)}
              title="Ver pieza original en grande"
              className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center cursor-pointer"
            >
              <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 text-white text-xs font-medium backdrop-blur-sm">
                <Maximize2 className="w-3.5 h-3.5" />
                Ver original
              </span>
            </button>
          )}
        </>
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />
        </div>
      )}
    </div>
  );
}

function buildWhatsAppText(slot: DailyMenuSlot, config: DailyMenuConfig): string {
  const lines: string[] = [
    `🌿 *PAZIONART · MENÚ DEL DÍA (${slot.day_name.toUpperCase()})*`,
    "",
    "🍲 *SOPAS*",
    ...slot.soups.map((s) => `• ${s}`),
    "",
    "🥩 *PROTEÍNAS*",
    slot.proteins.join(" · "),
  ];
  if (slot.special_note) {
    lines.push(`✨ _${slot.special_note}_`);
  }
  lines.push(
    "",
    "🥗 *ACOMPAÑANTES*",
    ...slot.sides.map((s) => `• ${s}`)
  );
  if (config.price_cop > 0 || config.lunch_hours) {
    lines.push("");
    if (config.price_cop > 0) lines.push(`💰 Valor: ${formatCop(config.price_cop)}`);
    if (config.lunch_hours) lines.push(`🕒 Horario: ${config.lunch_hours}`);
  }
  lines.push(
    "",
    "¡Te esperamos! 💚",
    `📲 WhatsApp: ${config.whatsapp_number}`,
    `📸 ${config.instagram_handle}`
  );
  return lines.join("\n");
}

export default function DailyMenuTab({ user, styles, isLight }: Props) {
  const { surface, subSurface, muted, inputCls } = styles;
  const [data, setData] = useState<DailyMenuResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [weekFilter, setWeekFilter] = useState<"all" | 1 | 2>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; slot: DailyMenuSlot } | null>(null);

  // Modal ajustes del ciclo
  const [showConfig, setShowConfig] = useState(false);
  const [cfgLabel, setCfgLabel] = useState("");
  const [cfgPrice, setCfgPrice] = useState("");
  const [cfgHours, setCfgHours] = useState("");
  const [cfgWhatsapp, setCfgWhatsapp] = useState("");
  const [cfgInstagram, setCfgInstagram] = useState("");

  // Modal editar un día (opcional para futuros cambios)
  const [editingSlot, setEditingSlot] = useState<DailyMenuSlot | null>(null);
  const [editSoups, setEditSoups] = useState("");
  const [editProteins, setEditProteins] = useState("");
  const [editSpecial, setEditSpecial] = useState("");
  const [editSides, setEditSides] = useState("");
  const [editImageFile, setEditImageFile] = useState<File | null>(null);

  const loadData = useCallback(async () => {
    const res = await intranetFetch<DailyMenuResponse>("/api/restaurant/daily-menu");
    setData(res);
    setError(null);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await intranetFetch<DailyMenuResponse>("/api/restaurant/daily-menu");
        if (active) {
          setData(res);
          setError(null);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "No se pudo cargar el Menú del Día.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 3500);
  };

  const handleFlipCurrentWeek = async () => {
    if (!data || !user.canManageOperations) return;
    const nextWeek = data.currentWeekNo === 1 ? 2 : 1;
    setBusyKey("flip-week");
    setError(null);
    try {
      await intranetFetch("/api/restaurant/daily-menu/config", {
        method: "PATCH",
        body: JSON.stringify({ setCurrentWeekNo: nextWeek }),
      });
      await loadData();
      flashNotice(`Rotación actualizada: esta semana ahora es Semana ${nextWeek}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cambiar la semana activa.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleSwapWeekday = async (slot: DailyMenuSlot) => {
    if (!data || !user.canManageOperations) return;
    const otherWeek = slot.week_no === 1 ? 2 : 1;
    const counterpart = data.menus.find(
      (m) => m.week_no === otherWeek && m.day_of_week === slot.day_of_week
    );
    if (!counterpart) return;
    setBusyKey(`swap-${slot.id}`);
    setError(null);
    try {
      await intranetFetch("/api/restaurant/daily-menu/swap", {
        method: "POST",
        body: JSON.stringify({ idA: slot.id, idB: counterpart.id }),
      });
      await loadData();
      setRefreshKey((k) => k + 1);
      flashNotice(`Intercambiaste ${slot.day_name} entre Semana 1 y Semana 2.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo intercambiar el día.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleCopyWhatsApp = async (slot: DailyMenuSlot) => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(buildWhatsAppText(slot, data.config));
      setCopiedId(slot.id);
      setTimeout(() => setCopiedId((prev) => (prev === slot.id ? null : prev)), 2200);
    } catch {
      setError("No se pudo copiar al portapapeles.");
    }
  };

  const handleDownload = async (slot: DailyMenuSlot) => {
    setBusyKey(`dl-${slot.id}`);
    try {
      await downloadDailyMenuImage(slot);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo descargar la imagen.");
    } finally {
      setBusyKey(null);
    }
  };

  const openConfigModal = () => {
    if (!data) return;
    setCfgLabel(data.config.cycle_label);
    setCfgPrice(data.config.price_cop > 0 ? String(data.config.price_cop) : "");
    setCfgHours(data.config.lunch_hours);
    setCfgWhatsapp(data.config.whatsapp_number);
    setCfgInstagram(data.config.instagram_handle);
    setShowConfig(true);
  };

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("save-cfg");
    setError(null);
    try {
      await intranetFetch("/api/restaurant/daily-menu/config", {
        method: "PATCH",
        body: JSON.stringify({
          cycleLabel: cfgLabel,
          priceCop: Number(cfgPrice) || 0,
          lunchHours: cfgHours,
          whatsappNumber: cfgWhatsapp,
          instagramHandle: cfgInstagram,
        }),
      });
      await loadData();
      setShowConfig(false);
      flashNotice("Ajustes del ciclo guardados.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setBusyKey(null);
    }
  };

  const openEditSlot = (slot: DailyMenuSlot) => {
    setEditingSlot(slot);
    setEditSoups(slot.soups.join("\n"));
    setEditProteins(slot.proteins.join("\n"));
    setEditSpecial(slot.special_note);
    setEditSides(slot.sides.join("\n"));
    setEditImageFile(null);
  };

  const saveEditSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlot) return;
    setBusyKey("save-slot");
    setError(null);
    try {
      const splitLines = (raw: string) =>
        raw
          .split(/\n|·/)
          .map((s) => s.trim())
          .filter(Boolean);

      await intranetFetch(`/api/restaurant/daily-menu/${encodeURIComponent(editingSlot.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          soups: splitLines(editSoups),
          proteins: splitLines(editProteins),
          specialNote: editSpecial.trim(),
          sides: splitLines(editSides),
        }),
      });

      if (editImageFile) {
        const token = getStoredToken();
        const fd = new FormData();
        fd.append("file", editImageFile);
        const upRes = await fetch(
          `${getApiBase()}/api/restaurant/daily-menu/${encodeURIComponent(editingSlot.id)}/image`,
          {
            method: "POST",
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: fd,
          }
        );
        if (!upRes.ok) {
          const j = (await upRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error || "No se pudo subir la nueva imagen.");
        }
      }

      await loadData();
      setRefreshKey((k) => k + 1);
      setEditingSlot(null);
      flashNotice(`Menú de ${editingSlot.day_name} (Semana ${editingSlot.week_no}) actualizado.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el menú.");
    } finally {
      setBusyKey(null);
    }
  };

  if (loading) {
    return (
      <div className="py-14 flex items-center justify-center gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
        <span className={muted}>Cargando rotación del Menú del Día...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/25 text-xs text-red-400">
        {error || "No se pudo cargar el Menú del Día."}
      </div>
    );
  }

  const week1 = data.menus.filter((m) => m.week_no === 1);
  const week2 = data.menus.filter((m) => m.week_no === 2);
  const weeksToShow: Array<{ weekNo: 1 | 2; items: DailyMenuSlot[] }> =
    weekFilter === 1
      ? [{ weekNo: 1, items: week1 }]
      : weekFilter === 2
      ? [{ weekNo: 2, items: week2 }]
      : [
          { weekNo: 1, items: week1 },
          { weekNo: 2, items: week2 },
        ];

  const hero = data.todayMenu;

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500">
          {notice}
        </div>
      )}

      {/* Barra superior del ciclo */}
      <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${surface}`}>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#8D996E]/20 text-[#8D996E] text-[11px] font-semibold">
              <CalendarDays className="w-3.5 h-3.5" />
              Semana activa: Semana {data.currentWeekNo}
            </span>
            <span className={`text-xs ${muted}`}>{data.config.cycle_label}</span>
            {data.config.price_cop > 0 && (
              <span className="text-xs font-semibold text-[#A45D41]">
                · {formatCop(data.config.price_cop)}
              </span>
            )}
            {data.config.lunch_hours && (
              <span className={`text-xs ${muted}`}>· {data.config.lunch_hours}</span>
            )}
          </div>
          <p className={`text-xs ${muted}`}>
            10 piezas originales sin modificar (Lunes a Viernes × 2 semanas). También respaldadas en{" "}
            <span className="font-medium text-current">Biblioteca de contenido</span>.
          </p>
        </div>

        {user.canManageOperations && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busyKey === "flip-week"}
              onClick={handleFlipCurrentWeek}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${subSurface} hover:border-[#8D996E]`}
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#8D996E] ${busyKey === "flip-week" ? "animate-spin" : ""}`} />
              <span>Cambiar esta semana a Semana {data.currentWeekNo === 1 ? 2 : 1}</span>
            </button>
            <button
              type="button"
              onClick={openConfigModal}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${subSurface} hover:border-[#8D996E]`}
            >
              <Settings2 className="w-3.5 h-3.5 text-[#A45D41]" />
              <span>Ajustes</span>
            </button>
          </div>
        )}
      </div>

      {/* Spotlight: Menú de hoy (o próximo lunes en fin de semana) */}
      {hero && (
        <section className={`rounded-2xl border p-5 sm:p-6 ${surface}`}>
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6 items-start">
            <div className="mx-auto md:mx-0 w-full max-w-[240px]">
              <DailyMenuThumb
                slot={hero}
                refreshKey={refreshKey}
                isLight={isLight}
                className="w-full aspect-[9/16] rounded-xl border border-[#8D996E]/20 shadow-md"
                onOpen={(src, slot) => setLightbox({ src, slot })}
              />
            </div>

            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#A45D41] text-[#F5F2ED] text-[11px] font-semibold uppercase tracking-wide">
                      <Sparkles className="w-3 h-3" />
                      {data.isWeekend ? "Próximo menú" : "Menú de hoy"}
                    </span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#8D996E]/15 text-[#8D996E] text-[11px] font-semibold">
                      Semana {hero.week_no}
                    </span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl mt-2 flex items-center gap-2">
                    <UtensilsCrossed className="w-5 h-5 text-[#8D996E]" />
                    <span>{hero.day_name} · Menú del Día</span>
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyKey === `dl-${hero.id}`}
                    onClick={() => handleDownload(hero)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{busyKey === `dl-${hero.id}` ? "Descargando..." : "Descargar pieza original"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyWhatsApp(hero)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${subSurface} hover:border-[#8D996E]`}
                  >
                    {copiedId === hero.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-emerald-500">Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#8D996E]" />
                        <span>Copiar para WhatsApp</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className={`rounded-xl border p-3.5 ${subSurface}`}>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#A45D41]">Sopas</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {hero.soups.map((s) => (
                      <li key={s} className="font-medium">
                        • {s}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className={`rounded-xl border p-3.5 ${subSurface}`}>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#A45D41]">Proteínas</p>
                  <p className="mt-2 text-sm leading-relaxed">
                    {hero.proteins.join(" · ")}
                  </p>
                  {hero.special_note && (
                    <p className="mt-2 inline-block px-2.5 py-1 rounded-lg bg-[#A45D41]/15 text-[#A45D41] text-xs font-semibold">
                      ✨ {hero.special_note}
                    </p>
                  )}
                </div>

                <div className={`rounded-xl border p-3.5 ${subSurface}`}>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#A45D41]">Acompañantes</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {hero.sides.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <p className={`text-xs ${muted}`}>
                WhatsApp: <span className="font-medium text-current">{data.config.whatsapp_number}</span> ·{" "}
                <span className="font-medium text-current">{data.config.instagram_handle}</span>
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Selector de vista de rotación */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Rotación completa (2 semanas · 10 menús)</h3>
          <p className={`text-xs ${muted}`}>
            Piezas originales intactas listas para descargar o compartir.
            {user.canManageOperations && " Puedes intercambiar cualquier día entre Semana 1 y Semana 2 en un clic."}
          </p>
        </div>
        <div className={`inline-flex p-1 rounded-xl border self-start ${surface}`}>
          {(
            [
              { id: "all", label: "Las 2 semanas" },
              { id: 1, label: "Semana 1" },
              { id: 2, label: "Semana 2" },
            ] as const
          ).map((f) => (
            <button
              key={String(f.id)}
              type="button"
              onClick={() => setWeekFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                weekFilter === f.id ? "bg-[#8D996E] text-[#151D14]" : `${muted} hover:text-current`
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grilla por semana */}
      <div className="space-y-6">
        {weeksToShow.map(({ weekNo, items }) => {
          const isCurrentWeek = data.currentWeekNo === weekNo;
          return (
            <div key={weekNo} className="space-y-3">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold uppercase tracking-wider">
                  Semana {weekNo}
                </h4>
                {isCurrentWeek && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[11px] font-semibold">
                    Semana actual
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                {items.map((slot) => {
                  const isHero = hero?.id === slot.id;
                  return (
                    <article
                      key={slot.id}
                      className={`rounded-2xl border overflow-hidden flex flex-col transition-colors ${surface} ${
                        isHero ? "ring-2 ring-[#A45D41]/70 border-[#A45D41]/60" : ""
                      }`}
                    >
                      <div className="relative">
                        <DailyMenuThumb
                          slot={slot}
                          refreshKey={refreshKey}
                          isLight={isLight}
                          className="w-full aspect-[9/14]"
                          onOpen={(src, s) => setLightbox({ src, slot: s })}
                        />
                        <div className="absolute top-2 left-2 flex items-center gap-1.5 pointer-events-none">
                          <span className="px-2 py-0.5 rounded-full bg-black/70 text-white text-[11px] font-semibold backdrop-blur-sm">
                            {slot.day_name}
                          </span>
                          {isHero && (
                            <span className="px-2 py-0.5 rounded-full bg-[#A45D41] text-[#F5F2ED] text-[10px] font-bold uppercase">
                              {data.isWeekend ? "Próximo" : "Hoy"}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-2 text-xs">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#A45D41]">Sopas</p>
                            <p className="mt-0.5 leading-snug">{slot.soups.join(" · ")}</p>
                          </div>
                          {slot.special_note && (
                            <p className="px-2 py-1 rounded-lg bg-[#A45D41]/15 text-[#A45D41] text-[11px] font-semibold">
                              ✨ {slot.special_note}
                            </p>
                          )}
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#A45D41]">Acompañantes</p>
                            <ul className={`mt-0.5 space-y-0.5 leading-snug ${muted}`}>
                              {slot.sides.map((s) => (
                                <li key={s}>• {s}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-current/10 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyKey === `dl-${slot.id}`}
                            onClick={() => handleDownload(slot)}
                            title="Descargar imagen original"
                            className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${subSurface} hover:border-[#8D996E]`}
                          >
                            <Download className="w-3 h-3 text-[#A45D41]" />
                            <span>Descargar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopyWhatsApp(slot)}
                            title="Copiar texto para WhatsApp"
                            className={`inline-flex items-center justify-center p-1.5 rounded-lg border cursor-pointer ${subSurface} hover:border-[#8D996E]`}
                          >
                            {copiedId === slot.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#8D996E]" />
                            )}
                          </button>

                          {user.canManageOperations && (
                            <>
                              <button
                                type="button"
                                disabled={busyKey === `swap-${slot.id}`}
                                onClick={() => handleSwapWeekday(slot)}
                                title={`Intercambiar ${slot.day_name} con Semana ${slot.week_no === 1 ? 2 : 1}`}
                                className={`inline-flex items-center justify-center p-1.5 rounded-lg border cursor-pointer disabled:opacity-50 ${subSurface} hover:border-[#8D996E]`}
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5 text-[#8D996E]" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditSlot(slot)}
                                title="Editar texto o reemplazar imagen"
                                className={`inline-flex items-center justify-center p-1.5 rounded-lg border cursor-pointer ${subSurface} hover:border-[#8D996E]`}
                              >
                                <Pencil className="w-3.5 h-3.5 opacity-75" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Lightbox imagen original completa */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-md w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white text-xs">
              <span className="font-semibold">
                {lightbox.slot.day_name} · Semana {lightbox.slot.week_no} (Original sin modificar)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(lightbox.slot)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A45D41] hover:bg-[#bd7356] text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descargar
                </button>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.src}
              alt={`Menú ${lightbox.slot.day_name} Semana ${lightbox.slot.week_no}`}
              className="max-h-[82vh] w-auto rounded-2xl shadow-2xl border border-white/15"
            />
          </div>
        </div>
      )}

      {/* Modal Ajustes del ciclo */}
      {showConfig && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowConfig(false)}
        >
          <form
            onSubmit={saveConfig}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-5 space-y-4 ${surface}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Ajustes del Menú del Día</h3>
              <button type="button" onClick={() => setShowConfig(false)} className="p-1 opacity-70 hover:opacity-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className={muted}>Nombre del ciclo</span>
                <input
                  value={cfgLabel}
                  onChange={(e) => setCfgLabel(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                  placeholder="Ciclo 4 meses · Rotación quincenal"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className={muted}>Precio referencia (COP, opcional)</span>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={cfgPrice}
                    onChange={(e) => setCfgPrice(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                    placeholder="Ej. 24000"
                  />
                </label>
                <label className="block space-y-1">
                  <span className={muted}>Horario almuerzo (opcional)</span>
                  <input
                    value={cfgHours}
                    onChange={(e) => setCfgHours(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                    placeholder="12:00 m – 3:30 p.m."
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className={muted}>WhatsApp</span>
                  <input
                    value={cfgWhatsapp}
                    onChange={(e) => setCfgWhatsapp(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                  />
                </label>
                <label className="block space-y-1">
                  <span className={muted}>Instagram</span>
                  <input
                    value={cfgInstagram}
                    onChange={(e) => setCfgInstagram(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowConfig(false)}
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${subSurface}`}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busyKey === "save-cfg"}
                className="px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busyKey === "save-cfg" ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Editar día */}
      {editingSlot && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingSlot(null)}
        >
          <form
            onSubmit={saveEditSlot}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border p-5 space-y-4 max-h-[90vh] overflow-y-auto ${surface}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">
                Editar {editingSlot.day_name} · Semana {editingSlot.week_no}
              </h3>
              <button type="button" onClick={() => setEditingSlot(null)} className="p-1 opacity-70 hover:opacity-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className={muted}>Sopas (una por línea)</span>
                <textarea
                  rows={2}
                  value={editSoups}
                  onChange={(e) => setEditSoups(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                />
              </label>

              <label className="block space-y-1">
                <span className={muted}>Proteínas (una por línea)</span>
                <textarea
                  rows={3}
                  value={editProteins}
                  onChange={(e) => setEditProteins(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                />
              </label>

              <label className="block space-y-1">
                <span className={muted}>Nota especial del día (opcional, ej. Hoy con salsa de maracuyá)</span>
                <input
                  value={editSpecial}
                  onChange={(e) => setEditSpecial(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                />
              </label>

              <label className="block space-y-1">
                <span className={muted}>Acompañantes (uno por línea)</span>
                <textarea
                  rows={3}
                  value={editSides}
                  onChange={(e) => setEditSides(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                />
              </label>

              <label className="block space-y-1">
                <span className={muted}>Reemplazar imagen del día (opcional — si no subes nada, se mantiene la original)</span>
                <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${subSurface}`}>
                  <Upload className="w-4 h-4 text-[#8D996E] shrink-0" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setEditImageFile(e.target.files?.[0] || null)}
                    className="w-full text-xs file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-[#8D996E]/20 file:text-current cursor-pointer"
                  />
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${subSurface}`}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busyKey === "save-slot"}
                className="px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busyKey === "save-slot" ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
