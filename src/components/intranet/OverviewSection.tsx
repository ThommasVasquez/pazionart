"use client";

import Galeria, { esVisual } from "./anuncios/Galeria";
import { pedirAnuncio } from "./anuncios/abrirAnuncio";
import { ZoomableImage } from "./ZoomArea";
import { abrirEnPlataformas } from "./social/SocialSection";
import Bold from "./Bold";
import ImageViewer, { type SendDrawing } from "./ImageViewer";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Paperclip,
  CalendarDays,
  CheckSquare,
  Clock,
  FolderOpen,
  Megaphone,
  Pin,
  Share2,
} from "lucide-react";
import {
  AREA_LABELS,
  RESERVATION_STATUS_LABELS,
  formatDateTimeBogota,
  fetchAnnouncementMediaBlobUrl,
  sendAnnouncementDrawing,
  formatShortDate,
  greetingName,
  type AnnouncementComment,
  type AnnouncementMedia,
  type DashboardData,
  type PazionartUser,
  type TeamMember,
  type UserChannel,
} from "@/lib/intranet";
import { PlatformIcon } from "./PlatformIcon";
import { ApazionaButton } from "./ApazionaButton";
import { AnnouncementComments, CommentsToggle } from "./AnnouncementComments";

/** Imagen de un anuncio en el Resumen (el adjunto exige sesión, por eso va como blob). */
function AnnouncementImage({ announcementId, media, onDraw }: { announcementId: string; media: AnnouncementMedia; onDraw: SendDrawing }) {
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let created: string | null = null;
    fetchAnnouncementMediaBlobUrl(announcementId)
      .then((url) => {
        created = url;
        if (active) setSrc(url);
        else URL.revokeObjectURL(url);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [announcementId]);
  if (failed) return null;
  return (
    <div className="mt-3 rounded-lg overflow-hidden bg-black/20 aspect-[16/9]">
      {src ? (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(true);
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className="block w-full h-full cursor-zoom-in"
            aria-label="Ver foto"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={media.name} loading="lazy" className="w-full h-full object-cover" />
          </button>
          {open && <ImageViewer src={src} title={media.name} onClose={() => setOpen(false)} onDraw={onDraw} />}
        </>
      ) : (
        <div className="w-full h-full animate-pulse bg-[#8D996E]/10" />
      )}
    </div>
  );
}

export type IntranetSectionId =
  | "overview"
  | "payroll"
  | "myrecord"
  | "overtime"
  | "payables"
  | "accounting"
  | "sst"
  | "escnna"
  | "talent"
  | "reports"
  | "cash"
  | "turnovers"
  | "shifts"
  | "maintenance"
  | "compliance"
  | "vault"
  | "announcements"
  | "messages"
  | "meetings"
  | "content"
  | "restaurant"
  | "shop"
  | "platforms"
  | "operations"
  | "pages"
  | "reservations"
  | "library"
  | "cena"
  | "phones"
  | "mail"
  | "signage"
  | "audit"
  | "users"
  | "permissions"
  | "backups";

interface OverviewSectionProps {
  user: PazionartUser;
  channels: UserChannel[];
  dashboard: DashboardData | null;
  loading: boolean;
  isLight: boolean;
  team?: TeamMember[];
  onNavigate: (section: IntranetSectionId, options?: { openComposer?: boolean }) => void;
  onOpenChannel: (ch: UserChannel) => void;
}

export default function OverviewSection({
  user,
  channels,
  dashboard,
  loading,
  isLight,
  onNavigate,
  onOpenChannel,
  team = [],
}: OverviewSectionProps) {
  // Comentarios hechos desde el Resumen (el panel no se recarga solo).
  const [openThread, setOpenThread] = useState<string | null>(null);
  const [commentsById, setCommentsById] = useState<Record<string, AnnouncementComment[]>>({});
  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const subSurface = isLight
    ? "bg-[#F7F5EE] border-[#1A2219]/8"
    : "bg-[#151D14]/80 border-[#8D996E]/12";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";

  const stats = dashboard?.stats || {
    activeChannels: channels.filter((c) => c.status === "active").length,
    totalChannels: channels.length,
    pendingTasks: 0,
    upcomingReservations: 0,
    libraryFiles: 0,
  };

  return (
    <div className="space-y-8">
      {/* Saludo y último acceso */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#8D996E]/15">
        <div>
          <h1 className="text-3xl sm:text-4xl leading-tight">
            Hola, {greetingName(user.name)}
          </h1>
          <p className={`text-sm mt-1.5 ${muted}`}>
            Santa Elena · Resumen operativo de Pazionart
          </p>
        </div>
        <div
          className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs ${surface}`}
        >
          <Clock className="w-4 h-4 text-[#8D996E] shrink-0" />
          <div>
            <p className={`text-[11px] ${muted}`}>Tu visita anterior</p>
            <p className="font-medium mt-0.5">
              {formatDateTimeBogota(user.previousAccessAt || user.lastAccessAt || user.lastLoginAt)}
            </p>
          </div>
        </div>
      </div>

      {/* Indicadores compactos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => { abrirEnPlataformas(); onNavigate("platforms"); }}
          className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer ${surface} ${
            isLight ? "hover:border-[#5B6D49]/40" : "hover:border-[#8D996E]/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <Share2 className="w-4 h-4 text-[#8D996E]" />
            <ArrowUpRight className={`w-4 h-4 ${muted}`} />
          </div>
          <p className="text-2xl font-semibold mt-3">
            {stats.activeChannels}
            <span className={`text-sm font-normal ${muted}`}>
              /{stats.totalChannels}
            </span>
          </p>
          <p className={`text-xs mt-1 ${muted}`}>Plataformas asignadas</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("operations")}
          className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer ${surface} ${
            isLight ? "hover:border-[#5B6D49]/40" : "hover:border-[#8D996E]/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <CheckSquare className="w-4 h-4 text-[#A45D41]" />
            <ArrowUpRight className={`w-4 h-4 ${muted}`} />
          </div>
          <p className="text-2xl font-semibold mt-3">
            {loading ? "—" : stats.pendingTasks}
          </p>
          <p className={`text-xs mt-1 ${muted}`}>Tareas abiertas</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("reservations")}
          className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer ${surface} ${
            isLight ? "hover:border-[#5B6D49]/40" : "hover:border-[#8D996E]/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <CalendarDays className="w-4 h-4 text-[#8D996E]" />
            <ArrowUpRight className={`w-4 h-4 ${muted}`} />
          </div>
          <p className="text-2xl font-semibold mt-3">
            {loading ? "—" : stats.upcomingReservations}
          </p>
          <p className={`text-xs mt-1 ${muted}`}>Próximas reservas</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("library")}
          className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer ${surface} ${
            isLight ? "hover:border-[#5B6D49]/40" : "hover:border-[#8D996E]/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <FolderOpen className="w-4 h-4 text-[#A45D41]" />
            <ArrowUpRight className={`w-4 h-4 ${muted}`} />
          </div>
          <p className="text-2xl font-semibold mt-3">
            {loading ? "—" : stats.libraryFiles}
          </p>
          <p className={`text-xs mt-1 ${muted}`}>Documentos internos</p>
        </button>
      </div>

      {/* Dos columnas principales: Anuncios + Próximas reservas | Tareas + Turnos */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 space-y-6">
          {/* Anuncios internos */}
          <section className={`rounded-2xl border p-5 sm:p-6 ${surface}`}>
            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#A45D41]" />
                <p className="text-sm font-semibold">Anuncios internos</p>
              </div>
              <div className="flex items-center gap-3">
                {user.canManageOperations && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate("announcements", { openComposer: true })
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-[11px] font-semibold cursor-pointer"
                  >
                    + Nuevo anuncio
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate("announcements")}
                  className="text-xs font-medium text-[#8D996E] hover:underline cursor-pointer"
                >
                  Ver todos
                </button>
              </div>
            </div>
            {dashboard?.announcements && dashboard.announcements.length > 0 ? (
              <div className="space-y-3">
                {dashboard.announcements.map((ann) => (
                  <div
                    key={ann.id}
                    role="link"
                    tabIndex={0}
                    onClick={() => { pedirAnuncio(ann.id); onNavigate("announcements"); }}
                    onKeyDown={(e) => {
                      if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        pedirAnuncio(ann.id);
                        onNavigate("announcements");
                      }
                    }}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${subSurface} hover:border-[#8D996E]/40`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold"><Bold text={ann.title} /></p>
                      <div className="flex items-center gap-1 shrink-0">
                        {ann.poll && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#8D996E]/15 text-[#8D996E]">
                            Encuesta
                          </span>
                        )}
                        {ann.deadlineAt && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500">
                            Deadline
                          </span>
                        )}
                        {ann.pinned === 1 && (
                          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[#A45D41]/15 text-[#A45D41]">
                            <Pin className="w-3 h-3" /> Fijado
                          </span>
                        )}
                      </div>
                    </div>
                    <p className={`text-xs mt-1.5 leading-relaxed line-clamp-2 ${muted}`}>
                      <Bold text={ann.body} />
                    </p>
                    {(ann.files || []).filter(esVisual).length > 1 && (
                      <div className="mt-3">
                        <Galeria anuncio={ann.id} archivos={(ann.files || []).filter(esVisual)} compacta imagen={(src, alt, cerrar) => <ZoomableImage src={src} alt={alt} onBackground={cerrar} />} />
                      </div>
                    )}
                    {(ann.files || []).filter(esVisual).length < 2 && ann.media && ann.media.mime.startsWith("image/") && (
                      <AnnouncementImage
                        announcementId={ann.id}
                        media={ann.media}
                        onDraw={async (blob, caption) => {
                          const updated = await sendAnnouncementDrawing(ann.id, blob, caption);
                          if (updated) setCommentsById((prev) => ({ ...prev, [updated.id]: updated.comments || [] }));
                        }}
                      />
                    )}
                    {(ann.files || []).filter(esVisual).length < 2 && ann.media && !ann.media.mime.startsWith("image/") && (
                      <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#8D996E]">
                        <Paperclip className="w-3 h-3" />
                        {ann.media.mime.startsWith("video/") ? "Video" : ann.media.mime.startsWith("audio/") ? "Audio" : "Adjunto"}: {ann.media.name}
                      </p>
                    )}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className={`text-[11px] ${muted}`}>
                        {ann.author_name} · {formatDateTimeBogota(ann.created_at)}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <ApazionaButton isLight={isLight} announcementId={ann.id} value={ann.apaziona} myName={user.name} compact />
                        <CommentsToggle
                          compact
                          count={(commentsById[ann.id] ?? ann.comments ?? []).length}
                          open={openThread === ann.id}
                          onToggle={() => setOpenThread(openThread === ann.id ? null : ann.id)}
                        />
                      </div>
                    </div>
                    {openThread === ann.id && (
                      <AnnouncementComments
                        announcementId={ann.id}
                        comments={commentsById[ann.id] ?? ann.comments ?? []}
                        myName={user.name}
                        myAvatarUrl={user.avatarUrl}
                        team={team}
                        isLight={isLight}
                        autoFocus
                        onUpdated={(updated) => setCommentsById((prev) => ({ ...prev, [updated.id]: updated.comments || [] }))}
                      />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className={`text-xs py-4 ${muted}`}>
                No hay anuncios publicados todavía.
              </p>
            )}
          </section>

          {/* Próximas reservas */}
          <section className={`rounded-2xl border p-5 sm:p-6 ${surface}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#8D996E]" />
                <p className="text-sm font-semibold">Próximas reservas</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("reservations")}
                className="text-xs font-medium text-[#8D996E] hover:underline cursor-pointer"
              >
                Abrir calendario
              </button>
            </div>
            {dashboard?.upcomingReservations &&
            dashboard.upcomingReservations.length > 0 ? (
              <div className="divide-y divide-[#8D996E]/12">
                {dashboard.upcomingReservations.map((r) => (
                  <div
                    key={r.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {r.space_name} — {r.guest_name}
                      </p>
                      <p className={`text-xs mt-0.5 ${muted}`}>
                        {formatShortDate(r.check_in)}
                        {r.check_out ? ` al ${formatShortDate(r.check_out)}` : ""}
                        {r.time_slot ? ` · ${r.time_slot}` : ""} ·{" "}
                        {r.guests_count} personas
                      </p>
                    </div>
                    <span
                      className={`self-start sm:self-center text-[11px] font-medium px-2.5 py-1 rounded-full shrink-0 ${
                        r.status === "check_in"
                          ? "bg-[#A45D41]/15 text-[#A45D41]"
                          : r.status === "confirmada"
                          ? "bg-[#8D996E]/18 text-[#8D996E]"
                          : "bg-amber-500/15 text-amber-500"
                      }`}
                    >
                      {RESERVATION_STATUS_LABELS[r.status] || r.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={`text-xs py-4 ${muted}`}>
                No hay reservas próximas registradas. Registra la primera desde
                el módulo de Reservas.
              </p>
            )}
          </section>
        </div>

        {/* Columna derecha: Tareas abiertas + Accesos rápidos */}
        <div className="xl:col-span-5 space-y-6">
          <section className={`rounded-2xl border p-5 sm:p-6 ${surface}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-[#A45D41]" />
                <p className="text-sm font-semibold">Tareas pendientes</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("operations")}
                className="text-xs font-medium text-[#8D996E] hover:underline cursor-pointer"
              >
                Gestionar
              </button>
            </div>
            {dashboard?.pendingTasks && dashboard.pendingTasks.length > 0 ? (
              <div className="space-y-2.5">
                {dashboard.pendingTasks.map((t) => (
                  <div
                    key={t.id}
                    className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${subSurface}`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate"><Bold text={t.title} /></p>
                      <p className={`text-[11px] mt-0.5 ${muted}`}>
                        {AREA_LABELS[t.area] || t.area}
                        {t.due_date ? ` · Para ${formatShortDate(t.due_date)}` : ""}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                        t.priority === "urgente"
                          ? "bg-red-600 text-white"
                          : t.priority === "alta"
                          ? "bg-red-500/15 text-red-400"
                          : t.priority === "media"
                          ? "bg-amber-500/15 text-amber-400"
                          : "bg-[#8D996E]/15 text-[#8D996E]"
                      }`}
                    >
                      {t.priority === "urgente"
                        ? "Urgente"
                        : t.priority === "alta"
                        ? "Alta"
                        : t.priority === "media"
                        ? "Media"
                        : "Baja"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={`text-xs py-4 ${muted}`}>
                Todo al día. No hay tareas pendientes en este momento.
              </p>
            )}
          </section>

          <section className={`rounded-2xl border p-5 sm:p-6 ${surface}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#8D996E]" />
                <p className="text-sm font-semibold">Tus plataformas</p>
              </div>
              <button
                type="button"
                onClick={() => { abrirEnPlataformas(); onNavigate("platforms"); }}
                className="text-xs font-medium text-[#8D996E] hover:underline cursor-pointer"
              >
                Ver todas
              </button>
            </div>
            <div className="space-y-2">
              {channels.map((ch) => {
                const isActive = ch.status === "active";
                return (
                  <div
                    key={ch.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${subSurface}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isLight
                            ? "bg-[#8D996E]/15 text-[#5B6D49]"
                            : "bg-[#8D996E]/15 text-[#A6B285]"
                        }`}
                      >
                        <PlatformIcon slug={ch.slug} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {ch.name}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive ? "bg-emerald-400" : "bg-red-500"
                            }`}
                          />
                          <span
                            className={`text-[11px] ${
                              isActive ? "text-emerald-500" : "text-red-400"
                            }`}
                          >
                            {isActive ? "Asignado" : "Sin Asignar"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenChannel(ch)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                        isActive
                          ? "bg-[#8D996E] text-[#151D14] hover:bg-[#A6B285]"
                          : "bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25"
                      }`}
                    >
                      Abrir
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
