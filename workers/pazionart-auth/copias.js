// Seguridad informática → Copias de seguridad.
// Una copia lleva TODO: las tres bases de datos, los archivos subidos, los de Pantallas TV y las claves del servidor.
// Sale cifrada de aquí (src/lib/sello.ts): para abrirla hacen falta la llave del único equipo de Seguridad informática
// y la contraseña de las copias. El servidor guarda solo las partes públicas, así que no puede abrir ninguna.
// Restaurar también pasa por ese equipo: él descifra y va mandando los datos, y aquí se cambian todos de una vez.
import { sellar, cerrarReto, gzip, gunzip } from "../../src/lib/sello.ts";

const PREFIX = "backups/";
const KEEP = { diaria: 14, mensual: 24, antes: 5 };
const STAGE = "zz_rest_";
const TOKEN_MIN = 60;
const PAGE_CHARS = 600000;
const enc = new TextEncoder();
const dec = new TextDecoder();

/** Se regeneran solas o son de la sesión: no van en la copia. */
const SKIP = new Set(["sessions", "pending_logins", "push_subscriptions", "chat_typing", "sqlite_sequence", "_cf_KV", "d1_migrations", "security_device", "security_tokens", "security_rescues"]);
/** Al restaurar no se cambian: mandan las autorizaciones de hoy, no las de la copia. */
const NEVER_RESTORE = new Set([...SKIP, "devices"]);
/** Al restaurar se completan, sin borrar lo que pasó después de la copia. */
const MERGE = new Set(["audit_logs", "activity_log", "vault_log"]);

const DBS = { intranet: "DB", registros: "REGISTROS_DB", pantallas: "SIGNAGE_DB" };
const BUCKETS = { archivos: "FILES", pantallas: "SIGNAGE_MEDIA" };
const q = (n) => '"' + String(n).replace(/"/g, '""') + '"';
const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : null);

export async function lockOf(env) {
  const r = await env.DB.prepare("SELECT * FROM security_device WHERE id = 1").first().catch(() => null);
  return r ? { ...r, lock: JSON.parse(r.lock_json) } : null;
}

