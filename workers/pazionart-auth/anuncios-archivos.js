// Archivos de los anuncios y de sus comentarios: hasta 10 en cada uno.
//
// Cada archivo se sube solo apenas se elige y queda en espera (announcement_uploads) hasta que se publica el anuncio,
// que guarda la lista en announcements.files_json. Las columnas media_* siguen con el primero, para los anuncios viejos
// y las pantallas abiertas de antes. Los de un comentario quedan en announcement_comments.files_json. Lo que nunca se publicó se borra a los dos días.

const MAX_FILES = 10;
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_THUMB = 2 * 1024 * 1024;
const TYPES = /^(image|video|audio)\/[\w.+-]+$|^application\/pdf$/;

const parse = (v) => { try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return null; } };
const safeName = (n) => String(n || "").normalize("NFC").replace(/[^\p{L}\p{N}._ -]+/gu, "_").slice(-100).trim() || "archivo";

/** Los archivos de un anuncio, también los de antes (uno solo, en media_*). */
export function annFiles(row) {
  const l = parse(row?.files_json);
  if (Array.isArray(l)) return l;
  return row?.media_r2_key ? [{ id: "0", key: row.media_r2_key, name: row.media_name || "adjunto", mime: row.media_mime || "application/octet-stream", size: Number(row.media_size || 0) }] : [];
}
/** Lo que ve la pantalla: nunca las rutas internas. */
export const publicFiles = (row) => annFiles(row).map(({ id, name, mime, size, thumb }) => ({ id, name, mime, size, thumb: Boolean(thumb) }));
const keysOf = (files) => files.flatMap((f) => [f.key, f.thumb]).filter(Boolean);

async function store(env, user, makeId, file, thumb) {
  const id = makeId("afi"), name = safeName(file.name), key = `announcements/${id}/${name}`;
  await env.FILES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type }, customMetadata: { uploadedBy: user.email } });
  const out = { id, key, name, mime: file.type, size: file.size };
  if (thumb) {
    out.thumb = `announcements/${id}/miniatura.jpg`;
    await env.FILES.put(out.thumb, await thumb.arrayBuffer(), { httpMetadata: { contentType: "image/jpeg" } });
  }
  return out;
}
const problem = (f) => (f.size > MAX_BYTES ? "Cada archivo debe pesar menos de 25 MB." : !TYPES.test(f.type || "") || /svg/.test(f.type) ? "Solo se pueden adjuntar fotos, videos, audios o PDF." : "");

/** POST /api/announcements/files: un archivo y, si es foto o video, su miniatura. */
export async function uploadAnnFile(request, env, cors, user, { json, makeId }) {
  const form = await request.formData().catch(() => null), file = form?.get("file"), thumb = form?.get("thumb");
  if (!file || typeof file === "string" || !file.size) return json({ ok: false, error: "No llegó ningún archivo." }, 400, cors);
  const bad = problem(file);
  if (bad) return json({ ok: false, error: bad }, 400, cors);
  const f = await store(env, user, makeId, file, thumb && typeof thumb !== "string" && thumb.size && thumb.size <= MAX_THUMB ? thumb : null);
  await env.DB.prepare("INSERT INTO announcement_uploads (id, user_id, file_json, created_at) VALUES (?, ?, ?, ?)").bind(f.id, user.id, JSON.stringify(f), new Date().toISOString()).run();
  return json({ ok: true, file: { id: f.id, name: f.name, mime: f.mime, size: f.size, thumb: Boolean(f.thumb) } }, 201, cors);
}

/**
 * Con qué archivos queda el anuncio. `files` es la lista ordenada de ids (los que ya tenía y los recién subidos);
 * `media` y `removeMedia` vienen de pantallas abiertas antes de este cambio.
 * `done()` se llama cuando el anuncio ya quedó guardado: ahí se borra lo que sobró.
 */
