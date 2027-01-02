// Documentos de la empresa: RUT, Cámara de Comercio, cédula de la dueña, certificaciones bancarias.
// El acceso es por persona (tabla vault_access) y no por rol: un administrador que no esté en la lista no entra.
// Sergio siempre entra, y es el único que maneja la lista, ve el historial y borra para siempre.
// Los archivos se guardan cifrados (AES-GCM) con el secreto VAULT_KEY: si se pierde o se cambia, no se pueden abrir.

const FOLDERS = { empresa: "Empresa", duena: "Dueña", bancos: "Bancos", otros: "Otros" };
const MAX_BYTES = 15 * 1024 * 1024;
const ACTIONS = {
  opened: "Abrió", downloaded: "Descargó", uploaded: "Subió un archivo", created: "Agregó", edited: "Editó",
  trashed: "Envió a la papelera", restored: "Recuperó de la papelera", purged: "Borró para siempre",
  granted: "Dio acceso", revoked: "Quitó el acceso", denied: "Intentó entrar sin permiso"
};
const AUDIT = { created: "vault_created", edited: "vault_updated", uploaded: "vault_file_uploaded", opened: "vault_file_opened", downloaded: "vault_file_downloaded", trashed: "vault_trashed", restored: "vault_restored", purged: "vault_purged", granted: "vault_access_granted", revoked: "vault_access_revoked", denied: "vault_denied" };

function fileType(b) {
  const at = (i, s) => [...s].every((c, n) => b[i + n] === c.charCodeAt(0));
  if (at(0, "%PDF")) return ["application/pdf", "pdf"];
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ["image/jpeg", "jpg"];
  if (b[0] === 0x89 && at(1, "PNG")) return ["image/png", "png"];
  if (at(0, "RIFF") && at(8, "WEBP")) return ["image/webp", "webp"];
  return null;
}

async function vaultKey(env, D) {
  if (!env.VAULT_KEY) throw new Error("VAULT_KEY no configurada");
  return crypto.subtle.importKey("raw", D.b64decode(env.VAULT_KEY), "AES-GCM", false, ["encrypt", "decrypt"]);
}
/** El id del archivo va atado al cifrado: un archivo cambiado por otro en el almacenamiento no abre. */
const params = (iv, fileId) => ({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(fileId) });

async function hasAccess(env, user) {
  if (env.GUEST_MODE) return false;
  if (user.canManagePermissions) return true;
  return Boolean(await env.DB.prepare("SELECT 1 AS ok FROM vault_access WHERE user_id = ?").bind(user.id).first());
}