async function tablesOf(db) {
  return ((await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name").all()).results || []).map((r) => r.name).filter((n) => !n.startsWith(STAGE));
}
const columnsOf = async (db, t) => ((await db.prepare("SELECT name, pk FROM pragma_table_info(?)").bind(t).all()).results || []);

/** Filas en páginas de tamaño parejo: se guardan y se restauran de a una. */
async function* pages(db, table, cols, rows, state) {
  let buf = [], size = 0;
  const cut = async () => {
    const e = { k: "datos", n: db + "/" + table + "/" + state.page++, m: { db, t: table, r: buf.length }, data: await gzip(enc.encode('{"c":' + JSON.stringify(cols) + ',"r":[' + buf.join(",") + "]}")) };
    buf = []; size = 0;
    return e;
  };
  for (const row of rows) {
    const s = JSON.stringify(cols.map((c) => row[c] ?? null));
    if (size && size + s.length > PAGE_CHARS) yield await cut();
    buf.push(s); size += s.length;
  }
  if (buf.length) yield await cut();
}

async function* dataEntries(env, stats) {
  for (const [db, bind] of Object.entries(DBS)) {
    const D1 = env[bind];
    if (!D1) throw new Error("Falta la base " + db);
    const schema = ((await D1.prepare("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").all()).results || []).filter((r) => !r.tbl_name.startsWith(STAGE));
    yield { k: "estructura", n: db, data: await gzip(enc.encode(JSON.stringify(schema))) };
    for (const t of (await tablesOf(D1)).filter((n) => !SKIP.has(n))) {
      const cols = (await columnsOf(D1, t)).map((c) => c.name);
      const state = { page: 0 };
      stats.tables++;
      let n = 0;
      for (let last = null; ; ) {
        // Por rowid y no por OFFSET: si alguien guarda algo mientras tanto, no se repite ni se salta ninguna fila.
        const r = (await D1.prepare(`SELECT rowid AS zz_rowid, * FROM ${q(t)} ${last === null ? "" : "WHERE rowid > ?1"} ORDER BY rowid LIMIT 2000`).bind(...(last === null ? [] : [last])).all()).results || [];
        if (!r.length) break;
        last = r[r.length - 1].zz_rowid;
        n += r.length;
        yield* pages(db, t, cols, r, state);
        if (r.length < 2000) break;
      }
      // Una tabla vacía también se anota: al restaurar debe quedar vacía.
      if (!n) { state.page = 0; yield { k: "datos", n: db + "/" + t + "/0", m: { db, t, r: 0 }, data: await gzip(enc.encode(JSON.stringify({ c: cols, r: [] }))) }; }
      stats.rows += n;
    }
  }
  const secrets = Object.fromEntries(Object.entries(env).filter(([k, v]) => typeof v === "string" && /^[A-Z0-9_]+$/.test(k)));
  yield { k: "claves", n: "claves", data: enc.encode(JSON.stringify(secrets)) };
}

async function listFiles(env, bucket) {
  const out = [];
  let cursor;
  do {
    const l = await env[BUCKETS[bucket]].list({ cursor, limit: 1000, include: ["httpMetadata", "customMetadata"] });
    for (const o of l.objects) if (bucket !== "archivos" || !(o.key.startsWith(PREFIX) || o.key.startsWith("muestra/"))) out.push(o);
    cursor = l.truncated ? l.cursor : null;
  } while (cursor);
  return out;
}

async function* fileEntries(env, stats) {
  for (const bucket of Object.keys(BUCKETS)) {
    for (const o of await listFiles(env, bucket)) {
      const obj = await env[BUCKETS[bucket]].get(o.key);
      if (!obj) continue;
      stats.files++;
      yield { k: "archivo", n: o.key, m: { b: bucket, e: o.etag, s: o.size, h: o.httpMetadata, x: o.customMetadata }, data: obj.body };
    }
  }
}

/** Copia solo de datos, en memoria: la de cada noche y la que se hace antes de restaurar. */
async function sealedData(env, lock, by) {
  const stats = { tables: 0, rows: 0, files: 0 };
  const parts = [];
  for await (const p of sellar(lock, { tipo: "datos", fecha: new Date().toISOString(), por: by }, dataEntries(env, stats))) parts.push(p);
  return { blob: await new Response(new Blob(parts)).arrayBuffer(), ...stats };
}

async function prune(env, kind) {
  const l = await env.FILES.list({ prefix: PREFIX + kind + "/", limit: 500 });
  const old = l.objects.map((o) => o.key).sort().reverse().slice(KEEP[kind]);
  if (old.length) await env.FILES.delete(old);
}

async function storeSealed(env, lock, kind, name, by) {
  const b = await sealedData(env, lock, by);
  await env.FILES.put(PREFIX + kind + "/" + name + ".pzcopia", b.blob, { httpMetadata: { contentType: "application/octet-stream" }, customMetadata: { tables: String(b.tables), rows: String(b.rows) } });
  await prune(env, kind);
  return { size: b.blob.byteLength, tables: b.tables, rows: b.rows };
}

/** La copia de cada noche. Devuelve null si todavía no hay equipo reconocido (sigue la de antes). */
export async function sealedNightly(env, D, by) {
  const dev = await lockOf(env);
  if (!dev) return null;
  const today = D.todayBogotaIso();
  const r = await storeSealed(env, dev.lock, "diaria", today, by);
  if (today.endsWith("-01")) {
    const o = await env.FILES.get(PREFIX + "diaria/" + today + ".pzcopia");
    await env.FILES.put(PREFIX + "mensual/" + today.slice(0, 7) + ".pzcopia", await o.arrayBuffer(), { httpMetadata: o.httpMetadata, customMetadata: o.customMetadata });
    await prune(env, "mensual");
  }
  await env.DB.prepare("DELETE FROM security_tokens WHERE expires_at < ?").bind(new Date().toISOString()).run();
  return { date: today, sealed: true, ...r };
}

/** Las copias viejas eran .zip sin cifrar, con una tabla por archivo (JSON comprimido). */
function unzip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = new Map();
  for (let o = 0; o + 30 <= bytes.length && v.getUint32(o, true) === 0x04034b50; ) {
    const size = v.getUint32(o + 18, true), nl = v.getUint16(o + 26, true), a = o + 30 + nl + v.getUint16(o + 28, true);
    out.set(dec.decode(bytes.subarray(o + 30, o + 30 + nl)), bytes.slice(a, a + size));
    o = a + size;
  }
  return out;
}
async function* oldEntries(zip, stats) {
  for (const [name, data] of unzip(zip)) {
    if (!name.endsWith(".json.gz") || name === "archivos-subidos.json.gz") continue;
    const t = name.slice(0, -8), rows = JSON.parse(dec.decode(await gunzip(data)));
    stats.tables++; stats.rows += rows.length;
    const cols = Object.keys(rows[0] || {});
    if (rows.length) yield* pages("intranet", t, cols, rows, { page: 0 });
    else yield { k: "datos", n: "intranet/" + t + "/0", m: { db: "intranet", t, r: 0 }, data: await gzip(enc.encode('{"c":[],"r":[]}')) };
  }
}

export const validLock = (l) => l && l.v === 1 && [l.devicePub, l.passPub].every((x) => typeof x === "string" && x.length === 88) && ["recovery", "passSalt", "passPriv"].every((k) => typeof l[k] === "string" && l[k].length > 20 && l[k].length < 600) && Number(l.passIter) >= 600000;
const box = (x) => typeof x === "string" && x.length > 100 && x.length < 1500;
export const validRescue = (r) => r && [r.pub, r.firma].every((x) => typeof x === "string" && x.length === 88) && [r.caja, r.equipo, r.clave].every(box);
/** El rescate nunca llega dentro de la cerradura del navegador: se conserva el que ya estaba o se activa aparte. */
export const cleanLock = (l) => ({ v: 1, devicePub: l.devicePub, recovery: l.recovery, passPub: l.passPub, passSalt: l.passSalt, passIter: Number(l.passIter), passPriv: l.passPriv });

export async function handleSecurity(request, env, url, cors, user, D) {
  const headers = { ...cors, "Cache-Control": "private, no-store" };
  const json = (data, status = 200) => D.json(data, status, headers);
  const fail = (error, status = 400, more = {}) => json({ ok: false, error, ...more }, status);
  if (env.GUEST_MODE || !user.canManagePermissions) return fail("Solo Seguridad informática entra aquí.", 403);
  const p = url.pathname.slice("/api/seguridad/".length), method = request.method, route = method + " " + p;
  const nowIso = new Date().toISOString();
  const audit = (action, targetLabel, details = "") => D.logAudit(env, user, { action, category: "security", targetLabel, details });
  const body = async () => (await request.json().catch(() => null)) || {};
  const dev = await lockOf(env);
  const here = Boolean(dev && user._deviceId && dev.device_id === user._deviceId);

  if (route === "GET estado") {
    const list = (await env.FILES.list({ prefix: PREFIX, limit: 500, include: ["customMetadata"] })).objects;
    const items = list.map((o) => ({ name: o.key.slice(PREFIX.length), size: o.size, uploaded: o.uploaded, sealed: o.key.endsWith(".pzcopia"), rows: Number(o.customMetadata?.rows) || 0 })).sort((a, b) => (a.uploaded < b.uploaded ? 1 : -1));
    const files = (await Promise.all(Object.keys(BUCKETS).map((b) => listFiles(env, b)))).flat();
    const last = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'backup_last_download'").first().catch(() => null);
    return json({
      ok: true, items, lastFull: last?.value || null, files: files.length, bytes: files.reduce((a, o) => a + o.size, 0), hasDeviceId: Boolean(user._deviceId),
      device: dev && { label: dev.device_label, since: dev.created_at, here, lock: dev.lock }
    });
  }

  // ---------- El equipo ----------
  if (route === "POST equipo") {
    const b = await body();
    if (!user._deviceId) return fail("No se pudo identificar este equipo. Cierra sesión, vuelve a entrar e inténtalo.");
    if (!validLock(b.lock)) return fail("La llave del equipo llegó mal. Inténtalo de nuevo.");
    if (dev && !b.reset) return fail("Ya hay un equipo de Seguridad informática.", 409);
    const since = new Date(Date.now() - 15 * 6e4).toISOString();
    const tries = await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'security_denied' AND actor_id = ? AND created_at > ?").bind(user.id, since).first();
    if (Number(tries?.n) >= 5) return fail("Muchos intentos. Espera 15 minutos.", 429);
    if (!(await D.verifyPassword(String(b.password || ""), user._passwordHash))) {
      await audit("security_denied", "Equipo de Seguridad informática", "Contraseña de la cuenta incorrecta");
      return fail("Tu contraseña de la intranet no es correcta.", 403, { field: "password" });
    }
    await env.DB.batch([
      env.DB.prepare("DELETE FROM security_tokens"),
      env.DB.prepare("INSERT INTO security_device (id, device_id, device_label, lock_json, created_at) VALUES (1, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET device_id = excluded.device_id, device_label = excluded.device_label, lock_json = excluded.lock_json, created_at = excluded.created_at")
        .bind(user._deviceId, user._deviceLabel || "", JSON.stringify(cleanLock(b.lock)), nowIso)
    ]);
    await audit(dev ? "security_device_reset" : "security_device_set", user._deviceLabel || "Equipo", dev ? "Reemplaza a " + (dev.device_label || "otro equipo") + ". Las copias anteriores siguen pidiendo la llave anterior." : "");
    return json({ ok: true });
  }
  if (!dev) return fail("Primero reconoce el equipo de Seguridad informática.", 409);

  if (route === "POST desafio") {
    const token = D.b64(crypto.getRandomValues(new Uint8Array(32)));
    await env.DB.prepare("INSERT INTO security_tokens (token_hash, device_id, expires_at) VALUES (?, ?, ?)").bind(await D.sha256Hex(token), user._deviceId || "", new Date(Date.now() + TOKEN_MIN * 6e4).toISOString()).run();
    return json({ ok: true, reto: await cerrarReto(dev.lock, token) });
  }
  // De aquí en adelante hay que haber respondido el reto: demuestra que están la llave del equipo y la contraseña.
  const token = request.headers.get("X-Seguridad") || "";
  const valid = token && await env.DB.prepare("SELECT 1 AS ok FROM security_tokens WHERE token_hash = ? AND device_id = ? AND expires_at > ?").bind(await D.sha256Hex(token), user._deviceId || "", nowIso).first();
  if (!valid) return fail("Escribe la contraseña de las copias para continuar.", 401, { code: "reto" });

  if (route === "POST equipo/mover") {
    await env.DB.batch([
      env.DB.prepare("UPDATE security_device SET device_id = ?, device_label = ?, created_at = ? WHERE id = 1").bind(user._deviceId, user._deviceLabel || "", nowIso),
      env.DB.prepare("DELETE FROM security_tokens WHERE device_id <> ?").bind(user._deviceId)
    ]);
    await audit("security_device_moved", user._deviceLabel || "Equipo", "Antes: " + (dev.device_label || "otro equipo") + ". Se usó el código de recuperación.");
    return json({ ok: true });
  }
  if (!here) return fail("Esto solo se hace desde el equipo de Seguridad informática (" + (dev.device_label || "otro equipo") + ").", 403);

  if (route === "PUT clave") {
    const b = await body(), lock = { ...dev.lock, passPub: b.passPub, passSalt: b.passSalt, passIter: b.passIter, passPriv: b.passPriv };
    const rescate = dev.lock.rescate && { ...dev.lock.rescate, clave: b.rescateClave };
    if (!validLock(lock) || (rescate && !validRescue(rescate))) return fail("La contraseña nueva llegó mal. Recarga la página e inténtalo de nuevo.");
    await env.DB.prepare("UPDATE security_device SET lock_json = ? WHERE id = 1").bind(JSON.stringify({ ...cleanLock(lock), ...(rescate ? { rescate } : {}) })).run();
    await audit("security_password_changed", "Contraseña de las copias");
    return json({ ok: true });
  }

  if (route === "POST rescate") {
    const b = await body();
    if (!validRescue(b.rescate)) return fail("La llave de Intranet® llegó mal. Inténtalo de nuevo.");
    const { pub, firma, caja, equipo, clave } = b.rescate;
    await env.DB.batch([
      env.DB.prepare("UPDATE security_device SET lock_json = ? WHERE id = 1").bind(JSON.stringify({ ...cleanLock(dev.lock), rescate: { pub, firma, caja, equipo, clave } })),
      // Lo que se haya aprobado con una llave anterior ya no vale.
      env.DB.prepare("UPDATE security_rescues SET status = 'cancelada', delivery = NULL, closed_at = ?, closed_by = 'Llave nueva' WHERE status IN ('pedida', 'aprobada')").bind(nowIso)
    ]);
    await audit("security_rescue_enabled", "Rescate con Intranet®", dev.lock.rescate ? "Reemplaza la clave maestra anterior" : "");
    return json({ ok: true });
  }

  // ---------- Copias ----------
  if (route === "GET completa") {
    await audit("database_backup", "Copia completa", "Empezó la descarga");
    const stats = { tables: 0, rows: 0, files: 0 };
    async function* all() { yield* dataEntries(env, stats); yield* fileEntries(env, stats); }
    const it = sellar(dev.lock, { tipo: "completa", fecha: nowIso, por: user.name || "" }, all());
    const stream = new ReadableStream({
      async pull(c) {
        try {
          const { done, value } = await it.next();
          if (done) c.close();
          else c.enqueue(value);
        } catch (err) {
          console.error(JSON.stringify({ event: "full_backup_error", message: String(err) }));
          c.error(err);
        }
      },
      async cancel() { await it.return?.(); }
    }, { highWaterMark: 0 });
    return new Response(stream, { status: 200, headers: { ...headers, "Content-Type": "application/octet-stream", "Content-Disposition": 'attachment; filename="pazionart-copia.pzcopia"' } });
  }
  // El navegador la leyó completa y la comprobó: ahora sí cuenta como copia guardada.
  if (route === "POST completa/lista") {
    const b = await body();
    await env.DB.prepare("INSERT INTO app_settings (key, value, updated_at) VALUES ('backup_last_download', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(nowIso, nowIso).run();
    await audit("database_backup", "Copia completa", "Guardada y comprobada: " + (Number(b.rows) || 0) + " filas y " + (Number(b.files) || 0) + " archivos");
    return json({ ok: true });
  }
  if (route === "POST ahora") {
    const r = await sealedNightly(env, D, user.name || "");
    await audit("database_backup", "Copia de datos hecha a mano", r.tables + " tablas, " + r.rows + " filas");
    return json({ ok: true, ...r });
  }
  if (route === "POST cifrar-anterior") {
    const name = String((await body()).name || "");
    if (!/^(diaria|mensual)\/[\d-]+\.zip$/.test(name)) return fail("Esa copia no existe.", 404);
    const obj = await env.FILES.get(PREFIX + name);
    if (!obj) return fail("Esa copia no existe.", 404);
    const stats = { tables: 0, rows: 0 }, parts = [];
    for await (const x of sellar(dev.lock, { tipo: "datos", fecha: new Date(obj.uploaded).toISOString(), por: "Copia automática" }, oldEntries(new Uint8Array(await obj.arrayBuffer()), stats))) parts.push(x);
    const want = Number(obj.customMetadata?.rows);
    if (!stats.tables || (want && want !== stats.rows)) return fail("Esa copia no se pudo leer completa; se dejó como estaba.", 500);
    const to = PREFIX + name.replace(/\.zip$/, ".pzcopia");
    if (!(await env.FILES.head(to))) await env.FILES.put(to, await new Response(new Blob(parts)).arrayBuffer(), { httpMetadata: { contentType: "application/octet-stream" }, customMetadata: { tables: String(stats.tables), rows: String(stats.rows) } });
    await env.FILES.delete(PREFIX + name);
    await audit("security_backup_sealed", name, stats.rows + " filas");
    return json({ ok: true });
  }
  const m = p.match(/^copia\/((?:diaria|mensual|antes)\/[\w-]+\.(?:zip|pzcopia))$/);
  if (method === "GET" && m) {
    const obj = await env.FILES.get(PREFIX + m[1]);
    if (!obj) return fail("Esa copia no existe.", 404);
    await audit("database_backup", "Copia descargada", m[1]);
    return new Response(obj.body, { status: 200, headers: { ...headers, "Content-Type": "application/octet-stream", "Content-Disposition": 'attachment; filename="pazionart-' + m[1].replace("/", "-") + '"' } });
  }

  // ---------- Restaurar ----------
  const dbOf = (name) => { const b = own(DBS, name); return b && env[b]; };
  const cleanStage = async () => {
    for (const name of Object.keys(DBS)) {
      const d = dbOf(name);
      const left = ((await d.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND substr(name, 1, ?) = ?").bind(STAGE.length, STAGE).all()).results || []).map((r) => r.name);
      if (left.length) await d.batch(left.map((t) => d.prepare("DROP TABLE IF EXISTS " + q(t))));
    }
  };
  if (route === "POST restaurar/empezar") {
    await cleanStage();
    const b = await body(), now = {}, created = [];
    for (const name of Object.keys(DBS)) {
      const d = dbOf(name), have = new Set(await tablesOf(d));
      // Una tabla que ya no existe (por ejemplo, tras perder la base) se vuelve a crear con la estructura de la copia.
      for (const o of Array.isArray(b.estructura?.[name]) ? b.estructura[name] : []) {
        if (have.has(o.tbl_name) || SKIP.has(o.tbl_name) || !/^\s*CREATE\s+(TABLE|(UNIQUE\s+)?INDEX)\s/i.test(String(o.sql))) continue;
        await d.prepare(o.sql).run();
        if (o.type === "table") created.push(name + "/" + o.name);
      }
      now[name] = (await tablesOf(d)).filter((t) => !NEVER_RESTORE.has(t));
    }
    const files = {};
    for (const bucket of Object.keys(BUCKETS)) files[bucket] = Object.fromEntries((await listFiles(env, bucket)).map((o) => [o.key, [o.size, o.etag]]));
    await audit("security_restore_started", "Restaurar la intranet", String(b.nombre || "").slice(0, 120));
    return json({ ok: true, tablas: now, files, creadas: created });
  }
  if (route === "POST restaurar/pagina") {
    const db = url.searchParams.get("db"), t = url.searchParams.get("t") || "", d = dbOf(db);
    if (!d || NEVER_RESTORE.has(t) || !(await tablesOf(d)).includes(t)) return fail("Tabla no válida: " + t);
    const { c, r } = JSON.parse(dec.decode(await gunzip(new Uint8Array(await request.arrayBuffer()))));
    const stage = q(STAGE + t);
    await d.prepare(`CREATE TABLE IF NOT EXISTS ${stage} AS SELECT * FROM ${q(t)} WHERE 0`).run();
    if (r.length) {
      const have = new Set((await columnsOf(d, t)).map((x) => x.name));
      const use = c.map((name, i) => [name, i]).filter(([name]) => have.has(name));
      await d.prepare(`INSERT INTO ${stage} (${use.map(([n]) => q(n)).join(", ")}) SELECT ${use.map(([, i]) => `json_extract(value, '$[${i}]')`).join(", ")} FROM json_each(?)`).bind(JSON.stringify(r)).run();
    }
    return json({ ok: true, filas: r.length });
  }
  if (route === "POST restaurar/aplicar") {
    const b = await body(), db = String(b.db || ""), d = dbOf(db);
    if (!d || !b.tablas || typeof b.tablas !== "object") return fail("Solicitud no válida.");
    const names = Object.keys(b.tablas), have = new Set(await tablesOf(d));
    const del = [], ins = [];
    for (const t of names) {
      if (!have.has(t) || NEVER_RESTORE.has(t)) return fail("Tabla no válida: " + t);
      const stage = q(STAGE + t);
      const n = Number((await d.prepare("SELECT COUNT(*) AS n FROM " + stage).first())?.n);
      if (n !== Number(b.tablas[t])) return fail("La tabla " + t + " no llegó completa. No se cambió nada.", 409);
      const cols = (await columnsOf(d, t)), sent = new Set(Array.isArray(b.columnas?.[t]) ? b.columnas[t] : []);
      // Las columnas que la copia no conocía toman su valor de siempre.
      const use = cols.map((c) => c.name).filter((c) => !sent.size || sent.has(c)), list = use.map(q).join(", ");
      if (db === "intranet" && t === "users") {
        // Las cuentas no se borran (se llevarían las sesiones) y conservan su contraseña y su bloqueo de hoy.
        const set = use.filter((c) => !["id", "password_hash", "disabled"].includes(c)).map((c) => `${q(c)} = excluded.${q(c)}`).join(", ");
        ins.push(d.prepare(`INSERT INTO users (${list}) SELECT ${list} FROM ${stage} WHERE true ON CONFLICT(id) DO UPDATE SET ${set}`));
      } else if (db === "intranet" && MERGE.has(t)) {
        ins.push(d.prepare(`INSERT OR IGNORE INTO ${q(t)} (${list}) SELECT ${list} FROM ${stage}`));
      } else {
        del.push(d.prepare("DELETE FROM " + q(t)));
        if (n) ins.push(d.prepare(`INSERT INTO ${q(t)} (${list}) SELECT ${list} FROM ${stage}`));
      }
    }
    // Antes de tocar nada se guarda cómo está la intranet en este momento.
    if (db === "intranet") await storeSealed(env, dev.lock, "antes", nowIso.slice(0, 19).replace(/[:T]/g, "-"), user.name || "");
    await d.batch([d.prepare("PRAGMA defer_foreign_keys = ON"), ...del, ...ins]);
    await audit("security_restored", "Base de datos: " + db, names.length + " tablas");
    return json({ ok: true });
  }
  if (p === "restaurar/archivo" && (method === "PUT" || method === "POST")) {
    const bucket = env[own(BUCKETS, url.searchParams.get("b")) || ""], key = url.searchParams.get("k") || "", step = url.searchParams.get("paso");
    if (!bucket || !key || key.length > 1000 || key.startsWith(PREFIX)) return fail("Archivo no válido.");
    const opts = () => { const o = JSON.parse(url.searchParams.get("meta") || "{}"); return { httpMetadata: o.h || {}, customMetadata: o.x || {} }; };
    if (method === "PUT" && !step) { await bucket.put(key, await request.arrayBuffer(), opts()); return json({ ok: true }); }
    if (step === "empezar") return json({ ok: true, id: (await bucket.createMultipartUpload(key, opts())).uploadId });
    const up = bucket.resumeMultipartUpload(key, url.searchParams.get("id") || "");
    if (step === "parte") return json({ ok: true, parte: await up.uploadPart(Number(url.searchParams.get("n")), await request.arrayBuffer()) });
    if (step === "terminar") { await up.complete((await body()).partes); return json({ ok: true }); }
    return fail("Paso no válido.");
  }
  if (route === "POST restaurar/terminar") {
    const b = await body();
    await cleanStage();
    await audit(b.cancelada ? "security_restore_cancelled" : "security_restore_done", "Restaurar la intranet", b.cancelada ? "No se terminó" : (Number(b.filas) || 0) + " filas y " + (Number(b.archivos) || 0) + " archivos");
    return json({ ok: true });
  }
  return fail("Ruta no encontrada.", 404);
}
