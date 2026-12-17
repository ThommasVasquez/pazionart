"use client";

import { useState } from "react";
import { Loader2, MessageCircle, Send, Trash2 } from "lucide-react";
import { intranetFetch, type AnnouncementComment, type AnnouncementItem } from "@/lib/intranet";
import { timeAgo } from "@/lib/notifications";
import { UserAvatar } from "./ProfileModal";

/** Botón con el número de comentarios (abre/cierra el hilo). */
export function CommentsToggle({
  count,
  open,
  onToggle,
  compact = false,
}: {
  count: number;
  open: boolean;
  onToggle: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-expanded={open}
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold cursor-pointer transition-colors ${
        compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs"
      } ${open ? "border-[#8D996E]/50 bg-[#8D996E]/15 text-[#8D996E]" : "border-[#8D996E]/25 text-[#8D996E] hover:border-[#8D996E]/50"}`}
    >
      <MessageCircle className="w-4 h-4" />
      {!compact && <span>{count ? "Comentarios" : "Comentar"}</span>}
      {count > 0 && <span className="tabular-nums">{count}</span>}
    </button>
  );
}

/** Hilo de comentarios de un anuncio con caja para escribir. */
export function AnnouncementComments({
  announcementId,
  comments,
  myName,
  myAvatarUrl,
  isLight,
  onUpdated,
  autoFocus = false,
}: {
  announcementId: string;
  comments: AnnouncementComment[];
  myName: string;
  myAvatarUrl?: string | null;
  isLight: boolean;
  onUpdated: (ann: AnnouncementItem) => void;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const bubble = isLight ? "bg-[#F7F5EE]" : "bg-[#151D14]";

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await intranetFetch<{ ok: boolean; announcement: AnnouncementItem | null }>(
        `/api/announcements/${encodeURIComponent(announcementId)}/comments`,
        { method: "POST", body: JSON.stringify({ body }) }
      );
      setText("");
      if (res.announcement) onUpdated(res.announcement);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar.");
    } finally {
      setSending(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("¿Borrar este comentario?")) return;
    setDeletingId(id);
    try {
      const res = await intranetFetch<{ ok: boolean; announcement: AnnouncementItem | null }>(
        `/api/announcements/${encodeURIComponent(announcementId)}/comments/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (res.announcement) onUpdated(res.announcement);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo borrar.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mt-3 space-y-3" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      {comments.length > 0 && (
        <ul className="space-y-2.5">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-2.5 group">
              <UserAvatar name={c.userName} url={c.avatarUrl} className="w-8 h-8 text-xs" />
              <div className="min-w-0 flex-1">
                <div className={`rounded-2xl rounded-tl-sm px-3 py-2 ${bubble}`}>
                  <p className="text-xs font-semibold">{c.userName}</p>
                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">{c.body}</p>
                </div>
                <div className={`flex items-center gap-3 mt-1 pl-1 text-[11px] ${muted}`}>
                  <span>{timeAgo(c.createdAt, nowMs)}</span>
                  {c.canDelete && (
                    <button
                      type="button"
                      onClick={() => void remove(c.id)}
                      disabled={deletingId === c.id}
                      className="inline-flex items-center gap-1 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Borrar
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-end gap-2.5">
        <UserAvatar name={myName} url={myAvatarUrl} className="w-8 h-8 text-xs" />
        <div className={`flex-1 flex items-end gap-1 rounded-2xl border px-3 py-1.5 ${isLight ? "border-[#1A2219]/12 bg-white" : "border-[#8D996E]/25 bg-[#151D14]"}`}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={1}
            maxLength={1000}
            autoFocus={autoFocus}
            placeholder="Escribe un comentario..."
            aria-label="Escribe un comentario"
            className="flex-1 resize-none bg-transparent text-[13px] py-1 focus:outline-none max-h-28 field-sizing-content"
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={!text.trim() || sending}
            aria-label="Enviar comentario"
            className="p-1.5 rounded-full text-[#8D996E] disabled:opacity-40 cursor-pointer"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