export async function handleVault(request, env, url, cors, user, D) {
  const headers = { ...cors, "Cache-Control": "private, no-store" };
  const json = (data, status = 200) => D.json(data, status, headers);
  const fail = (error, status = 400) => json({ ok: false, error }, status);
  const p = url.pathname, method = request.method;
  const owner = !env.GUEST_MODE && Boolean(user.canManagePermissions);
  const allowed = await hasAccess(env, user);
  // Lo consulta el menú de todo el equipo para saber si muestra la sección.
  if (p === "/api/vault/me" && method === "GET") return json({ ok: true, access: allowed });

  const now = new Date().toISOString();
  const today = D.todayBogotaIso();
  // Primero se anota y después se hace: si no se puede anotar, el documento no sale.
  const logStmt = (action, doc, detail = "") => env.DB.prepare("INSERT INTO vault_log (id, user_id, user_name, action, doc_id, doc_title, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(D.makeId("vlg"), user.id, user.name || "", action, doc?.id || null, doc?.title || "", String(detail).slice(0, 300), now);
  const audit = (action, doc, detail = "") => D.logAudit(env, user, { action: AUDIT[action], category: "vault", targetLabel: doc?.title || "Documentos de la empresa", details: detail });

  if (!allowed) {
    if (!env.GUEST_MODE) {
      await logStmt("denied", null, method + " " + p).run();
      await audit("denied", null);
    }
    return fail("No tienes acceso a los documentos de la empresa.", 403);
  }

  const body = method !== "GET" && (request.headers.get("Content-Type") || "").includes("json") ? (await request.json().catch(() => null)) || {} : {};
  const load = (id) => env.DB.prepare("SELECT * FROM vault_docs WHERE id = ?").bind(id).first();
  const fields = (partial) => {
    const d = {};
    if (!partial || body.title !== undefined) {
      d.title = String(body.title || "").trim().slice(0, 140);
      if (!d.title) return { error: "Escribe el nombre del documento." };
    }
    if (!partial || body.folder !== undefined) d.folder = Object.hasOwn(FOLDERS, body.folder) ? body.folder : "otros";
    if (!partial || body.notes !== undefined) d.notes = String(body.notes || "").trim().slice(0, 1000);
    if (!partial || body.dueDate !== undefined) {
      if (body.dueDate && !D.isIsoDate(body.dueDate)) return { error: "Fecha no válida." };
      d.due_date = body.dueDate || null;
    }
    return { d };
  };

  if (p === "/api/vault" && method === "GET") {
    const trash = url.searchParams.get("trash") === "1";
    const docs = (await env.DB.prepare("SELECT * FROM vault_docs WHERE deleted_at IS " + (trash ? "NOT NULL" : "NULL") + " ORDER BY title COLLATE NOCASE").all()).results || [];
    const files = (await env.DB.prepare("SELECT id, doc_id, version, file_name, mime_type, size_bytes, uploaded_by_name, created_at FROM vault_files ORDER BY version DESC").all()).results || [];
    return json({
      ok: true, owner, folders: FOLDERS,
      docs: docs.map((r) => ({
        id: r.id, folder: r.folder, title: r.title, notes: r.notes, dueDate: r.due_date, daysLeft: r.due_date ? D.daysBetween(today, r.due_date) : null,
        deletedAt: r.deleted_at, deletedBy: r.deleted_by_name || "",
        files: files.filter((f) => f.doc_id === r.id).map((f) => ({ id: f.id, version: f.version, name: f.file_name, mime: f.mime_type, size: f.size_bytes, by: f.uploaded_by_name, at: f.created_at }))
      }))
    });
  }
  if (p === "/api/vault/docs" && method === "POST") {
    const { d, error } = fields(false);
    if (error) return fail(error);
    const doc = { id: D.makeId("vdc"), ...d };
    await env.DB.batch([
      env.DB.prepare("INSERT INTO vault_docs (id, folder, title, notes, due_date, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(doc.id, d.folder, d.title, d.notes, d.due_date, user.id, now, now),
      logStmt("created", doc, FOLDERS[d.folder])
    ]);
    await audit("created", doc, FOLDERS[d.folder]);
    return json({ ok: true, id: doc.id });
  }

  const one = p.match(/^\/api\/vault\/docs\/([A-Za-z0-9_-]+)(\/file|\/restore|\/purge)?$/);
  if (one) {
    const doc = await load(one[1]);
    if (!doc) return fail("Documento no encontrado.", 404);
    const sub = one[2] || "";
    if (doc.deleted_at && sub !== "/restore" && sub !== "/purge") return fail("Ese documento está en la papelera.", 409);

    if (sub === "/file" && method === "POST") {
      if (Number(request.headers.get("Content-Length")) > MAX_BYTES) return fail("El archivo debe pesar menos de 15 MB.", 413);
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (!bytes.length || bytes.length > MAX_BYTES) return fail("El archivo debe pesar menos de 15 MB.");
      const type = fileType(bytes);
      if (!type) return fail("Sube el documento en PDF, JPG, PNG o WEBP.");
      const id = D.makeId("vfl"), key = "vault/" + id;
      const name = (url.searchParams.get("name") || "").trim().slice(0, 120) || "documento." + type[1];
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const sealed = new Uint8Array(await crypto.subtle.encrypt(params(iv, id), await vaultKey(env, D), bytes));
      const out = new Uint8Array(12 + sealed.length);
      out.set(iv);
      out.set(sealed, 12);
      await env.FILES.put(key, out, { httpMetadata: { contentType: "application/octet-stream" } });
      try {
        await env.DB.batch([
          env.DB.prepare("INSERT INTO vault_files (id, doc_id, version, r2_key, file_name, mime_type, size_bytes, uploaded_by, uploaded_by_name, created_at) SELECT ?, ?, COALESCE(MAX(version), 0) + 1, ?, ?, ?, ?, ?, ?, ? FROM vault_files WHERE doc_id = ?")
            .bind(id, doc.id, key, name, type[0], bytes.length, user.id, user.name || "", now, doc.id),
          env.DB.prepare("UPDATE vault_docs SET updated_at = ? WHERE id = ?").bind(now, doc.id),
          logStmt("uploaded", doc, name)
        ]);
      } catch (err) {
        await env.FILES.delete(key).catch(() => {});
        throw err;
      }
      await audit("uploaded", doc, name);
      return json({ ok: true });
    }
    if (!sub && method === "PATCH") {
      const { d, error } = fields(true);
      if (error) return fail(error);
      const cols = Object.keys(d).filter((c) => d[c] !== doc[c]);
      if (!cols.length) return json({ ok: true });
      const sets = cols.map((c) => c + " = ?");
      // Con fecha nueva, los avisos empiezan de cero.
      if (cols.includes("due_date")) sets.push("reminded_stage = ''");
      await env.DB.batch([
        env.DB.prepare("UPDATE vault_docs SET " + sets.join(", ") + ", updated_at = ? WHERE id = ?").bind(...cols.map((c) => d[c]), now, doc.id),
        logStmt("edited", { ...doc, ...d })
      ]);
      await audit("edited", { ...doc, ...d });
      return json({ ok: true });
    }
    if (!sub && method === "DELETE") {
      await env.DB.batch([env.DB.prepare("UPDATE vault_docs SET deleted_at = ?, deleted_by_name = ? WHERE id = ?").bind(now, user.name || "", doc.id), logStmt("trashed", doc)]);
      await audit("trashed", doc);
      return json({ ok: true });
    }
    if (sub === "/restore" && method === "POST") {
      await env.DB.batch([env.DB.prepare("UPDATE vault_docs SET deleted_at = NULL, deleted_by_name = NULL WHERE id = ?").bind(doc.id), logStmt("restored", doc)]);
      await audit("restored", doc);
      return json({ ok: true });
    }
    if (sub === "/purge" && method === "POST") {
      if (!owner) return fail("Solo Sergio borra documentos para siempre.", 403);
      if (!doc.deleted_at) return fail("Primero envíalo a la papelera.", 409);
      const keys = ((await env.DB.prepare("SELECT r2_key FROM vault_files WHERE doc_id = ?").bind(doc.id).all()).results || []).map((f) => f.r2_key);
      if (keys.length) await env.FILES.delete(keys);
      await env.DB.batch([
        env.DB.prepare("DELETE FROM vault_files WHERE doc_id = ?").bind(doc.id),
        env.DB.prepare("DELETE FROM vault_docs WHERE id = ?").bind(doc.id),
        logStmt("purged", doc, keys.length + (keys.length === 1 ? " archivo" : " archivos"))
      ]);
      await audit("purged", doc);
      return json({ ok: true });
    }
  }

  const file = p.match(/^\/api\/vault\/files\/([A-Za-z0-9_-]+)$/);
  if (file && method === "GET") {
    const f = await env.DB.prepare("SELECT f.*, d.title, d.deleted_at FROM vault_files f JOIN vault_docs d ON d.id = f.doc_id WHERE f.id = ?").bind(file[1]).first();
    if (!f || (f.deleted_at && !owner)) return fail("Archivo no encontrado.", 404);
    const obj = await env.FILES.get(f.r2_key);
    if (!obj) return fail("Archivo no encontrado.", 404);
    const raw = new Uint8Array(await obj.arrayBuffer());
    const plain = await crypto.subtle.decrypt(params(raw.slice(0, 12), f.id), await vaultKey(env, D), raw.slice(12));
    const download = url.searchParams.get("download") === "1";
    const doc = { id: f.doc_id, title: f.title }, detail = f.file_name + " · versión " + f.version;
    await logStmt(download ? "downloaded" : "opened", doc, detail).run();
    await audit(download ? "downloaded" : "opened", doc, detail);
    const safe = f.file_name.replace(/[^\w.\- ]/g, "_");
    return new Response(plain, {
      status: 200,
      headers: {
        ...headers, "Content-Type": f.mime_type, "X-Content-Type-Options": "nosniff",
        "Content-Disposition": (download ? "attachment" : "inline") + '; filename="' + safe + "\"; filename*=UTF-8''" + encodeURIComponent(f.file_name.toWellFormed()).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))
      }
    });
  }

  if (p === "/api/vault/log" && method === "GET") {
    if (!owner) return fail("Solo Sergio ve el historial.", 403);
    const rows = (await env.DB.prepare("SELECT * FROM vault_log ORDER BY created_at DESC LIMIT 200").all()).results || [];
    return json({ ok: true, log: rows.map((r) => ({ id: r.id, who: r.user_name, action: ACTIONS[r.action] || r.action, title: r.doc_title, detail: r.detail, at: r.created_at })) });
  }
  if (p === "/api/vault/access") {
    if (!owner) return fail("Solo Sergio decide quién entra.", 403);
    if (method === "GET") {
      const rows = (await env.DB.prepare("SELECT u.id, u.name, u.email, u.job_title, a.user_id AS granted FROM users u LEFT JOIN vault_access a ON a.user_id = u.id WHERE u.disabled = 0 ORDER BY u.name COLLATE NOCASE").all()).results || [];
      return json({ ok: true, people: rows.map((r) => ({ id: r.id, name: r.name, email: r.email, jobTitle: r.job_title || "", access: r.id === user.id || Boolean(r.granted), fixed: r.id === user.id })) });
    }
    if (method === "PUT") {
      const person = await env.DB.prepare("SELECT id, name FROM users WHERE id = ? AND disabled = 0").bind(String(body.userId || "")).first();
      if (!person || person.id === user.id || typeof body.access !== "boolean") return fail("Persona no válida.");
      await env.DB.batch([
        body.access
          ? env.DB.prepare("INSERT OR IGNORE INTO vault_access (user_id, granted_by, granted_at) VALUES (?, ?, ?)").bind(person.id, user.id, now)
          : env.DB.prepare("DELETE FROM vault_access WHERE user_id = ?").bind(person.id),
        logStmt(body.access ? "granted" : "revoked", null, person.name)
      ]);
      await audit(body.access ? "granted" : "revoked", null, person.name);
      return json({ ok: true });
    }
  }
  return fail("No encontrado.", 404);
}

