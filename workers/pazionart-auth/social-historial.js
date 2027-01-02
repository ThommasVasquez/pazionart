// Historial de Gestión social: quién hizo qué en cada pieza, cuándo, y qué decía antes.
// Cada movimiento se guarda en el mismo lote que el cambio: o quedan los dos o ninguno.
// El equipo ve el de cada pieza; el de todas juntas, solo Dirección.

/** Filtro de la vista general → tipos de movimiento. */
const TIPOS = {
  aprobaciones: ["aprobo", "devuelta"],
  solicitudes: ["pidio", "cambio_solicitud", "corrigio", "reabrio", "quito_solicitud"],
  estados: ["estado", "aprobo", "devuelta"],
  ediciones: ["edito"],
  piezas: ["creo", "elimino"]
};
const CAMPOS = { title: "titulo", copy_text: "texto", scheduled_date: "fecha", platform: "redes", format: "formato", published_url: "enlace", status: "estado", assignee_id: "responsable" };
const PAGINA = 50;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

const lista = (x) => { try { const l = JSON.parse(x.asset_ids || ""); if (Array.isArray(l)) return l.map(String); } catch { /* pieza de antes */ } return x.asset_id ? [x.asset_id] : []; };

export function historial(db, makeId, user) {
  const nombre = async (id) => (id ? (await db.prepare("SELECT name FROM users WHERE id = ?").bind(id).first())?.name || "" : "");
  const titulos = async (ids) => {
    const { results } = ids.length ? await db.prepare("SELECT id, title FROM content_assets WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(ids)).all() : { results: [] };
    const m = new Map(results.map((a) => [a.id, a.title]));
    return ids.map((id) => ({ id, titulo: m.get(id) || "" }));
  };
  return {
    nombre,
    /** El renglón del historial, para meterlo en el lote del cambio. */
    fila: (pieza, tipo, { cambios = [], detalle = "", para = "", foto = null, archivo = null } = {}) =>
      db.prepare("INSERT INTO content_history (id, piece_id, piece_title, kind, actor_id, actor_name, target_name, detail, changes_json, snapshot_json, asset_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(makeId("chg"), pieza.id, pieza.title, tipo, user.id, user.name || "", para, detalle, JSON.stringify(cambios), foto && JSON.stringify(foto), archivo, new Date().toISOString()),
    /** Antes y después de cada campo que cambió. Las notas de revisión van aparte: son solicitudes. */
    comparar: async (antes, c) => {
      const out = [];
      for (const [k, campo] of Object.entries(CAMPOS)) {
        if (!(k in c)) continue;
        const [a, d] = k === "assignee_id" ? await Promise.all([nombre(antes[k]), nombre(c[k])]) : [antes[k] || "", c[k] || ""];
        out.push({ campo, antes: a, despues: d });
      }
      if ("asset_ids" in c) {
        const tenia = lista(antes), tiene = lista(c), puso = await titulos(tiene.filter((id) => !tenia.includes(id))), quito = await titulos(tenia.filter((id) => !tiene.includes(id)));
        out.push({ campo: "archivos", puso, quito });
      }
      return out;
    },
    /** La pieza tal como queda: lo que de verdad se aprobó o se eliminó. */
    foto: async (x) => ({ titulo: x.title, texto: x.copy_text || "", fecha: x.scheduled_date || "", redes: x.platform || "", formato: x.format, responsable: await nombre(x.assignee_id), archivos: await titulos(lista(x)) })
  };
}

/** Lo que pasó por archivos de una carpeta con contraseña no se nombra a quien no la ha abierto. */
async function visible(env, user, contentAccess, filas) {
  const leidas = filas.map(({ changes_json, snapshot_json, actor_id, recovered, ...f }) => ({ ...f, recovered: Boolean(recovered), changes: JSON.parse(changes_json || "[]"), snapshot: snapshot_json ? JSON.parse(snapshot_json) : null }));
  const ids = [...new Set(leidas.flatMap((f) => [f.asset_id, ...(f.snapshot?.archivos || []).map((a) => a.id), ...f.changes.flatMap((c) => [...(c.puso || []), ...(c.quito || [])].map((a) => a.id))]).filter(Boolean))];
  if (!ids.length || !contentAccess) return leidas.map(({ asset_id, ...f }) => ({ ...f, archivo: asset_id }));
  const acceso = await contentAccess(env, user);
  const { results } = await env.DB.prepare("SELECT id, folder_id FROM content_assets WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(ids)).all();
  const cerrados = new Set(results.filter((a) => acceso.blocked(a.folder_id)).map((a) => a.id));
  const tapar = (l) => l?.map((a) => (cerrados.has(a.id) ? { id: a.id, titulo: "", cerrado: true } : a));
  return leidas.map(({ asset_id, ...f }) => ({
    ...f,
    archivo: cerrados.has(asset_id) ? null : asset_id,
    ...(cerrados.has(asset_id) ? { detail: "", changes: [], hidden: true } : { changes: f.changes.map((c) => (c.campo === "archivos" ? { ...c, puso: tapar(c.puso), quito: tapar(c.quito) } : c)) }),
    snapshot: f.snapshot && { ...f.snapshot, archivos: tapar(f.snapshot.archivos) }
  }));
}

/** GET /api/social/historial (todas) y GET /api/social/:id/historial (una). null = no es para aquí. */
export async function verHistorial(request, env, url, cors, user, { json, contentAccess }) {
  const m = url.pathname.match(/^\/api\/social\/(?:([A-Za-z0-9_-]+)\/)?historial$/);
  if (!m || request.method !== "GET") return null;
  const q = url.searchParams, donde = [], van = [];
  const y = (sql, ...v) => { donde.push(sql); van.push(...v); };
  if (m[1]) y("h.piece_id = ?", m[1]);
  else {
    if (!user.canManageOperations) return json({ ok: false, error: "Solo Dirección ve el historial de todas las piezas." }, 403, cors);
    if (Object.hasOwn(TIPOS, q.get("tipo") || "")) y("h.kind IN (SELECT value FROM json_each(?))", JSON.stringify(TIPOS[q.get("tipo")]));
    if (q.get("persona")) y("h.actor_id = ?", q.get("persona"));
    // Los días son de Colombia (UTC-5).
    for (const [k, op, suma] of [["desde", ">=", 0], ["hasta", "<", 864e5]]) {
      const d = q.get(k) || "";
      if (!d) continue;
      if (!DIA.test(d) || Number.isNaN(Date.parse(d))) return json({ ok: false, error: "La fecha no es válida." }, 400, cors);
      y("h.created_at " + op + " ?", new Date(Date.parse(d) + 5 * 36e5 + suma).toISOString());
    }
  }
  const sigue = (q.get("sigue") || "").split("~");
  if (sigue.length === 2) y("(h.created_at < ? OR (h.created_at = ? AND h.rowid < ?))", sigue[0], sigue[0], Number(sigue[1]) || 0);
  const { results } = await env.DB.prepare(
    "SELECT h.rowid AS n, h.*, CASE WHEN c.id IS NULL THEN 0 ELSE 1 END AS existe FROM content_history h LEFT JOIN content_calendar c ON c.id = h.piece_id" + (donde.length ? " WHERE " + donde.join(" AND ") : "") + " ORDER BY h.created_at DESC, h.rowid DESC LIMIT " + (PAGINA + 1)
  ).bind(...van).all();
  const pagina = results.slice(0, PAGINA), ultima = pagina[pagina.length - 1];
  const personas = m[1] ? undefined : (await env.DB.prepare("SELECT h.actor_id AS id, COALESCE(u.name, MAX(h.actor_name)) AS name FROM content_history h LEFT JOIN users u ON u.id = h.actor_id GROUP BY h.actor_id ORDER BY name COLLATE NOCASE").all()).results;
  return json({ ok: true, items: await visible(env, user, contentAccess, pagina.map(({ n, existe, ...f }) => ({ ...f, exists: Boolean(existe) }))), next: results.length > PAGINA ? ultima.created_at + "~" + ultima.n : null, people: personas }, 200, cors);
}
