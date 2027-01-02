// Gestión social: la parrilla de contenido (tabla content_calendar).
//
// platform guarda las redes separadas por coma; vacío = actividad interna (sesión de fotos, campaña, fecha especial).
// asset_ids es la lista ordenada de fotos, videos y enlaces de la biblioteca; asset_id guarda siempre el primero.
// scheduled_date es "AAAA-MM-DD" o "AAAA-MM-DDTHH:MM" en hora de Colombia; null = idea sin fecha.

import { linkPreview } from "./links.js";
import { historial, verHistorial } from "./social-historial.js";

const REDES = ["instagram", "tiktok", "facebook", "whatsapp", "airbnb", "booking"];
const FORMATOS = ["reel_9_16", "post_4_5", "web_16_9", "audio", "diseno"];
const ESTADOS = ["idea", "produccion", "revision", "aprobado", "publicado"];
const MAX_ARCHIVOS = 20;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const COLORES = ["amarillo", "rosado", "verde", "azul"];
const MAX_NOTAS = 100;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

const real = (d) => DIA.test(d) && !Number.isNaN(Date.parse(d + "T12:00:00Z")) && new Date(d + "T12:00:00Z").toISOString().slice(0, 10) === d;
/** Los archivos de una pieza, también las de antes (uno solo, en asset_id). */
function archivos(x) {
  try { const l = JSON.parse(x.asset_ids || ""); if (Array.isArray(l)) return l.map(String); } catch { /* pieza de antes */ }
  return x.asset_id ? [x.asset_id] : [];
}
const parte = (v) => (typeof v === "number" && v >= 0 && v <= 1 ? Math.round(v * 1e4) / 1e4 : null);
/** Trazos de un dibujo: listas [x, y, x, y…] de 0 a 1. null = no válidos. */
function trazos(v) {
  if (!Array.isArray(v) || v.length > 80) return null;
  const l = v.map((t) => (Array.isArray(t) && t.length >= 4 && t.length % 2 === 0 ? t.map(parte) : [null]));
  return l.flat().length > 12000 || l.some((t) => t.includes(null)) ? null : l;
}
/** Revisa una notita. Solo toca los campos enviados. */
function notita(b) {
  const c = {};
  for (const k of ["x", "y"]) if (b[k] !== undefined) { c[k] = parte(b[k]); if (c[k] === null) return null; }
  if (b.t !== undefined) { c.t = b.t; if (b.t !== null && !(typeof b.t === "number" && b.t >= 0 && b.t < 86400)) return null; }
  // Cuánto se queda en pantalla, en segundos; null = lo normal (3).
  if (b.dur !== undefined) { c.dur = b.dur; if (b.dur !== null && !(typeof b.dur === "number" && b.dur >= 0.2 && b.dur < 86400)) return null; }
  if (b.text !== undefined) c.text = String(b.text || "").trim().slice(0, 500);
  if (b.color !== undefined) { if (!COLORES.includes(b.color)) return null; c.color = b.color; }
  if (b.strokes !== undefined) { const l = trazos(b.strokes); if (!l) return null; c.strokes_json = JSON.stringify(l); }
  return c;
}
const llano = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Los @nombres de un texto, sin tildes ni mayúsculas. */
const arrobas = (v) => new Set([...String(v || "").matchAll(/@([\p{L}\p{N}_]+)/gu)].map((m) => llano(m[1])));
const redes = (v) => REDES.filter((r) => (Array.isArray(v) ? v : []).includes(r)).join(",");
/** undefined = fecha no válida; null = sin fecha. */
function cuando(v) {
  if (v === null || v === "") return null;
  const m = String(v).match(/^(\d{4}-\d{2}-\d{2})(?:T([01]\d|2[0-3]):([0-5]\d))?$/);
  return m && real(m[1]) ? m[0] : undefined;
}

