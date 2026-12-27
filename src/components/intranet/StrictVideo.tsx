"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize, Play, RotateCcw } from "lucide-react";

/**
 * Reproductores de capacitación: sin controles, sin pausa y sin adelantar.
 * Si el video se pausa (también al cambiar de pestaña o bloquear el celular) o se intenta adelantar,
 * vuelve al inicio. Avisa onStart(duración) al arrancar y onDone() al terminar.
 */
export interface Checkpoint {
  at: number;
  q: string;
  options: string[];
}
interface Props {
  onStart: (duration: number, reason?: string) => Promise<void> | void;
  onDone: () => void;
  muted: string;
  /** Preguntas que detienen el video en un segundo dado; si la respuesta es incorrecta, empieza de nuevo. */
  checkpoints?: Checkpoint[];
  onCheckpoint?: (index: number, answer: number) => Promise<boolean>;
}
const WRONG = "Respuesta incorrecta: el video empieza de nuevo. Pon atención a esa parte.";

function Question({ cp, onAnswer }: { cp: Checkpoint; onAnswer: (k: number) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-xl bg-[#151D14] border border-[#8D996E]/30 p-4 space-y-2 text-[#F5F2ED]">
        <p className="text-[11px] uppercase tracking-wider text-[#8D996E]">Pregunta del video</p>
        <p className="text-sm font-semibold">{cp.q}</p>
        {cp.options.map((o, k) => (
          <button key={k} type="button" disabled={busy} onClick={() => { setBusy(true); onAnswer(k); }} className="w-full text-left text-xs px-3 py-2 rounded-lg border border-[#8D996E]/30 hover:bg-[#8D996E]/15 cursor-pointer disabled:opacity-50">{o}</button>
        ))}
      </div>
    </div>
  );
}

function useRestartNotice() {
  const [notice, setNotice] = useState<string | null>(null);
  return { notice, setNotice };
}

function Shell({ children, notice, playing, onPlay, muted, progress, wrapRef, question, cps }: { children: React.ReactNode; notice: string | null; playing: boolean; onPlay: () => void; muted: string; progress: number; wrapRef: React.RefObject<HTMLDivElement | null>; question?: React.ReactNode; cps?: number }) {
  return (
    <div className="space-y-1.5">
      <div ref={wrapRef} className="relative w-full aspect-video rounded-lg overflow-hidden bg-black select-none" onContextMenu={(e) => e.preventDefault()}>
        {children}
        {/* Capa que bloquea clics sobre el video (no se puede pausar ni adelantar tocándolo). */}
        <div className="absolute inset-0" />
        {!playing && (
          <button type="button" onClick={onPlay} className="absolute inset-0 m-auto w-fit h-fit inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#A45D41] text-[#F5F2ED] text-sm font-semibold cursor-pointer">
            {notice ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />} {notice ? "Empezar de nuevo" : "Reproducir"}
          </button>
        )}
        {playing && (
          <button type="button" onClick={() => void wrapRef.current?.requestFullscreen?.()} className="absolute bottom-2 right-2 p-1.5 rounded-md bg-black/50 text-white cursor-pointer" aria-label="Pantalla completa">
            <Maximize className="w-4 h-4" />
          </button>
        )}
        <div className="absolute bottom-0 left-0 h-1 bg-[#8D996E]" style={{ width: `${Math.round(progress * 100)}%` }} />
        {question}
      </div>
      {notice ? <p className="text-xs text-amber-500">{notice}</p> : <p className={`text-[11px] ${muted}`}>Mira el video completo de una vez: si lo pausas, cambias de pestaña o intentas adelantarlo, empieza de nuevo.{cps ? ` Tiene ${cps} ${cps === 1 ? "pregunta" : "preguntas"} en el camino: si fallas una, también empieza de nuevo.` : ""}</p>}
    </div>
  );
}

export function StrictFileVideo({ src, onStart, onDone, muted, checkpoints = [], onCheckpoint }: Props & { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const asked = useRef<Set<number>>(new Set());
  const askingRef = useRef<number | null>(null);
  const [asking, setAsking] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const last = useRef(0);
  const done = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const { notice, setNotice } = useRestartNotice();
  const restart = (why: string) => {
    const v = ref.current;
    if (!v || done.current) return;
    askingRef.current = null;
    setAsking(null);
    asked.current = new Set();
    v.pause();
    v.currentTime = 0;
    last.current = 0;
    setProgress(0);
    setPlaying(false);
    setNotice(why);
  };
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && ref.current && (!ref.current.paused || askingRef.current !== null)) restart("Saliste de la pantalla: el video empieza de nuevo.");
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  });
  const reported = useRef(false);
  const wasRestart = useRef(false);
  const play = () => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = 0;
    last.current = 0;
    reported.current = false;
    asked.current = new Set();
    wasRestart.current = Boolean(notice);
    setNotice(null);
    setPlaying(true);
    void v.play().catch(() => setPlaying(false));
  };
  return (
    <Shell notice={notice} playing={playing} onPlay={play} muted={muted} progress={progress} wrapRef={wrapRef} cps={checkpoints.length}
      question={asking !== null && checkpoints[asking] ? <Question key={`${asking}-${notice}`} cp={checkpoints[asking]} onAnswer={(ans) => void (onCheckpoint?.(asking, ans) ?? Promise.resolve(true)).then((ok) => {
        if (!ok) return restart(WRONG);
        asked.current.add(asking);
        askingRef.current = null;
        setAsking(null);
        void ref.current?.play();
      })} /> : null}>
      <video
        ref={ref}
        src={src}
        playsInline
        preload="auto"
        disablePictureInPicture
        controlsList="nodownload noplaybackrate noremoteplayback"
        className="w-full h-full object-contain"
        onPlaying={(e) => {
          if (reported.current) return;
          reported.current = true;
          void onStart(e.currentTarget.duration || 0, wasRestart.current ? "reinicio" : undefined);
        }}
        onPause={(e) => { if (!e.currentTarget.ended && playing && askingRef.current === null) restart("El video se pausó: empieza de nuevo."); }}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (askingRef.current !== null) return;
          if (v.currentTime - last.current > 2.5) return restart("No se puede adelantar el video: empieza de nuevo.");
          last.current = v.currentTime;
          const k = checkpoints.findIndex((c, i) => !asked.current.has(i) && v.currentTime >= c.at);
          if (k >= 0) {
            askingRef.current = k;
            setAsking(k);
            v.pause();
          }
          if (v.duration) setProgress(v.currentTime / v.duration);
        }}
        onRateChange={(e) => { e.currentTarget.playbackRate = 1; }}
        onEnded={() => { done.current = true; setPlaying(false); setProgress(1); onDone(); }}
      />
    </Shell>
  );
}

