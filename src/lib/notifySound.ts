"use client";

/**
 * Campanita breve dentro de la app cuando llega una notificación o un mensaje,
 * para enterarse con la app ABIERTA (en primer plano).
 *
 * En iPhone/iPad `navigator.vibrate` no existe y, con la app en primer plano,
 * iOS no reproduce el sonido del sistema del push: por eso sintetizamos aquí
 * un sonido corto con Web Audio. Web Audio en iOS suena aunque el teléfono esté
 * en silencio, así que de verdad te enteras.
 *
 * El AudioContext de iOS arranca «suspendido» y solo se puede reanudar dentro de
 * un gesto del usuario: por eso hay que llamar a unlockNotifySound() una vez tras
 * el primer toque (lo hace IntranetShell).
 */

let ctx: AudioContext | null = null;
const SOUND_KEY = "pz_notify_sound";

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/** ¿Está activado el sonido dentro de la app? (por defecto sí). */
export function notifySoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(SOUND_KEY) !== "0";
  } catch {
    return true;
  }
}

/** Debe llamarse dentro de un gesto del usuario (toque/clic) la primera vez. */
export function unlockNotifySound(): void {
  const c = getCtx();
  if (!c) return;
  // Un blip inaudible para «despertar» el audio en iOS.
  try {
    const g = c.createGain();
    g.gain.setValueAtTime(0.00001, c.currentTime);
    g.connect(c.destination);
    const o = c.createOscillator();
    o.connect(g);
    o.start();
    o.stop(c.currentTime + 0.03);
  } catch {}
}

function tone(c: AudioContext, start: number, freq: number, dur: number, peak: number): void {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(start);
  osc.stop(start + dur + 0.03);
}

/** Campanita breve. urgent = patrón más insistente y un punto más alto. */
export function playNotifyChime(urgent = false): void {
  if (!notifySoundEnabled()) return;
  const c = getCtx();
  if (!c) return;
  try {
    const t = c.currentTime + 0.01;
    if (urgent) {
      tone(c, t, 988, 0.16, 0.26); // B5
      tone(c, t + 0.15, 988, 0.16, 0.26); // B5
      tone(c, t + 0.3, 1319, 0.3, 0.28); // E6
    } else {
      tone(c, t, 880, 0.13, 0.2); // A5
      tone(c, t + 0.11, 1319, 0.24, 0.22); // E6
    }
  } catch {}
}

/** Activa o desactiva el sonido dentro de la app; al activar, suena una vez de muestra. */
export function setNotifySoundEnabled(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? "1" : "0");
  } catch {}
  if (on) {
    unlockNotifySound();
    playNotifyChime(false);
  }
}
