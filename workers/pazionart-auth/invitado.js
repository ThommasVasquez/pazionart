// Modo invitado: alguien de afuera recorre TODA la intranet con datos inventados.
//
// La llave de un invitado empieza por «inv_». Toda petición con esa llave se atiende con un entorno
// aparte: otra base de datos (DEMO_DB), sin archivos reales, sin correo, sin avisos y sin video. El
// código de cada módulo es el mismo; lo que cambia es la base que recibe, así que un invitado no tiene
// por dónde llegar a la información de la empresa. La base de muestra se rehace cada noche.
import shop from "../pazionart-shop/index.js";
import signage from "../pazionart-signage/src/index.js";
import { DEMO_EXTRA_SCHEMA, demoMail, demoRows } from "./invitado-datos.js";

export const GUEST_EMAIL = "invitado@muestra.pazionart.com";
export const GUEST_USER_ID = "usr_invitado";
const TOKEN_RE = /^inv_[0-9a-f]{40}$/;
const SITE = "https://pazionart.com";
const DURATIONS = [1, 7, 30, 90];
const NO_FILES = "En modo invitado no se suben archivos.";
// La persona invitada solo mira su propia cuenta: así nadie deja por fuera a los demás invitados.
const OWN_ACCOUNT = /^\/api\/(me|change-password|push|device|devices)(\/|$)|\/usr_invitado(\/|$)/;

/** Archivos de muestra: solo las fotos públicas del sitio. Nada se guarda ni se borra. */
function siteFiles(env) {
  const get = async (key) => {
    const k = String(key || "");
    if (!/^sitio\/[\w/.-]+$/.test(k) || k.includes("..")) return null;
    const res = await fetch((env.SITE_URL || SITE) + "/images/" + k.slice(6), { cf: { cacheTtl: 86400, cacheEverything: true } }).catch(() => null);
    if (!res?.ok) return null;
    const bytes = await res.arrayBuffer();
    const contentType = res.headers.get("Content-Type") || "image/jpeg";
    return {
      key: k, body: bytes, size: bytes.byteLength, etag: k, httpEtag: `"${k}"`, uploaded: new Date(), customMetadata: {}, httpMetadata: { contentType },
      writeHttpMetadata: (h) => h.set("Content-Type", contentType),
      arrayBuffer: async () => bytes, text: async () => new TextDecoder().decode(bytes)
    };
  };
  return {
    get, head: get, put: async () => null, delete: async () => {},
    list: async (o) => ({ objects: o?.prefix ? [] : [{ key: "sitio/muestra", size: 412e6, uploaded: new Date() }], truncated: false }),
    createMultipartUpload: async () => { throw new Error(NO_FILES); }, resumeMultipartUpload: () => { throw new Error(NO_FILES); }
  };
}

/** Entorno de muestra. Se arma a mano y desde cero: lo que no está aquí, el invitado no lo tiene. */
function demoEnv(env) {
  const FILES = siteFiles(env);
  const out = {
    GUEST_MODE: true, DB: env.DEMO_DB, REGISTROS_DB: env.DEMO_DB, FILES,
    REALTIME_API_TOKEN: "muestra", REALTIME_API_URL: "https://muestra.invalid",
    SHOP: { fetch: (r) => shop.fetch(r, { DB: env.DEMO_DB, FILES }) }
  };
  for (const k of ["GEMINI_API_KEY", "GEMINI_URL", "GEMINI_MODEL", "GEMINI_FALLBACK_MODELS", "GEMINI_THINKING"]) if (env[k]) out[k] = env[k];
  return out;
}

/** La misma petición sin IP, navegador ni dispositivo: un invitado no ve los datos de otro. */
function anonymous(request) {
  const headers = new Headers(request.headers);
  for (const h of ["CF-Connecting-IP", "CF-IPCountry", "X-Forwarded-For", "X-Real-IP", "X-Device-Id"]) headers.delete(h);
  headers.set("User-Agent", "Invitado");
  const clean = new Request(request, { headers });
  try { Object.defineProperty(clean, "cf", { value: {} }); } catch { /* el entorno local no trae cf */ }
  return clean;
}

