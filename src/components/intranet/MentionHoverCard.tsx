"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Mail, Megaphone, MessageCircle, MessageSquare, Phone } from "lucide-react";
import { callPerson, composeAnnouncement, composeMailTo, openDirectChat } from "@/lib/chatActions";
import { ROLE_LABELS, type TeamMember } from "@/lib/intranet";
import { UserAvatar, awayLabel, offShiftLabel, usePersonBadge } from "./ProfileModal";
import { PazionartHeart } from "./ApazionaButton";

/** Busca a quién se refiere «@Nombre» (primer nombre, sin importar tildes ni mayúsculas). */
export function resolveMention(token: string, team: TeamMember[]): TeamMember | "all" | null {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const tag = norm(token.replace(/^@/, ""));
  if (tag === "todos" || tag === "all" || tag === "equipo") return "all";
  const firstWord = (name: string) => norm(name.trim().split(/\s+/)[0] || "").replace(/[^a-z0-9_ñ]/g, "");
  return team.find((m) => firstWord(m.name) === tag) || team.find((m) => norm(m.name).startsWith(tag)) || null;
}

function whatsappLink(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("3")) digits = "57" + digits; // celular colombiano sin indicativo
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

/** Quién está usando la intranet: la tarjeta no ofrece escribirse ni llamarse a uno mismo, y «Anuncio» solo sale a quien puede publicar. */
export type MentionViewer = { id: string; canAnnounce: boolean; teamEmails: string[] };
export const MentionMeContext = createContext<MentionViewer | null>(null);

const CARD_W = 256;

