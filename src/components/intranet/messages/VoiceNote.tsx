"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Loader2, Pause, Play } from "lucide-react";
import { chatFileUrl, formatDuration, type ChatMessage } from "@/lib/chat";

/**
 * Un solo reproductor para todas las notas: suena una a la vez y, en iPhone, el primer toque lo «desbloquea»
 * para que la siguiente nota pueda empezar sola.
 */
const SILENT = "data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA";
const RATES = [1, 1.5, 2];
const RATE_KEY = "pz_voice_rate";
let shared: HTMLAudioElement | null = null;
let owner: number | null = null;
let ownerLoading = false;
let afterEnd: (() => void) | null = null;
let rate = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function currentRate() {
  if (!rate) {
    const v = typeof window === "undefined" ? 1 : Number(window.localStorage.getItem(RATE_KEY));
    rate = RATES.includes(v) ? v : 1;
  }
  return rate;
}

function nextRate() {
  const r = RATES[(RATES.indexOf(currentRate()) + 1) % RATES.length];
  rate = r;
  try {
    window.localStorage.setItem(RATE_KEY, String(r));
  } catch {}
  if (shared) {
    shared.defaultPlaybackRate = r;
    shared.playbackRate = r;
  }
  emit();
}

function player(): HTMLAudioElement {
  if (shared) return shared;
  const a = new Audio();
  a.preload = "auto";
  const real = () => !a.src.startsWith("data:");
  a.addEventListener("playing", () => {
    if (!real()) return;
    ownerLoading = false;
    if (a.playbackRate !== currentRate()) a.playbackRate = currentRate();
    emit();
  });
  a.addEventListener("pause", () => real() && emit());
  a.addEventListener("timeupdate", () => real() && emit());
  a.addEventListener("ended", () => {
    if (!real()) return;
    const then = afterEnd;
    owner = null;
    afterEnd = null;
    emit();
    then?.();
  });
  shared = a;
  return a;
}

/** Hace sonar la nota de voz de ese mensaje (para seguir con la siguiente). */
export function playVoice(messageId: number) {
  window.dispatchEvent(new CustomEvent("pz-voice-play", { detail: messageId }));
}

const speedLabel = (r: number) => `${String(r).replace(".", ",")}×`;