/** ¿Trae archivos? (los formularios sin archivo sí pasan) */
async function hasFiles(request) {
  const type = (request.headers.get("Content-Type") || "").toLowerCase();
  if (!type || type.startsWith("application/json") || type.startsWith("text/plain")) return false;
  if (!type.startsWith("multipart/form-data")) return true;
  if (Number(request.headers.get("Content-Length")) > 2e6) return true;
  const form = await request.clone().formData().catch(() => null);
  return !form || [...form.values()].some((v) => typeof v !== "string" && v.size > 0);
}

/** Lo que no se ejecuta en modo invitado, con su explicación; null si se puede. */
async function blockedAction(request, path) {
  if (request.method === "GET" || request.method === "HEAD") return null;
  if (OWN_ACCOUNT.test(path)) return "En modo invitado no se cambia la cuenta de invitado.";
  if (path.startsWith("/api/guest-access")) return "En modo invitado no se crean accesos.";
  if (path.startsWith("/api/ical")) return "En modo invitado no se conectan calendarios de Airbnb o Booking.";
  if (path === "/api/meetings") {
    const b = await request.clone().json().catch(() => ({}));
    return b?.scheduledAt ? null : "En modo invitado no se abren videollamadas. Puedes programar una y ver las actas de muestra.";
  }
  if (/^\/api\/meetings\/[^/]+\/(join|start|guest-link|acta)$/.test(path)) return "En modo invitado no se abren videollamadas.";
  if (await hasFiles(request)) return NO_FILES;
  return null;
}