/** Envuelve una mención; al pasar el cursor (o tocarla) muestra el resumen de la cuenta, con mensaje directo y llamada. */
export function MentionHoverCard({
  member,
  teamCount,
  isLight,
  allTitle = "Todo el equipo",
  allSubtitle,
  allEmails,
  children,
}: {
  member: TeamMember | "all";
  teamCount?: number;
  isLight: boolean;
  /** Textos de «@todos» (en el chat son las personas de esa conversación). */
  allTitle?: string;
  allSubtitle?: string;
  /** Correos de «todos» (sin quien mira); si falta, todo el equipo. */
  allEmails?: string[];
  children: React.ReactNode;
}) {
  const viewer = useContext(MentionMeContext);
  const meId = viewer?.id;
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const [busy, setBusy] = useState<"msg" | "call" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardId = useId();
  const open = pos !== null;
  const person = member === "all" ? null : member;
  const canAct = Boolean(person && meId && person.id !== meId);
  const personBadge = usePersonBadge(person?.id);
  const personAway = personBadge?.awayUntil || null;
  const emailsAll = (allEmails || viewer?.teamEmails || []).filter(Boolean);
  const canAnnounce = member === "all" && Boolean(viewer?.canAnnounce);
  const canMailAll = member === "all" && emailsAll.length > 0;

  const keep = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);
  // Al tocar en el celular llegan seguidos «hover», foco y clic: el clic no debe cerrar lo que se acaba de abrir.
  const openedAt = useRef(0);
  const toggle = (stamp: number) => {
    if (open && stamp - openedAt.current > 450) close();
    else show(stamp);
  };
  const show = (stamp = 0) => {
    keep();
    if (!open) openedAt.current = stamp;
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const tall = canAct || canAnnounce || canMailAll ? 300 : 230;
    const left = Math.max(8, Math.min(rect.left + CARD_W > window.innerWidth - 8 ? rect.right - CARD_W : rect.left, window.innerWidth - CARD_W - 8));
    setPos(window.innerHeight - rect.bottom > tall || rect.top < tall ? { left, top: rect.bottom + 6 } : { left, bottom: window.innerHeight - rect.top + 6 });
  };
  const close = useCallback(() => {
    keep();
    setPos(null);
    setError(null);
  }, [keep]);
  const hideSoon = () => {
    keep();
    closeTimer.current = setTimeout(close, 180);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !cardRef.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    // La tarjeta flota sobre la página: si algo se desplaza, se cierra para no quedar fuera de lugar.
    const onScroll = (e: Event) => {
      if (!cardRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open, close]);

  useEffect(() => () => keep(), [keep]);

  const act = async (kind: "msg" | "call") => {
    if (!person || busy) return;
    setBusy(kind);
    setError(null);
    try {
      if (kind === "msg") await openDirectChat(person.id);
      else await callPerson(person.id, "audio");
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : kind === "msg" ? "No se pudo abrir el chat." : "No se pudo iniciar la llamada.");
    } finally {
      setBusy(null);
    }
  };

  const card = isLight ? "bg-white text-[#1A2219] border-[#1A2219]/10" : "bg-[#1B251A] text-[#F5F2ED] border-[#8D996E]/25";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const line = isLight ? "border-[#1A2219]/8" : "border-[#8D996E]/15";
  const btn = `flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60 transition-colors ${
    isLight ? "bg-[#8D996E]/12 text-[#3F4A35] hover:bg-[#8D996E]/22" : "bg-[#8D996E]/15 text-[#E4E8D8] hover:bg-[#8D996E]/25"
  }`;
  const wa = person?.phone ? whatsappLink(person.phone) : null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <span ref={ref} className="relative inline-block" onMouseEnter={(e) => show(e.timeStamp)} onMouseLeave={hideSoon} onFocus={(e) => show(e.timeStamp)} onBlur={hideSoon}>
      <span
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? cardId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          toggle(e.timeStamp);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openedAt.current = -1e9;
            toggle(e.timeStamp);
          }
        }}
        className="cursor-pointer"
      >
        {children}
      </span>
      {open &&
        createPortal(
          // Fuera de la lista (para que no la recorte el desplazamiento); los eventos no llegan al mensaje de abajo.
          <span
            ref={cardRef}
            id={cardId}
            role="dialog"
            aria-label={person ? person.name : allTitle}
            onMouseEnter={keep}
            onMouseLeave={hideSoon}
            onClick={stop}
            onPointerDown={stop}
            onContextMenu={stop}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") close();
            }}
            style={{ position: "fixed", left: pos.left, top: pos.top, bottom: pos.bottom, width: CARD_W }}
            className={`z-[200] block rounded-2xl border shadow-2xl p-4 text-left whitespace-normal font-normal text-sm ${card}`}
          >
            {member === "all" || !person ? (
              <>
                <span className="flex items-center gap-3">
                  <span className={`w-12 h-12 shrink-0 rounded-full inline-flex items-center justify-center ${isLight ? "bg-[#F5F2ED]" : "bg-[#F5F2ED]/95"}`} title="Pazionart®">
                    <PazionartHeart className="w-8 h-8" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{allTitle}</span>
                    <span className={`block text-xs ${muted}`}>
                      {allSubtitle || (teamCount ? `${teamCount} personas activas` : "Todas las personas activas")}
                    </span>
                  </span>
                </span>
                {(canAnnounce || canMailAll) && (
                  <span className={`mt-3 pt-3 border-t flex gap-2 ${line}`}>
                    {canAnnounce && (
                      <button type="button" className={btn} onClick={() => { composeAnnouncement(); close(); }}>
                        <Megaphone className="w-3.5 h-3.5" /> Anuncio
                      </button>
                    )}
                    {canMailAll && (
                      <button
                        type="button"
                        className={btn}
                        title={`Correo a ${emailsAll.length} ${emailsAll.length === 1 ? "persona" : "personas"}`}
                        onClick={() => { composeMailTo(emailsAll); close(); }}
                      >
                        <Mail className="w-3.5 h-3.5" /> Correo
                      </button>
                    )}
                  </span>
                )}
              </>
            ) : (
              <>
                <span className="flex items-center gap-3">
                  <UserAvatar name={person.name} url={person.avatarUrl} userId={person.id} className="w-12 h-12 text-base" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-snug break-words">{person.name}</span>
                    {person.jobTitle && <span className={`block text-xs ${muted}`}>{person.jobTitle}</span>}
                    {personAway ? (
                      <span className="block text-xs font-semibold text-red-400">🚫 {awayLabel(personAway)}</span>
                    ) : personBadge?.status === "off" ? (
                      <span className="block text-xs text-rose-400">{personBadge.manualOff ? "🚫" : "🌙"} {offShiftLabel(personBadge.nextStart, personBadge.manualOff)}</span>
                    ) : personBadge?.status === "on" ? (
                      <span className="block text-xs text-teal-400">En horario laboral</span>
                    ) : null}
                    {person.role && (
                      <span className="mt-1 inline-block text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#8D996E]/15 text-[#8D996E]">
                        {ROLE_LABELS[person.role] || person.role}
                      </span>
                    )}
                  </span>
                </span>
                {(person.email || wa) && (
                  <span className={`mt-3 pt-3 border-t flex flex-col gap-1.5 text-xs ${line}`}>
                    {person.email && (
                      <a href={`mailto:${person.email}`} className={`inline-flex items-center gap-2 hover:text-[#8D996E] truncate ${muted}`}>
                        <Mail className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{person.email}</span>
                      </a>
                    )}
                    {wa && (
                      <a href={wa} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-2 hover:text-[#8D996E] ${muted}`}>
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" /> WhatsApp · {person.phone}
                      </a>
                    )}
                  </span>
                )}
                {canAct && (
                  <span className={`mt-3 pt-3 border-t flex gap-2 ${line}`}>
                    <button type="button" className={btn} disabled={Boolean(busy)} onClick={() => void act("msg")}>
                      {busy === "msg" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MessageSquare className="w-3.5 h-3.5" />}
                      Mensaje
                    </button>
                    <button type="button" className={btn} disabled={Boolean(busy)} onClick={() => void act("call")}>
                      {busy === "call" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Phone className="w-3.5 h-3.5" />}
                      Llamar
                    </button>
                  </span>
                )}
                {error && <span className="mt-2 block text-[11px] text-red-400">{error}</span>}
              </>
            )}
          </span>,
          document.body
        )}
    </span>
  );
}

