"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Mail, MessageCircle, Users } from "lucide-react";
import { ROLE_LABELS, type TeamMember } from "@/lib/intranet";
import { UserAvatar } from "./ProfileModal";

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

/** Envuelve una mención; al pasar el cursor (o tocarla) muestra el resumen de la cuenta. */
export function MentionHoverCard({
  member,
  teamCount,
  isLight,
  children,
}: {
  member: TeamMember | "all";
  teamCount?: number;
  isLight: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [below, setBelow] = useState(true);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardId = useId();

  const show = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    const rect = ref.current?.getBoundingClientRect();
    if (rect) {
      setBelow(window.innerHeight - rect.bottom > 230);
      setAlignRight(rect.left + 272 > window.innerWidth);
    }
    setOpen(true);
  };
  const hideSoon = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  const card = isLight ? "bg-white text-[#1A2219] border-[#1A2219]/10" : "bg-[#1B251A] text-[#F5F2ED] border-[#8D996E]/25";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const wa = member !== "all" && member.phone ? whatsappLink(member.phone) : null;

  return (
    <span
      ref={ref}
      className="relative inline-block"
      onMouseEnter={show}
      onMouseLeave={hideSoon}
      onFocus={show}
      onBlur={hideSoon}
    >
      <span
        role="button"
        tabIndex={0}
        aria-describedby={open ? cardId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (open) setOpen(false);
          else show();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (open) setOpen(false);
            else show();
          }
        }}
        className="cursor-pointer"
      >
        {children}
      </span>
      {open && (
        <span
          id={cardId}
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className={`absolute ${alignRight ? "right-0" : "left-0"} z-50 w-64 rounded-2xl border shadow-2xl p-4 text-left whitespace-normal font-normal ${card} ${
            below ? "top-full mt-1.5" : "bottom-full mb-1.5"
          }`}
        >
          {member === "all" ? (
            <span className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-full bg-[#A45D41]/15 text-[#A45D41] inline-flex items-center justify-center">
                <Users className="w-5 h-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold">Todo el equipo</span>
                <span className={`block text-xs ${muted}`}>
                  {teamCount ? `${teamCount} personas activas` : "Todas las personas activas"}
                </span>
              </span>
            </span>
          ) : (
            <>
              <span className="flex items-center gap-3">
                <UserAvatar name={member.name} url={member.avatarUrl} className="w-12 h-12 text-base" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug break-words">{member.name}</span>
                  {member.jobTitle && <span className={`block text-xs ${muted}`}>{member.jobTitle}</span>}
                  <span className="mt-1 inline-block text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#8D996E]/15 text-[#8D996E]">
                    {ROLE_LABELS[member.role] || member.role}
                  </span>
                </span>
              </span>
              <span className={`mt-3 pt-3 border-t flex flex-col gap-1.5 text-xs ${isLight ? "border-[#1A2219]/8" : "border-[#8D996E]/15"}`}>
                <a href={`mailto:${member.email}`} className={`inline-flex items-center gap-2 hover:text-[#8D996E] truncate ${muted}`}>
                  <Mail className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{member.email}</span>
                </a>
                {wa && (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-2 hover:text-[#8D996E] ${muted}`}
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" /> WhatsApp · {member.phone}
                  </a>
                )}
              </span>
            </>
          )}
        </span>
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
