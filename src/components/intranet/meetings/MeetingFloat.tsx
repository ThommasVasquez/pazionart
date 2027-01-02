"use client";

import { useEffect, useRef, useState } from "react";
import type RealtimeKitClient from "@cloudflare/realtimekit";
import { Maximize2, Mic, MicOff, PictureInPicture2 } from "lucide-react";
import { useFloating } from "./useFloating";

const VIDEO_ID = "pz-meeting-float";

type PipVideo = HTMLVideoElement & { webkitSupportsPresentationMode?: (m: string) => boolean; webkitSetPresentationMode?: (m: string) => void };
const pipVideo = () => document.getElementById(VIDEO_ID) as PipVideo | null;

const canPip = () => {
  if (typeof document === "undefined") return false;
  if (document.pictureInPictureEnabled) return true;
  return Boolean((document.createElement("video") as PipVideo).webkitSupportsPresentationMode?.("picture-in-picture"));
};

/** Saca a quien habla a una ventana del teléfono o del computador, que sigue encima de las otras aplicaciones. */
async function openPip(): Promise<boolean> {
  const v = pipVideo();
  if (!v) return false;
  try {
    if (document.pictureInPictureElement === v) {
      await document.exitPictureInPicture();
      return true;
    }
    if (v.paused) void v.play().catch(() => null);
    if (typeof v.requestPictureInPicture === "function" && document.pictureInPictureEnabled) await v.requestPictureInPicture();
    else if (v.webkitSetPresentationMode) v.webkitSetPresentationMode("picture-in-picture");
    else return false;
    return true;
  } catch {
    return false;
  }
}

export function PipButton({ className }: { className: string }) {
  const [able] = useState(canPip);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!failed) return;
    const id = window.setTimeout(() => setFailed(false), 4000);
    return () => window.clearTimeout(id);
  }, [failed]);
  if (!able) return null;
  return (
    <>
      <button type="button" data-no-drag onClick={() => void openPip().then((ok) => setFailed(!ok))} className={className} aria-label="Ventana flotante" title="Ventana flotante: sigue la reunión desde otras aplicaciones">
        <PictureInPicture2 className="w-5 h-5" />
      </button>
      {failed && (
        <p role="alert" className="fixed z-[320] left-1/2 -translate-x-1/2 top-[calc(env(safe-area-inset-top)+4rem)] w-max max-w-[90vw] px-4 py-2.5 rounded-xl bg-[#1A2219] text-[#F5F2ED] text-sm border border-[#F5F2ED]/15">
          Este navegador no dejó abrir la ventana flotante.
        </p>
      )}
    </>
  );
}

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase() || "·";

function paint(canvas: HTMLCanvasElement, name: string) {
  const g = canvas.getContext("2d");
  if (!g) return;
  g.fillStyle = "#1A2219";
  g.fillRect(0, 0, 480, 360);
  g.fillStyle = "#8D996E";
  g.beginPath();
  g.arc(240, 150, 78, 0, Math.PI * 2);
  g.fill();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#121A11";
  g.font = "700 62px sans-serif";
  g.fillText(initials(name), 240, 154);
  g.fillStyle = "#F5F2ED";
  g.font = "600 30px sans-serif";
  g.fillText(name, 240, 290, 440);
}

/**
 * La reunión en pequeño: muestra a quien habla mientras la persona usa el resto de la intranet.
 * Siempre está montada, porque de su video sale también la ventana flotante del teléfono.
 */
