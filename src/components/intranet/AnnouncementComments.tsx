"use client";

import { useState } from "react";
import { Loader2, MessageCircle, Reply, Send, Trash2 } from "lucide-react";
import { intranetFetch, type AnnouncementComment, type AnnouncementItem } from "@/lib/intranet";
import { ApazionaButton } from "./ApazionaButton";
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

/** Caja para escribir un comentario o una respuesta. */
function CommentComposer({
  myName,
  myAvatarUrl,
  isLight,
  placeholder,
  autoFocus,
  small = false,
  onSend,
  onCancel,
}: {
  myName: string;
  myAvatarUrl?: string | null;
  isLight: boolean;
  placeholder: string;
  autoFocus?: boolean;
  small?: boolean;
  onSend: (text: string) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    const ok = await onSend(body);
    setSending(false);
    if (ok) setText("");
  };
  return (
    <div className="flex items-end gap-2.5">
      <UserAvatar name={myName} url={myAvatarUrl} className={small ? "w-6 h-6 text-[10px]" : "w-8 h-8 text-xs"} />
      <div className={`flex-1 flex items-end gap-1 rounded-2xl border px-3 py-1.5 ${isLight ? "border-[#1A2219]/12 bg-white" : "border-[#8D996E]/25 bg-[#151D14]"}`}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            } else if (e.key === "Escape" && onCancel) {
              onCancel();
            }
          }}
          rows={1}
          maxLength={1000}
          autoFocus={autoFocus}
          placeholder={placeholder}
          aria-label={placeholder}
          className="flex-1 resize-none bg-transparent text-[13px] py-1 focus:outline-none max-h-28 field-sizing-content"
        />
        <button
          type="button"
          onClick={() => void send()}
          disabled={!text.trim() || sending}
          aria-label="Enviar"
          className="p-1.5 rounded-full text-[#8D996E] disabled:opacity-40 cursor-pointer"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

/** Hilo de comentarios de un anuncio: respuestas a un nivel y «Me apaziona» por comentario. */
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
  const [replyTo, setReplyTo] = useState<{ rootId: string; commentId: string; name: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const bubble = isLight ? "bg-[#F7F5EE]" : "bg-[#151D14]";

  const roots = comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => comments.filter((c) => c.parentId === id);

  const post = async (body: string, parentId?: string) => {
    setError(null);
    try {
      const res = await intranetFetch<{ ok: boolean; announcement: AnnouncementItem | null }>(
        `/api/announcements/${encodeURIComponent(announcementId)}/comments`,
        { method: "POST", body: JSON.stringify(parentId ? { body, parentId } : { body }) }
      );
      if (res.announcement) onUpdated(res.announcement);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar.");
      return false;
    }
  };

  const remove = async (c: AnnouncementComment) => {
    const hasReplies = !c.parentId && repliesOf(c.id).length > 0;
    if (!window.confirm(hasReplies ? "¿Borrar este comentario y sus respuestas?" : "¿Borrar este comentario?")) return;
    setDeletingId(c.id);
    try {
      const res = await intranetFetch<{ ok: boolean; announcement: AnnouncementItem | null }>(
        `/api/announcements/${encodeURIComponent(announcementId)}/comments/${encodeURIComponent(c.id)}`,
        { method: "DELETE" }
      );
      if (res.announcement) onUpdated(res.announcement);
      if (replyTo && (replyTo.rootId === c.id || replyTo.commentId === c.id)) setReplyTo(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo borrar.");
    } finally {
      setDeletingId(null);
    }
  };

  const renderComment = (c: AnnouncementComment, rootId: string) => {
    const isReply = Boolean(c.parentId);
    return (
      <div key={c.id} className="flex gap-2.5">
        <UserAvatar name={c.userName} url={c.avatarUrl} className={isReply ? "w-6 h-6 text-[10px]" : "w-8 h-8 text-xs"} />
        <div className="min-w-0 flex-1">
          <div className={`inline-block max-w-full rounded-2xl rounded-tl-sm px-3 py-2 ${bubble}`}>
            <p className="text-xs font-semibold">{c.userName}</p>
            <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">{c.body}</p>
          </div>
          <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 pl-1 text-[11px] ${muted}`}>
            <span>{timeAgo(c.createdAt, nowMs)}</span>
            <ApazionaButton
              key={c.id}
              tiny
              announcementId={announcementId}
              commentId={c.id}
              value={c.apaziona}
              myName={myName}
              onUpdated={onUpdated}
            />
            <button
              type="button"
              onClick={() => setReplyTo({ rootId, commentId: c.id, name: c.userName })}
              className="inline-flex items-center gap-1 font-semibold hover:text-[#8D996E] cursor-pointer"
            >
              <Reply className="w-3 h-3" /> Responder
            </button>
            {c.canDelete && (
              <button
                type="button"
                onClick={() => void remove(c)}
                disabled={deletingId === c.id}
                className="inline-flex items-center gap-1 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Borrar
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mt-3 space-y-3" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      {roots.map((root) => {
        const replies = repliesOf(root.id);
        const replying = replyTo?.rootId === root.id;
        return (
          <div key={root.id} className="space-y-2">
            {renderComment(root, root.id)}
            {(replies.length > 0 || replying) && (
              <div className={`ml-10 pl-3 border-l-2 space-y-2 ${isLight ? "border-[#1A2219]/8" : "border-[#8D996E]/15"}`}>
                {replies.map((r) => renderComment(r, root.id))}
                {replying && (
                  <div className="space-y-1">
                    <p className={`text-[11px] pl-8 ${muted}`}>
                      Respondiendo a <span className="font-semibold">{replyTo.name}</span> ·{" "}
                      <button type="button" onClick={() => setReplyTo(null)} className="underline cursor-pointer">
                        cancelar
                      </button>
                    </p>
                    <CommentComposer
                      key={replyTo.commentId}
                      small
                      autoFocus
                      myName={myName}
                      myAvatarUrl={myAvatarUrl}
                      isLight={isLight}
                      placeholder={`Responde a ${replyTo.name.split(" ")[0]}...`}
                      onCancel={() => setReplyTo(null)}
                      onSend={async (text) => {
                        const ok = await post(text, replyTo.commentId);
                        if (ok) setReplyTo(null);
                        return ok;
                      }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      <CommentComposer
        myName={myName}
        myAvatarUrl={myAvatarUrl}
        isLight={isLight}
        placeholder="Escribe un comentario..."
        autoFocus={autoFocus}
        onSend={(text) => post(text)}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
