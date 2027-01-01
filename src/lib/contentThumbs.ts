"use client";

import { contentPreviewType, fetchContentAssetBlob, getApiBase, getStoredToken, type ContentAssetItem, type SocialAsset } from "@/lib/intranet";

/**
 * Miniaturas de la Biblioteca. La primera vez que alguien ve una pieza, su navegador prepara la miniatura
 * (la foto reducida, un cuadro del video o la primera página del PDF) y la guarda; después solo se baja esa.
 */
const MAX_SIDE = 640;
/** Un archivo más pesado que esto no se baja solo para sacarle la miniatura. */
const MAX_SOURCE_BYTES = 200 * 1024 * 1024;

type ThumbKind = "image" | "video" | "pdf";

function thumbKind(kind: string, name: string, mime: string): ThumbKind | null {
  if (kind === "image" || kind === "video" || kind === "pdf") return kind;
  // Las fotos del iPhone (HEIC) solo las abre Safari: si alguien las ve desde ahí, queda la miniatura para todos.
  return /\.hei[cf]$/i.test(name) || /^image\/hei[cf]$/.test(mime) ? "image" : null;
}

function waitFor(el: HTMLElement, event: string, ms: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("tiempo")), ms);
    el.addEventListener(event, () => { clearTimeout(timer); resolve(); }, { once: true });
    el.addEventListener("error", () => { clearTimeout(timer); reject(new Error("formato")); }, { once: true });
  });
}

function fit(w: number, h: number): [number, number] {
  const k = Math.min(1, MAX_SIDE / Math.max(w, h));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/** Un logo transparente se pone sobre un fondo que contraste: claro si es oscuro, oscuro si es claro. */
function paintBackground(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let clear = false, light = 0, count = 0;
  for (let i = 0; i < data.length; i += 20) {
    const a = data[i + 3];
    if (a < 250) clear = true;
    if (a > 120) { light += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; count++; }
  }
  if (!clear) return;
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = count && light / count > 150 ? "#2A3528" : "#F1EDE4";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

async function makeThumb(source: Blob, kind: ThumbKind): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  if (kind === "pdf") {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
    const task = pdfjs.getDocument({ data: new Uint8Array(await source.arrayBuffer()), useSystemFonts: true });
    try {
      const page = await (await task.promise).getPage(1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: MAX_SIDE / Math.max(base.width, base.height) });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
    } finally {
      void task.destroy();
    }
  } else {
    const url = URL.createObjectURL(source);
    try {
      if (kind === "image") {
        const img = new Image();
        img.src = url;
        await waitFor(img, "load", 20_000);
        [canvas.width, canvas.height] = fit(img.naturalWidth || MAX_SIDE, img.naturalHeight || MAX_SIDE);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        paintBackground(canvas, ctx);
      } else {
        const video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";
        video.src = url;
        await waitFor(video, "loadeddata", 20_000);
        // El primer cuadro suele ser negro: se toma uno un poco más adelante.
        const seeked = waitFor(video, "seeked", 10_000);
        video.currentTime = Number.isFinite(video.duration) ? Math.min(1, video.duration / 3) : 0.1;
        await seeked;
        if (!video.videoWidth) return null;
        [canvas.width, canvas.height] = fit(video.videoWidth, video.videoHeight);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        video.removeAttribute("src");
        video.load();
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
}

/** Turnos: pocas cosas a la vez, para no trabar el teléfono ni la conexión. */
function turns(max: number) {
  let busy = 0;
  const waiting: (() => void)[] = [];
  return async <T,>(job: () => Promise<T>): Promise<T> => {
    if (busy >= max) await new Promise<void>((go) => waiting.push(go));
    else busy++;
    try {
      return await job();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else busy--;
    }
  };
}
const download = turns(6);
const prepare = turns(2);

const thumbUrl = (id: string) => `${getApiBase()}/api/content/assets/${encodeURIComponent(id)}/thumb`;
const auth = () => ({ Authorization: `Bearer ${getStoredToken() || ""}` });

async function store(id: string, thumb: Blob): Promise<void> {
  await fetch(thumbUrl(id), { method: "PUT", headers: { ...auth(), "Content-Type": "image/jpeg" }, body: thumb }).catch(() => {});
}

const ready = new Map<string, Promise<string | null>>();

/** Dirección local de la miniatura; null si esa pieza no tiene (enlaces, audios, formatos que el navegador no abre). */
export function loadThumb(asset: SocialAsset): Promise<string | null> {
  const known = ready.get(asset.id);
  if (known) return known;
  const { kind, mime } = contentPreviewType(asset);
  const what = asset.storage_type === "r2" ? thumbKind(kind, asset.file_name, mime) : null;
  const job = (async () => {
    if (!what) return null;
    try {
      if (asset.has_thumb) {
        const saved = await download(async () => {
          const res = await fetch(thumbUrl(asset.id), { headers: auth() });
          return res.ok ? res.blob() : null;
        });
        if (saved) return URL.createObjectURL(saved);
      }
      if (asset.size_bytes > MAX_SOURCE_BYTES) return null;
      return await prepare(async () => {
        const raw = await fetchContentAssetBlob(asset.id);
        const thumb = await makeThumb(raw.type === mime ? raw : new Blob([raw], { type: mime }), what);
        if (!thumb) return null;
        void store(asset.id, thumb);
        return URL.createObjectURL(thumb);
      });
    } catch {
      return null;
    }
  })();
  ready.set(asset.id, job);
  return job;
}

/** Al subir un archivo, su miniatura sale del original que ya está en el equipo. */
export async function saveThumbFromFile(id: string, file: File): Promise<void> {
  const { kind, mime } = contentPreviewType({ storage_type: "r2", mime_type: file.type, file_name: file.name } as ContentAssetItem);
  const what = thumbKind(kind, file.name, mime);
  if (!what) return;
  try {
    const thumb = await makeThumb(file.type === mime ? file : new Blob([file], { type: mime }), what);
    if (thumb) await store(id, thumb);
  } catch {}
}

/** Suelta las miniaturas que ya no se ven (todas, si no se dice cuáles conservar). */
export function dropThumbs(keep: Set<string> = new Set()): void {
  for (const [id, job] of ready) {
    if (keep.has(id)) continue;
    ready.delete(id);
    void job.then((url) => url && URL.revokeObjectURL(url));
  }
}
