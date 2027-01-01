// Gestión social: la parrilla de contenido (tabla content_calendar).
//
// platform guarda las redes separadas por coma; vacío = actividad interna (sesión de fotos, campaña, fecha especial).
// scheduled_date es "AAAA-MM-DD" o "AAAA-MM-DDTHH:MM" en hora de Colombia; null = idea sin fecha.

const REDES = ["instagram", "tiktok", "facebook", "whatsapp", "airbnb", "booking"];
const FORMATOS = ["reel_9_16", "post_4_5", "web_16_9", "audio", "diseno"];
const ESTADOS = ["idea", "produccion", "revision", "aprobado", "publicado"];
const DIA = /^\d{4}-\d{2}-\d{2}$/;

const real = (d) => DIA.test(d) && !Number.isNaN(Date.parse(d + "T12:00:00Z")) && new Date(d + "T12:00:00Z").toISOString().slice(0, 10) === d;
const redes = (v) => REDES.filter((r) => (Array.isArray(v) ? v : []).includes(r)).join(",");
/** undefined = fecha no válida; null = sin fecha. */
function cuando(v) {
  if (v === null || v === "") return null;
  const m = String(v).match(/^(\d{4}-\d{2}-\d{2})(?:T([01]\d|2[0-3]):([0-5]\d))?$/);
  return m && real(m[1]) ? m[0] : undefined;
}

