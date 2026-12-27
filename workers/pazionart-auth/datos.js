// Datos personales (Ley 1581 de 2012): consultas y reclamos de titulares con plazos, registro de autorizaciones
// y copia de seguridad descargable de la base de datos (solo Sergio).

const KINDS = {
  consulta: { label: "Consulta", days: 10, ext: 5 },
  reclamo: { label: "Reclamo", days: 15, ext: 8 },
  rectificacion: { label: "Actualización o rectificación", days: 15, ext: 8 },
  supresion: { label: "Supresión de datos", days: 15, ext: 8 },
  revocatoria: { label: "Revocatoria de la autorización", days: 15, ext: 8 }
};
// Tablas que no van en la copia: sesiones, accesos pendientes y suscripciones del navegador (se regeneran solas).
const BACKUP_SKIP = new Set(["sessions", "pending_logins", "push_subscriptions", "chat_typing", "sqlite_sequence", "_cf_KV", "d1_migrations"]);

async function gzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

export async function handleDataProtection(request, env, url, cors, authUser, D) {
  const json = D.json;
  const nowIso = new Date().toISOString();
  const today = D.todayBogotaIso();
  const p = url.pathname;

  if (p === "/api/data-protection/backup" && request.method === "GET") {
    if (!authUser.canManagePermissions) return json({ ok: false, error: "Solo Sergio descarga la copia de seguridad." }, 403, cors);
    const tables = ((await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all()).results || []).map((r) => r.name).filter((n) => !BACKUP_SKIP.has(n) && !n.startsWith("sqlite_"));
    const files = [];
    const counts = {};
    const enc = new TextEncoder();
    for (const t of tables) {
      const rows = [];
      for (let off = 0; ; off += 5000) {
        const r = (await env.DB.prepare(`SELECT * FROM "${t}" LIMIT 5000 OFFSET ${off}`).all()).results || [];
        rows.push(...r);
        if (r.length < 5000) break;
      }
      counts[t] = rows.length;
      files.push({ name: t + ".json.gz", data: await gzip(enc.encode(JSON.stringify(rows))) });
    }
    const schema = ((await env.DB.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").all()).results || []).map((r) => r.sql + ";").join("\n\n");
    files.unshift({ name: "LEEME.txt", data: enc.encode(`Copia de seguridad de la intranet de Pazionart\nGenerada: ${nowIso} por ${authUser.name}\n\nCada tabla está en un archivo .json.gz (JSON comprimido). schema.sql tiene la estructura.\nNo incluye los archivos subidos (fotos, PDF): esos están en el almacenamiento de archivos.\nContiene datos personales y contables: guárdala cifrada y fuera de la oficina. Los libros y soportes se conservan 10 años (C. Co. art. 60).\n\nFilas por tabla:\n${Object.entries(counts).map(([k, v]) => k + ": " + v).join("\n")}\n`) }, { name: "schema.sql", data: enc.encode(schema) });
    await D.logAudit(env, authUser, { action: "database_backup", category: "security", targetLabel: "Copia de seguridad", details: tables.length + " tablas, " + Object.values(counts).reduce((a, b) => a + b, 0) + " filas" }).catch(() => {});
    return new Response(D.zipStore(files), { status: 200, headers: { ...cors, "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="pazionart-respaldo-' + today + '.zip"', "Cache-Control": "no-store" } });
  }

  if (!authUser.canManageOperations) return json({ ok: false, error: "No autorizado." }, 403, cors);
  const fmt = (r) => ({
    id: r.id, kind: r.kind, kindLabel: KINDS[r.kind]?.label || r.kind, holderName: r.holder_name, holderDoc: r.holder_doc, contact: r.contact, channel: r.channel,
    description: r.description, receivedOn: r.received_on, dueOn: r.due_on, extended: Boolean(r.extended), extensionReason: r.extension_reason, status: r.status,
    response: r.response, respondedOn: r.responded_on, respondedByName: r.responded_by_name, hasFile: Boolean(r.file_key), fileName: r.file_name,
    createdByName: r.created_by_name, createdAt: r.created_at, overdue: r.status === "abierta" && r.due_on < today
  });

  if (p === "/api/data-protection" && request.method === "GET") {
    const requests = ((await env.DB.prepare("SELECT * FROM data_requests ORDER BY status = 'abierta' DESC, due_on, created_at DESC LIMIT 300").all()).results || []).map(fmt);
    const year = today.slice(0, 4);
    const checkins = await env.DB.prepare("SELECT COUNT(*) AS n, MIN(consent_at) AS first, MAX(consent_at) AS last FROM guest_checkins WHERE consent_at >= ?").bind(year + "-01-01").first().catch(() => null);
    const recent = ((await env.DB.prepare("SELECT c.reservation_id, c.consent_at, c.guests_json, r.guest_name, r.space_name, r.check_in FROM guest_checkins c LEFT JOIN reservations r ON r.id = c.reservation_id ORDER BY c.consent_at DESC LIMIT 50").all().catch(() => ({ results: [] }))).results || []).map((r) => {
      const g = D.safeJsonParse(r.guests_json, []) || [];
      return { reservationId: r.reservation_id, consentAt: r.consent_at, holder: r.guest_name || [g[0]?.firstName, g[0]?.lastName].filter(Boolean).join(" "), space: r.space_name, checkIn: r.check_in, people: g.length };
    });
    return json({ ok: true, today, kinds: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.label])), requests, consents: { year, checkins: checkins?.n || 0, recent } }, 200, cors);
  }
  if (p === "/api/data-protection/requests" && request.method === "POST") {
    const b = await request.json().catch(() => ({}));
    const kind = KINDS[b.kind] ? b.kind : null;
    if (!kind) return json({ ok: false, error: "Elige el tipo de solicitud." }, 400, cors);
    const holder = String(b.holderName || "").trim().slice(0, 120);
    const description = String(b.description || "").trim().slice(0, 3000);
    const received = D.isIsoDate(b.receivedOn) ? b.receivedOn : today;
    if (!holder || description.length < 5) return json({ ok: false, error: "Escribe quién la hace y qué pide." }, 400, cors);
    if (received > today) return json({ ok: false, error: "La fecha de recibido no puede ser futura." }, 400, cors);
    const id = D.makeId("dr");
    const due = D.businessDaysAfter(received, KINDS[kind].days);
    await env.DB.prepare("INSERT INTO data_requests (id, kind, holder_name, holder_doc, contact, channel, description, received_on, due_on, created_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, kind, holder, String(b.holderDoc || "").trim().slice(0, 30), String(b.contact || "").trim().slice(0, 120), String(b.channel || "").trim().slice(0, 40), description, received, due, authUser.name, nowIso, nowIso).run();
    await D.logAudit(env, authUser, { action: "data_request_created", category: "security", targetLabel: KINDS[kind].label + " · " + holder, details: "Vence " + due }).catch(() => {});
    return json({ ok: true, id, dueOn: due }, 200, cors);
  }
  const m = p.match(/^\/api\/data-protection\/requests\/([a-z0-9_]+)\/(respond|extend)$/);
  if (m && request.method === "POST") {
    const r = await env.DB.prepare("SELECT * FROM data_requests WHERE id = ?").bind(m[1]).first();
    if (!r) return json({ ok: false, error: "No existe esa solicitud." }, 404, cors);
    if (r.status !== "abierta") return json({ ok: false, error: "Esa solicitud ya fue respondida." }, 409, cors);
    const b = await request.json().catch(() => ({}));
    if (m[2] === "extend") {
      if (r.extended) return json({ ok: false, error: "El plazo solo se puede prorrogar una vez." }, 409, cors);
      const reason = String(b.reason || "").trim().slice(0, 500);
      if (reason.length < 5) return json({ ok: false, error: "La ley pide informar al titular el motivo de la demora." }, 400, cors);
      const due = D.businessDaysAfter(r.due_on, KINDS[r.kind]?.ext || 5);
      await env.DB.prepare("UPDATE data_requests SET extended = 1, extension_reason = ?, due_on = ?, updated_at = ? WHERE id = ?").bind(reason, due, nowIso, r.id).run();
      await D.logAudit(env, authUser, { action: "data_request_extended", category: "security", targetLabel: r.holder_name, details: "Nuevo plazo " + due + " · " + reason }).catch(() => {});
      return json({ ok: true, dueOn: due }, 200, cors);
    }
    const response = String(b.response || "").trim().slice(0, 4000);
    if (response.length < 5) return json({ ok: false, error: "Escribe la respuesta que se dio al titular." }, 400, cors);
    await env.DB.prepare("UPDATE data_requests SET status = 'respondida', response = ?, responded_on = ?, responded_by_name = ?, updated_at = ? WHERE id = ?").bind(response, today, authUser.name, nowIso, r.id).run();
    await D.logAudit(env, authUser, { action: "data_request_responded", category: "security", targetLabel: r.holder_name, details: (today > r.due_on ? "Fuera de plazo · " : "") + response.slice(0, 200) }).catch(() => {});
    return json({ ok: true }, 200, cors);
  }
  return json({ ok: false, error: "Ruta no encontrada." }, 404, cors);
}
