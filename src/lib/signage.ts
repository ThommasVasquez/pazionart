// Cliente de «Pantallas TV»: habla con el worker pazionart-signage
// (workers/pazionart-signage) usando la misma sesión de la intranet.
import { getApiBase, getStoredToken, isGuestMode, type PazionartUser } from "@/lib/intranet";

const SIGNAGE_API_BASE = (
  process.env.NEXT_PUBLIC_PAZIONART_SIGNAGE_URL ||
  "https://pazionart-signage.energysoftmedia.workers.dev"
).replace(/\/$/, "");
/** En modo invitado, las pantallas también son de muestra. */
const signageBase = () => (isGuestMode() ? `${getApiBase()}/demo-tv` : SIGNAGE_API_BASE);

/** Cuentas que ven y gestionan las pantallas (el worker también lo exige). */
export const SIGNAGE_MANAGER_EMAILS = ["sergio@pazionart.com", "rachel@pazionart.com", "contabilidad@pazionart.com"];

// El servidor ya aplica lo que Sergio decidió en Permisos; la lista queda para sesiones viejas.
export const canManageSignage = (user: Pick<PazionartUser, "email" | "canManageSignage"> | null | undefined) =>
  typeof user?.canManageSignage === "boolean"
    ? user.canManageSignage
    : SIGNAGE_MANAGER_EMAILS.includes(String(user?.email || "").toLowerCase());

export const SIGNAGE_DAYS = ["D", "L", "M", "X", "J", "V", "S"] as const;
export const SIGNAGE_MAX_UPLOAD = 100 * 1024 * 1024;

export interface SignageMedia {
  key: string;
  name: string;
  type: "image" | "video";
  mime: string;
  size: number;
  created_at: string;
}

export interface SignagePlaylist {
  id: number;
  name: string;
  updated_at: string;
  item_count: number;
}

export interface SignageItem {
  media_key: string;
  media_name: string;
  media_type: "image" | "video";
  duration: number;
  start_time: string | null;
  end_time: string | null;
  days: string | null;
}

export interface SignagePlaylistDetail {
  id: number;
  name: string;
  items: SignageItem[];
}

export interface SignageScreen {
  id: string;
  name: string;
  playlist_id: number | null;
  playlist_name: string | null;
  orientation: "landscape" | "portrait";
  fit: "contain" | "cover";
  last_seen: string | null;
}

export const signageMediaUrl = (key: string) => `${signageBase()}/media/${encodeURIComponent(key)}`;
export const signageTvUrl = (id: string) => `${signageBase()}/tv/${id}`;

/** El TV avisa cada minuto; en línea si lo hizo en los últimos 3 min. `last_seen` llega en UTC sin zona. */
export function isScreenOnline(lastSeen: string | null): boolean {
  if (!lastSeen) return false;
  return Date.now() - new Date(lastSeen.replace(" ", "T") + "Z").getTime() < 3 * 60_000;
}

export async function signageFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  const token = getStoredToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${signageBase()}/api/admin${path}`, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "No se pudo completar la solicitud.");
  return data;
}

/** Sube el archivo crudo (el worker lo pasa directo a R2) con progreso de 0 a 1. */
export function uploadSignageMedia(file: File, onProgress: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${signageBase()}/api/admin/media?name=${encodeURIComponent(file.name)}`);
    const token = getStoredToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status < 300) return resolve();
      let msg = "Error subiendo el archivo.";
      try {
        msg = JSON.parse(xhr.responseText || "{}").error || msg;
      } catch {}
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error("Error de red al subir."));
    xhr.send(file);
  });
}
