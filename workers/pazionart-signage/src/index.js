// Pazionart Signage — Worker de Cloudflare
// Rutas públicas:   /tv/:id (reproductor) · /api/feed/:id · /api/ping/:id · /media/:key
// Rutas admin:      /admin · /api/admin/*
//   Authorization: Bearer <sesión de la intranet de Sergio>  (sección «Pantallas TV» de pazionart.com/intranet)
//   o Bearer ADMIN_TOKEN (panel de respaldo en /admin)

const SLUG = /^[a-z0-9-]{1,40}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_UPLOAD = 100 * 1024 * 1024; // límite de cuerpo de request en Workers (plan Free/Pro)

// Cuentas de la intranet que pueden gestionar las pantallas (la primera firma el panel de respaldo).
const SIGNAGE_MANAGER_EMAILS = ['sergio@pazionart.com', 'rachel@pazionart.com', 'contabilidad@pazionart.com'];
const SIGNAGE_MANAGER_EMAIL = SIGNAGE_MANAGER_EMAILS[0];

// Orígenes de la intranet (mismos que el worker pazionart-auth).
const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/(www\.)?pazionart\.com$/,
  /^https:\/\/([a-z0-9-]+\.)?pazionart\.pages\.dev$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];

function corsHeaders(req) {
  const origin = req.headers.get('origin') || '';
  if (!ALLOWED_ORIGIN_PATTERNS.some((re) => re.test(origin))) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

function withCors(res, req) {
  const extra = corsHeaders(req);
  if (!Object.keys(extra).length) return res;
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(extra)) out.headers.set(k, v);
  return out;
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
const fail = (message, status = 400) => json({ error: message }, status);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    try {
      if (path === '/' || path === '/admin') return asset(env, req, '/admin.html');
      if (/^\/tv\/[a-z0-9-]+\/?$/.test(path)) return asset(env, req, '/tv.html');
      if (path.startsWith('/media/')) return serveMedia(req, env, decodeURIComponent(path.slice(7)));

      let m;
      if ((m = path.match(/^\/api\/feed\/([a-z0-9-]+)$/)) && req.method === 'GET') return feed(env, m[1]);
      if ((m = path.match(/^\/api\/ping\/([a-z0-9-]+)$/)) && req.method === 'POST') {
        await env.DB.prepare("UPDATE screens SET last_seen = datetime('now') WHERE id = ?").bind(m[1]).run();
        return json({ ok: true });
      }
      if (path.startsWith('/api/admin/')) {
        if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req) });
        const actor = await authorize(req, env);
        if (!actor) return withCors(fail('No autorizado', 401), req);
        if (actor.forbidden) return withCors(fail('Solo Sergio puede gestionar las pantallas.', 403), req);
        const res = await admin(req, env, path.slice('/api/admin'.length), actor);
        return withCors(res, req);
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.error(e);
      return withCors(fail(e.message || 'Error interno', 500), req);
    }
  },
};

function asset(env, req, file) {
  return env.ASSETS.fetch(new Request(new URL(file, req.url)));
}

