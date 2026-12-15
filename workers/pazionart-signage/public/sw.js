// Service worker del reproductor: guarda imágenes/videos en el TV para que
// la pantalla siga funcionando si se cae el internet.
const MEDIA_CACHE = 'pz-media-v1';
const SHELL_CACHE = 'pz-shell-v1';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // El reproductor es el mismo HTML para todas las pantallas: se guarda desde el inicio
  e.waitUntil(caches.open(SHELL_CACHE).then((c) => c.add('/tv.html')).catch(() => {}));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  if (url.pathname.startsWith('/media/')) return e.respondWith(media(e.request));
  if (url.pathname.startsWith('/tv/') || url.pathname.startsWith('/api/feed/')) {
    return e.respondWith(networkFirst(e.request));
  }
});

async function networkFirst(req) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put(req.url, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req.url)
      || (new URL(req.url).pathname.startsWith('/tv/') && await cache.match('/tv.html'));
    if (hit) return hit;
    throw err;
  }
}

// Sirve desde caché, incluidas peticiones Range (los <video> las usan).
async function media(req) {
  const cache = await caches.open(MEDIA_CACHE);
  const hit = await cache.match(req.url);
  if (!hit) return fetch(req);

  const range = req.headers.get('range');
  if (!range) return hit;

  const blob = await hit.blob();
  const size = blob.size;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  let start, end;
  if (!m || (m[1] === '' && m[2] === '')) return hit;
  if (m[1] === '') {            // sufijo: últimos N bytes
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'content-type': hit.headers.get('content-type') || 'application/octet-stream',
      'content-range': `bytes ${start}-${end}/${size}`,
      'content-length': String(end - start + 1),
      'accept-ranges': 'bytes',
    },
  });
}