export async function chooseAnnFiles(env, user, row, { files, media, removeMedia }, makeId) {
  const before = annFiles(row), ids = parse(files);
  let next = before, used = [];
  if (Array.isArray(ids)) {
    const wanted = [...new Set(ids.map(String))];
    if (wanted.length > MAX_FILES) return { error: `Son máximo ${MAX_FILES} archivos.` };
    const fresh = wanted.filter((id) => !before.some((f) => f.id === id));
    const found = fresh.length ? (await env.DB.prepare(`SELECT id, file_json FROM announcement_uploads WHERE user_id = ? AND id IN (${fresh.map(() => "?").join(",")})`).bind(user.id, ...fresh).all()).results : [];
    if (found.length !== fresh.length) return { error: "Un archivo ya no está disponible. Quítalo y vuelve a adjuntarlo." };
    const byId = new Map([...before.map((f) => [f.id, f]), ...found.map((u) => [u.id, parse(u.file_json)])]);
    next = wanted.map((id) => byId.get(id));
    used = fresh;
  } else if (media && typeof media !== "string" && media.size > 0) {
    const bad = problem(media);
    if (bad) return { error: bad };
    next = [await store(env, user, makeId, media)];
  } else if (removeMedia) next = [];
  return {
    files: next,
    done: async () => {
      if (used.length) await env.DB.prepare(`DELETE FROM announcement_uploads WHERE id IN (${used.map(() => "?").join(",")})`).bind(...used).run();
      const keep = new Set(keysOf(next)), gone = keysOf(before).filter((k) => !keep.has(k));
      if (gone.length) await env.FILES.delete(gone).catch(() => {});
    },
  };
}

/** GET /api/announcements/:id/media[/:archivo][?thumb=1][&download=1] */
export async function serveAnnFile(env, url, cors, annId, fileId, { json }) {
  const row = await env.DB.prepare("SELECT * FROM announcements WHERE id = ? LIMIT 1").bind(annId).first();
  const files = annFiles(row);
  let f = fileId ? files.find((x) => x.id === fileId) : files[0];
  if (!f && row && fileId) f = (await commentRows(env, "announcement_id = ?", annId)).flatMap(annFiles).find((x) => x.id === fileId);
  if (!f) return json({ ok: false, error: "Multimedia no encontrado." }, 404, cors);
  const thumb = url.searchParams.get("thumb") === "1" && f.thumb;
  const obj = await env.FILES.get(thumb || f.key);
  if (!obj) return json({ ok: false, error: "Archivo no disponible." }, 404, cors);
  return new Response(obj.body, {
    headers: {
      ...cors,
      "Content-Type": thumb ? "image/jpeg" : f.mime || "application/octet-stream",
      "Content-Disposition": `${url.searchParams.get("download") === "1" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300"
    }
  });
}

export const deleteAnnFiles = async (env, row) => { const k = keysOf(annFiles(row)); if (k.length) await env.FILES.delete(k).catch(() => {}); };

/** Los comentarios que traen archivos. `where` es siempre texto fijo del código. */
const commentRows = async (env, where, ...args) => (await env.DB.prepare(`SELECT files_json FROM announcement_comments WHERE files_json IS NOT NULL AND (${where})`).bind(...args).all()).results || [];
/** Rutas de los archivos de unos comentarios, para borrarlos después de borrar los comentarios. */
export const commentFileKeys = async (env, where, ...args) => keysOf((await commentRows(env, where, ...args)).flatMap(annFiles));

/** Cada noche: lo que se subió y nunca se publicó. */
export async function cleanAnnUploads(env) {
  const old = (await env.DB.prepare("SELECT id, file_json FROM announcement_uploads WHERE created_at < ? LIMIT 90").bind(new Date(Date.now() - 2 * 864e5).toISOString()).all()).results || [];
  if (!old.length) return;
  await env.FILES.delete(keysOf(old.map((u) => parse(u.file_json)).filter(Boolean)));
  await env.DB.prepare(`DELETE FROM announcement_uploads WHERE id IN (${old.map(() => "?").join(",")})`).bind(...old.map((u) => u.id)).run();
}
