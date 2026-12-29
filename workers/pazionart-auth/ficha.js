// Ficha laboral: mi semana, dotación y EPP, documentos con vencimiento, exámenes, descuentos y salud para emergencias.
export const CREDENTIAL_KINDS = {
  cedula: "Documento de identidad",
  manipulacion: "Carné de manipulación de alimentos",
  alturas: "Curso de trabajo en alturas",
  primeros_auxilios: "Primeros auxilios o brigada",
  licencia: "Licencia de conducción",
  diploma: "Diploma o título",
  certificado: "Certificado o curso",
  otro: "Otro documento",
};
const BLOOD = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"];
const EXAM_KINDS = { ingreso: "Ingreso", periodico: "Periódico", egreso: "Egreso", post_incapacidad: "Post incapacidad", cambio_cargo: "Cambio de cargo" };
const DEDUCTIONS = ["anticipo", "prestamo", "descuento_otro"];

const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
function addDaysIso(iso, n) {
  return new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
}
export function credentialState(c, today) {
  if (!c.expires_on) return "vigente";
  if (c.expires_on < today) return "vencido";
  return daysBetween(today, c.expires_on) <= 30 ? "por_vencer" : "vigente";
}
const credOut = (c, today) => ({
  id: c.id, employeeId: c.employee_id, employeeName: c.employee_name, kind: c.kind, kindLabel: CREDENTIAL_KINDS[c.kind] || c.kind, title: c.title,
  number: c.number, issuer: c.issuer, issuedOn: c.issued_on, expiresOn: c.expires_on, notes: c.notes, state: credentialState(c, today),
  verifiedBy: c.verified_by_name, verifiedAt: c.verified_at, createdBy: c.created_by_name, updatedAt: c.updated_at,
});
const healthOut = (h) => h ? { bloodType: h.blood_type, allergies: h.allergies, conditions: h.conditions, medications: h.medications, notes: h.notes, consentAt: h.consent_at, updatedAt: h.updated_at } : null;

