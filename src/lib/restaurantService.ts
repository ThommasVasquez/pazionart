// Servicio de sala: tablet del mesero (Tomar pedido) y tablet de cocina
// (Comandas). API: workers/pazionart-auth/worker.js (bloque «SERVICIO DE SALA»).

import { useCallback, useEffect, useRef, useState } from "react";
import { intranetFetch } from "@/lib/intranet";

export type ServiceItemStatus = "en_cocina" | "preparando" | "listo" | "entregado" | "anulado";
export type ServiceStation = "cocina" | "bar";
export type PaymentMethod = "efectivo" | "tarjeta" | "transferencia" | "mixto";
export type TabletMode = "pedido" | "comandas";

export interface ServiceItem {
  id: string;
  ticket_id: string;
  recipe_id: string;
  name: string;
  category: string;
  station: ServiceStation;
  unit_price_cop: number;
  qty: number;
  notes: string;
  status: ServiceItemStatus;
  batch_no: number;
  created_by_name: string;
  sent_at: string;
  ready_at: string | null;
  delivered_at: string | null;
}

export interface ServiceTicket {
  id: string;
  table_no: number;
  guests: number;
  waiter_name: string;
  opened_at: string;
  items: ServiceItem[];
}

export interface ServiceMenuItem {
  id: string;
  name: string;
  category: string;
  price_cop: number;
  available: boolean;
  station: ServiceStation;
}

export interface ServiceClosedTicket {
  id: string;
  table_no: number;
  waiter_name: string;
  subtotal_cop: number;
  tip_cop: number;
  total_cop: number;
  payment_method: PaymentMethod;
  closed_by_name: string;
  closed_at: string;
}

export interface ServiceDailyMenu {
  id: string;
  week_no: 1 | 2;
  day_of_week: number;
  day_name: string;
  isWeekend: boolean;
  price_cop: number;
  soups: string[];
  proteins: string[];
  special_note: string;
  sides: string[];
}

export interface ServiceState {
  serverTime: string;
  tables: number[];
  tickets: ServiceTicket[];
  dailyMenu?: ServiceDailyMenu | null;
  menu: ServiceMenuItem[];
  today: {
    closedCount: number;
    revenueCop: number;
    tipsCop: number;
    byMethod: Partial<Record<PaymentMethod, number>>;
    closed: ServiceClosedTicket[];
  };
  tableRequests?: TableRequest[];
}

export interface TableRequest {
  id: string;
  tableNo: number;
  kind: "pedido" | "mesero" | "cuenta";
  items: { recipeId: string; name: string; qty: number; notes: string; unitPrice: number }[];
  guestName: string;
  notes: string;
  createdAt: string;
}

/** Medios en los que se puede repartir un pago mixto (igual que SPLIT_METHODS en el worker). */
export const SPLIT_METHODS = ["efectivo", "tarjeta", "transferencia"] as const;
export type SplitMethod = (typeof SPLIT_METHODS)[number];

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia / Nequi",
  mixto: "Mixto",
};

export const STATION_LABELS: Record<ServiceStation, string> = {
  cocina: "Cocina",
  bar: "Bar",
};

/** Tablets de los chalets: cada chalet es una "mesa virtual" (igual que en el worker). */
export const CHALET_TABLES: Record<number, { key: "susurros" | "aroma" | "bruma"; label: string }> = {
  901: { key: "susurros", label: "Chalet Susurros" },
  902: { key: "aroma", label: "Chalet Aroma" },
  903: { key: "bruma", label: "Chalet Bruma" },
};
export const CHALET_TABLE_NOS = [901, 902, 903];
export const isChaletTable = (n: number) => n in CHALET_TABLES;
export const tableLabel = (n: number) => CHALET_TABLES[n]?.label ?? `Mesa ${n}`;

export const TABLET_MODE_KEY = "pazionart_tablet_mode";

export function readTabletMode(): TabletMode | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(TABLET_MODE_KEY);
    return v === "pedido" || v === "comandas" ? v : null;
  } catch {
    return null;
  }
}

export function saveTabletMode(mode: TabletMode | null) {
  try {
    if (mode) window.localStorage.setItem(TABLET_MODE_KEY, mode);
    else window.localStorage.removeItem(TABLET_MODE_KEY);
  } catch {}
}

/** Platos que siguen vivos (no anulados). */
export function liveItems(t: ServiceTicket) {
  return t.items.filter((i) => i.status !== "anulado");
}

export function ticketSubtotal(t: ServiceTicket) {
  return liveItems(t).reduce((sum, i) => sum + i.unit_price_cop * i.qty, 0);
}

const timeFmt = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" });

/** Hora corta en Bogotá, ej. «7:42 p. m.». */
export function formatTimeBogota(iso: string | null | undefined) {
  if (!iso) return "";
  return timeFmt.format(new Date(iso));
}

/** Minutos transcurridos desde una fecha ISO, según la hora del servidor. */
export function minutesSince(iso: string, nowMs: number) {
  return Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000));
}

export function waitTone(minutes: number) {
  if (minutes < 10) return "text-emerald-500 border-emerald-500/40 bg-emerald-500/10";
  if (minutes < 20) return "text-amber-500 border-amber-500/40 bg-amber-500/10";
  return "text-red-400 border-red-500/50 bg-red-500/15";
}

/** Consulta el estado del servicio cada pocos segundos (pausa si la pestaña no se ve). */
export function useServiceState(intervalMs = 3000) {
  const [state, setState] = useState<ServiceState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offsetMs, setOffsetMs] = useState(0);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await intranetFetch<ServiceState & { ok: boolean }>("/api/restaurant/service/state");
      setState(res);
      setOffsetMs(new Date(res.serverTime).getTime() - Date.now());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sin conexión con el servidor.");
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      void refresh();
      timer = setInterval(() => void refresh(), intervalMs);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      stop();
      if (document.visibilityState === "visible") start();
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh, intervalMs]);

  return { state, error, refresh, offsetMs };
}

/** Reloj que avanza cada 15 s (para los tiempos de espera). */
export function useNow(offsetMs: number, everyMs = 15000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now + offsetMs;
}

let audioCtx: AudioContext | null = null;

/** Activa el audio (los navegadores exigen un toque del usuario antes). */
export function unlockAudio() {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new Ctx();
    }
    void audioCtx.resume();
    return true;
  } catch {
    return false;
  }
}

/** Timbre corto de dos tonos. */
export function ding(kind: "nuevo" | "listo" = "nuevo") {
  if (!audioCtx || audioCtx.state !== "running") return;
  const tones = kind === "nuevo" ? [880, 1320] : [660, 990];
  tones.forEach((freq, idx) => {
    const osc = audioCtx!.createOscillator();
    const gain = audioCtx!.createGain();
    const t0 = audioCtx!.currentTime + idx * 0.18;
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
    osc.connect(gain).connect(audioCtx!.destination);
    osc.start(t0);
    osc.stop(t0 + 0.18);
  });
  try {
    navigator.vibrate?.(kind === "nuevo" ? [120, 80, 120] : 200);
  } catch {}
}

/** Mantiene la pantalla encendida mientras el componente esté montado. */
export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        const s = await navigator.wakeLock.request("screen");
        if (cancelled) void s.release();
        else sentinel = s;
      } catch {}
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void acquire();
    };
    void acquire();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void sentinel?.release();
    };
  }, [enabled]);
}

export async function serviceRequest<T = { ok: boolean }>(path: string, method: string, body?: unknown) {
  return intranetFetch<T>(`/api/restaurant/service${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