/** Reproductor sencillo para «Ver pantalla» en Pantallas TV. */
function tvPage(id) {
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pantalla de muestra</title>
<style>html,body{margin:0;height:100%;background:#000}img{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 1s}img.on{opacity:1}</style><script>
fetch("/demo-tv/api/feed/${id}").then(r=>r.json()).then(d=>{const p=(d.items||[]).map(i=>{const e=new Image();e.src="/demo-tv"+i.url;document.body.append(e);return[e,i.duration]});let n=0;(function next(){if(!p.length)return;p.forEach(x=>x[0].classList.remove("on"));const[e,s]=p[n++%p.length];e.classList.add("on");setTimeout(next,(s||8)*1000)})()})
</script><body></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

const isDemoKey = (v) => /^demo[a-z0-9_]{4,}$/.test(String(v || ""));
async function demoLink(request, url) {
  if ([...url.searchParams.values()].some(isDemoKey)) return true;
  if (request.method !== "POST" || !(request.headers.get("Content-Type") || "").includes("json") || Number(request.headers.get("Content-Length")) > 1e5) return false;
  const body = await request.clone().json().catch(() => null);
  return Boolean(body && typeof body === "object" && ["t", "token", "m", "key"].some((k) => isDemoKey(body[k])));
}

/** Una visita nueva: las mesas y comandas abiertas de la muestra parecen de hace un rato, no de la madrugada. */
async function freshen(db) {
  const ago = (min) => new Date(Date.now() - min * 6e4).toISOString();
  await db.batch([
    db.prepare("UPDATE rest_tickets SET opened_at = ?, updated_at = ? WHERE status = 'abierta'").bind(ago(38), ago(9)),
    db.prepare("UPDATE rest_ticket_items SET sent_at = ? WHERE status = 'en_cocina'").bind(ago(6)),
    db.prepare("UPDATE rest_ticket_items SET sent_at = ? WHERE status = 'preparando'").bind(ago(14)),
    db.prepare("UPDATE rest_ticket_items SET sent_at = ?, ready_at = ? WHERE status = 'listo'").bind(ago(22), ago(3)),
    db.prepare("UPDATE rest_table_requests SET created_at = ? WHERE status = 'pendiente'").bind(ago(4))
  ]);
}

/**
 * Puerta de entrada. null = petición normal; { response } = ya está respondida;
 * { env, request } = atender con la base de muestra.
 */
export async function guestGate(request, env, ctx, D) {
  const url = new URL(request.url);
  const tv = url.pathname.startsWith("/demo-tv/");
  const bearer = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  // Las páginas públicas (carta, formulario, encuesta…) de la muestra llevan claves que empiezan por «demo»;
  // las reales son hexadecimales, así que no se confunden.
  const open = url.pathname.startsWith("/api/public/") && !bearer && await demoLink(request, url);
  if (!tv && !open && !bearer.startsWith("inv_")) return null;
  const cors = D.corsHeaders(request);
  if (!env.DEMO_DB) return { response: D.json({ ok: false, error: "El modo invitado no está disponible." }, 503, cors) };

  let access = null;
  if (TOKEN_RE.test(bearer)) {
    access = await env.DB.prepare("SELECT id, expires_at, last_used_at FROM guest_access WHERE token = ? AND revoked_at IS NULL").bind(bearer).first();
    if (access && access.expires_at <= new Date().toISOString()) access = null;
  }
  const ended = () => ({ response: D.json({ ok: false, code: "guest_ended", error: "Este acceso de invitado venció o fue desactivado." }, 401, cors) });
  if (bearer.startsWith("inv_") && !access) return ended();

  if (access && Date.now() - Date.parse(access.last_used_at || 0) > 5 * 6e4) {
    const newVisit = !access.last_used_at || Date.now() - Date.parse(access.last_used_at) > 30 * 6e4;
    await env.DB.prepare("UPDATE guest_access SET last_used_at = ?, visits = visits + ? WHERE id = ?").bind(new Date().toISOString(), newVisit ? 1 : 0, access.id).run();
    await openSession(env, D, bearer, access.expires_at);
    if (newVisit) ctx.waitUntil(freshen(env.DEMO_DB).catch(() => {}));
  }

  const denv = demoEnv(env);
  const clean = anonymous(request);
  if (tv) {
    const path = url.pathname.slice("/demo-tv".length);
    if (/^\/tv\/[a-z0-9-]+$/.test(path)) return { response: tvPage(path.slice(4)) };
    const admin = path.startsWith("/api/admin/");
    if (admin && request.method !== "OPTIONS") {
      if (!access) return ended();
      if (await hasFiles(clean)) return { response: D.json({ error: NO_FILES }, 403, cors) };
    }
    if (!admin && !/^\/(media|api\/feed)\//.test(path)) return { response: D.json({ error: "No encontrado" }, 404, cors) };
    url.pathname = path;
    return { response: await signage.fetch(new Request(url, clean), { DB: env.DEMO_DB, ACCOUNTS: env.DEMO_DB, MEDIA: denv.FILES, ASSETS: { fetch: () => new Response("", { status: 404 }) } }) };
  }

  if (url.pathname === "/api/logout") return { response: D.json({ ok: true }, 200, cors) };
  if (url.pathname === "/api/mail" || url.pathname.startsWith("/api/mail/")) return { response: mail(url, clean, D, cors) };
  const why = await blockedAction(clean, url.pathname);
  if (why) return { response: D.json({ ok: false, code: "guest_blocked", error: why }, 403, cors) };
  return { env: denv, request: clean };
}

/** Correo: un buzón inventado, solo para leer. */
function mail(url, request, D, cors) {
  const box = demoMail();
  if (request.method !== "GET") {
    if (/^\/api\/mail\/messages\/[^/]+$/.test(url.pathname)) return D.json({ ok: true, destroyed: false }, 200, cors);
    return D.json({ ok: false, code: "guest_blocked", error: "En modo invitado no se envían correos ni se conectan buzones." }, 403, cors);
  }
  if (url.pathname === "/api/mail") return D.json({ ok: true, linked: true, email: GUEST_EMAIL, webmailUrl: SITE, mailboxes: box.mailboxes, identities: [{ id: "id1", name: "Invitado", email: GUEST_EMAIL }] }, 200, cors);
  if (url.pathname === "/api/mail/messages") {
    const mb = url.searchParams.get("mailbox"), q = String(url.searchParams.get("q") || "").toLowerCase(), flagged = url.searchParams.get("flagged") === "1";
    const list = Number(url.searchParams.get("position")) > 0 ? [] : box.messages.filter((m) => (flagged ? m.flagged : !mb || m.mailboxIds.includes(mb)) && (!q || (m.subject + " " + m.text).toLowerCase().includes(q)));
    return D.json({ ok: true, total: list.length, position: 0, messages: list.map((m) => ({ ...m, text: undefined })) }, 200, cors);
  }
  const m = box.messages.find((x) => url.pathname === "/api/mail/messages/" + x.id);
  if (!m) return D.json({ ok: false, error: "Mensaje no encontrado." }, 404, cors);
  return D.json({ ok: true, message: { ...m, seen: true, cc: [], bcc: [], replyTo: [], messageId: [], references: [], sentAt: m.receivedAt, html: "", text: m.text, attachments: [] } }, 200, cors);
}

const epoch = (iso) => Math.floor(Date.parse(iso) / 1e3);
async function openSession(env, D, token, expiresAt) {
  await env.DEMO_DB.prepare("INSERT OR IGNORE INTO sessions (token_hash, user_id, expires_at, created_at, device_id) SELECT ?, id, ?, ?, 'dev_invitado' FROM users WHERE id = ?")
    .bind(await D.sha256Hex(token), epoch(expiresAt), epoch(new Date().toISOString()), GUEST_USER_ID).run();
}

/** Administrar los accesos (quien maneja Equipo y cuentas). */
export async function handleGuestAccess(request, env, ctx, D) {
  const cors = D.corsHeaders(request);
  const url = new URL(request.url);
  const user = await D.authenticate(request, env);
  if (!user) return D.json({ ok: false, error: "No autenticado." }, 401, cors);
  if (!user.canManageTeam) return D.json({ ok: false, error: "No autorizado." }, 403, cors);
  const nowIso = new Date().toISOString();
  const list = async () => {
    const rows = (await env.DB.prepare("SELECT * FROM guest_access WHERE revoked_at IS NULL ORDER BY created_at DESC LIMIT 100").all()).results || [];
    return rows.map((r) => ({ id: r.id, name: r.name, key: r.token.slice(4), expiresAt: r.expires_at, expired: r.expires_at <= nowIso, visits: r.visits, lastUsedAt: r.last_used_at, createdByName: r.created_by_name, createdAt: r.created_at }));
  };
  if (request.method === "GET" && url.pathname === "/api/guest-access") return D.json({ ok: true, guests: await list() }, 200, cors);
  if (request.method === "POST" && url.pathname === "/api/guest-access") {
    if (!env.DEMO_DB) return D.json({ ok: false, error: "Falta conectar la base de muestra." }, 503, cors);
    const body = await request.json().catch(() => null);
    const name = String(body?.name || "").trim().slice(0, 80);
    const days = DURATIONS.includes(Number(body?.days)) ? Number(body.days) : 7;
    if (!name) return D.json({ ok: false, error: "Escribe para quién es." }, 400, cors);
    const ready = await env.DEMO_DB.prepare("SELECT id FROM users WHERE id = ?").bind(GUEST_USER_ID).first().catch(() => null);
    if (!ready) await resetDemo(env, ctx, D);
    const token = "inv_" + Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => b.toString(16).padStart(2, "0")).join("");
    const expiresAt = new Date(Date.now() + days * 864e5).toISOString();
    const id = D.makeId("gac");
    await env.DB.prepare("INSERT INTO guest_access (id, name, token, expires_at, created_by, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, name, token, expiresAt, user.id, user.name, nowIso).run();
    await openSession(env, D, token, expiresAt);
    await D.logAudit(env, user, { action: "guest_access_created", category: "users", targetLabel: name, details: "Acceso de invitado (datos de muestra) por " + days + (days === 1 ? " día" : " días") });
    return D.json({ ok: true, id, guests: await list() }, 201, cors);
  }
  if (request.method === "POST" && url.pathname === "/api/guest-access/reset") {
    if (!env.DEMO_DB) return D.json({ ok: false, error: "Falta conectar la base de muestra." }, 503, cors);
    await resetDemo(env, ctx, D);
    return D.json({ ok: true }, 200, cors);
  }
  const m = url.pathname.match(/^\/api\/guest-access\/(gac_[a-z0-9]+)$/);
  if (request.method === "DELETE" && m) {
    const row = await env.DB.prepare("SELECT name, token FROM guest_access WHERE id = ? AND revoked_at IS NULL").bind(m[1]).first();
    if (!row) return D.json({ ok: false, error: "Ese acceso ya no existe." }, 404, cors);
    await env.DB.prepare("UPDATE guest_access SET revoked_at = ? WHERE id = ?").bind(nowIso, m[1]).run();
    await env.DEMO_DB?.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await D.sha256Hex(row.token)).run().catch(() => {});
    await D.logAudit(env, user, { action: "guest_access_revoked", category: "users", targetLabel: row.name, details: "Acceso de invitado desactivado" });
    return D.json({ ok: true, guests: await list() }, 200, cors);
  }
  return D.json({ ok: false, error: "No encontrado." }, 404, cors);
}

const quote = (name) => '"' + String(name).replace(/"/g, '""') + '"';
/**
 * Rehace la base de muestra: copia la ESTRUCTURA de la base real (nunca sus filas), la llena con datos
 * inventados con fechas alrededor de hoy y deja que los propios módulos cierren nómina, caja y contabilidad.
 */
export async function resetDemo(env, ctx, D) {
  const db = env.DEMO_DB;
  const batch = async (stmts, size = 60) => { for (let i = 0; i < stmts.length; i += size) await db.batch(stmts.slice(i, i + size)); };
  const objects = "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_cf%' ESCAPE '\\' AND name NOT LIKE 'd1_%'";
  const old = (await db.prepare(objects + " AND type = 'table'").all()).results || [];
  // Las tablas que dependen de otras se borran primero (llaves foráneas).
  const first = old.filter((t) => /REFERENCES/i.test(t.sql)), last = old.filter((t) => !/REFERENCES/i.test(t.sql));
  await batch([...first.sort((a, b) => (/REFERENCES\s+"?(playlists|media)/i.test(b.sql) ? 1 : 0) - (/REFERENCES\s+"?(playlists|media)/i.test(a.sql) ? 1 : 0)), ...last].map((t) => db.prepare("DROP TABLE IF EXISTS " + quote(t.name))));
  const real = (await env.DB.prepare(objects).all()).results || [];
  const rank = (o) => (o.type === "table" ? (/REFERENCES/i.test(o.sql) ? 1 : 0) : 2);
  await batch([...real.sort((a, b) => rank(a) - rank(b)).map((o) => o.sql), ...DEMO_EXTRA_SCHEMA].map((sql) => db.prepare(sql)));

  const nowIso = new Date().toISOString();
  const stmts = [];
  for (const [table, rows] of Object.entries(demoRows(D.todayBogotaIso(), nowIso))) {
    const groups = new Map();
    for (const r of rows) {
      const cols = Object.keys(r).filter((c) => r[c] !== undefined);
      const key = cols.join(",");
      if (!groups.has(key)) groups.set(key, { cols, rows: [] });
      groups.get(key).rows.push(cols.map((c) => (typeof r[c] === "boolean" ? Number(r[c]) : r[c] !== null && typeof r[c] === "object" ? JSON.stringify(r[c]) : r[c])));
    }
    for (const g of groups.values()) {
      for (let i = 0; i < g.rows.length; i += 300) {
        stmts.push(db.prepare(`INSERT INTO ${quote(table)} (${g.cols.map(quote).join(", ")}) SELECT ${g.cols.map((_, n) => `json_extract(value, '$[${n}]')`).join(", ")} FROM json_each(?)`).bind(JSON.stringify(g.rows.slice(i, i + 300))));
      }
    }
  }
  await batch(stmts, 20);

  // Con una sesión interna, los módulos hacen lo suyo: así cada cierre queda con su propio formato.
  const token = "int_" + D.makeId("muestra");
  await openSession(env, D, token, new Date(Date.now() + 36e5).toISOString());
  const denv = demoEnv(env);
  const errors = [];
  const call = async (method, path, body) => {
    const res = await D.handle(new Request("https://muestra.invalid" + path, { method, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }), denv, ctx);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) errors.push(path + ": " + res.status + " " + (data.error || ""));
    return data;
  };
  try {
    const today = D.todayBogotaIso();
    const day = (n) => new Date(Date.parse(today + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
    // Caja: los seis días anteriores (ayer queda por cerrar, para mostrar el módulo).
    for (let i = -7; i <= -2; i++) {
      const d = await call("GET", "/api/cash/day?day=" + day(i));
      const e = (d.live || d.day || d).expected;
      if (!e) continue;
      const short = i === -4 ? 12000 : 0, out = i % 2 ? 35000 : 0;
      await call("POST", "/api/cash/close", {
        day: day(i), openingCash: 200000, cashOut: out, cashOuts: out ? [{ kind: "gasto", amount: out, note: "Hielo y domicilio" }] : [],
        countedCash: Math.max(0, 200000 + e.efectivo + e.mixto - out - short), countedCard: e.tarjeta, countedTransfer: e.transferencia, notes: short ? "Faltó un vuelto de la mesa 4" : ""
      });
    }
    // Nómina: las cuatro quincenas anteriores a la actual.
    const quincenas = [];
    for (let n = 0, d = today; n < 4; n++) {
      const first = Number(d.slice(8)) > 15;
      const prev = first ? d.slice(0, 8) + "10" : new Date(Date.parse(d.slice(0, 8) + "01T12:00:00Z") - 5 * 864e5).toISOString().slice(0, 10);
      quincenas.unshift(prev.slice(0, 7) + (Number(prev.slice(8)) <= 15 ? "-Q1" : "-Q2"));
      d = prev;
    }
    for (const q of quincenas) await call("POST", "/api/payroll/periods/" + q + "/close", {});
    // Los pagos fijos del mes se crean solos; los que ya vencieron quedan pagados.
    const bills = (await call("GET", "/api/payables")).payables || [];
    for (const b of bills.filter((x) => x.kind === "servicio" && x.status === "pendiente" && x.dueDate && x.dueDate <= today)) {
      await call("POST", "/api/payables/" + b.id + "/payments", { amountCop: b.balanceCop ?? b.amountCop, paidAt: b.dueDate, method: "transferencia", reference: "Débito" });
    }
    await call("GET", "/api/turnovers");
    const months = [...new Set([-32, 0].map((n) => day(n).slice(0, 7)))];
    for (const period of months) await call("POST", "/api/accounting/sync", { period });
  } finally {
    await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await D.sha256Hex(token)).run();
    await db.prepare("DELETE FROM notifications WHERE created_at >= ? AND id NOT LIKE 'ntf_m%'").bind(nowIso).run();
  }
  const guests = (await env.DB.prepare("SELECT token, expires_at FROM guest_access WHERE revoked_at IS NULL AND expires_at > ?").bind(nowIso).all()).results || [];
  for (const g of guests) await openSession(env, D, g.token, g.expires_at);
  if (errors.length) console.error(JSON.stringify({ event: "demo_reset_partial", errors: errors.slice(0, 12) }));
  return { errors };
}
