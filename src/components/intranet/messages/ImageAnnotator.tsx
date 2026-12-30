"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useZoom, ZoomButtons } from "../ZoomArea";
import { ArrowUp, ArrowUpRight, Loader2, PenLine, Type, Undo2, X } from "lucide-react";

type Pt = { x: number; y: number };
type Op =
  | { t: "pen"; color: string; w: number; pts: Pt[] }
  | { t: "arrow"; color: string; w: number; a: Pt; b: Pt }
  | { t: "text"; color: string; size: number; at: Pt; text: string };
type Tool = "pen" | "arrow" | "text";

const COLORS = ["#E5484D", "#F5C542", "#2EB67D", "#3B82F6", "#FFFFFF", "#111111"];
const MAX_SIDE = 2560;

function drawOp(ctx: CanvasRenderingContext2D, op: Op) {
  ctx.strokeStyle = op.color;
  ctx.fillStyle = op.color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (op.t === "pen") {
    ctx.lineWidth = op.w;
    ctx.beginPath();
    op.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (op.pts.length === 1) ctx.lineTo(op.pts[0].x + 0.1, op.pts[0].y);
    ctx.stroke();
  } else if (op.t === "arrow") {
    const { a, b, w } = op;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const head = Math.max(w * 4, 18);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x - Math.cos(ang) * head * 0.6, b.y - Math.sin(ang) * head * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - head * Math.cos(ang - 0.45), b.y - head * Math.sin(ang - 0.45));
    ctx.lineTo(b.x - head * Math.cos(ang + 0.45), b.y - head * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.font = `700 ${op.size}px Montserrat, system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(2, op.size / 7);
    ctx.strokeStyle = op.color === "#111111" ? "rgba(255,255,255,0.85)" : "rgba(0,0,0,0.55)";
    ctx.strokeText(op.text, op.at.x, op.at.y);
    ctx.fillText(op.text, op.at.x, op.at.y);
  }
}

/**
 * Responder una foto con un dibujo encima: lápiz, flecha y texto, sin descargarla.
 * Devuelve la imagen anotada (JPEG) y el texto que la acompaña.
 */
export default function ImageAnnotator({
  src,
  title,
  onCancel,
  onSend,
}: {
  src: string;
  title: string;
  onCancel: () => void;
  onSend: (blob: Blob, caption: string, size: { width: number; height: number }) => Promise<void>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [ready, setReady] = useState(false);
  const [ops, setOps] = useState<Op[]>([]);
  const draft = useRef<Op | null>(null);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState(COLORS[0]);
  const [label, setLabel] = useState("");
  const [caption, setCaption] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scale = useRef(1);
  const { box, view, gesture, zoomAt, handlers, style: zoomStyle } = useZoom({ drawing: true });

  const redraw = useCallback(() => {
    const c = canvasRef.current;
    const img = imgRef.current;
    if (!c || !img) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    for (const op of ops) drawOp(ctx, op);
    if (draft.current) drawOp(ctx, draft.current);
  }, [ops]);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = canvasRef.current;
      if (!c) return;
      c.width = Math.round(img.naturalWidth * s);
      c.height = Math.round(img.naturalHeight * s);
      imgRef.current = img;
      setReady(true);
    };
    img.onerror = () => setError("No se pudo abrir la foto.");
    img.src = src;
  }, [src]);

  useEffect(() => {
    if (ready) redraw();
  }, [ready, redraw]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") setOps((o) => o.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    scale.current = c.width / r.width;
    return { x: (e.clientX - r.left) * scale.current, y: (e.clientY - r.top) * scale.current };
  };
  // El grosor se ve igual en pantalla sin importar el tamaño real de la foto.
  const lineW = () => Math.max(3, 5 * scale.current);

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Con dos dedos se acerca o se mueve la foto: el trazo que alcanzó a empezar se descarta.
    if (gesture.current) {
      draft.current = null;
      redraw();
      return;
    }
    if (!ready || draft.current) return;
    e.preventDefault();
    const p = point(e);
    if (tool === "text") {
      const text = label.trim();
      if (!text) {
        setError("Escribe el texto arriba y luego toca la foto donde va.");
        return;
      }
      setError(null);
      setOps((o) => [...o, { t: "text", color, size: Math.max(22, 30 * scale.current), at: p, text }]);
      setLabel("");
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    draft.current = tool === "pen" ? { t: "pen", color, w: lineW(), pts: [p] } : { t: "arrow", color, w: lineW(), a: p, b: p };
    redraw();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = draft.current;
    if (!d) return;
    if (gesture.current) return;
    const p = point(e);
    if (d.t === "pen") d.pts.push(p);
    else if (d.t === "arrow") d.b = p;
    redraw();
  };
  const up = () => {
    const d = draft.current;
    draft.current = null;
    if (!d) return;
    if (gesture.current) {
      redraw();
      return;
    }
    if (d.t === "arrow" && Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y) < 8) {
      redraw();
      return;
    }
    setOps((o) => [...o, d]);
  };

  const send = async () => {
    const c = canvasRef.current;
    if (!c || sending) return;
    if (!ops.length) {
      setError("Dibuja o escribe algo sobre la foto antes de enviarla.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
      if (!blob) throw new Error("No se pudo preparar la imagen.");
      await onSend(blob, caption.trim(), { width: c.width, height: c.height });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar.");
      setSending(false);
    }
  };

  const toolBtn = (id: Tool, Icon: typeof PenLine, name: string) => (
    <button
      type="button"
      onClick={() => setTool(id)}
      aria-pressed={tool === id}
      title={name}
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
        tool === id ? "bg-[#F5F2ED] text-[#151D14]" : "text-[#F5F2ED]/80 hover:bg-white/10"
      }`}
    >
      <Icon className="w-4 h-4" /> <span className="hidden sm:inline">{name}</span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-[120] bg-black text-[#F5F2ED] flex flex-col" role="dialog" aria-modal="true" aria-label="Responder con dibujo">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-white/10">
        <button type="button" onClick={onCancel} className="p-2 rounded-lg hover:bg-white/10 cursor-pointer" aria-label="Cancelar">
          <X className="w-5 h-5" />
        </button>
        <p className="text-sm font-semibold truncate flex-1">Responder con dibujo · {title}</p>
        <ZoomButtons zoom={view.s} onZoom={(f) => zoomAt(f)} />
        <button
          type="button"
          onClick={() => setOps((o) => o.slice(0, -1))}
          disabled={!ops.length}
          className="p-2 rounded-lg hover:bg-white/10 cursor-pointer disabled:opacity-30"
          aria-label="Deshacer"
          title="Deshacer"
        >
          <Undo2 className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-white/10">
        <div className="flex items-center gap-1">
          {toolBtn("pen", PenLine, "Lápiz")}
          {toolBtn("arrow", ArrowUpRight, "Flecha")}
          {toolBtn("text", Type, "Texto")}
        </div>
        <div className="flex items-center gap-1.5 ml-1" role="radiogroup" aria-label="Color">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === c}
              aria-label={`Color ${c}`}
              onClick={() => setColor(c)}
              className={`w-7 h-7 rounded-full border-2 cursor-pointer ${color === c ? "border-white scale-110" : "border-white/25"}`}
              style={{ background: c }}
            />
          ))}
        </div>
        {tool === "text" && (
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={80}
            placeholder="Escribe y toca la foto donde va"
            className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-sm placeholder:text-white/40 outline-none focus:border-white/40"
          />
        )}
      </div>

      <div ref={box} {...handlers} className="flex-1 min-h-0 flex items-center justify-center p-3 overflow-hidden" style={{ touchAction: "none" }}>
        {!ready && !error && <Loader2 className="w-6 h-6 animate-spin opacity-60" />}
        <canvas
          ref={canvasRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          className={`max-w-full max-h-full object-contain rounded-lg ${ready ? "" : "hidden"} ${tool === "text" ? "cursor-text" : "cursor-crosshair"}`}
          style={{ touchAction: "none", ...zoomStyle }}
          aria-label="Foto para dibujar encima"
        />
      </div>

      {error && <p className="px-4 pb-2 text-xs text-red-300 text-center">{error}</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="flex items-center gap-2 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-white/10"
      >
        <input
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={1000}
          placeholder="Agrega un mensaje (opcional)"
          className="flex-1 px-4 py-2.5 rounded-full bg-white/10 border border-white/15 text-sm placeholder:text-white/40 outline-none focus:border-white/40"
        />
        <button
          type="submit"
          disabled={sending || !ready}
          className="w-11 h-11 shrink-0 rounded-full bg-[#A45D41] text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
          aria-label="Enviar dibujo"
        >
          {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowUp className="w-5 h-5" />}
        </button>
      </form>
    </div>
  );
}
