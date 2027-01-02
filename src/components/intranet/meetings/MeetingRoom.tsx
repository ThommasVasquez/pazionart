"use client";

import { useEffect, useRef, useState } from "react";
import type RealtimeKitClient from "@cloudflare/realtimekit";
import { RealtimeKitProvider, useRealtimeKitClient } from "@cloudflare/realtimekit-react";
import { RtkMeeting, defaultLanguage, useLanguage as rtkLanguage } from "@cloudflare/realtimekit-react-ui";
import { CircleAlert, Loader2 } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { RTK_ES } from "./rtkSpanish";

const RTK_T = { es: rtkLanguage({ ...defaultLanguage, ...RTK_ES }), en: rtkLanguage(defaultLanguage) };

/** La sala de video de Cloudflare a pantalla completa. Se carga solo al entrar a una llamada. */
export default function MeetingRoom({ token, kind, onLeft, onJoined, backTo = "Reuniones" }: { token: string; kind: "video" | "audio"; onLeft: () => void; onJoined?: (meeting: RealtimeKitClient) => void; backTo?: string }) {
  const { lang } = usePreferences();
  const [meeting, initMeeting] = useRealtimeKitClient();
  const [failed, setFailed] = useState<string | null>(null);
  const left = useRef(onLeft);
  const joined = useRef(onJoined);
  useEffect(() => {
    left.current = onLeft;
    joined.current = onJoined;
  });

  useEffect(() => {
    initMeeting({ authToken: token, defaults: { audio: true, video: kind === "video" } }).catch((err: unknown) => {
      const text = String(err instanceof Error ? err.message : err);
      setFailed(
        /auth token|ERR0004/i.test(text)
          ? `No pudimos verificar tu acceso. Puede que la reunión haya terminado; vuelve a entrar desde ${backTo}.`
          : /network|fetch|socket/i.test(text)
          ? "No pudimos conectarte. Revisa tu internet e intenta de nuevo."
          : "Algo falló al abrir la sala. Intenta entrar de nuevo."
      );
    });
  }, [token, kind, initMeeting, backTo]);

  // Al salir (o si quien la abrió la termina para todos), se cierra la pantalla.
  useEffect(() => {
    if (!meeting) return;
    const onRoomLeft = () => window.setTimeout(() => left.current(), 1200);
    const onRoomJoined = () => joined.current?.(meeting);
    meeting.self.on("roomLeft", onRoomLeft);
    meeting.self.on("roomJoined", onRoomJoined);
    return () => {
      meeting.self.off("roomJoined", onRoomJoined);
      meeting.self.off("roomLeft", onRoomLeft);
    };
  }, [meeting]);

  if (failed) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 px-6 text-center text-[#F5F2ED]">
        <CircleAlert className="w-8 h-8 text-[#E2B862]" />
        <p className="max-w-sm text-sm">{failed}</p>
        <button type="button" onClick={() => left.current()} className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#A45D41] text-white hover:bg-[#8E4F37] cursor-pointer">
          Cerrar
        </button>
      </div>
    );
  }

  return (
    <RealtimeKitProvider
      value={meeting}
      fallback={
        <p className="h-full flex items-center justify-center gap-2 text-sm text-[#F5F2ED]/80">
          <Loader2 className="w-5 h-5 animate-spin" /> Conectando…
        </p>
      }
    >
      <RtkMeeting mode="fill" meeting={meeting} showSetupScreen leaveOnUnmount t={RTK_T[lang]} />
    </RealtimeKitProvider>
  );
}
