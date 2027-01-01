// Páginas: notas, guías y tablas del equipo, unas dentro de otras.
//
// Los permisos salen siempre de la página principal (root_id), así una subpágina nunca se ve más que la que la contiene:
//   privada: solo quien la creó, sin excepción · equipo: la ve todo el equipo y la edita quien diga team_edit.

const TYPES = new Set(["text", "h1", "h2", "h3", "bullet", "number", "todo", "quote", "callout", "code", "divider", "image", "page", "table", "tasks"]);
const COLS = new Set(["text", "number", "date", "check", "option"]);
const AREAS = new Set(["chalets", "restaurante", "recepcion", "redes", "mantenimiento", "general"]);
const MAX_BYTES = 900_000;
const MAX_IMAGE = 8 * 1024 * 1024;
const MAX_DEPTH = 8;
const TRASH_DAYS = 30;
const VERSION_GAP_MS = 10 * 60_000;
const KEEP_VERSIONS = 30;

const str = (v, n) => (typeof v === "string" || typeof v === "number" ? String(v).slice(0, n) : "");
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const parse = (s) => { try { return JSON.parse(s) || []; } catch { return []; } };

function cleanTable(t) {
  const cols = list(t?.cols, 20).filter((c) => c && ID.test(c.id)).map((c) => ({
    id: c.id, name: str(c.name, 80), type: COLS.has(c.type) ? c.type : "text",
    ...(c.type === "option" ? { options: list(c.options, 30).filter((o) => o && ID.test(o.id)).map((o) => ({ id: o.id, label: str(o.label, 60) })) } : {})
  }));
  const rows = list(t?.rows, 500).filter((r) => r && ID.test(r.id)).map((r) => {
    const cells = {};
    for (const c of cols) {
      const v = r.cells?.[c.id];
      if (v === undefined || v === null || v === "" || v === false) continue;
      cells[c.id] = c.type === "check" ? true : str(v, 2000);
    }
    return { id: r.id, cells };
  });
  return { cols, rows, view: t?.view === "board" ? "board" : "table" };
}

/** Solo pasa lo que el editor conoce: ningún campo ni tipo de más llega a la base. */
export function cleanBlocks(input) {
  const seen = new Set();
  return list(input, 1500).filter((b) => b && TYPES.has(b.type) && ID.test(b.id) && !seen.has(b.id) && seen.add(b.id)).map((b) => {
    const out = { id: b.id, type: b.type };
    if (!["divider", "page", "table", "tasks"].includes(b.type)) out.text = str(b.text, 20000);
    if (["bullet", "number", "todo"].includes(b.type)) out.indent = Math.min(4, Math.max(0, Math.round(Number(b.indent) || 0)));
    if (b.type === "todo") out.done = Boolean(b.done);
    if (b.type === "callout") out.icon = str(b.icon, 16);
    if (b.type === "image") out.file = ID.test(b.file || "") ? b.file : "";
    if (b.type === "page") out.page = ID.test(b.page || "") ? b.page : "";
    if (b.type === "tasks") out.area = AREAS.has(b.area) ? b.area : "";
    if (b.type === "table") out.table = cleanTable(b.table);
    return out;
  });
}

const searchText = (blocks) => blocks.map((b) => b.type === "table"
  ? [...b.table.cols.map((c) => c.name), ...b.table.rows.flatMap((r) => b.table.cols.map((c) => c.type === "option" ? c.options.find((o) => o.id === r.cells[c.id])?.label || "" : c.type === "check" ? "" : r.cells[c.id] || ""))].join(" ")
  : b.text || "").join(" ").replace(/\s+/g, " ").trim().slice(0, 50000);
const fold = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** El tipo se mira en los bytes, no en lo que diga el navegador: un SVG o un HTML no pasa. */
function imageMime(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const tag = (a, z) => String.fromCharCode(...b.slice(a, z));
  if (tag(0, 4) === "GIF8") return "image/gif";
  if (tag(0, 4) === "RIFF" && tag(8, 12) === "WEBP") return "image/webp";
  return null;
}