export function VoicePlayer({
  message,
  mine,
  isLight,
  onHeard,
  onTranscribe,
  onEnded,
}: {
  message: ChatMessage;
  mine: boolean;
  isLight: boolean;
  onHeard: () => void;
  onTranscribe: () => Promise<void>;
  /** Al terminar: la siguiente nota, si la hay. */
  onEnded?: () => void;
}) {
  const [snap, setSnap] = useState<{ state: "idle" | "loading" | "playing" | "paused"; pos: number; speed: number }>(() => ({ state: "idle", pos: 0, speed: currentRate() }));
  const [error, setError] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const told = useRef(false);
  const latest = useRef({ onHeard, onEnded });
  useEffect(() => {
    latest.current = { onHeard, onEnded };
  });
  const total = (message.durationMs || 0) / 1000;
  const id = message.id;

  const start = useCallback(async () => {
    setError(null);
    const a = player();
    if (owner === id && !a.src.startsWith("data:")) {
      if (a.paused) await a.play().catch(() => setError("No se pudo reproducir."));
      else a.pause();
      return;
    }
    a.pause();
    owner = id;
    ownerLoading = true;
    afterEnd = () => latest.current.onEnded?.();
    emit();
    // Dentro del toque, aunque el archivo tarde en bajar: así iPhone deja sonar las siguientes.
    a.src = SILENT;
    a.play().catch(() => {});
    try {
      const url = message.localUrl || (await chatFileUrl(id));
      if (owner !== id) return;
      a.src = url;
      a.defaultPlaybackRate = currentRate();
      a.playbackRate = currentRate();
      await a.play();
    } catch {
      if (owner === id) {
        owner = null;
        ownerLoading = false;
        afterEnd = null;
        emit();
        setError("No se pudo reproducir.");
      }
    }
  }, [id, message.localUrl]);

  // Sigue al reproductor compartido y responde a «que suene esta nota».
  useEffect(() => {
    const read = () => {
      const a = shared;
      const on = owner === id && a !== null;
      const state = !on ? "idle" : ownerLoading ? "loading" : a.paused ? "paused" : "playing";
      setSnap({ state, pos: on ? a.currentTime : 0, speed: currentRate() });
      if (state === "playing" && !told.current && !mine) {
        told.current = true;
        latest.current.onHeard();
      }
    };
    const onPlay = (e: Event) => {
      if ((e as CustomEvent<number>).detail === id) void start();
    };
    subs.add(read);
    window.addEventListener("pz-voice-play", onPlay);
    return () => {
      subs.delete(read);
      window.removeEventListener("pz-voice-play", onPlay);
      // Al salir de la conversación, deja de sonar.
      if (owner === id) {
        shared?.pause();
        owner = null;
        afterEnd = null;
      }
    };
  }, [id, mine, start]);

  const seek = (v: number) => {
    if (owner === id && shared && Number.isFinite(v)) shared.currentTime = v;
    setSnap((s) => ({ ...s, pos: v }));
  };

  const transcribe = async () => {
    setTranscribing(true);
    setError(null);
    try {
      await onTranscribe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo pasar a texto.");
    } finally {
      setTranscribing(false);
    }
  };

  const { state, pos, speed } = snap;
  const track = mine ? "accent-white" : isLight ? "accent-[#A45D41]" : "accent-[#D48B6A]";
  const btn = mine ? "bg-white/20 hover:bg-white/30" : isLight ? "bg-[#A45D41] text-white hover:bg-[#8E4F37]" : "bg-[#D48B6A] text-[#151D14] hover:bg-[#E0A083]";
  const pill = mine ? "bg-white/20 hover:bg-white/30" : isLight ? "bg-[#1A2219]/10 hover:bg-[#1A2219]/15" : "bg-[#F5F2ED]/12 hover:bg-[#F5F2ED]/20";
  const shown = state === "idle" ? total : pos;

  return (
    <div className="min-w-[220px] max-w-[300px]">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => void start()}
          className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center cursor-pointer ${btn}`}
          aria-label={state === "playing" ? "Pausar nota de voz" : "Escuchar nota de voz"}
        >
          {state === "loading" ? <Loader2 className="w-4 h-4 animate-spin" /> : state === "playing" ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>
        <input
          type="range"
          min={0}
          max={total || 1}
          step={0.1}
          value={Math.min(pos, total || 1)}
          onChange={(e) => seek(Number(e.target.value))}
          disabled={state === "idle" || state === "loading"}
          aria-label="Avance de la nota de voz"
          className={`flex-1 h-1 cursor-pointer ${track}`}
        />
        {state === "playing" || state === "paused" ? (
          <button
            type="button"
            onClick={nextRate}
            className={`shrink-0 min-w-9 h-6 px-1.5 rounded-full text-[11px] font-bold tabular-nums cursor-pointer ${pill}`}
            aria-label={`Velocidad ${speedLabel(speed)}. Cambiar velocidad`}
            title="Velocidad"
          >
            {speedLabel(speed)}
          </button>
        ) : null}
        <span className="text-[11px] tabular-nums opacity-80 w-9 text-right">{formatDuration(shown * 1000)}</span>
      </div>
      {message.transcript ? (
        <p className={`mt-2 text-[13px] leading-snug whitespace-pre-wrap rounded-xl px-3 py-2 ${mine ? "bg-black/15" : isLight ? "bg-white/70" : "bg-black/20"}`}>
          {message.transcript}
        </p>
      ) : (
        !message.tempId && (
          <button
            type="button"
            onClick={() => void transcribe()}
            disabled={transcribing}
            className={`mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-60 ${mine ? "text-white/85 hover:text-white" : isLight ? "text-[#A45D41]" : "text-[#D48B6A]"}`}
          >
            {transcribing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
            {transcribing ? "Pasando a texto…" : "Pasar a texto"}
          </button>
        )
      )}
      {error && <p className="mt-1 text-[11px] text-red-300">{error}</p>}
    </div>
  );
}

const VOICE_TYPES = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
export const VOICE_MAX_MS = 5 * 60 * 1000;

/** Graba notas de voz con el micrófono (AAC en iPhone y en Chrome si se puede; si no, Opus). */
export function useVoiceRecorder(onDone: (blob: Blob, durationMs: number) => void) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const started = useRef(0);
  const timer = useRef<number | null>(null);
  const keep = useRef(true);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  const cleanup = () => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    rec.current = null;
    setRecording(false);
    setElapsed(0);
  };

  const stop = useCallback((send: boolean) => {
    keep.current = send;
    const r = rec.current;
    if (r && r.state !== "inactive") r.stop();
    else cleanup();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Este navegador no permite grabar audio.");
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      stream.current = s;
      const mimeType = VOICE_TYPES.find((t) => MediaRecorder.isTypeSupported?.(t)) || "";
      const r = new MediaRecorder(s, mimeType ? { mimeType, audioBitsPerSecond: 64000 } : undefined);
      chunks.current = [];
      keep.current = true;
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        const ms = Date.now() - started.current;
        const blob = new Blob(chunks.current, { type: r.mimeType || mimeType || "audio/mp4" });
        cleanup();
        if (!keep.current) return;
        if (ms < 700 || !blob.size) setError("La nota de voz quedó muy corta. Graba al menos un segundo.");
        else done.current(blob, Math.min(ms, VOICE_MAX_MS));
      };
      rec.current = r;
      started.current = Date.now();
      r.start(1000);
      setRecording(true);
      timer.current = window.setInterval(() => {
        const ms = Date.now() - started.current;
        setElapsed(ms);
        if (ms >= VOICE_MAX_MS) stop(true);
      }, 200);
    } catch (err) {
      cleanup();
      const name = err instanceof DOMException ? err.name : "";
      setError(name === "NotAllowedError" ? "Permite el micrófono para grabar notas de voz." : "No se pudo usar el micrófono.");
    }
  }, [stop]);

  useEffect(
    () => () => {
      keep.current = false;
      if (rec.current && rec.current.state !== "inactive") rec.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
      if (timer.current) window.clearInterval(timer.current);
    },
    []
  );

  return { recording, elapsed, error, start, stop, setError };
}
