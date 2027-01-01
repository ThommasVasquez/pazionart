"use client";

import Bold from "./Bold";
import { useEffect, useRef, useState } from "react";
import { Loader2, MessageCircle, Reply, Send, Trash2 } from "lucide-react";
import ImageViewer, { saveImage, type SendDrawing } from "./ImageViewer";
import { fetchCommentImageUrl, intranetFetch, sendAnnouncementDrawing, type AnnouncementComment, type AnnouncementItem, type TeamMember } from "@/lib/intranet";
import { useAdjuntos } from "./anuncios/Adjuntos";
import { ArchivosDeComentario, BotonesAdjuntar, TiraAdjuntos, archivosPegados } from "./anuncios/Comentario";
import { ZoomableImage } from "./ZoomArea";
import { TextWithMentions, mentionTag, mentionedIdsIn } from "./MentionHoverCard";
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
  team,
  initialText = "",
  onSend,
  onCancel,
}: {
  team: TeamMember[];
  initialText?: string;
  myName: string;
  myAvatarUrl?: string | null;
  isLight: boolean;
  placeholder: string;
  autoFocus?: boolean;
  small?: boolean;
  onSend: (text: string, mentions: string[], files: string[]) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(initialText);
  const [sending, setSending] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const adjuntos = useAdjuntos();
  const [notice, setNotice] = useState("");
  const attach = (files: File[]) => {
    setNotice("");
    adjuntos.agregar(files);
    inputRef.current?.focus();
  };
  const insert = (value: string) => {
    const el = inputRef.current;
    const at = el?.selectionStart ?? text.length;
    setText((text.slice(0, at) + value + text.slice(el?.selectionEnd ?? at)).slice(0, 1000));
    el?.focus();
  };

  const norm = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const suggestions =
    query === null
      ? []
      : team
          .filter((m) => {
            const q = norm(query);
            return !q || norm(m.name).split(/\s+/).some((w) => w.startsWith(q));
          })
          .slice(0, 6);

  /** Mira si justo antes del cursor hay un «@algo» a medio escribir. */
  const detect = (value: string, caret: number) => {
    const before = value.slice(0, caret);
    const m = before.match(/(?:^|\s)@([\p{L}\p{N}_]*)$/u);
    setQuery(m ? m[1] : null);
    setActive(0);
  };

  const choose = (member: TeamMember) => {
    const el = inputRef.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@([\p{L}\p{N}_]*)$/u, `@${mentionTag(member.name)} `);
    const next = before + text.slice(caret);
    setText(next);
    setPicked((prev) => (prev.includes(member.id) ? prev : [...prev, member.id]));
    setQuery(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  const send = async () => {
    const body = text.trim();
    if ((!body && !adjuntos.lista.length) || sending) return;
    if (adjuntos.subiendo || adjuntos.fallo) {
      setNotice(adjuntos.subiendo ? "Espera a que terminen de subir los archivos." : "Un archivo no subió. Reinténtalo o quítalo.");
      return;
    }
    setNotice("");
    setSending(true);
    const ok = await onSend(body, mentionedIdsIn(body, team, picked), adjuntos.ids);
    setSending(false);
    if (ok) {
      setText("");
      adjuntos.poner();
      setPicked([]);
      setQuery(null);
    }
  };
  return (
    <div className="flex items-end gap-2.5">
      <UserAvatar name={myName} url={myAvatarUrl} className={small ? "w-6 h-6 text-[10px]" : "w-8 h-8 text-xs"} />
      <div className={`relative flex-1 min-w-0 flex flex-wrap items-end gap-x-1 rounded-2xl border px-3 py-1.5 ${isLight ? "border-[#1A2219]/12 bg-white" : "border-[#8D996E]/25 bg-[#151D14]"}`}
        onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          attach([...e.dataTransfer.files]);
        }}
      >
        {suggestions.length > 0 && (
          <ul
            role="listbox"
            aria-label="Mencionar a"
            className={`absolute left-0 bottom-full mb-1.5 z-40 w-64 max-w-full rounded-xl border shadow-2xl py-1 ${
              isLight ? "bg-white border-[#1A2219]/10" : "bg-[#1B251A] border-[#8D996E]/25"
            }`}
          >
            {suggestions.map((m, i) => (
              <li key={m.id} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(m);
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-left cursor-pointer ${i === active ? "bg-[#8D996E]/15" : ""}`}
                >
                  <UserAvatar name={m.name} url={m.avatarUrl} userId={m.id} className="w-7 h-7 text-[11px]" />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold truncate">{m.name}</span>
                    {m.jobTitle && <span className="block text-[11px] opacity-70 truncate">{m.jobTitle}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {adjuntos.lista.length > 0 && <div className="basis-full"><TiraAdjuntos a={adjuntos} /></div>}
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            detect(e.target.value, e.target.selectionStart ?? e.target.value.length);
          }}
          onClick={(e) => detect(text, e.currentTarget.selectionStart ?? text.length)}
          onPaste={(e) => {
            const files = archivosPegados(e.clipboardData);
            if (!files.length) return;
            e.preventDefault();
            attach(files);
          }}
          onBlur={() => setTimeout(() => setQuery(null), 120)}
          onKeyDown={(e) => {
            if (suggestions.length > 0) {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => (a + (e.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length);
                return;
              }
              if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                choose(suggestions[active]);
                return;
              }
              if (e.key === "Escape") {
                e.preventDefault();
                setQuery(null);
                return;
              }
            }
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
          className="flex-[1_1_11rem] min-w-0 resize-none bg-transparent text-[13px] py-2 focus:outline-none max-h-28 field-sizing-content"
        />
        <div className="ml-auto flex items-center">
        <BotonesAdjuntar onArchivos={attach} onTexto={insert} onAviso={setNotice} />
        <button
          type="button"
          onClick={() => void send()}
          disabled={(!text.trim() && !adjuntos.ids.length) || adjuntos.subiendo || sending}
          aria-label="Enviar"
          className="p-2 rounded-full text-[#8D996E] disabled:opacity-40 cursor-pointer"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
        </div>
        {(notice || adjuntos.aviso) && <p role="alert" className="basis-full text-xs font-semibold pb-1">{notice || adjuntos.aviso}</p>}
      </div>
    </div>
  );
}

/** Foto rayada dentro de un comentario: se abre en grande y se puede volver a rayar. */
function CommentImage({ announcementId, commentId, title, onDraw }: { announcementId: string; commentId: string; title: string; onDraw: SendDrawing }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let active = true;
    let created: string | null = null;
    fetchCommentImageUrl(announcementId, commentId)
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
  }, [announcementId, commentId]);
  if (failed) return <p className="text-xs opacity-70 my-1">No se pudo cargar la foto.</p>;
  if (!src) return <div className="my-1.5 w-52 max-w-full aspect-[4/3] rounded-lg bg-[#8D996E]/10 animate-pulse" />;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block my-1.5 cursor-zoom-in" aria-label="Ver foto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`Dibujo de ${title}`} className="max-w-full max-h-64 rounded-lg" />
      </button>
      {open && <ImageViewer src={src} title={title} onClose={() => setOpen(false)} onDraw={onDraw} onDownload={() => saveImage(src, "dibujo.jpg")} />}
    </>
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
  team,
}: {
  team: TeamMember[];
  announcementId: string;
  comments: AnnouncementComment[];
  myName: string;
  myAvatarUrl?: string | null;
  isLight: boolean;
  onUpdated: (ann: AnnouncementItem) => void;
  autoFocus?: boolean;
}) {
  const [replyTo, setReplyTo] = useState<{ rootId: string; commentId: string; name: string; prefill: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const bubble = isLight ? "bg-[#F7F5EE]" : "bg-[#151D14]";

  const roots = comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => comments.filter((c) => c.parentId === id);

  const post = async (body: string, mentions: string[], files: string[], parentId?: string) => {
    setError(null);
    try {
      const res = await intranetFetch<{ ok: boolean; announcement: AnnouncementItem | null }>(
        `/api/announcements/${encodeURIComponent(announcementId)}/comments`,
        { method: "POST", body: JSON.stringify({ body, mentions, files, parentId }) }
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
      <div key={c.id} data-comentario={c.id} tabIndex={-1} className="flex gap-2.5 outline-none">
        <UserAvatar name={c.userName} url={c.avatarUrl} userId={c.userId} className={isReply ? "w-6 h-6 text-[10px]" : "w-8 h-8 text-xs"} />
        <div className="min-w-0 flex-1">
          <div className={`inline-block max-w-full rounded-2xl rounded-tl-sm px-3 py-2 ${bubble}`}>
            <p className="text-xs font-semibold">{c.userName}</p>
            {c.hasImage && (
              <CommentImage
                announcementId={announcementId}
                commentId={c.id}
                title={c.userName}
                onDraw={async (blob, caption) => {
                  const updated = await sendAnnouncementDrawing(announcementId, blob, caption, c.id);
                  if (updated) onUpdated(updated);
                }}
              />
            )}
            {c.body && (
              <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                <Bold text={c.body} render={(part) => <TextWithMentions text={part} team={team} isLight={isLight} preferredIds={(c.mentions || []).map((m) => m.id)} />} />
              </p>
            )}
          </div>
          {Boolean(c.files?.length) && (
            <ArchivosDeComentario
              anuncio={announcementId}
              archivos={c.files!}
              imagen={(src, alt, close) => <ZoomableImage src={src} alt={alt} onBackground={close} />}
              dibujar={(src, title, close) => (
                <ImageViewer src={src} title={title} startDrawing onClose={close} onDraw={async (blob, caption) => {
                  const updated = await sendAnnouncementDrawing(announcementId, blob, caption, c.id);
                  if (updated) onUpdated(updated);
                }} />
              )}
            />
          )}
          <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 pl-1 text-[11px] ${muted}`}>
            <span>{timeAgo(c.createdAt, nowMs)}</span>
            <ApazionaButton isLight={isLight}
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
              onClick={() =>
                setReplyTo({
                  rootId,
                  commentId: c.id,
                  name: c.userName,
                  prefill: isReply && c.userName !== myName ? `@${mentionTag(c.userName)} ` : "",
                })
              }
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
                      team={team}
                      initialText={replyTo.prefill}
                      onSend={async (text, mentions, files) => {
                        const ok = await post(text, mentions, files, replyTo.commentId);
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
        team={team}
        onSend={(text, mentions, files) => post(text, mentions, files)}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