function sameToken(got, expected) {
  if (!expected || got.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Sergio decide en Administración → Permisos quién administra las pantallas;
// sin esa decisión vale la lista de siempre. La cuenta de Sergio no se restringe.
function canManageSignage(user) {
  const email = String(user.email || '').toLowerCase();
  if (email === SIGNAGE_MANAGER_EMAIL && user.role === 'admin') return true;
  let perms = {};
  try { perms = JSON.parse(user.permissions_json || '{}') || {}; } catch {}
  const override = perms.caps && perms.caps.canManageSignage;
  return typeof override === 'boolean' ? override : SIGNAGE_MANAGER_EMAILS.includes(email);
}

// Devuelve el actor (para la bitácora), { forbidden: true } si la sesión es de otra persona, o null.
async function authorize(req, env) {
  const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!got) return null;
  if (sameToken(got, env.ADMIN_TOKEN)) return { id: null, name: 'Panel de pantallas', email: SIGNAGE_MANAGER_EMAIL };
  if (!env.ACCOUNTS) return null;
  // Misma validación de sesión que el worker pazionart-auth (tabla sessions de pazionart-accounts).
  const user = await env.ACCOUNTS.prepare(
    `SELECT u.id, u.email, u.name, u.role, u.permissions_json, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND u.disabled = 0 LIMIT 1`
  ).bind(await sha256Hex(got)).first();
  if (!user || user.expires_at < Math.floor(Date.now() / 1000)) return null;
  if (!canManageSignage(user)) return { forbidden: true };
  return { id: user.id, name: user.name, email: user.email };
}

// Bitácora de la intranet (tabla audit_logs de pazionart-accounts, categoría «signage»).
async function audit(env, actor, action, targetLabel = '', details = '') {
  if (!env.ACCOUNTS) return;
  try {
    await env.ACCOUNTS.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_name, actor_email, action, category, target_label, details, created_at)
       VALUES (?, ?, ?, ?, ?, 'signage', ?, ?, ?)`
    ).bind(
      'aud_' + crypto.randomUUID().replace(/-/g, '').slice(0, 16),
      actor.id, String(actor.name || 'Sistema'), String(actor.email || ''),
      action, String(targetLabel).slice(0, 180), String(details).slice(0, 400), new Date().toISOString()
    ).run();
  } catch (e) {
    console.error('audit_log_write_failed', String(e));
  }
}

async function hash(text) {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

// ---------- Público ----------

async function feed(env, id) {
  const screen = await env.DB.prepare(
    'SELECT id, name, playlist_id, orientation, fit FROM screens WHERE id = ?'
  ).bind(id).first();
  if (!screen) return fail('Pantalla no registrada en el panel', 404);

  let items = [];
  if (screen.playlist_id) {
    const { results } = await env.DB.prepare(
      `SELECT i.media_key AS key, m.type, i.duration, i.start_time, i.end_time, i.days
         FROM playlist_items i JOIN media m ON m.key = i.media_key
        WHERE i.playlist_id = ? ORDER BY i.position`
    ).bind(screen.playlist_id).all();
    items = results.map((r) => ({ ...r, url: '/media/' + encodeURIComponent(r.key) }));
  }
  const settings = { orientation: screen.orientation, fit: screen.fit };
  const version = await hash(JSON.stringify([items, settings]));
  return json({ screen: { id: screen.id, name: screen.name, ...settings }, version, items });
}

async function serveMedia(req, env, key) {
  const wantsRange = req.headers.has('range');
  const obj = await env.MEDIA.get(key, wantsRange ? { range: req.headers } : undefined);
  if (!obj) return new Response('No encontrado', { status: 404 });

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('accept-ranges', 'bytes');
  headers.set('cache-control', 'public, max-age=31536000, immutable'); // las keys son únicas

  if (wantsRange && obj.range) {
    const r = obj.range;
    let start, length;
    if ('suffix' in r) {
      length = Math.min(r.suffix, obj.size);
      start = obj.size - length;
    } else {
      start = r.offset ?? 0;
      length = r.length ?? obj.size - start;
    }
    headers.set('content-range', `bytes ${start}-${start + length - 1}/${obj.size}`);
    headers.set('content-length', String(length));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set('content-length', String(obj.size));
  return new Response(obj.body, { headers });
}

// ---------- Admin ----------

async function admin(req, env, path, actor) {
  const method = req.method;
  const url = new URL(req.url);
  let m;

  // Medios
  if (path === '/media' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT * FROM media ORDER BY created_at DESC').all();
    return json(results);
  }
  if (path === '/media' && method === 'POST') {
    // Cuerpo = el archivo crudo (streaming directo a R2, sin cargarlo en memoria)
    const mime = (req.headers.get('content-type') || '').split(';')[0].trim();
    const size = Number(req.headers.get('content-length') || 0);
    const name = (url.searchParams.get('name') || 'archivo').slice(0, 200);
    const type = mime.startsWith('video/') ? 'video' : mime.startsWith('image/') ? 'image' : null;
    if (!type) return fail('Solo se aceptan imágenes y videos');
    if (!size) return fail('Falta Content-Length');
    if (size > MAX_UPLOAD) return fail('El archivo supera 100 MB; comprímelo (1080p H.264 basta para TV)');
    const ext = (name.match(/\.([a-z0-9]{2,5})$/i)?.[1] || mime.split('/')[1] || 'bin').toLowerCase();
    const key = `${crypto.randomUUID()}.${ext}`;
    await env.MEDIA.put(key, req.body, { httpMetadata: { contentType: mime } });
    await env.DB.prepare('INSERT INTO media (key, name, type, mime, size) VALUES (?, ?, ?, ?, ?)')
      .bind(key, name, type, mime, size).run();
    await audit(env, actor, 'signage_media_uploaded', name, `${type === 'video' ? 'Video' : 'Imagen'} · ${(size / 1048576).toFixed(1)} MB`);
    return json({ key, name, type, mime, size }, 201);
  }
  if ((m = path.match(/^\/media\/(.+)$/)) && method === 'DELETE') {
    const key = decodeURIComponent(m[1]);
    const row = await env.DB.prepare('SELECT name FROM media WHERE key = ?').bind(key).first();
    await env.DB.prepare('DELETE FROM media WHERE key = ?').bind(key).run(); // cascada a playlist_items
    await env.MEDIA.delete(key);
    await audit(env, actor, 'signage_media_deleted', row?.name || key);
    return json({ ok: true });
  }

  // Playlists
  if (path === '/playlists' && method === 'GET') {
    const { results } = await env.DB.prepare(
      `SELECT p.*, (SELECT COUNT(*) FROM playlist_items i WHERE i.playlist_id = p.id) AS item_count
         FROM playlists p ORDER BY p.name`
    ).all();
    return json(results);
  }
  if (path === '/playlists' && method === 'POST') {
    const { name } = await req.json();
    if (!name?.trim()) return fail('Falta el nombre');
    const row = await env.DB.prepare('INSERT INTO playlists (name) VALUES (?) RETURNING *').bind(name.trim()).first();
    await audit(env, actor, 'signage_playlist_created', row.name);
    return json(row, 201);
  }
  if ((m = path.match(/^\/playlists\/(\d+)$/))) {
    const id = Number(m[1]);
    if (method === 'GET') {
      const playlist = await env.DB.prepare('SELECT * FROM playlists WHERE id = ?').bind(id).first();
      if (!playlist) return fail('No existe', 404);
      const { results } = await env.DB.prepare(
        `SELECT i.*, m.name AS media_name, m.type AS media_type FROM playlist_items i
           JOIN media m ON m.key = i.media_key WHERE i.playlist_id = ? ORDER BY i.position`
      ).bind(id).all();
      return json({ ...playlist, items: results });
    }
    if (method === 'PUT') {
      const { name, items = [] } = await req.json();
      if (!name?.trim()) return fail('Falta el nombre');
      for (const it of items) {
        if (!it.media_key) return fail('Ítem sin archivo');
        if (it.start_time && !HHMM.test(it.start_time)) return fail(`Hora inválida: ${it.start_time}`);
        if (it.end_time && !HHMM.test(it.end_time)) return fail(`Hora inválida: ${it.end_time}`);
        if (it.days && !/^[0-6](,[0-6])*$/.test(it.days)) return fail(`Días inválidos: ${it.days}`);
      }
      const insert = env.DB.prepare(
        `INSERT INTO playlist_items (playlist_id, media_key, position, duration, start_time, end_time, days)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      await env.DB.batch([
        env.DB.prepare("UPDATE playlists SET name = ?, updated_at = datetime('now') WHERE id = ?").bind(name.trim(), id),
        env.DB.prepare('DELETE FROM playlist_items WHERE playlist_id = ?').bind(id),
        ...items.map((it, i) =>
          insert.bind(
            id, it.media_key, i,
            Math.max(0, Math.min(3600, parseInt(it.duration, 10) || 0)),
            it.start_time || null, it.end_time || null, it.days || null
          )
        ),
      ]);
      await audit(env, actor, 'signage_playlist_updated', name.trim(), `${items.length} ítems`);
      return json({ ok: true });
    }
    if (method === 'DELETE') {
      const row = await env.DB.prepare('SELECT name FROM playlists WHERE id = ?').bind(id).first();
      await env.DB.prepare('DELETE FROM playlists WHERE id = ?').bind(id).run();
      await audit(env, actor, 'signage_playlist_deleted', row?.name || `#${id}`);
      return json({ ok: true });
    }
  }

  // Pantallas
  if (path === '/screens' && method === 'GET') {
    const { results } = await env.DB.prepare(
      `SELECT s.*, p.name AS playlist_name FROM screens s
         LEFT JOIN playlists p ON p.id = s.playlist_id ORDER BY s.id`
    ).all();
    return json(results);
  }
  if ((m = path.match(/^\/screens\/(.+)$/))) {
    const id = decodeURIComponent(m[1]);
    if (!SLUG.test(id)) return fail('El id solo admite minúsculas, números y guiones (ej. salon-1)');
    if (method === 'PUT') {
      const { name, playlist_id = null, orientation = 'landscape', fit = 'contain' } = await req.json();
      if (!['landscape', 'portrait'].includes(orientation)) return fail('Orientación inválida');
      if (!['contain', 'cover'].includes(fit)) return fail('Ajuste inválido');
      await env.DB.prepare(
        `INSERT INTO screens (id, name, playlist_id, orientation, fit) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, playlist_id = excluded.playlist_id,
           orientation = excluded.orientation, fit = excluded.fit`
      ).bind(id, (name || id).trim(), playlist_id || null, orientation, fit).run();
      const pl = playlist_id
        ? await env.DB.prepare('SELECT name FROM playlists WHERE id = ?').bind(playlist_id).first()
        : null;
      await audit(env, actor, 'signage_screen_saved', `${(name || id).trim()} (${id})`, `Playlist: ${pl?.name || 'ninguna'}`);
      return json({ ok: true });
    }
    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM screens WHERE id = ?').bind(id).run();
      await audit(env, actor, 'signage_screen_deleted', id);
      return json({ ok: true });
    }
  }

  return fail('Ruta no encontrada', 404);
}