const SELECT = "SELECT p.*, r.scope AS r_scope, r.team_edit AS r_team_edit, r.created_by AS r_owner FROM pages p JOIN pages r ON r.id = p.root_id";
const canSee = (u, p) => p.r_scope === "equipo" || p.r_owner === u.id;
// La cuenta de invitado solo mira la muestra (invitado.js).
const canOwn = (u, p) => u.id !== "usr_invitado" && (p.r_owner === u.id || (p.r_scope === "equipo" && Boolean(u.canManageOperations)));
const canEdit = (u, p) => canOwn(u, p) || (u.id !== "usr_invitado" && p.r_scope === "equipo" && Boolean(p.r_team_edit));
const canTrash = (u, p) => canOwn(u, p) || (canEdit(u, p) && p.created_by === u.id);

async function load(env, user, id) {
  const p = await env.DB.prepare(SELECT + " WHERE p.id = ?").bind(id).first();
  return p && canSee(user, p) ? p : null;
}
const meta = (u, p) => ({
  id: p.id, parentId: p.parent_id, title: p.title, icon: p.icon, scope: p.r_scope, sort: p.sort, updatedAt: p.updated_at, updatedBy: p.updated_by_name,
  canEdit: canEdit(u, p), canOwn: canOwn(u, p), canTrash: canTrash(u, p)
});
const full = (u, p) => ({ ...meta(u, p), blocks: parse(p.blocks_json), version: p.version, teamEdit: Boolean(p.r_team_edit), createdBy: p.created_by_name, createdAt: p.created_at });

/** La página y todo lo que cuelga de ella. */
async function branch(env, page) {
  const all = (await env.DB.prepare("SELECT id, parent_id FROM pages WHERE root_id = ?").bind(page.root_id).all()).results || [];
  const ids = [page.id];
  for (let i = 0; i < ids.length; i++) for (const p of all) if (p.parent_id === ids[i] && !ids.includes(p.id)) ids.push(p.id);
  return { ids, all };
}
const chunks = (a, n = 80) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
async function eachChunk(env, ids, sql, ...first) {
  for (const c of chunks(ids)) await env.DB.prepare(sql.replace("(?)", "(" + c.map(() => "?").join(",") + ")")).bind(...first, ...c).run();
}

/** Borra de verdad: páginas, historial e imágenes. */
async function destroy(env, ids) {
  for (const c of chunks(ids)) {
    const files = (await env.DB.prepare("SELECT r2_key FROM page_files WHERE page_id IN (" + c.map(() => "?").join(",") + ")").bind(...c).all()).results || [];
    if (files.length) await env.FILES.delete(files.map((f) => f.r2_key));
  }
  for (const t of ["page_files WHERE page_id", "page_versions WHERE page_id", "pages WHERE id"]) await eachChunk(env, ids, "DELETE FROM " + t + " IN (?)");
}

/** Cada noche: lo que lleva más de 30 días en la papelera se borra. */
export async function pagesDaily(env) {
  const limit = new Date(Date.now() - TRASH_DAYS * 864e5).toISOString();
  const old = (await env.DB.prepare("SELECT id FROM pages WHERE deleted_at IS NOT NULL AND deleted_at < ? LIMIT 500").bind(limit).all()).results || [];
  if (old.length) await destroy(env, old.map((p) => p.id));
}

