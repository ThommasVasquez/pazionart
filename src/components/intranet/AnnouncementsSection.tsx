"use client";

import Bold from "./Bold";
import ImageViewer, { type SendDrawing } from "./ImageViewer";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  AtSign,
  BarChart3,
  CalendarClock,
  Check,
  CheckCheck,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  Megaphone,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  downloadAnnouncementMedia,
  fetchAnnouncementMediaBlobUrl,
  sendAnnouncementDrawing,
  formatBytes,
  formatDateTimeBogota,
  intranetFetch,
  type AnnouncementItem,
  type AnnouncementLink,
  type AnnouncementMedia,
  type PazionartUser,
  type TeamMember,
} from "@/lib/intranet";
import { ApazionaButton } from "./ApazionaButton";
import { MentionHoverCard, resolveMention } from "./MentionHoverCard";
import { AnnouncementComments, CommentsToggle } from "./AnnouncementComments";

interface AnnouncementsSectionProps {
  user: PazionartUser;
  team: TeamMember[];
  isLight: boolean;
  initialOpenComposer?: boolean;
}

type FilterMode =
  | "all"
  | "mentions"
  | "deadlines"
  | "polls"
  | "pinned"
  | "scheduled";

function isoToBogotaLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(d)
    .replace(" ", "T");
  return parts.slice(0, 16);
}

function getDeadlineBadge(deadlineIso: string): {
  label: string;
  tone: "danger" | "warn" | "ok";
} {
  const diffMs = Date.parse(deadlineIso) - Date.now();
  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDays = Math.ceil(diffHours / 24);
  if (diffMs < 0) {
    return {
      label: `Vencido · ${formatDateTimeBogota(deadlineIso)}`,
      tone: "danger",
    };
  }
  if (diffHours <= 24) {
    return {
      label: `Vence pronto · ${formatDateTimeBogota(deadlineIso)}`,
      tone: "warn",
    };
  }
  return {
    label: `Deadline en ${diffDays} día${diffDays === 1 ? "" : "s"} · ${formatDateTimeBogota(deadlineIso)}`,
    tone: "ok",
  };
}

