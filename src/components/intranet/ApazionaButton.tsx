"use client";

import { useState } from "react";
import { intranetFetch, type AnnouncementItem } from "@/lib/intranet";
import QuienReacciono from "./QuienReacciono";

/** Símbolo Pazionart completo: corazón y alas verdes, hojas terracota. */
export function PazionartHeart({ className = "w-5 h-5", muted = false }: { className?: string; muted?: boolean }) {
  const green = muted ? "currentColor" : "#8D996E";
  const red = muted ? "currentColor" : "#A45D41";
  return (
    <svg viewBox="30 240 1020 590" className={className} aria-hidden="true">
      <path fill={green} d="M1044.3,816c-23-46.4-72.8-91.4-114.6-121.1C882,661,824.5,639,766.1,640.5c-75,1.9-144.4,41.9-200,92.2c35.9,30.4,85.7,38.5,132.8,37.6s93.8-9.6,140.8-8C913.7,764.8,974.5,798.5,1044.3,816z" />
      <path fill={green} d="M35.7,816c23-46.4,72.8-91.4,114.6-121.1C198,661,255.5,639,313.9,640.5c75,1.9,144.4,41.9,200,92.2c-35.9,30.4-85.7,38.5-132.8,37.6s-93.8-9.6-140.8-8C166.3,764.8,105.5,798.5,35.7,816z" />
      <path fill={green} d="M540,309.1c41.5-63.2,104-41.5,104-41.5c120.3,52.4,36.9,178.8,36.9,178.8C643,513.3,547.2,728.2,547.2,728.2l-7.2,16.3l-7.2-16.3c0,0-95.7-214.9-133.7-281.8c0,0-83.4-126.4,36.9-178.8C436,267.6,498.5,245.9,540,309.1" />
      <path fill={red} d="M639.9,622.6c0.6-1.3,40.8-3.2,45.5-4.2c15.8-3.3,31.2-8.5,45.8-15.2c30-13.9,57-34.8,77.5-60.8c24.4-31,43.1-66.3,56-103.6c6.3-18.2,11.2-36.9,14.8-55.8c2.4-12.5,11.1-40.4,2.9-51.8c-8.7-12-32.6-6.2-43.7-0.7c-12.2,5.9-22.3,15.3-31.9,24.9C732.7,430.5,685.6,527.5,639.9,622.6z" />
      <path fill={red} d="M440,622.6c-0.6-1.3-40.8-3.2-45.5-4.2c-15.8-3.3-31.2-8.5-45.8-15.2c-30-13.9-57-34.8-77.5-60.8c-24.4-31-43.1-66.3-56-103.6c-6.3-18.2-11.2-36.9-14.8-55.8c-2.4-12.5-11.1-40.4-2.9-51.8c8.7-12,32.6-6.2,43.7-0.7c12.2,5.9,22.3,15.3,31.9,24.9C347.2,430.5,394.3,527.5,440,622.6z" />
    </svg>
  );
}

type Apaziona = NonNullable<AnnouncementItem["apaziona"]>;

/** Botón «Me apaziona»: da o quita la reacción al instante y luego confirma con el servidor. */
export function ApazionaButton({
  announcementId,
  value,
  myName,
  isLight,
  onUpdated,
  compact = false,
  commentId,
  tiny = false,
}: {
  announcementId: string;
  /** Si se da, la reacción es a este comentario del anuncio. */
  commentId?: string;
  /** Versión mínima para la fila de acciones de un comentario. */
  tiny?: boolean;
  value?: Apaziona;
  myName: string;
  isLight: boolean;
  onUpdated?: (ann: AnnouncementItem) => void;
  compact?: boolean;
}) {
  const [local, setLocal] = useState<Apaziona | null>(null);
  const [popKey, setPopKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const state: Apaziona = local ?? value ?? { count: 0, byMe: false, names: [] };

  const toggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (busy) return;
    const on = !state.byMe;
    setLocal({
      count: Math.max(0, state.count + (on ? 1 : -1)),
      byMe: on,
      names: on ? [...state.names, myName] : state.names.filter((n) => n !== myName),
      people: state.people && (on ? [...state.people, { name: myName }] : state.people.filter((p) => p.name !== myName)),
    });
    if (on) setPopKey((k) => k + 1);
    setBusy(true);
    try {
      const res = await intranetFetch<{ ok: boolean; announcement: AnnouncementItem | null }>(
        commentId
          ? `/api/announcements/${encodeURIComponent(announcementId)}/comments/${encodeURIComponent(commentId)}/apaziona`
          : `/api/announcements/${encodeURIComponent(announcementId)}/apaziona`,
        { method: "POST", body: JSON.stringify({ on }) }
      );
      const fresh = commentId
        ? res.announcement?.comments?.find((c) => c.id === commentId)?.apaziona
        : res.announcement?.apaziona;
      if (fresh) setLocal(fresh);
      if (res.announcement) onUpdated?.(res.announcement);
    } catch {
      setLocal(state);
    } finally {
      setBusy(false);
    }
  };

  // Las intranets abiertas de antes solo traen los nombres.
  const people = (state.people || state.names.map((name) => ({ name }))).map((p) => ({ ...p, icono: <PazionartHeart className="w-8 h-[22px]" />, nombre: "Me apaziona" }));
  const first = state.count === 0 ? "Sé el primero en decir que te apaziona" : undefined;

  if (tiny) {
    return (
      <QuienReacciono personas={people} isLight={isLight} mantener>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={state.byMe}
        title={first}
        className={`group inline-flex items-center gap-1 font-semibold cursor-pointer ${
          state.byMe ? "text-[#A45D41]" : "hover:text-[#A45D41]"
        }`}
      >
        <span key={popKey} className={popKey ? "apaziona-pop inline-flex" : "inline-flex"}>
          <PazionartHeart
            className={`w-5 h-3.5 ${state.byMe ? "" : "opacity-55 saturate-50 group-hover:opacity-100 group-hover:saturate-100"}`}
          />
        </span>
        {state.byMe ? "Me apaziona" : "Apaziona"}
        {state.count > 0 && <span className="tabular-nums">· {state.count}</span>}
      </button>
      </QuienReacciono>
    );
  }

  return (
    <QuienReacciono personas={people} isLight={isLight} mantener>
    <button
      type="button"
      onClick={toggle}
      aria-pressed={state.byMe}
      title={first}
      className={`group inline-flex items-center gap-1.5 rounded-full border transition-colors cursor-pointer ${
        compact ? "px-2.5 py-1 text-xs" : "px-3 py-1 text-xs"
      } font-semibold ${
        state.byMe
          ? "border-[#A45D41]/40 bg-[#A45D41]/12 text-[#A45D41]"
          : "border-[#8D996E]/25 text-[#8D996E] hover:border-[#A45D41]/40 hover:text-[#A45D41]"
      }`}
    >
      <span key={popKey} className={popKey ? "apaziona-pop inline-flex" : "inline-flex"}>
        <PazionartHeart
          className={`${compact ? "w-7 h-5" : "w-8 h-[22px]"} transition-[filter,opacity] ${
            state.byMe ? "drop-shadow-[0_0_6px_rgba(164,93,65,0.45)]" : "opacity-55 saturate-50 group-hover:opacity-100 group-hover:saturate-100"
          }`}
        />
      </span>
      {!compact && <span>{state.byMe ? "Me apaziona" : "¿Te apaziona?"}</span>}
      {state.count > 0 && <span className="tabular-nums">{state.count}</span>}
    </button>
    </QuienReacciono>
  );
}