export async function handlePages(request, env, url, cors, user, D) {
  const ok = (data, status = 200) => D.json({ ok: true, ...data }, status, cors);
  const fail = (error, status = 400, extra = {}) => D.json({ ok: false, error, ...extra }, status, cors);
  const m = url.pathname.match(/^\/api\/pages(?:\/([A-Za-z0-9_-]+))?(?:\/(versions|files|copy|restore|move))?(?:\/([A-Za-z0-9_-]+))?\/?$/);
  if (!m) return null;
  const [, id, sub, item] = m;
  const method = request.method;
  const now = new Date().toISOString();
  try {
    if (!id && method === "GET") {
      const q = fold(url.searchParams.get("q")).trim().slice(0, 80);
      const trash = url.searchParams.get("trash") === "1";
      const rows = (await env.DB.prepare("SELECT p.id, p.root_id, p.parent_id, p.title, p.icon, p.sort, p.created_by, p.updated_at, p.updated_by_name, p.deleted_at, p.deleted_with" + (q ? ", p.search_text" : "") + ", r.scope AS r_scope, r.team_edit AS r_team_edit, r.created_by AS r_owner FROM pages p JOIN pages r ON r.id = p.root_id WHERE p.deleted_at IS " + (trash ? "NOT NULL AND p.deleted_with = p.id" : "NULL") + " AND (r.scope = 'equipo' OR r.created_by = ?) ORDER BY p.sort, p.created_at LIMIT 3000").bind(user.id).all()).results || [];
      if (!q) return ok({ pages: rows.filter((p) => !trash || canTrash(user, p)).map((p) => ({ ...meta(user, p), ...(trash ? { deletedAt: p.deleted_at } : {}) })) });
      const found = [];
      for (const p of rows) {
        const text = p.search_text || "", at = fold(text).indexOf(q), inTitle = fold(p.title).includes(q);
        if (at < 0 && !inTitle) continue;
        found.push({ ...meta(user, p), snippet: at < 0 ? "" : text.slice(Math.max(0, at - 40), at + 90), inTitle });
      }
      return ok({ pages: found.sort((a, b) => Number(b.inTitle) - Number(a.inTitle)).slice(0, 40) });
    }

    if (!id && method === "POST") {
      const body = await request.json().catch(() => null) || {};
      const blocks = cleanBlocks(body.blocks);
      const json = JSON.stringify(blocks);
      if (json.length > MAX_BYTES) return fail("La página es demasiado grande. Divídela en subpáginas.", 413);
      const newId = D.makeId("pag");
      let root = newId, parent = null;
      if (body.parentId) {
        parent = await load(env, user, String(body.parentId));
        if (!parent || parent.deleted_at) return fail("No encontré la página donde la quieres crear.", 404);
        if (!canEdit(user, parent)) return fail("No puedes agregar páginas aquí.", 403);
        let depth = 1;
        for (let up = parent; up?.parent_id; depth++) up = await env.DB.prepare("SELECT parent_id FROM pages WHERE id = ?").bind(up.parent_id).first();
        if (depth >= MAX_DEPTH) return fail("Ya hay muchas páginas una dentro de otra. Créala más arriba.");
        root = parent.root_id;
      }
      const title = str(body.title, 200), last = await env.DB.prepare("SELECT MAX(sort) AS s FROM pages WHERE parent_id IS ?").bind(parent?.id || null).first();
      await env.DB.prepare("INSERT INTO pages (id, root_id, parent_id, title, icon, blocks_json, search_text, scope, team_edit, sort, created_by, created_by_name, updated_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)")
        .bind(newId, root, parent?.id || null, title, str(body.icon, 16), json, searchText(blocks), body.scope === "equipo" ? "equipo" : "privada", (last?.s || 0) + 1, user.id, user.name, user.name, now, now).run();
      return ok({ page: full(user, await load(env, user, newId)) }, 201);
    }
    if (!id) return fail("Solicitud no válida.");

    const page = await load(env, user, id);
    if (!page) return fail("Esa página no existe o es privada.", 404);
    if (page.deleted_at && !(sub === "restore" || (!sub && method === "DELETE"))) return fail("Esa página está en la papelera.", 410);

    if (!sub && method === "GET") return ok({ page: full(user, page) });

    if (!sub && method === "PUT") {
      if (!canEdit(user, page)) return fail("Solo puedes leer esta página.", 403);
      const body = await request.json().catch(() => null);
      if (!body || !Array.isArray(body.blocks)) return fail("Solicitud no válida.");
      const conflict = async () => fail("Otra persona cambió esta página mientras la editabas.", 409, { page: full(user, await load(env, user, id)) });
      if (Number(body.version) !== page.version) return await conflict();
      const blocks = cleanBlocks(body.blocks), json = JSON.stringify(blocks), title = str(body.title, 200), icon = str(body.icon, 16);
      if (json.length > MAX_BYTES) return fail("La página es demasiado grande. Divídela en subpáginas.", 413);
      if (json === page.blocks_json && title === page.title && icon === page.icon) return ok({ version: page.version, updatedAt: page.updated_at, updatedBy: page.updated_by_name });
      const done = await env.DB.prepare("UPDATE pages SET title = ?, icon = ?, blocks_json = ?, search_text = ?, version = version + 1, updated_by_name = ?, updated_at = ? WHERE id = ? AND version = ?").bind(title, icon, json, searchText(blocks), user.name, now, id, page.version).run();
      if (!done.meta.changes) return await conflict();
      // Queda una copia de lo anterior cada 10 minutos, o antes si quien escribe es otra persona.
      const last = await env.DB.prepare("SELECT saved_at FROM page_versions WHERE page_id = ? ORDER BY saved_at DESC LIMIT 1").bind(id).first();
      if (page.blocks_json !== "[]" && (!last || Date.parse(now) - Date.parse(last.saved_at) > VERSION_GAP_MS || page.updated_by_name !== user.name)) {
        await env.DB.batch([
          env.DB.prepare("INSERT INTO page_versions (id, page_id, title, icon, blocks_json, saved_by_name, saved_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(D.makeId("pgv"), id, page.title, page.icon, page.blocks_json, page.updated_by_name, now),
          env.DB.prepare("DELETE FROM page_versions WHERE page_id = ?1 AND id NOT IN (SELECT id FROM page_versions WHERE page_id = ?1 ORDER BY saved_at DESC LIMIT " + KEEP_VERSIONS + ")").bind(id)
        ]);
      }
      return ok({ version: page.version + 1, updatedAt: now, updatedBy: user.name });
    }

    // Quién la ve y quién la edita: solo en la principal.
    if (!sub && method === "PATCH") {
      if (!canOwn(user, page)) return fail("Solo quien creó la página puede cambiar esto.", 403);
      if (page.parent_id) return fail("Los permisos se cambian en la página principal.");
      const body = await request.json().catch(() => null) || {};
      const scope = ["equipo", "privada"].includes(body.scope) ? body.scope : page.scope;
      if (scope === "privada" && page.r_owner !== user.id) return fail("Solo quien la creó puede volverla privada.", 403);
      await env.DB.prepare("UPDATE pages SET scope = ?, team_edit = ? WHERE id = ?").bind(scope, typeof body.teamEdit === "boolean" ? Number(body.teamEdit) : page.team_edit, id).run();
      if (scope !== page.scope) await D.logAudit(env, user, { action: "page_shared", category: "library", targetLabel: scope === "equipo" ? page.title || "Página sin título" : "Página privada", details: scope === "equipo" ? "Compartida con el equipo" : "Ahora es privada" });
      return ok({ page: full(user, await load(env, user, id)) });
    }

    if (!sub && method === "DELETE") {
      if (!canTrash(user, page)) return fail("Solo quien la creó puede borrarla.", 403);
      const { ids } = await branch(env, page);
      if (page.deleted_at) {
        await destroy(env, ids);
      } else {
        for (const c of chunks(ids)) await env.DB.prepare("UPDATE pages SET deleted_at = ?, deleted_with = ? WHERE deleted_at IS NULL AND id IN (" + c.map(() => "?").join(",") + ")").bind(now, id, ...c).run();
      }
      if (page.r_scope === "equipo") await D.logAudit(env, user, { action: page.deleted_at ? "page_destroyed" : "page_deleted", category: "library", targetLabel: page.title || "Página sin título", details: page.deleted_at ? "Borrada del todo" : "A la papelera" });
      return ok({});
    }

    if (sub === "restore" && method === "POST") {
      if (!canTrash(user, page)) return fail("Solo quien la creó puede recuperarla.", 403);
      const up = page.parent_id ? await env.DB.prepare("SELECT deleted_at FROM pages WHERE id = ?").bind(page.parent_id).first() : null;
      if (page.parent_id && (!up || up.deleted_at)) return fail("Primero recupera la página que la contiene.");
      await env.DB.prepare("UPDATE pages SET deleted_at = NULL, deleted_with = NULL WHERE root_id = ? AND deleted_with = ?").bind(page.root_id, id).run();
      return ok({});
    }

    // Ordenar o pasar a otra página del mismo grupo.
    if (sub === "move" && method === "POST") {
      const body = await request.json().catch(() => null) || {};
      const dir = body.dir === "up" ? -1 : 1;
      if (page.parent_id ? !canEdit(user, page) : !canOwn(user, page)) return fail("No puedes mover esta página.", 403);
      const sib = (await env.DB.prepare(SELECT + " WHERE p.parent_id IS ? AND p.deleted_at IS NULL ORDER BY p.sort, p.created_at").bind(page.parent_id).all()).results.filter((p) => canSee(user, p) && p.r_scope === page.r_scope);
      const i = sib.findIndex((p) => p.id === id), other = sib[i + dir];
      if (!other) return ok({});
      const a = page.sort, b = other.sort === a ? a + dir : other.sort;
      await env.DB.batch([env.DB.prepare("UPDATE pages SET sort = ? WHERE id = ?").bind(b, id), env.DB.prepare("UPDATE pages SET sort = ? WHERE id = ?").bind(a, other.id)]);
      return ok({});
    }

    if (sub === "copy" && method === "POST") {
      if (page.parent_id) {
        const up = await load(env, user, page.parent_id);
        if (!up || !canEdit(user, up)) return fail("No puedes agregar páginas aquí.", 403);
      }
      const newId = D.makeId("pag"), files = (await env.DB.prepare("SELECT * FROM page_files WHERE page_id = ?").bind(id).all()).results || [], map = {};
      for (const f of files) {
        if (!page.blocks_json.includes(f.id)) continue;
        const obj = await env.FILES.get(f.r2_key);
        if (!obj) continue;
        const fid = D.makeId("pgf"), key = "pages/" + newId + "/" + fid;
        await env.FILES.put(key, obj.body, { httpMetadata: { contentType: f.mime } });
        map[f.id] = { fid, key, f };
      }
      // Las subpáginas no se copian: el acceso a ellas sale de la copia para no tener dos caminos a la misma.
      const blocks = parse(page.blocks_json).filter((b) => b.type !== "page").map((b) => b.type === "image" ? { ...b, file: map[b.file]?.fid || "" } : b);
      const title = (page.title || "Sin título").slice(0, 190) + " (copia)";
      await env.DB.batch([
        env.DB.prepare("INSERT INTO pages (id, root_id, parent_id, title, icon, blocks_json, search_text, scope, team_edit, sort, created_by, created_by_name, updated_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)")
          .bind(newId, page.parent_id ? page.root_id : newId, page.parent_id, title, page.icon, JSON.stringify(blocks), page.search_text, "privada", page.sort + 1, user.id, user.name, user.name, now, now),
        ...Object.values(map).map(({ fid, key, f }) => env.DB.prepare("INSERT INTO page_files (id, page_id, r2_key, mime, size, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(fid, newId, key, f.mime, f.size, user.id, now))
      ]);
      return ok({ page: full(user, await load(env, user, newId)) }, 201);
    }

    if (sub === "versions" && method === "GET") {
      if (item) {
        const v = await env.DB.prepare("SELECT * FROM page_versions WHERE id = ? AND page_id = ?").bind(item, id).first();
        return v ? ok({ version: { id: v.id, title: v.title, icon: v.icon, blocks: parse(v.blocks_json), savedAt: v.saved_at, savedBy: v.saved_by_name } }) : fail("No encontré esa versión.", 404);
      }
      const rows = (await env.DB.prepare("SELECT id, title, saved_by_name, saved_at FROM page_versions WHERE page_id = ? ORDER BY saved_at DESC LIMIT " + KEEP_VERSIONS).bind(id).all()).results || [];
      return ok({ versions: rows.map((v) => ({ id: v.id, title: v.title, savedAt: v.saved_at, savedBy: v.saved_by_name })) });
    }

    if (sub === "files" && method === "POST" && !item) {
      if (!canEdit(user, page)) return fail("Solo puedes leer esta página.", 403);
      if (Number(request.headers.get("Content-Length")) > MAX_IMAGE) return fail("La imagen debe pesar menos de 8 MB.", 413);
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (bytes.length > MAX_IMAGE) return fail("La imagen debe pesar menos de 8 MB.", 413);
      const mime = imageMime(bytes);
      if (!mime) return fail("Sube una imagen JPG, PNG, WebP o GIF.", 415);
      const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM page_files WHERE page_id = ?").bind(id).first();
      if (count.n >= 200) return fail("Esta página ya tiene demasiadas imágenes.");
      const fid = D.makeId("pgf"), key = "pages/" + id + "/" + fid;
      await env.FILES.put(key, bytes, { httpMetadata: { contentType: mime } });
      await env.DB.prepare("INSERT INTO page_files (id, page_id, r2_key, mime, size, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(fid, id, key, mime, bytes.length, user.id, now).run();
      return ok({ file: fid }, 201);
    }
    if (sub === "files" && method === "GET" && item) {
      const f = await env.DB.prepare("SELECT r2_key, mime FROM page_files WHERE id = ? AND page_id = ?").bind(item, id).first();
      const obj = f && await env.FILES.get(f.r2_key);
      if (!obj) return fail("No encontré esa imagen.", 404);
      return new Response(obj.body, { status: 200, headers: { ...cors, "Content-Type": f.mime, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox", "Cache-Control": "private, max-age=86400" } });
    }
    return fail("Solicitud no válida.");
  } catch (err) {
    console.error(JSON.stringify({ event: "pages_error", method, sub: sub || "", message: String(err), stack: String(err?.stack || "").slice(0, 500) }));
    return fail("No se pudo completar. Intenta de nuevo.", 500);
  }
}