function renderBodyWithLinks(
  text: string,
  team: TeamMember[] = [],
  isLight = false,
  mentioned: string[] = []
) {
  const parts = text.split(/(https?:\/\/[^\s]+|@[A-Za-zÁÉÍÓÚáéíóúÑñ0-9_]+)/g);
  return parts.map((part, idx) => {
    if (/^https?:\/\/[^\s]+$/.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#8D996E] underline underline-offset-2 hover:text-[#A6B285] break-all"
        >
          {part}
        </a>
      );
    }
    if (/^@[A-Za-zÁÉÍÓÚáéíóúÑñ0-9_]+$/.test(part)) {
      const chip = (
        <span className="font-semibold text-[#A45D41] bg-[#A45D41]/12 px-1 py-0.5 rounded">{part}</span>
      );
      // Prioriza a las personas mencionadas en el anuncio si hay nombres repetidos.
      const preferred = team.filter((m) => mentioned.includes(m.id));
      const member = resolveMention(part, preferred) ?? resolveMention(part, team);
      return member ? (
        <MentionHoverCard key={idx} member={member} teamCount={team.length} isLight={isLight}>
          {chip}
        </MentionHoverCard>
      ) : (
        <span key={idx}>{chip}</span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function AnnouncementMediaViewer({
  announcementId,
  media,
  isLight,
  onDraw,
}: {
  announcementId: string;
  media: AnnouncementMedia;
  isLight: boolean;
  onDraw: SendDrawing;
}) {
  const [open, setOpen] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const isImage = media.mime.startsWith("image/");
  const isVideo = media.mime.startsWith("video/");
  const isAudio = media.mime.startsWith("audio/");
  const isPdf = media.mime === "application/pdf";

  useEffect(() => {
    if (!isImage && !isVideo && !isAudio) {
      return;
    }
    let active = true;
    let createdUrl: string | null = null;
    (async () => {
      try {
        const url = await fetchAnnouncementMediaBlobUrl(announcementId);
        createdUrl = url;
        if (active) {
          setBlobUrl(url);
          setLoading(false);
        } else {
          URL.revokeObjectURL(url);
        }
      } catch {
        if (active) {
          setFailed(true);
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [announcementId, isImage, isVideo, isAudio]);

  const cardCls = isLight
    ? "bg-[#F7F5EE] border-[#1A2219]/10"
    : "bg-[#151D14]/80 border-[#8D996E]/15";

  if (isImage) {
    return (
      <div className={`rounded-xl border overflow-hidden ${cardCls}`}>
        {loading ? (
          <div className="h-44 flex items-center justify-center gap-2 text-xs opacity-70">
            <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
            Cargando imagen...
          </div>
        ) : failed || !blobUrl ? (
          <div className="p-4 text-xs opacity-70 flex items-center justify-between">
            <span>{media.name}</span>
            <button
              type="button"
              onClick={() => void downloadAnnouncementMedia(announcementId, media.name)}
              className="text-[#8D996E] font-semibold underline cursor-pointer"
            >
              Descargar
            </button>
          </div>
        ) : (
          <div className="relative">
            <button type="button" onClick={() => setOpen(true)} className="block w-full cursor-zoom-in" aria-label="Ver foto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={blobUrl} alt={media.name} className="w-full max-h-[420px] object-contain bg-black/20" />
            </button>
            {open && (
              <ImageViewer
                src={blobUrl}
                title={media.name}
                onClose={() => setOpen(false)}
                onDraw={onDraw}
                onDownload={() => void downloadAnnouncementMedia(announcementId, media.name)}
              />
            )}
            <button
              type="button"
              onClick={() => void downloadAnnouncementMedia(announcementId, media.name)}
              title="Descargar imagen"
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/65 text-white text-[11px] font-medium hover:bg-black/80 cursor-pointer backdrop-blur-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar
            </button>
          </div>
        )}
      </div>
    );
  }

  if (isVideo) {
    return (
      <div className={`rounded-xl border overflow-hidden ${cardCls}`}>
        {loading ? (
          <div className="h-44 flex items-center justify-center gap-2 text-xs opacity-70">
            <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
            Cargando video...
          </div>
        ) : blobUrl ? (
          <video
            src={blobUrl}
            controls
            playsInline
            className="w-full max-h-[420px] bg-black"
          />
        ) : (
          <div className="p-4 text-xs opacity-70">{media.name}</div>
        )}
      </div>
    );
  }

  if (isAudio) {
    return (
      <div className={`rounded-xl border p-3.5 space-y-2 ${cardCls}`}>
        <div className="flex items-center gap-2 text-xs font-medium">
          <Volume2 className="w-4 h-4 text-[#8D996E]" />
          <span className="truncate">{media.name}</span>
          {media.size > 0 && (
            <span className="opacity-60 text-[11px]">
              ({formatBytes(media.size)})
            </span>
          )}
        </div>
        {blobUrl && <audio src={blobUrl} controls className="w-full h-9" />}
      </div>
    );
  }

  // PDF u otro documento
  return (
    <div
      className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${cardCls}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-9 h-9 rounded-lg bg-[#8D996E]/15 text-[#8D996E] flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold truncate">{media.name}</p>
          <p className="text-[11px] opacity-65">
            {isPdf ? "Documento PDF" : "Archivo adjunto"}
            {media.size > 0 ? ` · ${formatBytes(media.size)}` : ""}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {isPdf && (
          <button
            type="button"
            onClick={async () => {
              const url = await fetchAnnouncementMediaBlobUrl(announcementId);
              window.open(url, "_blank", "noopener,noreferrer");
              setTimeout(() => URL.revokeObjectURL(url), 60_000);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
          >
            Ver PDF
          </button>
        )}
        <button
          type="button"
          onClick={() => void downloadAnnouncementMedia(announcementId, media.name)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#8D996E]/30 text-xs font-medium cursor-pointer hover:bg-[#8D996E]/10"
        >
          <Download className="w-3.5 h-3.5" />
          Descargar
        </button>
      </div>
    </div>
  );
}

const DRAFT_KEY = "pz_ann_draft";

type AnnDraft = {
  title: string;
  body: string;
  priority: "normal" | "importante";
  pinned: boolean;
  links: AnnouncementLink[];
  mentions: string[];
  pollQuestion: string;
  pollMulti: boolean;
  pollOptions: string[];
  deadlineLocal: string;
  publishLocal: string;
  expiresLocal: string;
  savedAt: number;
};

function readAnnDraft(): AnnDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as AnnDraft;
    return d && (String(d.title || "").trim() || String(d.body || "").trim()) ? d : null;
  } catch {
    return null;
  }
}

function normText(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export default function AnnouncementsSection({
  user,
  team,
  isLight,
  initialOpenComposer = false,
}: AnnouncementsSectionProps) {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  // Hilos de comentarios: abiertos por defecto si ya tienen comentarios; esto guarda los que se invirtieron.
  const [flippedThreads, setFlippedThreads] = useState<Set<string>>(() => new Set());
  const replaceAnnouncement = (updated: AnnouncementItem) =>
    setAnnouncements((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterMode>("all");

  // Composer state (Sandra & Sergio, o autor al editar)
  const [showComposer, setShowComposer] = useState(initialOpenComposer);
  // «Anuncio» desde la tarjeta de @todos con esta sección ya abierta.
  useEffect(() => {
    const onCompose = () => setShowComposer(true);
    window.addEventListener("pz-ann-compose", onCompose);
    return () => window.removeEventListener("pz-ann-compose", onCompose);
  }, []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<"normal" | "importante">("normal");
  const [pinned, setPinned] = useState(false);

  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingCaretRef = useRef<number | null>(null);

  // Autocompletar @menciones dentro del texto
  const [mentionStart, setMentionStart] = useState(-1);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);

  // Borrador recuperable (solo anuncios nuevos)
  const [draftAvailable, setDraftAvailable] = useState<AnnDraft | null>(() => readAnnDraft());

  // Power features toggles
  const [showMediaPanel, setShowMediaPanel] = useState(false);
  const [existingMedia, setExistingMedia] = useState<AnnouncementMedia | null>(null);
  const [removeExistingMedia, setRemoveExistingMedia] = useState(false);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);

  const [showLinksPanel, setShowLinksPanel] = useState(false);
  const [links, setLinks] = useState<AnnouncementLink[]>([]);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  const [showPollPanel, setShowPollPanel] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollMulti, setPollMulti] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);

  const [showSchedulePanel, setShowSchedulePanel] = useState(false);
  const [deadlineLocal, setDeadlineLocal] = useState("");
  const [publishLocal, setPublishLocal] = useState("");
  const [expiresLocal, setExpiresLocal] = useState("");

  const [mentions, setMentions] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [busyCardId, setBusyCardId] = useState<string | null>(null);
  const [expandedReadersId, setExpandedReadersId] = useState<string | null>(null);

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const subSurface = isLight
    ? "bg-[#F7F5EE] border-[#1A2219]/10"
    : "bg-[#151D14]/80 border-[#8D996E]/15";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219] placeholder:text-[#5A6258]/60"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED] placeholder:text-[#B8B3A8]/50";

  // Reposiciona el cursor tras insertar una mención (que no salte al final).
  useEffect(() => {
    const pos = pendingCaretRef.current;
    if (pos == null) return;
    pendingCaretRef.current = null;
    const el = bodyRef.current;
    if (el) {
      el.focus();
      const clamped = Math.min(pos, body.length);
      try {
        el.setSelectionRange(clamped, clamped);
      } catch {}
    }
  }, [body]);

  // Autoguarda el borrador mientras se escribe un anuncio nuevo.
  useEffect(() => {
    if (editingId || !showComposer) return;
    if (!title.trim() && !body.trim()) return;
    const t = setTimeout(() => {
      try {
        const draft: AnnDraft = {
          title,
          body,
          priority,
          pinned,
          links,
          mentions,
          pollQuestion,
          pollMulti,
          pollOptions,
          deadlineLocal,
          publishLocal,
          expiresLocal,
          savedAt: Date.now(),
        };
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      } catch {}
    }, 600);
    return () => clearTimeout(t);
  }, [editingId, showComposer, title, body, priority, pinned, links, mentions, pollQuestion, pollMulti, pollOptions, deadlineLocal, publishLocal, expiresLocal]);

  const loadAnnouncements = async () => {
    try {
      const res = await intranetFetch<{
        ok: boolean;
        announcements: AnnouncementItem[];
      }>("/api/announcements");
      setAnnouncements(res.announcements || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando anuncios.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await intranetFetch<{
          ok: boolean;
          announcements: AnnouncementItem[];
        }>("/api/announcements");
        if (active) setAnnouncements(res.announcements || []);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Error cargando anuncios."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSelectMediaFile = (file: File | null) => {
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaFile(file);
    if (file && file.type.startsWith("image/")) {
      setMediaPreviewUrl(URL.createObjectURL(file));
    } else {
      setMediaPreviewUrl(null);
    }
  };

  const mentionCandidates =
    mentionQuery === null
      ? ([] as { id: string; name: string }[])
      : [{ id: "all", name: "Todos" }, ...team.map((m) => ({ id: m.id, name: m.name }))]
          .filter((m) => {
            const q = normText(mentionQuery);
            return !q || normText(m.name).includes(q) || (m.id === "all" && "todos".includes(q));
          })
          .slice(0, 6);

  const clearMentionMenu = () => {
    setMentionQuery(null);
    setMentionStart(-1);
    setMentionIndex(0);
  };

  const MENTION_CHAR = /[A-Za-zÁÉÍÓÚáéíóúÑñ0-9_]/;

  const updateMentionFromCaret = (el: HTMLTextAreaElement) => {
    const caret = el.selectionStart ?? 0;
    const value = el.value;
    let i = caret - 1;
    while (i >= 0 && MENTION_CHAR.test(value.charAt(i))) i--;
    if (i >= 0 && value.charAt(i) === "@" && (i === 0 || /\s/.test(value.charAt(i - 1)))) {
      setMentionStart(i);
      setMentionQuery(value.slice(i + 1, caret));
      setMentionIndex(0);
    } else {
      clearMentionMenu();
    }
  };

  const applyMention = (memberId: string, displayName: string, from: number, to: number) => {
    const tag = `@${displayName.split(" ")[0]}`;
    const needSpace = from > 0 && !/\s/.test(body.charAt(from - 1));
    const insert = (needSpace ? " " : "") + tag + " ";
    setBody(body.slice(0, from) + insert + body.slice(to));
    setMentions((prev) => (prev.includes(memberId) ? prev : [...prev, memberId]));
    pendingCaretRef.current = from + insert.length;
    clearMentionMenu();
  };

  const chooseMentionFromMenu = (member: { id: string; name: string }) => {
    const el = bodyRef.current;
    const caret = el ? el.selectionStart ?? body.length : body.length;
    const from = mentionStart >= 0 ? mentionStart : caret;
    applyMention(member.id, member.id === "all" ? "Todos" : member.name, from, caret);
  };

  const handleBodyKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionQuery === null || mentionCandidates.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setMentionIndex((i) => (i + 1) % mentionCandidates.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setMentionIndex((i) => (i - 1 + mentionCandidates.length) % mentionCandidates.length);
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      chooseMentionFromMenu(mentionCandidates[Math.min(mentionIndex, mentionCandidates.length - 1)]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      clearMentionMenu();
    }
  };

  const handleBodyPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const dt = e.clipboardData;
    if (!dt) return;
    const items = Array.from(dt.items || []);
    for (const it of items) {
      if (it.kind === "file") {
        const f = it.getAsFile();
        if (f && (/^(image|video|audio)\//.test(f.type) || f.type === "application/pdf")) {
          e.preventDefault();
          handleSelectMediaFile(f);
          setShowMediaPanel(true);
          return;
        }
      }
    }
  };

  const handleToggleMention = (id: string, displayName: string) => {
    if (mentions.includes(id)) {
      setMentions((prev) => prev.filter((x) => x !== id));
      return;
    }
    const tag = `@${displayName.split(" ")[0]}`;
    if (body.includes(tag)) {
      setMentions((prev) => [...prev, id]);
      return;
    }
    const el = bodyRef.current;
    const caret = el ? el.selectionStart ?? body.length : body.length;
    applyMention(id, displayName, caret, caret);
  };

  const handleAddLink = () => {
    const cleanUrl = linkUrl.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      setError("El enlace debe comenzar por https:// o http://");
      return;
    }
    setError(null);
    setLinks((prev) => [
      ...prev,
      { label: linkLabel.trim() || cleanUrl.replace(/^https?:\/\//, ""), url: cleanUrl },
    ]);
    setLinkLabel("");
    setLinkUrl("");
  };

  const resetComposer = () => {
    setEditingId(null);
    setTitle("");
    setBody("");
    setPriority("normal");
    setPinned(false);
    setExistingMedia(null);
    setRemoveExistingMedia(false);
    handleSelectMediaFile(null);
    setShowMediaPanel(false);
    setLinks([]);
    setLinkLabel("");
    setLinkUrl("");
    setShowLinksPanel(false);
    setPollQuestion("");
    setPollMulti(false);
    setPollOptions(["", ""]);
    setShowPollPanel(false);
    setDeadlineLocal("");
    setPublishLocal("");
    setExpiresLocal("");
    setShowSchedulePanel(false);
    setMentions([]);
    setShowComposer(false);
  };

  const restoreDraft = () => {
    const d = draftAvailable;
    if (!d) return;
    setEditingId(null);
    setTitle(d.title || "");
    setBody(d.body || "");
    setPriority(d.priority === "importante" ? "importante" : "normal");
    setPinned(Boolean(d.pinned));
    setLinks(Array.isArray(d.links) ? d.links : []);
    setShowLinksPanel(Boolean(d.links && d.links.length));
    setMentions(Array.isArray(d.mentions) ? d.mentions : []);
    setPollQuestion(d.pollQuestion || "");
    setPollMulti(Boolean(d.pollMulti));
    setPollOptions(Array.isArray(d.pollOptions) && d.pollOptions.length ? d.pollOptions : ["", ""]);
    setShowPollPanel(Boolean(d.pollQuestion));
    setDeadlineLocal(d.deadlineLocal || "");
    setPublishLocal(d.publishLocal || "");
    setExpiresLocal(d.expiresLocal || "");
    setShowSchedulePanel(Boolean(d.deadlineLocal || d.publishLocal || d.expiresLocal));
    setShowComposer(true);
    setDraftAvailable(null);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const discardDraft = () => {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {}
    setDraftAvailable(null);
  };

  const handleStartEdit = (ann: AnnouncementItem) => {
    setError(null);
    setEditingId(ann.id);
    setTitle(ann.title);
    setBody(ann.body);
    setPriority(ann.priority === "importante" ? "importante" : "normal");
    setPinned(ann.pinned === 1);

    handleSelectMediaFile(null);
    setExistingMedia(ann.media || null);
    setRemoveExistingMedia(false);
    setShowMediaPanel(Boolean(ann.media));

    const existingLinks = ann.links || [];
    setLinks(existingLinks);
    setLinkLabel("");
    setLinkUrl("");
    setShowLinksPanel(existingLinks.length > 0);

    setMentions((ann.mentions || []).map((m) => m.id));

    if (ann.poll) {
      setPollQuestion(ann.poll.question);
      setPollMulti(ann.poll.allowMultiple);
      setPollOptions(ann.poll.options.map((o) => o.text));
      setShowPollPanel(true);
    } else {
      setPollQuestion("");
      setPollMulti(false);
      setPollOptions(["", ""]);
      setShowPollPanel(false);
    }

    const dLocal = isoToBogotaLocalInput(ann.deadlineAt);
    const pLocal = isoToBogotaLocalInput(ann.publishAt);
    const eLocal = isoToBogotaLocalInput(ann.expiresAt);
    setDeadlineLocal(dLocal);
    setPublishLocal(pLocal);
    setExpiresLocal(eLocal);
    setShowSchedulePanel(Boolean(dLocal || pLocal || eLocal));

    setShowComposer(true);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const toBogotaIso = (localDateTime: string): string => {
    if (!localDateTime) return "";
    // Interpreta el input datetime-local en hora Colombia (UTC-5)
    return `${localDateTime}:00-05:00`;
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validPollOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (pollQuestion.trim() && validPollOpts.length < 2) {
      setError("Agrega al menos 2 opciones para la encuesta.");
      return;
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("title", title.trim());
      form.append("body", body.trim());
      form.append("priority", priority);
      form.append("pinned", pinned ? "true" : "false");
      form.append("links", JSON.stringify(links));
      form.append("mentions", JSON.stringify(mentions));
      if (deadlineLocal) form.append("deadlineAt", toBogotaIso(deadlineLocal));
      if (publishLocal) form.append("publishAt", toBogotaIso(publishLocal));
      if (expiresLocal) form.append("expiresAt", toBogotaIso(expiresLocal));
      if (pollQuestion.trim()) {
        form.append("pollQuestion", pollQuestion.trim());
        form.append("pollMulti", pollMulti ? "true" : "false");
        form.append("pollOptions", JSON.stringify(validPollOpts));
      }
      if (mediaFile) {
        form.append("media", mediaFile);
      } else if (editingId && removeExistingMedia) {
        form.append("removeMedia", "true");
      }

      if (editingId) {
        await intranetFetch(
          `/api/announcements/${encodeURIComponent(editingId)}`,
          {
            method: "PATCH",
            body: form,
          }
        );
      } else {
        await intranetFetch("/api/announcements", {
          method: "POST",
          body: form,
        });
      }

      resetComposer();
      if (!editingId) {
        try {
          window.localStorage.removeItem(DRAFT_KEY);
        } catch {}
        setDraftAvailable(null);
      }
      await loadAnnouncements();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo publicar el anuncio."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (annId: string, optionId: string) => {
    setBusyCardId(annId);
    setError(null);
    try {
      const res = await intranetFetch<{
        ok: boolean;
        announcement: AnnouncementItem | null;
      }>(`/api/announcements/${encodeURIComponent(annId)}/vote`, {
        method: "POST",
        body: JSON.stringify({ optionId }),
      });
      if (res.announcement) {
        setAnnouncements((prev) =>
          prev.map((a) => (a.id === annId ? res.announcement! : a))
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo votar.");
    } finally {
      setBusyCardId(null);
    }
  };

  const handleAcknowledge = async (annId: string) => {
    setBusyCardId(annId);
    try {
      const res = await intranetFetch<{
        ok: boolean;
        announcement: AnnouncementItem | null;
      }>(`/api/announcements/${encodeURIComponent(annId)}/read`, {
        method: "POST",
      });
      if (res.announcement) {
        setAnnouncements((prev) =>
          prev.map((a) => (a.id === annId ? res.announcement! : a))
        );
      }
    } catch {}
    finally {
      setBusyCardId(null);
    }
  };

  const handleTogglePin = async (ann: AnnouncementItem) => {
    setBusyCardId(ann.id);
    try {
      await intranetFetch(`/api/announcements/${encodeURIComponent(ann.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ pinned: ann.pinned !== 1 }),
      });
      await loadAnnouncements();
    } catch {}
    finally {
      setBusyCardId(null);
    }
  };

  const handleDelete = async (annId: string) => {
    setBusyCardId(annId);
    try {
      await intranetFetch(`/api/announcements/${encodeURIComponent(annId)}`, {
        method: "DELETE",
      });
      setAnnouncements((prev) => prev.filter((a) => a.id !== annId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
    } finally {
      setBusyCardId(null);
    }
  };

  const filtered = announcements.filter((a) => {
    if (filter === "mentions") return Boolean(a.mentionsMe);
    if (filter === "deadlines") return Boolean(a.deadlineAt);
    if (filter === "polls") return Boolean(a.poll);
    if (filter === "pinned") return a.pinned === 1;
    if (filter === "scheduled") return Boolean(a.isScheduled);
    return true;
  });

  const mentionsCount = announcements.filter((a) => a.mentionsMe).length;
  const scheduledCount = announcements.filter((a) => a.isScheduled).length;

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Anuncios internos</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Comunicados del equipo con multimedia, enlaces, encuestas, menciones y fechas límite.
          </p>
        </div>

        {user.canManageOperations && (
          <button
            type="button"
            onClick={() => {
              if (showComposer) resetComposer();
              else setShowComposer(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer self-start sm:self-auto shadow-sm"
          >
            {showComposer ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showComposer ? "Cerrar editor" : "Publicar anuncio"}
          </button>
        )}
      </div>

      {draftAvailable && !editingId && !showComposer && (
        <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${subSurface}`}>
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#A45D41] shrink-0" />
            <span>
              Tienes un borrador sin publicar{draftAvailable.title ? ` «${draftAvailable.title}»` : ""}. ¿Lo recuperamos?
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={restoreDraft}
              className="px-3 py-1.5 rounded-lg bg-[#A45D41] text-[#F5F2ED] font-semibold cursor-pointer"
            >
              Recuperar
            </button>
            <button
              type="button"
              onClick={discardDraft}
              className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${muted}`}
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
          {error}
        </div>
      )}

      {/* Compositor enriquecido (crear o editar) */}
      {showComposer && (user.canManageOperations || editingId) && (
        <form
          onSubmit={handlePublish}
          className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${surface}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {editingId ? (
                <Pencil className="w-4 h-4 text-[#A45D41]" />
              ) : (
                <Megaphone className="w-4 h-4 text-[#A45D41]" />
              )}
              <p className="text-sm font-semibold">
                {editingId
                  ? "Editando anuncio"
                  : "Nuevo anuncio para el equipo"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as "normal" | "importante")
                }
                className={`px-2.5 py-1.5 rounded-lg border text-xs ${inputCls}`}
              >
                <option value="normal">Normal</option>
                <option value="importante">Importante</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="accent-[#A45D41]"
                />
                <span>Fijar arriba</span>
              </label>
            </div>
          </div>

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título del anuncio (ej. Menú especial fin de semana o Reunión de operación)"
            className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium focus:outline-none focus:border-[#8D996E] ${inputCls}`}
          />

          <div className="relative">
            <textarea
              ref={bodyRef}
              rows={4}
              required
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                updateMentionFromCaret(e.target);
              }}
              onPaste={handleBodyPaste}
              onKeyDown={handleBodyKeyDown}
              onKeyUp={(e) => updateMentionFromCaret(e.currentTarget)}
              onClick={(e) => updateMentionFromCaret(e.currentTarget)}
              onSelect={(e) => updateMentionFromCaret(e.currentTarget)}
              onBlur={() => window.setTimeout(clearMentionMenu, 120)}
              placeholder="Escribe el comunicado aquí... Escribe @ para mencionar, pega enlaces (https://...) o pega una imagen/video."
              className={`w-full px-4 py-3 rounded-xl border text-xs leading-relaxed focus:outline-none focus:border-[#8D996E] ${inputCls}`}
            />
            {mentionQuery !== null && mentionCandidates.length > 0 && (
              <div className={`absolute z-20 left-2 right-2 mt-1 rounded-xl border shadow-lg overflow-hidden ${surface}`}>
                {mentionCandidates.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      chooseMentionFromMenu(m);
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left cursor-pointer ${
                      idx === mentionIndex ? "bg-[#8D996E]/20" : "hover:bg-[#8D996E]/10"
                    }`}
                  >
                    <AtSign className="w-3.5 h-3.5 text-[#A45D41] shrink-0" />
                    <span className="font-medium truncate">
                      {m.id === "all" ? "Todos (todo el equipo)" : m.name}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selector rápido de @menciones */}
          <div className="space-y-2">
            <div className={`flex items-center gap-1.5 text-[11px] font-medium ${muted}`}>
              <AtSign className="w-3.5 h-3.5 text-[#A45D41]" />
              <span>Mencionar equipo:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleToggleMention("all", "Todos")}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  mentions.includes("all")
                    ? "bg-[#A45D41] text-[#F5F2ED] border-[#A45D41]"
                    : `${subSurface} ${muted} hover:text-current`
                }`}
              >
                @Todos
              </button>
              {team.map((m) => {
                const active = mentions.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleToggleMention(m.id, m.name)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]"
                        : `${subSurface} ${muted} hover:text-current`
                    }`}
                  >
                    @{m.name.split(" ")[0]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Barra de herramientas adjuntas */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#8D996E]/15">
            <button
              type="button"
              onClick={() => setShowMediaPanel(!showMediaPanel)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                showMediaPanel || mediaFile || (existingMedia && !removeExistingMedia)
                  ? "bg-[#8D996E]/18 border-[#8D996E]/40 text-[#8D996E]"
                  : `${subSurface} ${muted}`
              }`}
            >
              <Paperclip className="w-3.5 h-3.5" />
              Multimedia {mediaFile || (existingMedia && !removeExistingMedia) ? "(1)" : ""}
            </button>

            <button
              type="button"
              onClick={() => setShowLinksPanel(!showLinksPanel)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                showLinksPanel || links.length > 0
                  ? "bg-[#8D996E]/18 border-[#8D996E]/40 text-[#8D996E]"
                  : `${subSurface} ${muted}`
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              Enlaces {links.length > 0 ? `(${links.length})` : ""}
            </button>

            <button
              type="button"
              onClick={() => setShowPollPanel(!showPollPanel)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                showPollPanel || pollQuestion.trim()
                  ? "bg-[#8D996E]/18 border-[#8D996E]/40 text-[#8D996E]"
                  : `${subSurface} ${muted}`
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Encuesta
            </button>

            <button
              type="button"
              onClick={() => setShowSchedulePanel(!showSchedulePanel)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                showSchedulePanel || deadlineLocal || publishLocal || expiresLocal
                  ? "bg-[#A45D41]/18 border-[#A45D41]/40 text-[#A45D41]"
                  : `${subSurface} ${muted}`
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              Deadline y programación
            </button>
          </div>

          {/* Panel: Multimedia */}
          {showMediaPanel && (
            <div className={`rounded-xl border p-4 space-y-3 ${subSurface}`}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#8D996E]" />
                  Adjuntar foto, video corto, audio o PDF (hasta 25 MB)
                </p>
                {mediaFile ? (
                  <button
                    type="button"
                    onClick={() => handleSelectMediaFile(null)}
                    className="text-xs text-red-400 hover:underline cursor-pointer"
                  >
                    Quitar nuevo archivo
                  </button>
                ) : existingMedia && !removeExistingMedia ? (
                  <button
                    type="button"
                    onClick={() => setRemoveExistingMedia(true)}
                    className="text-xs text-red-400 hover:underline cursor-pointer"
                  >
                    Quitar archivo actual
                  </button>
                ) : null}
              </div>

              {existingMedia && !removeExistingMedia && !mediaFile && (
                <div className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${surface}`}>
                  <span className="truncate">
                    Archivo actual: <strong>{existingMedia.name}</strong>{" "}
                    {existingMedia.size > 0 && (
                      <span className={muted}>({formatBytes(existingMedia.size)})</span>
                    )}
                  </span>
                  <span className={`text-[11px] shrink-0 ${muted}`}>
                    Sube otro abajo para reemplazarlo
                  </span>
                </div>
              )}

              {mediaFile ? (
                <div className="space-y-2">
                  {mediaPreviewUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={mediaPreviewUrl}
                      alt="Vista previa"
                      className="max-h-48 rounded-lg object-contain border border-[#8D996E]/20"
                    />
                  )}
                  <p className="text-xs flex items-center gap-2">
                    {mediaFile.type.startsWith("video/") ? (
                      <Film className="w-4 h-4 text-[#8D996E]" />
                    ) : (
                      <FileText className="w-4 h-4 text-[#8D996E]" />
                    )}
                    <span className="font-medium truncate">{mediaFile.name}</span>
                    <span className={muted}>({formatBytes(mediaFile.size)})</span>
                  </p>
                </div>
              ) : (
                <label
                  className={`flex flex-col items-center justify-center gap-1.5 p-5 rounded-xl border-2 border-dashed cursor-pointer hover:border-[#8D996E] ${surface}`}
                >
                  <Paperclip className="w-4 h-4 text-[#8D996E]" />
                  <span className="text-xs">
                    Seleccionar imagen, video, audio o PDF
                  </span>
                  <input
                    type="file"
                    accept="image/*,video/*,audio/*,application/pdf"
                    className="hidden"
                    onChange={(e) =>
                      handleSelectMediaFile(e.target.files?.[0] || null)
                    }
                  />
                </label>
              )}
            </div>
          )}

          {/* Panel: Enlaces */}
          {showLinksPanel && (
            <div className={`rounded-xl border p-4 space-y-3 ${subSurface}`}>
              <p className="text-xs font-semibold">Enlaces destacados</p>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  placeholder="Texto del botón (ej. Ver menú en Canva)"
                  className={`sm:col-span-4 px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                />
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className={`sm:col-span-6 px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                />
                <button
                  type="button"
                  onClick={handleAddLink}
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                >
                  Añadir
                </button>
              </div>
              {links.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {links.map((l, i) => (
                    <span
                      key={i}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${surface}`}
                    >
                      <Link2 className="w-3 h-3 text-[#8D996E]" />
                      <span className="truncate max-w-[200px]">{l.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setLinks((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="text-red-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Panel: Encuesta */}
          {showPollPanel && (
            <div className={`rounded-xl border p-4 space-y-3 ${subSurface}`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs font-semibold">Encuesta interna</p>
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pollMulti}
                    onChange={(e) => setPollMulti(e.target.checked)}
                    className="accent-[#8D996E]"
                  />
                  <span>Permitir varias opciones</span>
                </label>
              </div>
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Pregunta de la encuesta (ej. ¿Qué horario prefieren para la reunión?)"
                className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls}`}
              />
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) =>
                          prev.map((v, i) => (i === idx ? e.target.value : v))
                        )
                      }
                      placeholder={`Opción ${idx + 1}`}
                      className={`flex-1 px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPollOptions((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {pollOptions.length < 6 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => [...prev, ""])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#8D996E] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Añadir opción
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Panel: Deadlines y programación */}
          {showSchedulePanel && (
            <div className={`rounded-xl border p-4 grid grid-cols-1 md:grid-cols-3 gap-3 ${subSurface}`}>
              <div>
                <label className={`block text-[11px] font-medium mb-1 ${muted}`}>
                  Fecha límite / Deadline (opcional)
                </label>
                <input
                  type="datetime-local"
                  value={deadlineLocal}
                  onChange={(e) => setDeadlineLocal(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                />
              </div>
              <div>
                <label className={`block text-[11px] font-medium mb-1 ${muted}`}>
                  Programar publicación (opcional)
                </label>
                <input
                  type="datetime-local"
                  value={publishLocal}
                  onChange={(e) => setPublishLocal(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                />
              </div>
              <div>
                <label className={`block text-[11px] font-medium mb-1 ${muted}`}>
                  Ocultar automáticamente (opcional)
                </label>
                <input
                  type="datetime-local"
                  value={expiresLocal}
                  onChange={(e) => setExpiresLocal(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetComposer}
              className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#8D996E] hover:bg-[#A6B285] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingId
                ? submitting
                  ? "Guardando..."
                  : "Guardar cambios"
                : publishLocal
                ? "Programar anuncio"
                : submitting
                ? "Publicando..."
                : "Publicar ahora"}
            </button>
          </div>
        </form>
      )}

      {/* Filtros del muro */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "all", label: `Todos (${announcements.length})` },
            { id: "mentions", label: `Para mí @ (${mentionsCount})` },
            { id: "deadlines", label: "Con deadline" },
            { id: "polls", label: "Encuestas" },
            { id: "pinned", label: "Fijados" },
            ...(user.canManageOperations && scheduledCount > 0
              ? [{ id: "scheduled", label: `Programados (${scheduledCount})` }]
              : []),
          ] as Array<{ id: FilterMode; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              filter === tab.id
                ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]"
                : `${surface} ${muted}`
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Muro de anuncios */}
      {loading ? (
        <div className="py-14 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Cargando anuncios...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
          <Megaphone className="w-6 h-6 mx-auto mb-2 opacity-60" />
          No hay anuncios en esta vista todavía.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((ann) => {
            const deadlineInfo = ann.deadlineAt
              ? getDeadlineBadge(ann.deadlineAt)
              : null;
            const isBusy = busyCardId === ann.id;
            const readersOpen = expandedReadersId === ann.id;
            const threadOpen = ((ann.comments?.length || 0) > 0) !== flippedThreads.has(ann.id);

            return (
              <article
                key={ann.id}
                className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${surface} ${
                  ann.mentionsMe ? "ring-1 ring-[#A45D41]/40" : ""
                } ${ann.isExpired ? "opacity-65" : ""}`}
              >
                {/* Cabecera autor + badges */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-10 h-10 rounded-full overflow-hidden bg-[#8D996E]/20 text-[#8D996E] flex items-center justify-center font-semibold text-sm shrink-0">
                      {ann.author_avatar_url ? (
                        <Image
                          src={ann.author_avatar_url}
                          alt={ann.author_name}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        ann.author_name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-semibold leading-snug">
                        <Bold text={ann.title} />
                      </p>
                      <p className={`text-xs mt-0.5 ${muted}`}>
                        {ann.author_name} · {formatDateTimeBogota(ann.created_at)}
                        {ann.updated_at && " · Editado"}
                      </p>
                    </div>
                  </div>

                  {(user.canManageOperations || ann.author_id === user.id) && (
                    <div className="flex items-center gap-1 shrink-0">
                      {ann.author_id === user.id && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStartEdit(ann)}
                          title="Editar anuncio"
                          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${muted} hover:text-current hover:bg-[#8D996E]/12`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Editar</span>
                        </button>
                      )}
                      {user.canManageOperations && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTogglePin(ann)}
                            title={ann.pinned === 1 ? "Quitar fijado" : "Fijar arriba"}
                            className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                              ann.pinned === 1
                                ? "text-[#A45D41] bg-[#A45D41]/12"
                                : `${muted} hover:text-current`
                            }`}
                          >
                            {ann.pinned === 1 ? (
                              <PinOff className="w-4 h-4" />
                            ) : (
                              <Pin className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(ann.id)}
                            title="Eliminar anuncio"
                            className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Etiquetas de estado y menciones */}
                {(ann.pinned === 1 ||
                  ann.priority === "importante" ||
                  ann.isScheduled ||
                  ann.isExpired ||
                  deadlineInfo ||
                  (ann.mentions && ann.mentions.length > 0)) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ann.pinned === 1 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#A45D41]/15 text-[#A45D41]">
                        <Pin className="w-3 h-3" /> Fijado
                      </span>
                    )}
                    {ann.priority === "importante" && (
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500">
                        Importante
                      </span>
                    )}
                    {ann.isScheduled && ann.publishAt && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-400">
                        <CalendarClock className="w-3 h-3" />
                        Programado: {formatDateTimeBogota(ann.publishAt)}
                      </span>
                    )}
                    {ann.isExpired && (
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-zinc-500/20 text-zinc-400">
                        Expirado
                      </span>
                    )}
                    {deadlineInfo && (
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          deadlineInfo.tone === "danger"
                            ? "bg-red-500/15 text-red-400"
                            : deadlineInfo.tone === "warn"
                            ? "bg-amber-500/15 text-amber-500"
                            : "bg-[#8D996E]/15 text-[#8D996E]"
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        {deadlineInfo.label}
                      </span>
                    )}
                    {ann.mentions?.map((m) => {
                      const chip = (
                        <span
                          className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            m.id === "all" || m.id === user.id
                              ? "bg-[#A45D41]/18 text-[#A45D41]"
                              : "bg-[#8D996E]/15 text-[#8D996E]"
                          }`}
                        >
                          @{m.name.split(" ")[0]}
                        </span>
                      );
                      const member = m.id === "all" ? "all" : team.find((t) => t.id === m.id);
                      return member ? (
                        <MentionHoverCard key={m.id} member={member} teamCount={team.length} isLight={isLight}>
                          {chip}
                        </MentionHoverCard>
                      ) : (
                        <span key={m.id}>{chip}</span>
                      );
                    })}
                  </div>
                )}

                {/* Cuerpo del anuncio */}
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  <Bold text={ann.body} render={(part) => renderBodyWithLinks(part, team, isLight, (ann.mentions || []).map((m) => m.id))} />
                </p>

                {/* Multimedia incrustado */}
                {ann.media && (
                  <AnnouncementMediaViewer
                    key={`${ann.id}-${ann.updated_at || ann.media.name}`}
                    announcementId={ann.id}
                    media={ann.media}
                    isLight={isLight}
                    onDraw={async (blob, caption) => {
                      const updated = await sendAnnouncementDrawing(ann.id, blob, caption);
                      if (updated) replaceAnnouncement(updated);
                    }}
                  />
                )}

                {/* Enlaces destacados */}
                {ann.links && ann.links.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {ann.links.map((l, idx) => (
                      <a
                        key={idx}
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${subSurface} hover:border-[#8D996E]`}
                      >
                        <Link2 className="w-3.5 h-3.5 text-[#8D996E]" />
                        <span>{l.label}</span>
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </a>
                    ))}
                  </div>
                )}

                {/* Encuesta interactiva */}
                {ann.poll && (
                  <div className={`rounded-xl border p-4 space-y-3 ${subSurface}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-[#8D996E] shrink-0" />
                        <p className="text-xs font-semibold">{ann.poll.question}</p>
                      </div>
                      <span className={`text-[11px] shrink-0 ${muted}`}>
                        {ann.poll.totalVoters}{" "}
                        {ann.poll.totalVoters === 1 ? "voto" : "votos"}
                        {ann.poll.allowMultiple ? " · Múltiple" : ""}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {ann.poll.options.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleVote(ann.id, opt.id)}
                          className={`relative w-full text-left rounded-xl border p-3 overflow-hidden transition-colors cursor-pointer disabled:opacity-60 ${
                            opt.votedByMe
                              ? "border-[#8D996E] bg-[#8D996E]/10"
                              : isLight
                              ? "border-[#1A2219]/10 bg-white hover:border-[#8D996E]/50"
                              : "border-[#8D996E]/15 bg-[#1B251A] hover:border-[#8D996E]/45"
                          }`}
                        >
                          <div
                            className="absolute inset-y-0 left-0 bg-[#8D996E]/18 transition-all duration-300"
                            style={{ width: `${opt.percent}%` }}
                          />
                          <div className="relative flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                  opt.votedByMe
                                    ? "bg-[#8D996E] border-[#8D996E] text-[#151D14]"
                                    : "border-[#8D996E]/40"
                                }`}
                              >
                                {opt.votedByMe && <Check className="w-3 h-3" />}
                              </span>
                              <span className="text-xs font-medium truncate">
                                <Bold text={opt.text} />
                              </span>
                            </div>
                            <span className="text-xs font-semibold shrink-0">
                              {opt.percent}%{" "}
                              <span className={`font-normal ${muted}`}>
                                ({opt.count})
                              </span>
                            </span>
                          </div>
                          {opt.voters.length > 0 && (
                            <p className={`relative text-[11px] mt-1 pl-6 truncate ${muted}`}>
                              {opt.voters.join(", ")}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Pie: «Me apaziona» y confirmación de lectura ("Entendido") */}
                <div className="pt-3 border-t border-[#8D996E]/12 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                  <ApazionaButton
                    announcementId={ann.id}
                    value={ann.apaziona}
                    myName={user.name}
                    onUpdated={replaceAnnouncement}
                  />
                  <CommentsToggle
                    count={ann.comments?.length || 0}
                    open={threadOpen}
                    onToggle={() =>
                      setFlippedThreads((prev) => {
                        const next = new Set(prev);
                        if (next.has(ann.id)) next.delete(ann.id);
                        else next.add(ann.id);
                        return next;
                      })
                    }
                  />
                  <button
                    type="button"
                    disabled={isBusy || ann.reads?.acknowledgedByMe}
                    onClick={() => handleAcknowledge(ann.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      ann.reads?.acknowledgedByMe
                        ? "bg-emerald-500/15 text-emerald-500 cursor-default"
                        : "bg-[#8D996E]/15 text-[#8D996E] hover:bg-[#8D996E] hover:text-[#151D14] cursor-pointer"
                    }`}
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    {ann.reads?.acknowledgedByMe ? "Leído / Entendido" : "Marcar como entendido"}
                  </button>
                  </div>

                  {ann.reads && (
                    <div className="text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedReadersId(readersOpen ? null : ann.id)
                        }
                        className={`text-[11px] hover:underline cursor-pointer ${muted}`}
                      >
                        Confirmado por {ann.reads.count}/{ann.reads.teamTotal} del equipo
                      </button>
                      {readersOpen && ann.reads.readers.length > 0 && (
                        <p className={`text-[11px] mt-1 ${muted}`}>
                          {ann.reads.readers.map((r) => r.userName).join(" · ")}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                {threadOpen && (
                  <AnnouncementComments
                    announcementId={ann.id}
                    comments={ann.comments || []}
                    myName={user.name}
                    myAvatarUrl={user.avatarUrl}
                    team={team}
                    isLight={isLight}
                    onUpdated={replaceAnnouncement}
                    autoFocus={flippedThreads.has(ann.id) && !(ann.comments?.length)}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
