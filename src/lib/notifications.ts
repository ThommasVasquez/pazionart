// Notificaciones personales de la intranet (campana de la esquina superior
// derecha y ventana de aviso para tareas urgentes).
// API: workers/pazionart-auth/worker.js (bloque «NOTIFICACIONES»).

import { useCallback, useEffect, useRef, useState } from "react";
import { intranetFetch } from "@/lib/intranet";

export type NotificationKind = "mention" | "task_assigned" | "task_done" | "content_assigned" | "apaziona" | "comment" | "reservation" | "payroll" | "payables" | "receivables" | "maintenance" | "compliance" | "inventory" | "chalet_order" | "device_request" | "guest_change" | "guest_call" | "guest_entered";

export interface NotificationItem {
  id: string;
  kind: NotificationKind | string;
  urgent: number;
  title: string;
  body: string;
  section: string;
  ref_id: string | null;
  actor_name: string;
  created_at: string;
  read_at: string | null;
}

interface NotificationsResponse {
  ok: boolean;
  items: NotificationItem[];
  unread: number;
  urgent: NotificationItem[];
}

/** «hace 5 min», «hace 2 h», «ayer», o la fecha corta. */
export function timeAgo(iso: string, nowMs = Date.now()) {
  const mins = Math.max(0, Math.round((nowMs - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "ahora";
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  if (days === 1) return "ayer";
  if (days < 7) return `hace ${days} días`;
  return new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short" }).format(new Date(iso));
}

/** Consulta las notificaciones cada 30 s (y al volver a la pestaña). */
export function useNotifications(enabled: boolean, intervalMs = 30000) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [urgent, setUrgent] = useState<NotificationItem[]>([]);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await intranetFetch<NotificationsResponse>("/api/notifications");
      setItems(res.items || []);
      setUnread(res.unread || 0);
      setUrgent(res.urgent || []);
    } catch {
      // Sin conexión: se reintenta en la próxima vuelta.
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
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
  }, [enabled, intervalMs, refresh]);

  const markRead = useCallback(
    async (ids: string[]) => {
      if (!ids.length) return;
      const set = new Set(ids);
      const nowIso = new Date().toISOString();
      setItems((prev) => prev.map((n) => (set.has(n.id) && !n.read_at ? { ...n, read_at: nowIso } : n)));
      setUnread((u) => Math.max(0, u - items.filter((n) => set.has(n.id) && !n.read_at).length));
      setUrgent((prev) => prev.filter((n) => !set.has(n.id)));
      try {
        await intranetFetch("/api/notifications/read", { method: "POST", body: JSON.stringify({ ids }) });
      } catch {}
      void refresh();
    },
    [items, refresh]
  );

  const markAllRead = useCallback(async () => {
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: nowIso })));
    setUnread(0);
    setUrgent([]);
    try {
      await intranetFetch("/api/notifications/read", { method: "POST", body: JSON.stringify({ all: true }) });
    } catch {}
    void refresh();
  }, [refresh]);

  return { items, unread, urgent, refresh, markRead, markAllRead };
}
