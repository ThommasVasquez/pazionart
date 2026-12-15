"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  Check,
  Clock,
  ExternalLink,
  Loader2,
  Settings2,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  ROLE_LABELS,
  formatDateTimeBogota,
  intranetFetch,
  type AdminChannelRow,
  type PazionartUser,
  type UserChannel,
} from "@/lib/intranet";
import { PlatformIcon } from "./PlatformIcon";

interface PlatformsSectionProps {
  user: PazionartUser;
  channels: UserChannel[];
  isLight: boolean;
  onOpenChannel: (ch: UserChannel) => void;
  onRefreshMyChannels: () => Promise<void>;
}

export default function PlatformsSection({
  user,
  channels,
  isLight,
  onOpenChannel,
  onRefreshMyChannels,
}: PlatformsSectionProps) {
  const [matrix, setMatrix] = useState<AdminChannelRow[]>([]);
  const [loadingMatrix, setLoadingMatrix] = useState(false);
  const [matrixError, setMatrixError] = useState<string | null>(null);
  const [matrixSuccess, setMatrixSuccess] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  // Editor en línea para URL y handle de una plataforma específica (solo Sandra)
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [editHandle, setEditHandle] = useState("");

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const subSurface = isLight
    ? "bg-[#F7F5EE] border-[#1A2219]/8"
    : "bg-[#151D14]/80 border-[#8D996E]/12";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219] placeholder:text-[#5A6258]/60"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED] placeholder:text-[#B8B3A8]/50";

  useEffect(() => {
    if (!user.canManagePlatforms) return;
    let active = true;
    (async () => {
      setLoadingMatrix(true);
      try {
        const res = await intranetFetch<{ ok: boolean; matrix: AdminChannelRow[] }>(
          "/api/admin/channels"
        );
        if (active) setMatrix(res.matrix || []);
      } catch (err) {
        if (active) {
          setMatrixError(
            err instanceof Error
              ? err.message
              : "No se pudo cargar la asignación de plataformas."
          );
        }
      } finally {
        if (active) setLoadingMatrix(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user.canManagePlatforms]);

  const handleToggleStatus = async (
    targetUserId: string,
    ch: UserChannel
  ) => {
    const key = `${targetUserId}:${ch.slug}`;
    setSavingKey(key);
    setMatrixError(null);
    setMatrixSuccess(null);
    const nextStatus = ch.status === "active" ? "unassigned" : "active";
    try {
      const res = await intranetFetch<{ ok: boolean; matrix: AdminChannelRow[] }>(
        `/api/admin/users/${encodeURIComponent(targetUserId)}/channels/${encodeURIComponent(ch.slug)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      setMatrix(res.matrix || []);
      setMatrixSuccess(
        `${ch.name} actualizado a ${nextStatus === "active" ? "Asignado" : "Sin Asignar"}.`
      );
      if (targetUserId === user.id) {
        await onRefreshMyChannels();
      }
    } catch (err) {
      setMatrixError(
        err instanceof Error ? err.message : "No se pudo actualizar."
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveChannelDetails = async (
    targetUserId: string,
    slug: string
  ) => {
    const key = `${targetUserId}:${slug}`;
    setSavingKey(key);
    setMatrixError(null);
    setMatrixSuccess(null);
    try {
      const res = await intranetFetch<{ ok: boolean; matrix: AdminChannelRow[] }>(
        `/api/admin/users/${encodeURIComponent(targetUserId)}/channels/${encodeURIComponent(slug)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            url: editUrl.trim(),
            handle: editHandle.trim(),
          }),
        }
      );
      setMatrix(res.matrix || []);
      setEditingKey(null);
      setMatrixSuccess("Enlace y etiqueta guardados correctamente.");
      if (targetUserId === user.id) {
        await onRefreshMyChannels();
      }
    } catch (err) {
      setMatrixError(
        err instanceof Error ? err.message : "No se pudieron guardar los cambios."
      );
    } finally {
      setSavingKey(null);
    }
  };

  const socialChannels = channels.filter((c) => c.category === "social");
  const bookingChannels = channels.filter((c) => c.category !== "social");

  const renderChannelCard = (ch: UserChannel) => {
    const isActive = ch.status === "active";
    return (
      <div
        key={ch.id}
        className={`rounded-2xl border p-4 flex flex-col gap-3.5 ${surface}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isLight
                  ? "bg-[#8D996E]/15 text-[#5B6D49]"
                  : "bg-[#8D996E]/15 text-[#A6B285]"
              }`}
            >
              <PlatformIcon slug={ch.slug} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{ch.name}</p>
              <p className={`text-xs truncate ${muted}`}>
                {ch.handle || "Cuenta oficial"}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${
              isActive
                ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/25"
                : "bg-red-500/15 text-red-400 border border-red-500/30"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isActive ? "bg-emerald-500" : "bg-red-500"
              }`}
            />
            {isActive ? "Asignado" : "Sin Asignar"}
          </span>
        </div>

        <div className={`flex items-center justify-between gap-3 pt-2 border-t border-[#8D996E]/12`}>
          <div className={`flex items-center gap-1.5 text-[11px] min-w-0 ${muted}`}>
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {formatDateTimeBogota(ch.lastAccessedAt)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenChannel(ch)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
              isActive
                ? "bg-[#8D996E] text-[#151D14] hover:bg-[#A6B285]"
                : "bg-red-600 text-white hover:bg-red-700"
            }`}
          >
            <span>Entrar</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl sm:text-4xl">Plataformas y accesos</h1>
        <p className={`text-sm mt-1 ${muted}`}>
          Cada apertura queda registrada automáticamente con fecha y hora en la bitácora.
        </p>
      </div>

      {/* Mis plataformas */}
      <div className="space-y-6">
        <div>
          <p className="text-sm font-semibold mb-3">Redes sociales</p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {socialChannels.map(renderChannelCard)}
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold mb-3">Canales de reservas</p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {bookingChannels.map(renderChannelCard)}
          </div>
        </div>
      </div>

      {/* Matriz de asignación por usuario — EXCLUSIVO SANDRA */}
      {user.canManagePlatforms && (
        <section className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${surface}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#8D996E]/15">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#A45D41]" />
              <div>
                <p className="text-base font-semibold">
                  Asignación de plataformas por integrante
                </p>
                <p className={`text-xs ${muted}`}>
                  Activa o desasigna Instagram, Facebook, TikTok, Airbnb y Booking para cada miembro del equipo.
                </p>
              </div>
            </div>
          </div>

          {matrixError && (
            <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
              {matrixError}
            </div>
          )}
          {matrixSuccess && (
            <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500">
              {matrixSuccess}
            </div>
          )}

          {loadingMatrix ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs">
              <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
              <span className={muted}>Cargando asignaciones...</span>
            </div>
          ) : (
            <div className="space-y-4">
              {matrix.map((row) => (
                <div
                  key={row.user.id}
                  className={`rounded-xl border p-4 space-y-3 ${subSurface}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-9 h-9 rounded-full overflow-hidden bg-[#8D996E]/20 text-[#8D996E] flex items-center justify-center font-semibold text-sm shrink-0">
                        {row.user.avatarUrl ? (
                          <Image
                            src={row.user.avatarUrl}
                            alt={row.user.name}
                            fill
                            className="object-cover"
                          />
                        ) : (
                          row.user.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">
                          {row.user.name}
                        </p>
                        <p className={`text-xs truncate ${muted}`}>
                          {row.user.email} · {ROLE_LABELS[row.user.role] || row.user.role}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
                    {row.channels.map((ch) => {
                      const key = `${row.user.id}:${ch.slug}`;
                      const isActive = ch.status === "active";
                      const isBusy = savingKey === key;
                      const isEditing = editingKey === key;

                      return (
                        <div
                          key={ch.id}
                          className={`rounded-xl border p-3 flex flex-col gap-2.5 ${surface}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <PlatformIcon
                                slug={ch.slug}
                                className="w-4 h-4 text-[#8D996E] shrink-0"
                              />
                              <span className="text-xs font-semibold truncate">
                                {ch.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingKey(null);
                                } else {
                                  setEditingKey(key);
                                  setEditUrl(ch.url);
                                  setEditHandle(ch.handle);
                                }
                              }}
                              title="Configurar enlace y usuario"
                              className={`p-1 rounded-md transition-colors cursor-pointer ${muted} hover:text-[#8D996E]`}
                            >
                              {isEditing ? (
                                <X className="w-3.5 h-3.5" />
                              ) : (
                                <Settings2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          {isEditing ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                value={editHandle}
                                onChange={(e) => setEditHandle(e.target.value)}
                                placeholder="Etiqueta (@cuenta)"
                                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs ${inputCls}`}
                              />
                              <input
                                type="url"
                                value={editUrl}
                                onChange={(e) => setEditUrl(e.target.value)}
                                placeholder="https://..."
                                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs ${inputCls}`}
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleSaveChannelDetails(row.user.id, ch.slug)
                                }
                                className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                Guardar
                              </button>
                            </div>
                          ) : (
                            <>
                              <p className={`text-[11px] truncate ${muted}`}>
                                {ch.handle || "Sin etiqueta"}
                              </p>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleToggleStatus(row.user.id, ch)
                                }
                                className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                                  isActive
                                    ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 hover:bg-emerald-500/25"
                                    : "bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25"
                                }`}
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isActive ? "bg-emerald-500" : "bg-red-500"
                                    }`}
                                  />
                                )}
                                {isActive ? "Asignado" : "Sin Asignar"}
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
