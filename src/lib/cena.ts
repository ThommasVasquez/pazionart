/**
 * Cena bajo las estrellas: Worker público (subidas, registro y galería).
 * Código del Worker en workers/cena-estrellas-drive.
 */
export const CENA_API_BASE = (
  process.env.NEXT_PUBLIC_CENA_DRIVE_PHOTOS_URL ||
  "https://cena-estrellas-drive.energysoftmedia.workers.dev"
).replace(/\/$/, "");

/** Página pública de la galería en pazionart.com (no requiere login). */
export const CENA_GALLERY_PATH = "/cena-fotos";

export interface CenaMediaItem {
  id: string;
  type: "image" | "video";
  contentType: string;
  size: number;
  createdAt: string;
  url: string;
}

export async function fetchCenaGallery(): Promise<CenaMediaItem[]> {
  const res = await fetch(`${CENA_API_BASE}/api/fotos`);
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    items?: CenaMediaItem[];
  };
  if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo cargar la galería.");
  return data.items || [];
}

/** HEIC/HEIF (fotos de iPhone) solo se ven en Safari; el resto de navegadores no las muestra. */
export function isHeic(item: CenaMediaItem): boolean {
  return /image\/hei[cf]/i.test(item.contentType);
}
