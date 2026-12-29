// Prevención de la ESCNNA (explotación y abuso sexual de niñas, niños y adolescentes en el turismo).
// Ley 679 de 2001, Ley 1336 de 2009 y Resolución 3840 de 2009: el prestador adopta un código de
// conducta, lo hace firmar y capacita al personal, y reporta cualquier caso a las autoridades.
// La intranet guarda el código, las firmas, las capacitaciones y los casos como evidencia para auditoría.

const AUTHORITIES = {
  policia: "Policía de Infancia y Adolescencia",
  icbf: "ICBF (línea 141)",
  linea122: "Línea 122 (Fiscalía)",
  caivirtual: "CAI Virtual de la Policía",
  fiscalia: "Fiscalía / CAIVAS",
  migracion: "Migración Colombia"
};

const DEFAULT_CODE = `CÓDIGO DE CONDUCTA PARA LA PREVENCIÓN DE LA ESCNNA

En cumplimiento de la Ley 1336 de 2009 y la Resolución 3840 de 2009, este establecimiento rechaza y previene toda forma de explotación y abuso sexual de niñas, niños y adolescentes (ESCNNA), y se compromete a:

1. No admitir, promover ni facilitar el ingreso de niñas, niños o adolescentes con fines de explotación sexual.
2. Verificar la identidad de todo huésped y, cuando llegue un menor de edad, su parentesco o la autorización del acompañante.
3. Informar a huéspedes, proveedores y personal que la explotación sexual de menores es un delito sancionado en Colombia.
4. Capacitar a todo el personal para prevenir, detectar y reportar estos casos.
5. Reportar de inmediato cualquier caso o sospecha a la Policía de Infancia y Adolescencia, el ICBF (141), la Línea 122 o la Fiscalía, y guardar la evidencia.
6. Abstenerse de dar información o acceso que facilite el contacto con menores con fines sexuales.

El incumplimiento de este código es causal de terminación del contrato y puede acarrear sanciones legales.`;