/** Aviso diario de los documentos con fecha: solo a quienes tienen acceso. */
export async function remindVault(env, D) {
  const today = D.todayBogotaIso();
  const docs = (await env.DB.prepare("SELECT * FROM vault_docs WHERE deleted_at IS NULL AND due_date IS NOT NULL").all()).results || [];
  if (!docs.length) return;
  const ids = ((await env.DB.prepare("SELECT user_id FROM vault_access").all()).results || []).map((r) => r.user_id);
  const ownerId = await D.ownerId(env);
  for (const doc of docs) {
    const stage = D.stageOf({ due_date: doc.due_date, remind_days: 30 }, today);
    if (!stage || stage === doc.reminded_stage) continue;
    const d = D.daysBetween(today, doc.due_date);
    await D.notifyUsers(env, { id: "vault", name: "Documentos de la empresa" }, [ownerId, ...ids], {
      kind: "compliance", urgent: d <= 7, section: "vault",
      title: d < 0 ? "⚠️ Vencido: " + doc.title : d === 0 ? "Vence hoy: " + doc.title : "Vence en " + d + (d === 1 ? " día: " : " días: ") + doc.title,
      body: "Sube la versión nueva en Documentos de la empresa."
    });
    await env.DB.prepare("UPDATE vault_docs SET reminded_stage = ? WHERE id = ?").bind(stage, doc.id).run();
  }
}