export async function handleSocial(request, env, url, cors, user, { json, makeId, logAudit, notifyUsers, holidayName, isSafeHttpUrl, contentAccess }) {
  const no = (error, status = 400) => json({ ok: false, error }, status, cors);
  const db = env.DB;
  const aprueba = Boolean(user.canManageUsers);
  const cuerpo = async () => { const b = await request.json().catch(() => null); return b && typeof b === "object" ? b : {}; };

  /** Revisa lo que llega y lo deja en columnas. Solo toca los campos enviados. */
  const leer = async (b) => {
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
    if (b.assetId !== undefined) {
      c.asset_id = b.assetId ? String(b.assetId) : null;
      if (c.asset_id) {
        const a = await db.prepare("SELECT * FROM content_assets WHERE id = ?").bind(c.asset_id).first();
        if (!a || (contentAccess && (await contentAccess(env, user)).blocked(a.folder_id))) return { error: "Esa foto o video ya no está en la biblioteca." };
      }
    }
    return { c };
  };
  const avisar = (id, quien, titulo, fecha) => notifyUsers(env, user, [quien], { kind: "content_assigned", title: "Te asignaron una pieza: " + titulo, body: fecha ? "Para el " + fecha.slice(0, 10) + (fecha[10] ? " a las " + fecha.slice(11) : "") : "Sin fecha todavía", section: "platforms", refId: id });

  if (url.pathname === "/api/social" && request.method === "GET") {
    const from = url.searchParams.get("from") || "", to = url.searchParams.get("to") || "";
    const dias = real(from) && real(to) ? (Date.parse(to) - Date.parse(from)) / 864e5 : -1;
    if (dias < 0 || dias > 100) return no("Rango de fechas no válido.");
    const campos = "SELECT c.*, u.name AS assignee_name, a.title AS asset_title, a.mime_type AS asset_mime" + (contentAccess ? ", a.folder_id AS asset_folder_id" : "") + " FROM content_calendar c LEFT JOIN users u ON u.id = c.assignee_id LEFT JOIN content_assets a ON a.id = c.asset_id ";
    const [conFecha, sinFecha, acceso] = await Promise.all([
      db.prepare(campos + "WHERE c.scheduled_date >= ? AND c.scheduled_date < ? ORDER BY c.scheduled_date, c.created_at LIMIT 1000").bind(from, to + "U").all(),
      db.prepare(campos + "WHERE c.scheduled_date IS NULL OR c.scheduled_date = '' ORDER BY c.created_at DESC LIMIT 200").all(),
      contentAccess ? contentAccess(env, user) : null,
    ]);
    const ver = ({ asset_folder_id, ...p }) => (acceso?.blocked(asset_folder_id) ? { ...p, asset_id: null, asset_title: null, asset_mime: null } : p);
    const festivos = {};
    for (let t = Date.parse(from); t <= Date.parse(to); t += 864e5) { const d = new Date(t).toISOString().slice(0, 10), n = holidayName(d); if (n) festivos[d] = n; }
    return json({ ok: true, pieces: [...conFecha.results, ...sinFecha.results].map(ver), holidays: festivos, canApprove: aprueba }, 200, cors);
  }

  if (url.pathname === "/api/social" && request.method === "POST") {
    const { c, error, status } = await leer({ title: "", platforms: ["instagram"], format: "post_4_5", date: null, status: "idea", assigneeId: user.id, ...(await cuerpo()) });
    if (error) return no(error, status);
    if (c.status === "aprobado" && !aprueba) return no("Solo Dirección aprueba las piezas.", 403);
    const id = makeId("cal"), ahora = new Date().toISOString();
    await db.prepare("INSERT INTO content_calendar (id, title, platform, format, scheduled_date, status, assignee_id, copy_text, asset_id, published_url, review_notes, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, c.title, c.platform, c.format, c.scheduled_date, c.status, c.assignee_id, c.copy_text || "", c.asset_id || null, c.published_url || "", c.review_notes || "", user.id, ahora, ahora).run();
    if (c.assignee_id) await avisar(id, c.assignee_id, c.title, c.scheduled_date);
    await logAudit(env, user, { action: "content_planned", category: "operations", targetLabel: c.title, details: "Planeó una pieza en el calendario" });
    return json({ ok: true, id }, 201, cors);
  }

  const m = url.pathname.match(/^\/api\/social\/([A-Za-z0-9_-]+)$/);
  if (!m || !["PATCH", "DELETE"].includes(request.method)) return null;
  const antes = await db.prepare("SELECT * FROM content_calendar WHERE id = ?").bind(m[1]).first();
  if (!antes) return no("Esa pieza ya no existe.", 404);

  if (request.method === "DELETE") {
    if (antes.created_by !== user.id && !user.canManageOperations) return no("Solo la elimina quien la creó o Dirección.", 403);
    await db.prepare("DELETE FROM content_calendar WHERE id = ?").bind(antes.id).run();
    await logAudit(env, user, { action: "content_deleted", category: "operations", targetLabel: antes.title, details: "Eliminó una pieza del calendario" });
    return json({ ok: true }, 200, cors);
  }

  const { c, error, status } = await leer(await cuerpo());
  if (error) return no(error, status);
  for (const k of Object.keys(c)) if (c[k] === antes[k]) delete c[k];
  if (c.status === "aprobado" && !aprueba) return no("Solo Dirección aprueba las piezas.", 403);
  // Lo aprobado es lo que Dirección vio: si otra persona cambia el contenido, vuelve a revisión.
  const volvio = antes.status === "aprobado" && !aprueba && !c.status && ["title", "copy_text", "asset_id", "platform", "format"].some((k) => k in c);
  if (volvio) c.status = "revision";
  const claves = Object.keys(c);
  if (claves.length) {
    await db.prepare(`UPDATE content_calendar SET ${claves.map((k) => k + " = ?").join(", ")}, updated_at = ? WHERE id = ?`).bind(...claves.map((k) => c[k]), new Date().toISOString(), antes.id).run();
    if (c.assignee_id) await avisar(antes.id, c.assignee_id, c.title || antes.title, "scheduled_date" in c ? c.scheduled_date : antes.scheduled_date);
    if (c.status === "aprobado") await logAudit(env, user, { action: "content_approved", category: "operations", targetLabel: antes.title, details: "Aprobó una pieza del calendario" });
  }
  return json({ ok: true, backToReview: volvio }, 200, cors);
}