export default function MeetingFloat({ meeting, title, minimized, onExpand }: { meeting: RealtimeKitClient; title: string; minimized: boolean; onExpand: () => void }) {
  const { attach, style: spot, handle, dragging, wasDragged } = useFloating("pz_meeting_spot");
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [speaker, setSpeaker] = useState("");
  const [, bump] = useState(0);

  useEffect(() => {
    const redo = () => bump((n) => n + 1);
    const talk = (e: { peerId: string }) => setSpeaker(e.peerId);
    const { self, participants } = meeting;
    const joined = participants.joined;
    joined.on("participantJoined", redo);
    joined.on("participantLeft", redo);
    joined.on("videoUpdate", redo);
    joined.on("screenShareUpdate", redo);
    participants.on("activeSpeaker", talk);
    self.on("audioUpdate", redo);
    return () => {
      joined.off("participantJoined", redo);
      joined.off("participantLeft", redo);
      joined.off("videoUpdate", redo);
      joined.off("screenShareUpdate", redo);
      participants.off("activeSpeaker", talk);
      self.off("audioUpdate", redo);
    };
  }, [meeting]);

  const people = meeting.participants.joined.toArray();
  const sharing = people.find((p) => p.screenShareEnabled && p.screenShareTracks?.video);
  const who = sharing || people.find((p) => p.id === speaker) || people.find((p) => p.videoEnabled) || people[0];
  const track = sharing ? sharing.screenShareTracks.video : who?.videoEnabled ? who.videoTrack : null;
  const name = who?.name || "Esperando a los demás";
  const micOn = meeting.self.audioEnabled;

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (track) v.srcObject = new MediaStream([track]);
    else {
      // Sin cámara también hay algo que mostrar: el nombre de quien habla.
      const c = canvas.current || (canvas.current = Object.assign(document.createElement("canvas"), { width: 480, height: 360 }));
      paint(c, name);
      const stream = c.captureStream(5);
      v.srcObject = stream;
      paint(c, name);
    }
    void v.play().catch(() => null);
  }, [track, name]);

  // Al volver de otra aplicación: se cierra la ventana flotante y se recuperan micrófono y cámara si el teléfono los cortó.
  useEffect(() => {
    const back = async () => {
      if (document.visibilityState !== "visible") return;
      const v = video.current;
      if (v && document.pictureInPictureElement === v) await document.exitPictureInPicture().catch(() => null);
      if (v?.paused) void v.play().catch(() => null);
      const { self } = meeting;
      try {
        if (self.audioEnabled && self.audioTrack?.readyState === "ended") {
          await self.disableAudio();
          await self.enableAudio();
        }
        if (self.videoEnabled && self.videoTrack?.readyState === "ended") {
          await self.disableVideo();
          await self.enableVideo();
        }
      } catch {
        /* queda apagado y la persona lo prende */
      }
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [meeting]);

  const btn = "flex-1 flex items-center justify-center py-2.5 cursor-pointer hover:bg-[#F5F2ED]/10";
  return (
    <div className={`fixed inset-x-0 top-[calc(env(safe-area-inset-top)+3.5rem)] bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-[280] pointer-events-none ${minimized ? "" : "opacity-0"}`} inert={!minimized} aria-hidden={!minimized}>
      <div
        ref={attach}
        style={spot}
        role="group"
        aria-label={`Reunión en curso: ${title}`}
        className={`absolute w-44 rounded-2xl overflow-hidden bg-[#121A11] text-[#F5F2ED] border border-[#F5F2ED]/15 shadow-2xl select-none ${minimized ? "pointer-events-auto" : ""}`}
      >
        <button type="button" {...handle} onClick={() => !wasDragged() && onExpand()} className={`relative block w-full ${dragging ? "cursor-grabbing" : "cursor-pointer"}`} aria-label="Volver a la reunión" title="Toca para volver; arrastra para mover">
          <video id={VIDEO_ID} ref={video} muted playsInline autoPlay className={`block w-full aspect-[4/3] bg-[#1A2219] ${sharing ? "object-contain" : "object-cover"}`} />
          {track && <span className="absolute left-2 bottom-2 max-w-[85%] truncate px-2 py-0.5 rounded-md bg-black/65 text-xs">{name}</span>}
        </button>
        <div className="flex">
          <button type="button" onClick={() => void (micOn ? meeting.self.disableAudio() : meeting.self.enableAudio())} className={`${btn} ${micOn ? "" : "text-[#E89A7A]"}`} aria-pressed={!micOn} aria-label={micOn ? "Silenciar mi micrófono" : "Activar mi micrófono"} title={micOn ? "Silenciar mi micrófono" : "Activar mi micrófono"}>
            {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
          </button>
          <PipButton className={btn} />
          <button type="button" onClick={onExpand} className={btn} aria-label="Volver a la reunión" title="Volver a la reunión">
            <Maximize2 className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