export async function handleSocial(request, env, url, cors, user, { json, makeId, logAudit, notifyUsers, holidayName, isSafeHttpUrl, contentAccess, isOwner }) {
  const no = (error, status = 400) => json({ ok: false, error }, status, cors);
  const db = env.DB;
  const h = historial(db, makeId, user);
  const aprueba = Boolean(user.canManageUsers);
  const cuerpo = async () => { const b = await request.json().catch(() => null); return b && typeof b === "object" ? b : {}; };

  const existen = async (ids) => {
    const { results } = await db.prepare("SELECT * FROM content_assets WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(ids)).all();
    const acceso = contentAccess ? await contentAccess(env, user) : null;
    return results.filter((a) => !acceso?.blocked(a.folder_id));
  };
  /** La carpeta «Contenido social enero 2027» de la biblioteca: la del mes de la pieza, o la de este mes si no tiene fecha. */
  const carpeta = async (pieza) => {
    const dia = pieza.scheduled_date || new Date(Date.now() - 5 * 36e5).toISOString();
    const nombre = `Contenido social ${MESES[Number(dia.slice(5, 7)) - 1]} ${dia.slice(0, 4)}`;
    const ya = await db.prepare("SELECT id FROM content_folders WHERE name = ? COLLATE NOCASE AND parent_id IS NULL ORDER BY created_at LIMIT 1").bind(nombre).first();
    if (ya && contentAccess && (await contentAccess(env, user)).blocked(ya.id)) return { error: `La carpeta «${nombre}» tiene contraseña. Ábrela primero en la Biblioteca de contenido.` };
    if (ya) return { id: ya.id, nombre };
    const id = makeId("fld");
    await db.prepare("INSERT INTO content_folders (id, name, parent_id, upload_token, upload_enabled, created_by, created_by_name, created_at) VALUES (?, ?, NULL, NULL, 0, ?, ?, ?)").bind(id, nombre, user.id, user.name, new Date().toISOString()).run();
    await logAudit(env, user, { action: "content_folder_created", category: "library", targetLabel: nombre, details: "Gestión social · carpeta del mes" });
    return { id, nombre };
  };

  /** Revisa lo que llega y lo deja en columnas. Solo toca los campos enviados. `antes`: la pieza que se edita. */
  const leer = async (b, antes = {}) => {
    const c = {};
    if (b.title !== undefined) { c.title = String(b.title || "").trim().slice(0, 140); if (!c.title) return { error: "Escribe el título de la pieza." }; }
    if (b.platforms !== undefined) c.platform = redes(b.platforms);
    if (b.format !== undefined) { if (!FORMATOS.includes(b.format)) return { error: "Formato no válido." }; c.format = b.format; }
    if (b.date !== undefined) { c.scheduled_date = cuando(b.date); if (c.scheduled_date === undefined) return { error: "La fecha no es válida." }; }
    if (b.status !== undefined) { if (!ESTADOS.includes(b.status)) return { error: "Estado no válido." }; c.status = b.status; }
    if (b.copyText !== undefined) c.copy_text = String(b.copyText || "").trim().slice(0, 2000);
    if (b.reviewNotes !== undefined) { if (!user.canManageOperations) return { error: "Solo Dirección escribe las notas de revisión.", status: 403 }; c.review_notes = String(b.reviewNotes || "").trim().slice(0, 500); }
    if (b.publishedUrl !== undefined) {
      const u = String(b.publishedUrl || "").trim();
      if (u && !isSafeHttpUrl(u)) return { error: "El enlace debe empezar por https://" };
      c.published_url = u;
    }
    if (b.assigneeId !== undefined) {
      c.assignee_id = b.assigneeId ? String(b.assigneeId) : null;
      if (c.assignee_id && !(await db.prepare("SELECT 1 FROM users WHERE id = ? AND disabled = 0").bind(c.assignee_id).first())) return { error: "Esa persona ya no está en el equipo." };
    }
    // assetId viene de pantallas abiertas antes de que una pieza llevara varios archivos.
    if ([b.assetId, b.addAssets, b.removeAsset, b.assetOrder].some((v) => v !== undefined)) {
      const tenia = archivos(antes);
      let l = b.assetId !== undefined ? (b.assetId ? [String(b.assetId)] : []) : tenia;
      if (Array.isArray(b.addAssets)) l = [...new Set([...l, ...b.addAssets.slice(0, 50).map(String)])];
      if (b.removeAsset) l = l.filter((id) => id !== String(b.removeAsset));
      if (Array.isArray(b.assetOrder)) { const o = b.assetOrder.map(String).filter((id) => l.includes(id)); l = [...new Set([...o, ...l])]; }
      const nuevos = l.filter((id) => !tenia.includes(id));
      if (nuevos.length && (await existen(nuevos)).length !== nuevos.length) return { error: "Esa foto o video ya no está en la biblioteca." };
      if (nuevos.length && l.length > MAX_ARCHIVOS) return { error: `Son máximo ${MAX_ARCHIVOS} archivos por pieza.` };
      if (l.join() !== tenia.join()) { c.asset_ids = JSON.stringify(l); c.asset_id = l[0] || null; }
    }
    return { c };
  };
  const avisar = (id, quien, titulo, fecha) => notifyUsers(env, user, [quien], { kind: "content_assigned", title: "Te asignaron una pieza: " + titulo, body: fecha ? "Para el " + fecha.slice(0, 10) + (fecha[10] ? " a las " + fecha.slice(11) : "") : "Sin fecha todavía", section: "platforms", refId: id });

  /** A quién se etiquetó ahora: solo los @nombres que no estaban antes, para no avisar dos veces. */
  const etiquetados = async (ids, texto, previo = "") => {
    const ya = arrobas(previo), nuevos = new Set([...arrobas(texto)].filter((t) => !ya.has(t)));
    if (!nuevos.size || !Array.isArray(ids)) return [];
    const { results } = await db.prepare("SELECT id, name FROM users WHERE disabled = 0 AND id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(ids.slice(0, 20).map(String))).all();
    return results.filter((u) => nuevos.has(llano(u.name.trim().split(/\s+/)[0].replace(/[^\p{L}\p{N}_]/gu, "")))).map((u) => u.id);
  };
  const mencionar = (quienes, pieza, donde, texto) => notifyUsers(env, user, quienes, { kind: "mention", title: `${user.name} te mencionó en ${donde} de «${pieza.title}»`, body: texto, section: "platforms", refId: pieza.id });

  const movimientos = await verHistorial(request, env, url, cors, user, { json, contentAccess });
  if (movimientos) return movimientos;

  // La tarjeta de un enlace (foto, título y texto): la misma del chat, pero sin pedir el permiso de Chat.
  if (url.pathname === "/api/social/link" && request.method === "GET") return json({ ok: true, preview: await linkPreview(env, url.searchParams.get("url"), url.origin) }, 200, cors);

  if (url.pathname === "/api/social" && request.method === "GET") {
    const from = url.searchParams.get("from") || "", to = url.searchParams.get("to") || "";
    const dias = real(from) && real(to) ? (Date.parse(to) - Date.parse(from)) / 864e5 : -1;
    if (dias < 0 || dias > 100) return no("Rango de fechas no válido.");
    const campos = "SELECT c.*, u.name AS assignee_name FROM content_calendar c LEFT JOIN users u ON u.id = c.assignee_id ";
    const [conFecha, sinFecha] = await Promise.all([
      db.prepare(campos + "WHERE c.scheduled_date >= ? AND c.scheduled_date < ? ORDER BY c.scheduled_date, c.created_at LIMIT 1000").bind(from, to + "U").all(),
      db.prepare(campos + "WHERE c.scheduled_date IS NULL OR c.scheduled_date = '' ORDER BY c.created_at DESC LIMIT 200").all(),
    ]);
    const piezas = [...conFecha.results, ...sinFecha.results];
    const usados = [...new Set(piezas.flatMap(archivos))], porId = new Map(usados.length ? (await existen(usados)).map((a) => [a.id, a]) : []);
    const faltan = new Map((piezas.length ? (await db.prepare("SELECT piece_id, asset_id, COUNT(*) AS n FROM content_notes WHERE done = 0 AND piece_id IN (SELECT value FROM json_each(?)) GROUP BY piece_id, asset_id").bind(JSON.stringify(piezas.map((p) => p.id))).all()).results : []).map((f) => [f.piece_id + "/" + f.asset_id, f.n]));
    // Lo que está en una carpeta cerrada, o ya se borró de la biblioteca, no se muestra.
    const ver = ({ asset_ids, ...p }) => {
      const assets = archivos({ ...p, asset_ids }).map((id) => porId.get(id)).filter(Boolean).map(({ id, title, storage_type, external_url, file_name, mime_type, size_bytes, thumb_key }) => ({ id, title, storage_type, external_url, file_name, mime_type, size_bytes, has_thumb: Boolean(thumb_key), notes: faltan.get(p.id + "/" + id) || 0 }));
      return { ...p, assets, asset_id: assets[0]?.id || null, asset_title: assets[0]?.title || null, asset_mime: assets[0]?.mime_type || null };
    };
    const festivos = {};
    for (let t = Date.parse(from); t <= Date.parse(to); t += 864e5) { const d = new Date(t).toISOString().slice(0, 10), n = holidayName(d); if (n) festivos[d] = n; }
    return json({ ok: true, pieces: piezas.map(ver), holidays: festivos, canApprove: aprueba, canGoBack: isOwner(user) }, 200, cors);
  }

  if (url.pathname === "/api/social" && request.method === "POST") {
    const { c, error, status } = await leer({ title: "", platforms: ["instagram"], format: "post_4_5", date: null, status: "idea", assigneeId: user.id, ...(await cuerpo()) });
    if (error) return no(error, status);
    if (c.status === "aprobado" && !aprueba) return no("Solo Dirección aprueba las piezas.", 403);
    const id = makeId("cal"), ahora = new Date().toISOString();
    const pieza = { ...c, id };
    const alta = db.prepare("INSERT INTO content_calendar (id, title, platform, format, scheduled_date, status, assignee_id, copy_text, asset_id, asset_ids, published_url, review_notes, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, c.title, c.platform, c.format, c.scheduled_date, c.status, c.assignee_id, c.copy_text || "", c.asset_id || null, c.asset_ids || null, c.published_url || "", c.review_notes || "", user.id, ahora, ahora);
    const lote = [alta, h.fila(pieza, "creo", { cambios: (await h.comparar({}, c)).filter((x) => x.campo !== "titulo" && (x.despues || x.puso?.length)) })];
    if (c.status === "aprobado") lote.push(h.fila(pieza, "aprobo", { foto: await h.foto(pieza) }));
    if (c.review_notes) lote.push(h.fila(pieza, "pidio", { detalle: c.review_notes, para: await h.nombre(c.assignee_id || user.id) }));
    await db.batch(lote);
    if (c.assignee_id) await avisar(id, c.assignee_id, c.title, c.scheduled_date);
    await logAudit(env, user, { action: "content_planned", category: "operations", targetLabel: c.title, details: "Planeó una pieza en el calendario" });
    return json({ ok: true, id }, 201, cors);
  }

  // Subir un archivo o poner un enlace lo deja también en la biblioteca: pide el mismo permiso que subir allá.
  const nuevo = request.method === "POST" && url.pathname.match(/^\/api\/social\/([A-Za-z0-9_-]+)\/(carpeta|enlace)$/);
  if (nuevo) {
    if (!user.canManageLibrary) return no("Tu cuenta no sube archivos a la biblioteca. Elige uno que ya esté ahí.", 403);
    const pieza = await db.prepare("SELECT * FROM content_calendar WHERE id = ?").bind(nuevo[1]).first();
    if (!pieza) return no("Esa pieza ya no existe.", 404);
    const enlace = nuevo[2] === "enlace" ? String((await cuerpo()).url || "").trim() : "";
    if (nuevo[2] === "enlace" && (enlace.length > 2000 || !isSafeHttpUrl(enlace))) return no("El enlace debe empezar por https://");
    const f = await carpeta(pieza);
    if (f.error) return no(f.error, 403);
    if (!enlace) return json({ ok: true, folderId: f.id, folder: f.nombre }, 200, cors);
    const id = makeId("cnt");
    await db.prepare("INSERT INTO content_assets (id, title, description, space, format, mood, tags, featured, storage_type, r2_key, external_url, file_name, mime_type, size_bytes, uploaded_by, uploaded_by_name, created_at, folder_id) VALUES (?, ?, '', 'general', ?, 'general', 'gestión social', 0, 'link', NULL, ?, '', 'text/uri-list', 0, ?, ?, ?, ?)")
      .bind(id, pieza.title, pieza.format, enlace, user.id, user.name, new Date().toISOString(), f.id).run();
    await logAudit(env, user, { action: "content_uploaded", category: "library", targetLabel: pieza.title, details: "Enlace · " + f.nombre });
    return json({ ok: true, assetId: id, folder: f.nombre }, 201, cors);
  }

  // Notitas y dibujos sobre las fotos y videos: los pone Dirección, como las notas de revisión; cualquiera marca lo corregido.
  const notas = url.pathname.match(/^\/api\/social\/([A-Za-z0-9_-]+)\/notas(?:\/([A-Za-z0-9_-]+))?$/);
  if (notas) {
    const pieza = await db.prepare("SELECT * FROM content_calendar WHERE id = ?").bind(notas[1]).first();
    if (!pieza) return no("Esa pieza ya no existe.", 404);
    const visibles = new Set((await existen(archivos(pieza))).map((a) => a.id)), ahora = new Date().toISOString();
    if (!notas[2] && request.method === "GET") {
      const { results } = await db.prepare("SELECT * FROM content_notes WHERE piece_id = ? ORDER BY created_at").bind(pieza.id).all();
      return json({ ok: true, notes: results.filter((n) => visibles.has(n.asset_id)).map(({ strokes_json, piece_id, author_id, ...n }) => ({ ...n, strokes: JSON.parse(strokes_json || "[]") })) }, 200, cors);
    }
    if (!notas[2] && request.method === "POST") {
      if (!user.canManageOperations) return no("Solo Dirección escribe las notas de revisión.", 403);
      const b = await cuerpo(), c = notita({ t: null, dur: null, text: "", color: "amarillo", strokes: [], x: null, y: null, ...b });
      if (!c) return no("La notita no es válida.");
      if (!visibles.has(String(b.assetId))) return no("Esa foto o video ya no está en la pieza.");
      if (!c.text && c.strokes_json === "[]") return no("Escribe o dibuja qué hay que corregir.");
      const antes = await db.prepare("SELECT COUNT(*) AS n, MAX(created_at) AS ultima FROM content_notes WHERE piece_id = ?").bind(pieza.id).first();
      if (antes.n >= MAX_NOTAS) return no(`Son máximo ${MAX_NOTAS} notitas por pieza.`);
      const id = makeId("cno");
      const quien = pieza.assignee_id || pieza.created_by;
      const poner = db.prepare("INSERT INTO content_notes (id, piece_id, asset_id, x, y, t, dur, text, color, strokes_json, done, done_by, author_id, author_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '', ?, ?, ?)").bind(id, pieza.id, String(b.assetId), c.x, c.y, c.t, c.dur, c.text, c.color, c.strokes_json, user.id, user.name, ahora);
      await db.batch([poner, h.fila(pieza, "pidio", { detalle: c.text, para: await h.nombre(quien), archivo: String(b.assetId) })]);
      const nombrados = await etiquetados(b.mentions, c.text);
      await mencionar(nombrados, pieza, "una notita", c.text);
      // Un solo aviso por tanda, no uno por notita.
      if (!nombrados.includes(quien) && (!antes.ultima || Date.parse(ahora) - Date.parse(antes.ultima) > 30 * 6e4)) await notifyUsers(env, user, [quien], { kind: "content_assigned", title: "Hay notitas para corregir: " + pieza.title, body: c.text || "Un dibujo sobre la foto o el video", section: "platforms", refId: pieza.id });
      return json({ ok: true, id }, 201, cors);
    }
    if (!notas[2] || !["PATCH", "DELETE"].includes(request.method)) return null;
    const n = await db.prepare("SELECT * FROM content_notes WHERE id = ? AND piece_id = ?").bind(notas[2], pieza.id).first();
    if (!n || !visibles.has(n.asset_id)) return no("Esa notita ya no existe.", 404);
    if (request.method === "DELETE") {
      if (!user.canManageOperations) return no("Solo Dirección quita las notas de revisión.", 403);
      await db.batch([db.prepare("DELETE FROM content_notes WHERE id = ?").bind(n.id), h.fila(pieza, "quito_solicitud", { detalle: n.text, archivo: n.asset_id })]);
      return json({ ok: true }, 200, cors);
    }
    const b = await cuerpo(), c = notita(b);
    if (!c) return no("La notita no es válida.");
    if (Object.keys(c).length && !user.canManageOperations) return no("Solo Dirección cambia las notas de revisión.", 403);
    if (c.text === "" && n.strokes_json === "[]") return no("Escribe qué hay que corregir, o quita la notita.");
    if (b.done !== undefined) { c.done = b.done ? 1 : 0; c.done_by = b.done ? user.name : ""; }
    const claves = Object.keys(c);
    if (claves.length) {
      const lote = [db.prepare(`UPDATE content_notes SET ${claves.map((k) => k + " = ?").join(", ")} WHERE id = ?`).bind(...claves.map((k) => c[k]), n.id)];
      // Mover la notita o cambiarle el color no cambia lo que se pide: no se anota.
      const texto = c.text !== undefined && c.text !== n.text, dibujo = c.strokes_json !== undefined && c.strokes_json !== n.strokes_json;
      if (texto || dibujo) lote.push(h.fila(pieza, "cambio_solicitud", { archivo: n.asset_id, cambios: [...(texto ? [{ campo: "solicitud", antes: n.text, despues: c.text }] : []), ...(dibujo ? [{ campo: "dibujo" }] : [])] }));
      if (c.done !== undefined && c.done !== n.done) lote.push(h.fila(pieza, c.done ? "corrigio" : "reabrio", { detalle: c.text ?? n.text, para: n.author_name, archivo: n.asset_id }));
      await db.batch(lote);
    }
    if (c.text) await mencionar(await etiquetados(b.mentions, c.text, n.text), pieza, "una notita", c.text);
    return json({ ok: true }, 200, cors);
  }

  const m = url.pathname.match(/^\/api\/social\/([A-Za-z0-9_-]+)$/);
  if (!m || !["GET", "PATCH", "DELETE"].includes(request.method)) return null;
  const antes = await db.prepare("SELECT * FROM content_calendar WHERE id = ?").bind(m[1]).first();
  if (!antes) return no("Esa pieza ya no existe.", 404);

  // Para abrirla desde un aviso: en qué mes del calendario está.
  if (request.method === "GET") return json({ ok: true, date: antes.scheduled_date || null }, 200, cors);

  if (request.method === "DELETE") {
    if (antes.created_by !== user.id && !user.canManageOperations) return no("Solo la elimina quien la creó o Dirección.", 403);
    await db.batch([db.prepare("DELETE FROM content_notes WHERE piece_id = ?").bind(antes.id), db.prepare("DELETE FROM content_calendar WHERE id = ?").bind(antes.id), h.fila(antes, "elimino", { foto: await h.foto(antes) })]);
    await logAudit(env, user, { action: "content_deleted", category: "operations", targetLabel: antes.title, details: "Eliminó una pieza del calendario" });
    return json({ ok: true }, 200, cors);
  }

  const b = await cuerpo(), { c, error, status } = await leer(b, antes);
  if (error) return no(error, status);
  for (const k of Object.keys(c)) if ((c[k] || "") === (antes[k] || "")) delete c[k];
  if (c.status === "aprobado" && !aprueba) return no("Solo Dirección aprueba las piezas.", 403);
  if (c.status && ESTADOS.indexOf(c.status) < ESTADOS.indexOf(antes.status) && !isOwner(user)) return no("Solo la cuenta principal puede devolver una pieza a un estado anterior.", 403);
  // Lo aprobado es lo que Dirección vio: si otra persona cambia el contenido, vuelve a revisión.
  const volvio = antes.status === "aprobado" && !aprueba && !c.status && ["title", "copy_text", "asset_ids", "platform", "format"].some((k) => k in c);
  if (volvio) c.status = "revision";
  const claves = Object.keys(c);
  if (claves.length) {
    const queda = { ...antes, ...c }, cambios = await h.comparar(antes, c), contenido = cambios.filter((x) => x.campo !== "estado"), estado = cambios.filter((x) => x.campo === "estado");
    const lote = [db.prepare(`UPDATE content_calendar SET ${claves.map((k) => k + " = ?").join(", ")}, updated_at = ? WHERE id = ?`).bind(...claves.map((k) => c[k]), new Date().toISOString(), antes.id)];
    // Si el cambio devolvió la pieza a revisión, va en un solo renglón: qué cambió y qué causó.
    if (volvio) lote.push(h.fila(queda, "devuelta", { cambios }));
    else {
      if (contenido.length) lote.push(h.fila(queda, "edito", { cambios: contenido }));
      if (estado.length) lote.push(h.fila(queda, c.status === "aprobado" ? "aprobo" : "estado", { cambios: estado, foto: c.status === "aprobado" ? await h.foto(queda) : null }));
    }
    if ("review_notes" in c) {
      const previo = antes.review_notes || "";
      if (!c.review_notes) lote.push(h.fila(queda, "quito_solicitud", { detalle: previo }));
      else if (previo) lote.push(h.fila(queda, "cambio_solicitud", { cambios: [{ campo: "solicitud", antes: previo, despues: c.review_notes }], para: await h.nombre(queda.assignee_id || queda.created_by) }));
      else lote.push(h.fila(queda, "pidio", { detalle: c.review_notes, para: await h.nombre(queda.assignee_id || queda.created_by) }));
    }
    await db.batch(lote);
    if (c.assignee_id) await avisar(antes.id, c.assignee_id, c.title || antes.title, "scheduled_date" in c ? c.scheduled_date : antes.scheduled_date);
    if (c.review_notes) await mencionar(await etiquetados(b.mentions, c.review_notes, antes.review_notes), { id: antes.id, title: c.title || antes.title }, "las notas", c.review_notes);
    if (c.status === "aprobado") await logAudit(env, user, { action: "content_approved", category: "operations", targetLabel: antes.title, details: "Aprobó una pieza del calendario" });
  }
  return json({ ok: true, backToReview: volvio }, 200, cors);
}