// ---- YouTube, con la API del reproductor ----
interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allow: boolean): void;
  getDuration(): number;
  getCurrentTime(): number;
  destroy(): void;
}
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: unknown) => YTPlayer; PlayerState: Record<string, number> };
    onYouTubeIframeAPIReady?: () => void;
  }
}
let ytReady: Promise<void> | null = null;
function loadYouTube() {
  if (ytReady) return ytReady;
  ytReady = new Promise((resolve) => {
    if (window.YT?.Player) return resolve();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  });
  return ytReady;
}

export function StrictYouTube({ videoId, onStart, onDone, muted, checkpoints = [], onCheckpoint }: Props & { videoId: string }) {
  const asked = useRef<Set<number>>(new Set());
  const [asking, setAsking] = useState<number | null>(null);
  const cpsRef = useRef(checkpoints);
  const host = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const state = useRef({ playing: false, done: false, last: 0, reported: false, restart: false, asking: false });
  const startRef = useRef(onStart);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const { notice, setNotice } = useRestartNotice();
  const restart = (why: string) => {
    if (state.current.done) return;
    state.current.asking = false;
    state.current.playing = false;
    state.current.last = 0;
    asked.current = new Set();
    setAsking(null);
    player.current?.pauseVideo();
    player.current?.seekTo(0, true);
    setPlaying(false);
    setProgress(0);
    setNotice(why);
  };
  const restartRef = useRef(restart);
  const doneRef = useRef(onDone);
  useEffect(() => {
    restartRef.current = restart;
    doneRef.current = onDone;
    startRef.current = onStart;
    cpsRef.current = checkpoints;
  });
  useEffect(() => {
    let alive = true;
    void loadYouTube().then(() => {
      if (!alive || !host.current || !window.YT) return;
      player.current = new window.YT.Player(host.current, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: { controls: 0, disablekb: 1, fs: 0, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3 },
        events: {
          onReady: () => alive && setReady(true),
          onStateChange: (e: { data: number }) => {
            if (e.data === 0) {
              state.current.done = true;
              state.current.playing = false;
              setPlaying(false);
              setProgress(1);
              doneRef.current();
            } else if (e.data === 1 && state.current.playing && !state.current.reported) {
              state.current.reported = true;
              void startRef.current(player.current?.getDuration() || 0, state.current.restart ? "reinicio" : undefined);
            } else if (e.data === 2 && state.current.playing) restartRef.current("El video se pausó: empieza de nuevo.");
          },
        },
      });
    });
    const tick = setInterval(() => {
      const p = player.current;
      if (!p || !state.current.playing) return;
      const t = p.getCurrentTime();
      if (t - state.current.last > 3) return restartRef.current("No se puede adelantar el video: empieza de nuevo.");
      state.current.last = t;
      const k = cpsRef.current.findIndex((c, i) => !asked.current.has(i) && t >= c.at);
      if (k >= 0) {
        state.current.playing = false;
        state.current.asking = true;
        p.pauseVideo();
        setAsking(k);
        return;
      }
      const d = p.getDuration();
      if (d) setProgress(t / d);
    }, 1000);
    const onHide = () => {
      if (document.hidden && (state.current.playing || state.current.asking)) restartRef.current("Saliste de la pantalla: el video empieza de nuevo.");
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      alive = false;
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onHide);
      player.current?.destroy();
    };
  }, [videoId]);
  const play = () => {
    const p = player.current;
    if (!p) return;
    p.seekTo(0, true);
    asked.current = new Set();
    state.current = { ...state.current, last: 0, playing: true, reported: false, restart: Boolean(notice), asking: false };
    setNotice(null);
    setPlaying(true);
    p.playVideo();
  };
  return (
    <Shell notice={notice} playing={playing || !ready} onPlay={play} muted={muted} progress={progress} wrapRef={wrapRef} cps={checkpoints.length}
      question={asking !== null && checkpoints[asking] ? <Question key={`${asking}-${notice}`} cp={checkpoints[asking]} onAnswer={(ans) => void (onCheckpoint?.(asking, ans) ?? Promise.resolve(true)).then((ok) => {
        if (!ok) return restart(WRONG);
        asked.current.add(asking);
        setAsking(null);
        state.current.asking = false;
        state.current.playing = true;
        player.current?.playVideo();
      })} /> : null}>
      <div className="absolute inset-0 [&>iframe]:w-full [&>iframe]:h-full"><div ref={host} /></div>
    </Shell>
  );
}