export async function handleFicha(request, env, url, cors, authUser, D) {
  const json = D.json;
  const p = url.pathname;
  const nowIso = new Date().toISOString();
  const today = D.todayBogotaIso();
  const mgr = Boolean(authUser.canManagePayroll);
  const healthReader = Boolean(authUser.canManageSst || authUser.canManagePermissions);
  const str = (v, k = 500) => String(v ?? "").trim().slice(0, k);
  const date = (v) => (D.isIsoDate(v) ? v : null);
  const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
  const audit = (action, label, details = "", category = "payroll") => D.logAudit(env, authUser, { action, category, targetLabel: label, details }).catch(() => {});
  const body = request.method === "GET" || request.method === "DELETE" ? {} : await request.json().catch(() => ({}));
  const me = await env.DB.prepare("SELECT * FROM employee_records WHERE user_id = ? ORDER BY CASE status WHEN 'activo' THEN 0 ELSE 1 END LIMIT 1").bind(authUser.id).first();

  // ---- Lo de cada persona ----
  if (p === "/api/ficha/me" && request.method === "GET") {
    if (!me) return json({ ok: true, ficha: null }, 200, cors);
    const period = D.payrollPeriodOf(today);
    const cfg = await D.getPayrollSettings(env).catch(() => ({}));
    const [shifts, novs, deliveries, exams, creds, health, deds] = await Promise.all([
      all("SELECT shift_date, start_time, end_time, break_minutes, area, notes FROM staff_shifts WHERE employee_id = ? AND shift_date >= ? AND shift_date <= ? ORDER BY shift_date, start_time", me.id, today, addDaysIso(today, 13)).catch(() => []),
      all("SELECT id, type, date_from, date_to, quantity, amount_cop, status FROM payroll_novelties WHERE employee_id = ? AND period_id = ? ORDER BY date_from", me.id, period).catch(() => []),
      all("SELECT id, kind, delivered_on, items, delivered_by_name, ack_at FROM sst_deliveries WHERE employee_id = ? ORDER BY delivered_on DESC LIMIT 40", me.id).catch(() => []),
      all("SELECT kind, exam_date, provider, result, restrictions, next_due FROM sst_exams WHERE employee_id = ? ORDER BY exam_date DESC LIMIT 20", me.id).catch(() => []),
      all("SELECT * FROM employee_credentials WHERE employee_id = ? AND archived = 0 ORDER BY COALESCE(expires_on, '9999'), created_at", me.id),
      env.DB.prepare("SELECT * FROM employee_health WHERE employee_id = ?").bind(me.id).first(),
      all("SELECT type, date_from, amount_cop, status FROM payroll_novelties WHERE employee_id = ? AND type IN ('anticipo', 'prestamo', 'descuento_otro') AND substr(date_from, 1, 4) = ? ORDER BY date_from DESC", me.id, today.slice(0, 4)).catch(() => []),
    ]);
    const types = D.noveltyTypes;
    const smmlv = Number(cfg.smmlv) || 0;
    const monthly = Number(me.monthly_pay_cop) || 0;
    const months = me.start_date ? daysBetween(me.start_date, today) / 30 : 0;
    const applies = me.contract_type !== "prestacion" && Boolean(smmlv) && monthly <= 2 * smmlv;
    const y = today.slice(0, 4);
    const dotDates = [y + "-04-30", y + "-08-31", y + "-12-20"];
    const starts = [y + "-01-01", y + "-05-01", y + "-09-01"];
    const idx = dotDates.findIndex((d) => d >= today);
    const cur = idx === -1 ? null : { due: dotDates[idx], from: starts[idx] };
    const gotThis = cur ? deliveries.some((d) => d.kind === "dotacion" && d.delivered_on >= cur.from && d.delivered_on <= cur.due) : false;
    const approvedDed = deds.filter((d) => d.status === "aprobada");
    return json({ ok: true, ficha: {
      today, period,
      shifts: shifts.map((s) => ({ date: s.shift_date, start: s.start_time, end: s.end_time, breakMinutes: s.break_minutes, area: s.area, notes: s.notes })),
      novelties: novs.filter((n) => !DEDUCTIONS.includes(n.type)).map((n) => ({ id: n.id, type: n.type, label: types[n.type]?.label || n.type, unit: types[n.type]?.unit || "", from: n.date_from, to: n.date_to, quantity: n.quantity, amount: n.amount_cop, status: n.status })),
      dotacion: {
        applies, eligible: applies && months >= 3,
        current: cur ? { due: cur.due, delivered: gotThis } : null,
        next: idx === -1 ? Number(y) + 1 + "-04-30" : dotDates[idx],
        following: idx === -1 || idx === 2 ? Number(y) + 1 + "-04-30" : dotDates[idx + 1],
        deliveries: deliveries.map((d) => ({ id: d.id, kind: d.kind, date: d.delivered_on, items: d.items, by: d.delivered_by_name, ackAt: d.ack_at })),
      },
      exams: exams.map((x) => ({ kind: x.kind, kindLabel: EXAM_KINDS[x.kind] || x.kind, date: x.exam_date, provider: x.provider, result: x.result, restrictions: x.restrictions, nextDue: x.next_due })),
      credentials: creds.map((c) => credOut(c, today)),
      credentialKinds: CREDENTIAL_KINDS,
      health: healthOut(health), bloodTypes: BLOOD,
      deductions: { year: y, total: approvedDed.reduce((a, d) => a + (Number(d.amount_cop) || 0), 0), items: deds.map((d) => ({ type: d.type, label: types[d.type]?.label || d.type, date: d.date_from, amount: Number(d.amount_cop) || 0, status: d.status })) },
    } }, 200, cors);
  }

  // Documentos con vencimiento: la persona registra los suyos (Dirección los verifica) y quien lleva la nómina los de todos.
  if (p === "/api/ficha/credentials" && request.method === "POST") {
    let emp = me;
    if (body.employeeId && (!me || body.employeeId !== me.id)) {
      if (!mgr) return json({ ok: false, error: "Solo puedes registrar tus propios documentos." }, 403, cors);
      emp = await env.DB.prepare("SELECT * FROM employee_records WHERE id = ?").bind(body.employeeId).first();
    }
    if (!emp) return json({ ok: false, error: "No tienes ficha laboral." }, 400, cors);
    const kind = CREDENTIAL_KINDS[body.kind] ? body.kind : "otro";
    const title = str(body.title, 140) || CREDENTIAL_KINDS[kind];
    const issued = date(body.issuedOn), expires = date(body.expiresOn);
    if (body.expiresOn && !expires) return json({ ok: false, error: "Fecha de vencimiento no válida." }, 400, cors);
    if (issued && expires && expires < issued) return json({ ok: false, error: "Vence antes de expedirse: revisa las fechas." }, 400, cors);
    const id = D.makeId("cred");
    const byMgr = mgr && emp.user_id !== authUser.id;
    await env.DB.prepare("INSERT INTO employee_credentials (id, employee_id, employee_name, user_id, kind, title, number, issuer, issued_on, expires_on, notes, verified_by_name, verified_at, created_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, emp.id, emp.full_name, emp.user_id || null, kind, title, str(body.number, 60), str(body.issuer, 120), issued, expires, str(body.notes, 500), byMgr ? authUser.name : "", byMgr ? nowIso : null, authUser.name, nowIso, nowIso).run();
    await audit("credential_added", emp.full_name, title + (expires ? " · vence " + expires : ""));
    if (byMgr && emp.user_id) await D.notify(authUser, [emp.user_id], { kind: "payroll", section: "myrecord", title: "Se agregó a tu ficha: " + title, body: expires ? "Vence el " + expires + ". Te avisaremos antes." : "Sin fecha de vencimiento.", refId: id }).catch(() => {});
    if (!byMgr) await D.notifyManagers(authUser, { kind: "payroll", section: "talent", title: emp.full_name + " subió un documento: " + title, body: "Revísalo y verifícalo en Talento humano › Documentos y vencimientos.", refId: id }).catch(() => {});
    return json({ ok: true, id }, 200, cors);
  }
  const cM = p.match(/^\/api\/ficha\/credentials\/([a-z0-9_]+)(\/verify)?$/);
  if (cM) {
    const c = await env.DB.prepare("SELECT * FROM employee_credentials WHERE id = ? AND archived = 0").bind(cM[1]).first();
    const mine = c && me && c.employee_id === me.id;
    if (!c || (!mine && !mgr)) return json({ ok: false, error: "Ese documento no existe o no es tuyo." }, 404, cors);
    if (cM[2] && request.method === "POST") {
      if (!mgr) return json({ ok: false, error: "Solo quien lleva la nómina verifica documentos." }, 403, cors);
      await env.DB.prepare("UPDATE employee_credentials SET verified_by_name = ?, verified_at = ?, updated_at = ? WHERE id = ?").bind(authUser.name, nowIso, nowIso, c.id).run();
      await audit("credential_verified", c.employee_name, c.title);
      return json({ ok: true }, 200, cors);
    }
    if (request.method === "PATCH") {
      const kind = CREDENTIAL_KINDS[body.kind] ? body.kind : c.kind;
      const issued = body.issuedOn === undefined ? c.issued_on : date(body.issuedOn);
      const expires = body.expiresOn === undefined ? c.expires_on : date(body.expiresOn);
      if (body.expiresOn && !expires) return json({ ok: false, error: "Fecha de vencimiento no válida." }, 400, cors);
      if (issued && expires && expires < issued) return json({ ok: false, error: "Vence antes de expedirse: revisa las fechas." }, 400, cors);
      // Si la persona cambia su documento, vuelve a quedar sin verificar (y se reinician los avisos si cambió la fecha).
      const keepVerified = mgr && !mine;
      await env.DB.prepare("UPDATE employee_credentials SET kind = ?, title = ?, number = ?, issuer = ?, issued_on = ?, expires_on = ?, notes = ?, verified_by_name = ?, verified_at = ?, reminded = ?, updated_at = ? WHERE id = ?")
        .bind(kind, str(body.title ?? c.title, 140) || CREDENTIAL_KINDS[kind], str(body.number ?? c.number, 60), str(body.issuer ?? c.issuer, 120), issued, expires, str(body.notes ?? c.notes, 500),
          keepVerified ? authUser.name : "", keepVerified ? nowIso : null, expires === c.expires_on ? c.reminded : "", nowIso, c.id).run();
      await audit("credential_updated", c.employee_name, c.title + (expires ? " · vence " + expires : ""));
      return json({ ok: true }, 200, cors);
    }
    if (request.method === "DELETE") {
      await env.DB.prepare("UPDATE employee_credentials SET archived = 1, updated_at = ? WHERE id = ?").bind(nowIso, c.id).run();
      await audit("credential_removed", c.employee_name, c.title + " (queda en el historial)");
      return json({ ok: true }, 200, cors);
    }
  }

  // Salud para emergencias: dato sensible, opcional y con autorización expresa (Ley 1581, art. 6).
  if (p === "/api/ficha/health" && request.method === "PUT") {
    if (!me) return json({ ok: false, error: "No tienes ficha laboral." }, 400, cors);
    if (body.consent !== true) return json({ ok: false, error: "Para guardar datos de salud necesitamos tu autorización expresa." }, 400, cors);
    const blood = BLOOD.includes(body.bloodType) ? body.bloodType : "";
    const ip = String(request.headers.get("CF-Connecting-IP") || "").slice(0, 64);
    await env.DB.prepare("INSERT INTO employee_health (employee_id, blood_type, allergies, conditions, medications, notes, consent_at, consent_ip, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(employee_id) DO UPDATE SET blood_type = excluded.blood_type, allergies = excluded.allergies, conditions = excluded.conditions, medications = excluded.medications, notes = excluded.notes, updated_at = excluded.updated_at")
      .bind(me.id, blood, str(body.allergies, 400), str(body.conditions, 400), str(body.medications, 400), str(body.notes, 400), nowIso, ip, nowIso).run();
    await audit("health_updated", me.full_name, "Actualizó sus datos de salud para emergencias", "security");
    return json({ ok: true }, 200, cors);
  }
  if (p === "/api/ficha/health" && request.method === "DELETE") {
    if (!me) return json({ ok: false, error: "No tienes ficha laboral." }, 400, cors);
    await env.DB.prepare("DELETE FROM employee_health WHERE employee_id = ?").bind(me.id).run();
    await audit("health_deleted", me.full_name, "Retiró su autorización y borró sus datos de salud", "security");
    return json({ ok: true }, 200, cors);
  }
  if (p === "/api/ficha/health" && request.method === "GET") {
    if (!healthReader) return json({ ok: false, error: "Solo SG-SST y Sergio ven los datos de salud." }, 403, cors);
    const rows = await all("SELECT h.*, e.full_name, e.area, e.job_title, e.emergency_name, e.emergency_phone, e.eps FROM employee_health h JOIN employee_records e ON e.id = h.employee_id WHERE e.status != 'retirado' ORDER BY e.full_name");
    const total = (await env.DB.prepare("SELECT COUNT(*) AS n FROM employee_records WHERE status != 'retirado'").first())?.n || 0;
    await audit("health_viewed", "Datos de salud para emergencias", rows.length + " personas", "security");
    return json({ ok: true, total, people: rows.map((r) => ({ employeeId: r.employee_id, name: r.full_name, area: r.area, jobTitle: r.job_title, eps: r.eps, emergencyName: r.emergency_name, emergencyPhone: r.emergency_phone, ...healthOut(r) })) }, 200, cors);
  }

  // ---- Quien lleva la nómina: documentos y vencimientos de todo el equipo ----
  if (p === "/api/ficha/credentials" && request.method === "GET") {
    if (!mgr) return json({ ok: false, error: "Solo quien lleva la nómina." }, 403, cors);
    const [creds, emps] = await Promise.all([
      all("SELECT c.* FROM employee_credentials c JOIN employee_records e ON e.id = c.employee_id WHERE c.archived = 0 AND e.status != 'retirado' ORDER BY COALESCE(c.expires_on, '9999'), c.employee_name"),
      all("SELECT id, full_name, area, job_title FROM employee_records WHERE status != 'retirado' ORDER BY full_name"),
    ]);
    return json({ ok: true, today, kinds: CREDENTIAL_KINDS, credentials: creds.map((c) => credOut(c, today)), employees: emps.map((e) => ({ id: e.id, name: e.full_name, area: e.area, jobTitle: e.job_title })) }, 200, cors);
  }
  return json({ ok: false, error: "Ruta no encontrada." }, 404, cors);
}

/** Tarea diaria: avisa a la persona y a quien lleva la nómina cuando un documento está por vencer o venció. */
export async function fichaDaily(env, D) {
  const today = D.todayBogotaIso();
  const sys = { id: "ficha", name: "Ficha laboral" };
  const rows = (await env.DB.prepare("SELECT c.*, e.user_id AS emp_user FROM employee_credentials c JOIN employee_records e ON e.id = c.employee_id WHERE c.archived = 0 AND e.status != 'retirado' AND c.expires_on IS NOT NULL AND c.expires_on <= ?").bind(addDaysIso(today, 30)).all()).results || [];
  const stmts = [], mine = [], expired = [];
  for (const c of rows) {
    const d = daysBetween(today, c.expires_on);
    const stage = d < 0 ? "vencido" : d <= 7 ? "d7" : "d30";
    if (c.reminded === stage) continue;
    stmts.push(env.DB.prepare("UPDATE employee_credentials SET reminded = ? WHERE id = ?").bind(stage, c.id));
    const title = d < 0 ? "Se venció tu " + c.title : d === 0 ? "Hoy vence tu " + c.title : "Tu " + c.title + " vence en " + d + (d === 1 ? " día" : " días");
    if (c.emp_user) mine.push([c.emp_user, { title, body: "Renuévalo y actualízalo en tu ficha laboral (vence el " + c.expires_on + ").", refId: c.id, urgent: d <= 0 }]);
    if (stage !== "d30") expired.push(c.employee_name + ": " + c.title + (d < 0 ? " (vencido)" : " (" + c.expires_on + ")"));
  }
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  for (const [uid, n] of mine) await D.notifyUsers(env, sys, [uid], { kind: "payroll", section: "myrecord", ...n }).catch(() => {});
  if (expired.length) {
    const ids = await D.managerIds(env);
    await D.notifyUsers(env, sys, ids, { kind: "payroll", section: "talent", title: expired.length === 1 ? "Un documento del equipo vence o venció" : expired.length + " documentos del equipo vencen o vencieron", body: expired.slice(0, 6).join(" · ") + (expired.length > 6 ? " y " + (expired.length - 6) + " más" : "") }).catch(() => {});
  }
  return { reminded: stmts.length };
}
