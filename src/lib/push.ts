// App instalable (PWA) de la intranet: service worker, instalación y notificaciones push.
// Service worker: public/intranet-sw.js · API: worker «/api/push/*».

import { intranetFetch } from "@/lib/intranet";

export const SW_URL = "/intranet-sw.js";
export const SW_SCOPE = "/intranet";

export type PushState =
  | "unsupported" // el navegador no tiene push
  | "needs-install" // iPhone/iPad: primero hay que agregarla a la pantalla de inicio
  | "denied" // la persona bloqueó las notificaciones
  | "off" // se puede activar
  | "on"; // este dispositivo ya recibe notificaciones

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function isAndroid() {
  return typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
}

/** Celular o tablet (la app solo se ofrece para instalar en estos dispositivos). */
export function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  if (isIOS() || isAndroid()) return true;
  const uaData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
  if (uaData?.mobile) return true;
  return /Mobi|Tablet|Silk|Kindle|PlayBook|BlackBerry|Opera Mini|IEMobile/i.test(navigator.userAgent);
}

/** ¿Está abierta como app instalada (y no en el navegador)? */
export function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

// ---- Instalación (Android / Chrome de escritorio) ----
let deferredPrompt: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    installListeners.forEach((fn) => fn());
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installListeners.forEach((fn) => fn());
  });
}

export function canPromptInstall() {
  return deferredPrompt !== null;
}

export function onInstallAvailabilityChange(fn: () => void) {
  installListeners.add(fn);
  return () => {
    installListeners.delete(fn);
  };
}

export async function promptInstall() {
  if (!deferredPrompt) return false;
  const evt = deferredPrompt;
  deferredPrompt = null;
  await evt.prompt();
  const choice = await evt.userChoice.catch(() => ({ outcome: "dismissed" as const }));
  installListeners.forEach((fn) => fn());
  return choice.outcome === "accepted";
}

// ---- Service worker ----
export async function registerIntranetServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE, updateViaCache: "none" });
  } catch {
    return null;
  }
}

async function getRegistration() {
  if (!("serviceWorker" in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration(SW_SCOPE)) || (await registerIntranetServiceWorker());
}

// ---- Notificaciones push ----
export async function getPushState(): Promise<PushState> {
  if (isIOS() && !isStandalone()) return "needs-install";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Pide permiso y suscribe este dispositivo. Debe llamarse desde un toque/clic. */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return isIOS() && !isStandalone() ? "needs-install" : "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const reg = await getRegistration();
  if (!reg) throw new Error("No se pudo preparar la app en este navegador.");
  const config = await intranetFetch<{ ok: boolean; publicKey: string | null }>("/api/push/config");
  if (!config.publicKey) throw new Error("Las notificaciones al celular aún no están configuradas.");
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.publicKey),
    });
  }
  await intranetFetch("/api/push/subscribe", { method: "POST", body: JSON.stringify({ subscription: sub.toJSON() }) });
  return "on";
}

/** Deja de recibir notificaciones en este dispositivo (también al cerrar sesión). */
export async function disablePush() {
  const reg = await getRegistration().catch(() => null);
  const sub = await reg?.pushManager.getSubscription().catch(() => null);
  if (!sub) return;
  try {
    await intranetFetch("/api/push/unsubscribe", { method: "POST", body: JSON.stringify({ endpoint: sub.endpoint }) });
  } catch {}
  await sub.unsubscribe().catch(() => {});
}

/** Si ya hay permiso y suscripción, la vuelve a registrar (por si cambió de cuenta o se renovó). */
export async function resyncPush() {
  if (!pushSupported() || Notification.permission !== "granted") return;
  const reg = await getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await intranetFetch("/api/push/subscribe", { method: "POST", body: JSON.stringify({ subscription: sub.toJSON() }) }).catch(() => {});
  }
}

export async function sendTestPush() {
  return intranetFetch<{ ok: boolean; sent: number }>("/api/push/test", { method: "POST" });
}

/** Número en el ícono de la app (Android, iPhone instalada, escritorio). */
export function setAppBadge(count: number) {
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  try {
    if (count > 0) void nav.setAppBadge?.(count).catch(() => {});
    else void nav.clearAppBadge?.().catch(() => {});
  } catch {}
}