const MENTION_SPLIT = /(https?:\/\/[^\s]+|@[\p{L}\p{N}_]+)/gu;

/** Primer nombre tal como se escribe en una mención («Juan Carlos 🧑‍🍳» → «Juan»). */
export function mentionTag(name: string) {
  const first = name.trim().split(/\s+/)[0] || "";
  return first.replace(/[^\p{L}\p{N}_]/gu, "") || first;
}

/** Personas a las que se refieren las @menciones de un texto. */
export function mentionedIdsIn(text: string, team: TeamMember[], preferredIds: string[] = []) {
  const preferred = team.filter((m) => preferredIds.includes(m.id));
  const ids = new Set<string>();
  for (const match of text.matchAll(/@([\p{L}\p{N}_]+)/gu)) {
    const m = resolveMention(match[0], preferred) ?? resolveMention(match[0], team);
    if (m && m !== "all") ids.add(m.id);
  }
  return Array.from(ids);
}

/** Texto con enlaces y @menciones (con tarjeta de perfil al pasar el cursor). */
export function TextWithMentions({
  text,
  team,
  isLight,
  preferredIds = [],
}: {
  text: string;
  team: TeamMember[];
  isLight: boolean;
  preferredIds?: string[];
}) {
  const preferred = team.filter((m) => preferredIds.includes(m.id));
  return (
    <>
      {text.split(MENTION_SPLIT).map((part, idx) => {
        if (/^https?:\/\/[^\s]+$/.test(part)) {
          return (
            <a key={idx} href={part} target="_blank" rel="noopener noreferrer" className="text-[#8D996E] underline underline-offset-2 break-all">
              {part}
            </a>
          );
        }
        if (/^@[\p{L}\p{N}_]+$/u.test(part)) {
          const member = resolveMention(part, preferred) ?? resolveMention(part, team);
          if (member && member !== "all") {
            return (
              <MentionHoverCard key={idx} member={member} teamCount={team.length} isLight={isLight}>
                <span className="font-semibold text-[#A45D41]">{part}</span>
              </MentionHoverCard>
            );
          }
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}
