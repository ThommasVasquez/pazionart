/* Service worker de la app de la intranet Pazionart (PWA).
 * - Notificaciones push (tareas, menciones, comentarios, «Me apaziona»).
 * - Abre rápido y sin señal muestra la última versión guardada de la intranet.
 * Alcance: /intranet  (no toca el sitio público).
 */
const VERSION = "pz-intranet-v1";
const SHELL_CACHE = `${VERSION}-shell`;
const STATIC_CACHE = `${VERSION}-static`;
const SHELL_URL = "/intranet";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.add(new Request(SHELL_URL, { cache: "reload" })))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // la API va directo, nunca desde caché

  // Páginas: primero la red (siempre la versión nueva); sin señal, la última guardada.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && url.pathname.startsWith("/intranet")) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(SHELL_URL, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(SHELL_URL).then(
            (cached) =>
              cached ||
              new Response(
                '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión</title><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#151D14;color:#F5F2ED;font-family:system-ui;text-align:center;padding:24px"><div><p style="font-size:20px;font-weight:600">Sin conexión</p><p style="opacity:.7">Revisa tu señal e intenta de nuevo.</p><button onclick="location.reload()" style="margin-top:12px;padding:10px 18px;border-radius:12px;border:0;background:#8D996E;color:#151D14;font-weight:600">Reintentar</button></div></body>',
                { headers: { "Content-Type": "text/html; charset=utf-8" } }
              )
          )
        )
    );
    return;
  }

  // Archivos de la app con nombre versionado: de la caché si ya están (no cambian nunca).
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/") || url.pathname.startsWith("/fonts/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.ok) cache.put(req, res.clone());
              return res;
            })
        )
      )
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Pazionart", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Pazionart";
  const options = {
    body: data.body || "",
    icon: "/brand/app/icon-192.png",
    badge: "/brand/app/badge-96.png",
    tag: data.id || undefined,
    renotify: Boolean(data.urgent || data.renotify),
    requireInteraction: Boolean(data.urgent),
    silent: false,
    vibrate: data.urgent ? [200, 100, 200, 100, 200] : [120],
    data: { url: data.url || SHELL_URL, section: data.section || "", id: data.id || "", room: data.room || "" },
  };
  // Mensajes del chat: el celular confirma que le llegó (palomitas de «entregado»).
  const ack = data.ack ? fetch(data.ack, { method: "POST", mode: "no-cors", keepalive: true }).catch(() => {}) : Promise.resolve();
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      self.navigator && "setAppBadge" in self.navigator && data.unread
        ? self.navigator.setAppBadge(data.unread).catch(() => {})
        : Promise.resolve(),
      // Si la intranet está abierta, que actualice la campana de una vez.
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
        list.forEach((c) => c.postMessage({ type: data.kind === "chat" ? "pz-chat" : "pz-notification", room: data.room || null, urgent: Boolean(data.urgent) }));
      }),
      ack,
    ])
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url, section, room } = event.notification.data || {};
  const target = new URL(url || SHELL_URL, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      // La llamada de un invitado se abre en su propia página, no dentro de la intranet.
      const open = new URL(target).pathname.startsWith("/intranet") && list.find((c) => new URL(c.url).pathname.startsWith("/intranet"));
      if (open) {
        const params = new URL(target).searchParams;
        open.postMessage({ type: "pz-navigate", section, room: room || null, tab: params.get("tab"), meeting: params.get("meeting"), ann: params.get("ann") });
        return open.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
