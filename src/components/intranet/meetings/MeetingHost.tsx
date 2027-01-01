"use client";

import Bold from "../Bold";
import { Suspense, lazy, useEffect, useState } from "react";
import { Loader2, Phone, Sparkles, UserPlus, Video, X } from "lucide-react";
import { meetingsApi, type AgendaItem, type JoinResponse, type MeetingKind } from "@/lib/meetings";
import { ChatModal } from "../messages/ChatDialogs";
import { chatTheme } from "../messages/theme";
import MeetingCopilot from "./MeetingCopilot";
import GuestInvite from "./GuestInvite";
import MeetingKnocks from "./MeetingKnocks";

const MeetingRoom = lazy(() => import("./MeetingRoom"));

/**
 * Entrar a una reunión desde cualquier parte (Reuniones, un chat o un aviso): primero el aviso de que se transcribe
 * y luego la sala a pantalla completa.
 */
export default function MeetingHost({ isLight, onOpenMeeting }: { isLight: boolean; onOpenMeeting: (id: string) => void }) {
  const t = chatTheme(isLight);
  const [ask, setAsk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; ended: boolean } | null>(null);
  const [active, setActive] = useState<{ id: string; token: string; kind: MeetingKind; title: string; host: boolean; doorkeeper: boolean; agenda: AgendaItem[]; plannedMinutes: number | null } | null>(null);
  const [inviting, setInviting] = useState(false);
  /** Pidió entrar y espera respuesta, o no lo aceptaron. */
  const [wait, setWait] = useState<{ id: string; hostName: string; denied: boolean } | null>(null);

  useEffect(() => {
    const onJoin = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (!id) return;
      setError(null);
      setWait(null);
      setAsk(id);
    };
    window.addEventListener("pz-meeting-join", onJoin);
    return () => window.removeEventListener("pz-meeting-join", onJoin);
  }, []);

  // Con la llamada abierta, la página de atrás no se mueve.
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);

  const applyJoin = (id: string, r: JoinResponse) => {
    if (!r.token) {
      setWait({ id, hostName: r.hostName || "", denied: Boolean(r.denied) });
      return;
    }
    setActive({ id, token: r.token, kind: r.kind, title: r.title, host: r.host, doorkeeper: r.doorkeeper, agenda: r.agenda || [], plannedMinutes: r.plannedMinutes ?? null });
    setWait(null);
    setAsk(null);
  };

  // Mientras espera, pregunta cada pocos segundos si ya lo aceptaron.
  const waitingId = wait && !wait.denied ? wait.id : null;
  useEffect(() => {
    if (!waitingId) return;
    let live = true;
    let timer = 0;
    const tick = async () => {
      try {
        const r = await meetingsApi.join(waitingId, false);
        if (!live) return;
        if (r.token || r.denied) {
          applyJoin(waitingId, r);
          return;
        }
      } catch (err) {
        const text = err instanceof Error ? err.message : "";
        if (live && /termin/i.test(text)) {
          setWait(null);
          setError({ text, ended: true });
          return;
        }
      }
      if (live) timer = window.setTimeout(() => void tick(), 3000);
    };
    timer = window.setTimeout(() => void tick(), 3000);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [waitingId]);

  const closeAsk = () => {
    if (waitingId) void meetingsApi.cancelJoin(waitingId).catch(() => null);
    setWait(null);
    setAsk(null);
  };

  const enter = async () => {
    if (!ask) return;
    setBusy(true);
    setError(null);
    try {
      applyJoin(ask, await meetingsApi.join(ask, true));
    } catch (err) {
      const text = err instanceof Error ? err.message : "No se pudo entrar a la reunión.";
      setError({ text, ended: /termin/i.test(text) });
    } finally {
      setBusy(false);
    }
  };

  const leave = () => {
    const id = active?.id;
    setActive(null);
    setInviting(false);
    if (id) window.dispatchEvent(new CustomEvent("pz-meetings-refresh", { detail: id }));
  };

  return (
    <>
      {ask && (
        <ChatModal title="Entrar a la reunión" isLight={isLight} onClose={closeAsk}>
          <div className={`flex gap-3 p-3 rounded-xl ${t.sub}`}>
            <Sparkles className={`w-5 h-5 shrink-0 mt-0.5 ${t.accent}`} />
            <p className="text-sm leading-relaxed">
              Esta reunión <strong>se transcribe</strong>. Al terminar, la IA de ENERGYSOFTmedia® redacta el acta con resumen, decisiones y tareas, y se la envía a quienes estuvieron. No se graba el video.
            </p>
          </div>
          <p className={`mt-3 text-xs ${t.muted}`}>Si vas a hablar de algo personal o confidencial que no deba quedar en el acta, mejor hazlo por otro medio.</p>
          {wait && (
            <div role="status" className={`mt-3 flex items-center gap-3 p-3 rounded-xl text-sm ${wait.denied ? "bg-red-500/12 text-red-400" : t.sub}`}>
              {!wait.denied && <Loader2 className={`w-5 h-5 shrink-0 animate-spin ${t.accent}`} />}
              <p>{wait.denied ? `${wait.hostName} no aceptó tu entrada. Puedes volver a pedirla en un minuto.` : `Esperando a que ${wait.hostName} te acepte. Entras apenas responda.`}</p>
            </div>
          )}
          {error && (
            <div className="mt-3 p-3 rounded-xl bg-red-500/12 text-xs text-red-400">
              {error.text}
              {error.ended && (
                <button
                  type="button"
                  onClick={() => {
                    const id = ask;
                    setAsk(null);
                    onOpenMeeting(id);
                  }}
                  className="ml-2 underline font-semibold cursor-pointer"
                >
                  Ver en Reuniones
                </button>
              )}
            </div>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={closeAsk} className={`px-4 py-2 rounded-xl text-sm cursor-pointer ${t.hover}`}>
              Cancelar
            </button>
            <button type="button" onClick={() => void enter()} disabled={busy || Boolean(waitingId)} className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60 ${t.primary}`}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />} {waitingId ? "Esperando…" : wait?.denied ? "Volver a pedir" : "Entrar"}
            </button>
          </div>
        </ChatModal>
      )}
      {active && (
        <div className="fixed inset-0 z-[300] flex flex-col bg-[#0F150E] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]" role="dialog" aria-modal="true" aria-label={active.title}>
          <div className="flex items-center gap-2 px-3 py-2 text-[#F5F2ED] border-b border-[#F5F2ED]/10">
            {active.kind === "audio" ? <Phone className="w-4 h-4 text-[#D48B6A]" /> : <Video className="w-4 h-4 text-[#D48B6A]" />}
            <p className="flex-1 min-w-0 truncate text-sm font-semibold"><Bold text={active.title} /></p>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#F5F2ED]/60">
              <Sparkles className="w-3.5 h-3.5" /> Se transcribe para el acta
            </span>
            {active.host && (
              <button type="button" onClick={() => setInviting(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer bg-[#F5F2ED]/10 hover:bg-[#F5F2ED]/18">
                <UserPlus className="w-4 h-4" /> Invitar
              </button>
            )}
            <button type="button" onClick={leave} className="p-2 rounded-lg cursor-pointer hover:bg-[#F5F2ED]/10" aria-label="Salir de la reunión" title="Salir">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="relative flex-1 min-h-0">
            <Suspense
              fallback={
                <p className="h-full flex items-center justify-center gap-2 text-sm text-[#F5F2ED]/80">
                  <Loader2 className="w-5 h-5 animate-spin" /> Abriendo la sala…
                </p>
              }
            >
              <MeetingRoom token={active.token} kind={active.kind} onLeft={leave} />
            </Suspense>
            {active.doorkeeper && <MeetingKnocks id={active.id} sound className="absolute z-30 top-3 left-1/2 -translate-x-1/2 w-[min(94vw,420px)]" />}
            <MeetingCopilot agenda={active.agenda} plannedMinutes={active.plannedMinutes} />
          </div>
        </div>
      )}
      {/* Encima de la sala de video. */}
      {active && inviting && (
        <div className="relative z-[310]">
          <GuestInvite id={active.id} isLight={false} onClose={() => setInviting(false)} />
        </div>
      )}
    </>
  );
}
