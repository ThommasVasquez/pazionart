"use client";

import { useEffect, useState } from "react";
import { CalendarDays, History, Share2 } from "lucide-react";
import type { PazionartUser, TeamMember, UserChannel } from "@/lib/intranet";
import PlatformsSection from "../PlatformsSection";
import Calendario from "./Calendario";
import HistorialGeneral from "./Historial";
import { PIEZA_PEDIDA } from "./abrirPieza";

let enPlataformas = false;
/** Desde el Resumen se viene a ver las plataformas, no el calendario. */
export const abrirEnPlataformas = () => { enPlataformas = true; };

export default function SocialSection({ user, team, channels, isLight, onOpenChannel, onRefreshMyChannels }: {
  user: PazionartUser; team: TeamMember[]; channels: UserChannel[]; isLight: boolean; onOpenChannel: (ch: UserChannel) => void; onRefreshMyChannels: () => Promise<void>;
}) {
  const [vista, setVista] = useState<"calendario" | "historial" | "plataformas">(() => { const v = enPlataformas; enPlataformas = false; return v ? "plataformas" : "calendario"; });
  useEffect(() => {
    const ver = () => setVista("calendario");
    window.addEventListener(PIEZA_PEDIDA, ver);
    return () => window.removeEventListener(PIEZA_PEDIDA, ver);
  }, []);
  const caja = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const boton = (activo: boolean) => `inline-flex items-center gap-2 min-h-10 px-4 rounded-lg text-sm font-semibold cursor-pointer ${activo ? "bg-[#8D996E] text-[#151D14]" : isLight ? "text-[#5A6258]" : "text-[#B8B3A8]"}`;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* La letra manuscrita no trae tildes: «Gestión» va en la de texto. */}
        <h1 className="font-body font-semibold text-2xl sm:text-3xl">Gestión social y plataformas</h1>
        <div className={`inline-flex flex-wrap p-1 rounded-xl border ${caja}`} role="group" aria-label="Qué ver">
          <button type="button" aria-pressed={vista === "calendario"} className={boton(vista === "calendario")} onClick={() => setVista("calendario")}><CalendarDays className="w-4 h-4" /> Calendario</button>
          {user.canManageOperations && <button type="button" aria-pressed={vista === "historial"} className={boton(vista === "historial")} onClick={() => setVista("historial")}><History className="w-4 h-4" /> Historial</button>}
          <button type="button" aria-pressed={vista === "plataformas"} className={boton(vista === "plataformas")} onClick={() => setVista("plataformas")}><Share2 className="w-4 h-4" /> Plataformas</button>
        </div>
      </div>
      {vista === "historial" && user.canManageOperations ? <HistorialGeneral isLight={isLight} /> : vista === "plataformas" ? <PlatformsSection user={user} channels={channels} isLight={isLight} onOpenChannel={onOpenChannel} onRefreshMyChannels={onRefreshMyChannels} /> : <Calendario user={user} team={team} isLight={isLight} />}
    </div>
  );
}