export async function handleEscnna(request, env, url, cors, authUser, D) {
  const json = D.json;
  const p = url.pathname;
  const nowIso = new Date().toISOString();
  const today = D.todayBogotaIso();
  const mgr = Boolean(authUser.canManageEscnna);
  const body = request.method === "GET" ? {} : await request.json().catch(() => ({}));
  const str = (v, n = 500) => String(v ?? "").trim().slice(0, n);
  const date = (v) => (D.isIsoDate(v) ? v : null);
  const audit = (action, label, details = "") => D.logAudit(env, authUser, { action, category: "escnna", targetLabel: label, details }).catch(() => {});
  const activeCode = () => env.DB.prepare("SELECT * FROM escnna_code WHERE active = 1 ORDER BY version DESC LIMIT 1").first().catch(() => null);

  // ---- Para todo el equipo: leer el código, aceptarlo y reportar un caso ----
  if (p === "/api/escnna/me" && request.method === "GET") {
    const code = await activeCode();
    const ack = code ? await env.DB.prepare("SELECT ack_at FROM escnna_acks WHERE code_id = ? AND user_id = ?").bind(code.id, authUser.id).first().catch(() => null) : null;
    const myCases = ((await env.DB.prepare("SELECT id, occurred_at, status, created_at FROM escnna_cases WHERE reported_by_id = ? ORDER BY created_at DESC LIMIT 20").bind(authUser.id).all().catch(() => ({ results: [] }))).results) || [];
    return json({
      ok: true, manager: mgr, authorities: AUTHORITIES, myCases,
      code: code ? { id: code.id, version: code.version, content: code.content, adoptedOn: code.adopted_on } : null,
      signed: Boolean(ack?.ack_at), signedAt: ack?.ack_at || null
    }, 200, cors);
  }
  if (p === "/api/escnna/sign" && request.method === "POST") {
    const code = await activeCode();
    if (!code) return json({ ok: false, error: "Todavía no hay un código de conducta publicado." }, 400, cors);
    const doc = str(body.docNumber, 40).replace(/[^0-9A-Za-z.\-]/g, "");
    if (doc.length < 4) return json({ ok: false, error: "Escribe tu número de documento para aceptar el código." }, 400, cors);
    const existing = await env.DB.prepare("SELECT id FROM escnna_acks WHERE code_id = ? AND user_id = ?").bind(code.id, authUser.id).first().catch(() => null);
    if (existing) return json({ ok: true, already: true }, 200, cors);
    const emp = await env.DB.prepare("SELECT id FROM employee_records WHERE user_id = ? AND status != 'retirado'").bind(authUser.id).first().catch(() => null);
    await env.DB.prepare("INSERT INTO escnna_acks (id, code_id, code_version, employee_id, user_id, person_name, doc_number, ack_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(D.makeId("escack"), code.id, code.version, emp?.id || null, authUser.id, authUser.name, doc, nowIso).run();
    await audit("escnna_sign", authUser.name, "Aceptó el código de conducta v" + code.version);
    return json({ ok: true }, 200, cors);
  }
  if (p === "/api/escnna/report" && request.method === "POST") {
    const description = str(body.description, 4000);
    const occurred = str(body.occurredAt, 16);
    if (description.length < 10) return json({ ok: false, error: "Cuéntanos qué viste con detalle (mínimo 10 caracteres)." }, 400, cors);
    if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(occurred) || occurred.slice(0, 10) > today) return json({ ok: false, error: "Fecha no válida." }, 400, cors);
    const id = D.makeId("escncase");
    await env.DB.prepare("INSERT INTO escnna_cases (id, occurred_at, place, description, reported_by_id, reported_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, occurred, str(body.place, 160), description, authUser.id, authUser.name, nowIso, nowIso).run();
    await audit("escnna_report", "Caso del " + occurred.slice(0, 10), description.slice(0, 150));
    await D.notifyEscnnaManagers(authUser, { kind: "escnna", urgent: true, title: "Reporte reservado: posible caso de ESCNNA", body: "Atiéndelo de inmediato y repórtalo a las autoridades. " + description.slice(0, 160), section: "escnna", refId: id }).catch(() => {});
    return json({ ok: true, id }, 200, cors);
  }

  if (!mgr) return json({ ok: false, error: "Solo quien administra la prevención de ESCNNA." }, 403, cors);

  // ---- Panel de administración ----
  if (p === "/api/escnna" && request.method === "GET") {
    const all = async (sql, ...b) => ((await env.DB.prepare(sql).bind(...b).all().catch(() => ({ results: [] }))).results) || [];
    const code = await activeCode();
    const versions = await all("SELECT version, adopted_on, adopted_by_name FROM escnna_code ORDER BY version DESC LIMIT 20");
    const employees = await all("SELECT id, full_name, user_id, job_title FROM employee_records WHERE status != 'retirado' ORDER BY full_name");
    const acks = code ? await all("SELECT user_id, ack_at FROM escnna_acks WHERE code_id = ?", code.id) : [];
    const ackByUser = new Map(acks.map((a) => [a.user_id, a]));
    const signatures = employees.map((e) => ({
      id: e.id, name: e.full_name, jobTitle: e.job_title || "",
      signed: Boolean(e.user_id && ackByUser.get(e.user_id)),
      signedAt: (e.user_id && ackByUser.get(e.user_id)?.ack_at) || null,
      hasAccount: Boolean(e.user_id)
    }));
    const trainings = await all("SELECT * FROM escnna_trainings ORDER BY training_date DESC LIMIT 100");
    const cases = await all("SELECT * FROM escnna_cases ORDER BY occurred_at DESC LIMIT 200");
    const alerts = [];
    if (!code) alerts.push({ level: "red", text: "Falta publicar el código de conducta de prevención de ESCNNA." });
    const pendingSign = signatures.filter((s) => !s.signed && s.hasAccount);
    if (code && pendingSign.length) alerts.push({ level: "amber", text: `Faltan por aceptar el código: ${pendingSign.map((s) => s.name).join(", ")}.` });
    const lastTraining = trainings[0]?.training_date || null;
    if (!lastTraining) alerts.push({ level: "amber", text: "No hay ninguna capacitación de prevención de ESCNNA registrada." });
    else if (lastTraining < D.addDaysIso(today, -365)) alerts.push({ level: "amber", text: `La última capacitación fue el ${lastTraining}; programa una (al menos una vez al año).` });
    for (const c of cases) if (c.status !== "cerrado" && !c.reported_on) alerts.push({ level: "red", text: `Caso del ${c.occurred_at.slice(0, 10)} sin reportar a las autoridades.`, ref: c.id });
    return json({
      ok: true, today, authorities: AUTHORITIES, defaultCode: DEFAULT_CODE, versions,
      code: code ? { id: code.id, version: code.version, content: code.content, adoptedOn: code.adopted_on, adoptedBy: code.adopted_by_name } : null,
      signatures, signedCount: signatures.filter((s) => s.signed).length, teamCount: signatures.length,
      trainings, cases, alerts
    }, 200, cors);
  }
  if (p === "/api/escnna/code" && request.method === "POST") {
    const content = str(body.content, 20000);
    if (content.length < 40) return json({ ok: false, error: "Escribe el código de conducta (mínimo 40 caracteres)." }, 400, cors);
    const current = await activeCode();
    const version = (current?.version || 0) + 1;
    await env.DB.prepare("UPDATE escnna_code SET active = 0 WHERE active = 1").run();
    const id = D.makeId("escode");
    await env.DB.prepare("INSERT INTO escnna_code (id, version, content, adopted_on, adopted_by_name, active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)")
      .bind(id, version, content, today, authUser.name, nowIso).run();
    await audit("escnna_code", "Código de conducta v" + version, current ? "Nueva versión: el equipo debe volver a aceptarlo" : "Adopción inicial");
    return json({ ok: true, id, version }, 200, cors);
  }
  if (p === "/api/escnna/trainings" && request.method === "POST") {
    const topic = str(body.topic, 200);
    const td = date(body.trainingDate);
    if (topic.length < 3 || !td) return json({ ok: false, error: "Escribe el tema y la fecha de la capacitación." }, 400, cors);
    const id = D.makeId("escntr");
    await env.DB.prepare("INSERT INTO escnna_trainings (id, topic, training_date, facilitator, attendees, notes, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, topic, td, str(body.facilitator, 120), str(body.attendees, 1000), str(body.notes, 2000), authUser.name, nowIso).run();
    await audit("escnna_training", topic + " · " + td, "");
    return json({ ok: true, id }, 200, cors);
  }
  const caseM = p.match(/^\/api\/escnna\/cases\/([a-z0-9_]+)$/);
  if (caseM && request.method === "PATCH") {
    const c = await env.DB.prepare("SELECT * FROM escnna_cases WHERE id = ?").bind(caseM[1]).first().catch(() => null);
    if (!c) return json({ ok: false, error: "No existe." }, 404, cors);
    const status = ["abierto", "reportado", "cerrado"].includes(body.status) ? body.status : c.status;
    await env.DB.prepare("UPDATE escnna_cases SET authority = ?, authority_ref = ?, reported_on = ?, actions = ?, status = ?, place = ?, updated_at = ? WHERE id = ?")
      .bind(
        body.authority !== undefined ? str(body.authority, 60) : c.authority,
        body.authorityRef !== undefined ? str(body.authorityRef, 120) : c.authority_ref,
        body.reportedOn !== undefined ? date(body.reportedOn) : c.reported_on,
        body.actions !== undefined ? str(body.actions, 4000) : c.actions,
        status,
        body.place !== undefined ? str(body.place, 160) : c.place,
        nowIso, c.id
      ).run();
    await audit("escnna_case", "Caso del " + c.occurred_at.slice(0, 10), "Estado: " + status);
    return json({ ok: true }, 200, cors);
  }
  return json({ ok: false, error: "Ruta no encontrada." }, 404, cors);
}

export async function escnnaAttachmentLabel(env, id) {
  const pre = String(id).split("_")[0];
  const q = {
    escntr: "SELECT topic || ' · ' || training_date AS l FROM escnna_trainings WHERE id = ?",
    escncase: "SELECT 'Caso del ' || substr(occurred_at, 1, 10) AS l FROM escnna_cases WHERE id = ?"
  }[pre];
  if (!q) return null;
  return (await env.DB.prepare(q).bind(id).first())?.l || null;
}
