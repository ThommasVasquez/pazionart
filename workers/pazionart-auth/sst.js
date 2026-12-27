// SG-SST: Sistema de Gestión de Seguridad y Salud en el Trabajo (Decreto 1072 de 2015, Resolución 0312 de 2019).

const KINDS = {
  accidente: "Accidente de trabajo",
  incidente: "Incidente (casi accidente)",
  enfermedad: "Enfermedad laboral",
  acto_inseguro: "Acto inseguro",
  condicion_insegura: "Condición insegura"
};
const HAZARD_CLASSES = ["Biológico", "Físico", "Químico", "Psicosocial", "Biomecánico", "Condiciones de seguridad", "Fenómenos naturales"];
const EXAM_KINDS = { ingreso: "Ingreso", periodico: "Periódico", egreso: "Egreso", post_incapacidad: "Post incapacidad", cambio_cargo: "Cambio de cargo" };
const BODIES = { copasst: "COPASST o vigía de SST", convivencia: "Comité de Convivencia Laboral", brigada: "Brigada de emergencias", direccion: "Revisión por la dirección" };
// Resolución 0312 de 2019, artículo 16: estándares mínimos para empresas de 11 a 50 trabajadores con riesgo I, II o III.
const STANDARDS = [
  ["responsable", "Asignación de una persona que diseñe e implemente el SG-SST (con curso virtual de 50 horas)"],
  ["recursos", "Asignación de recursos para el SG-SST"],
  ["afiliacion", "Afiliación al Sistema General de Riesgos Laborales"],
  ["copasst", "Conformación y funcionamiento del COPASST o vigía de SST"],
  ["convivencia", "Conformación y funcionamiento del Comité de Convivencia Laboral"],
  ["capacitacion", "Programa de capacitación anual (incluye inducción y reinducción)"],
  ["politica", "Política de Seguridad y Salud en el Trabajo"],
  ["plan_anual", "Plan anual de trabajo"],
  ["archivo", "Archivo o retención documental del SG-SST (20 años)"],
  ["sociodemografico", "Descripción sociodemográfica y diagnóstico de condiciones de salud"],
  ["medicina", "Actividades de medicina del trabajo y de prevención y promoción de la salud"],
  ["examenes", "Evaluaciones médicas ocupacionales"],
  ["restricciones", "Restricciones y recomendaciones médico laborales"],
  ["reporte", "Reporte de accidentes de trabajo y enfermedades laborales"],
  ["investigacion", "Investigación de incidentes, accidentes y enfermedades laborales"],
  ["peligros", "Identificación de peligros, evaluación y valoración de riesgos"],
  ["mantenimiento", "Mantenimiento periódico de instalaciones, equipos, máquinas y herramientas"],
  ["epp", "Entrega de elementos de protección personal y capacitación en su uso"],
  ["emergencias", "Plan de prevención, preparación y respuesta ante emergencias"],
  ["brigada", "Brigada de prevención, preparación y respuesta ante emergencias"],
  ["revision", "Revisión por la alta dirección"]
];
// Actividades base del plan anual (se agregan con un toque; cada una se ajusta después).
const PLAN_TEMPLATE = [
  ["planear", "Revisar y firmar la política de SST", "01-31"], ["planear", "Autoevaluación de estándares mínimos y plan de mejora", "02-28"],
  ["planear", "Actualizar la matriz de peligros y riesgos", "03-31"], ["hacer", "Inducción y reinducción en SST a todo el equipo", "03-31"],
  ["hacer", "Exámenes médicos periódicos", "05-31"], ["hacer", "Capacitación de la brigada (primeros auxilios, incendios, evacuación)", "06-30"],
  ["hacer", "Inspección de extintores, botiquines y rutas de evacuación", "06-30"], ["hacer", "Simulacro de evacuación", "10-31"],
  ["hacer", "Batería de riesgo psicosocial", "09-30"], ["verificar", "Medición de indicadores del SG-SST", "12-15"],
  ["verificar", "Auditoría interna del SG-SST con el COPASST", "11-30"], ["actuar", "Revisión por la dirección y acciones de mejora", "12-20"]
];
const DOTACION = [["04-30", "01-01"], ["08-31", "05-01"], ["12-20", "09-01"]];

// GTC 45: nivel de probabilidad (ND × NE) y de riesgo (NP × NC).
function riskLevel(nd, ne, nc) {
  const np = nd * ne, nr = np * nc;
  const level = nr >= 600 ? "I" : nr >= 150 ? "II" : nr >= 40 ? "III" : "IV";
  const accept = { I: "No aceptable", II: "No aceptable o aceptable con control específico", III: "Mejorable", IV: "Aceptable" }[level];
  return { np, nr, level, accept };
}

export async function handleSst(request, env, url, cors, authUser, D) {
  const json = D.json;
  const p = url.pathname;
  const nowIso = new Date().toISOString();
  const today = D.todayBogotaIso();
  const mgr = Boolean(authUser.canManageSst);
  const body = request.method === "GET" ? {} : await request.json().catch(() => ({}));
  const str = (v, n = 500) => String(v ?? "").trim().slice(0, n);
  const date = (v) => (D.isIsoDate(v) ? v : null);
  const myEmp = await env.DB.prepare("SELECT id, full_name, area FROM employee_records WHERE user_id = ? AND status != 'retirado'").bind(authUser.id).first().catch(() => null);
  const audit = (action, label, details = "") => D.logAudit(env, authUser, { action, category: "sst", targetLabel: label, details }).catch(() => {});

  // Cualquier persona puede reportar un accidente, incidente, acto o condición insegura y confirmar lo que recibió.
  if (p === "/api/sst/me" && request.method === "GET") {
    const reports = ((await env.DB.prepare("SELECT id, kind, occurred_at, description, status, created_at FROM sst_incidents WHERE reported_by_id = ? ORDER BY created_at DESC LIMIT 30").bind(authUser.id).all()).results || []);
    const deliveries = myEmp ? ((await env.DB.prepare("SELECT id, kind, delivered_on, items, delivered_by_name, ack_at FROM sst_deliveries WHERE employee_id = ? ORDER BY delivered_on DESC LIMIT 30").bind(myEmp.id).all()).results || []) : [];
    return json({ ok: true, kinds: KINDS, reports, deliveries, manager: mgr }, 200, cors);
  }
  if (p === "/api/sst/report" && request.method === "POST") {
    const kind = KINDS[body.kind] ? body.kind : null;
    const description = str(body.description, 3000);
    const occurred = str(body.occurredAt, 16);
    if (!kind || description.length < 10) return json({ ok: false, error: "Elige qué pasó y cuéntalo con detalle (mínimo 10 caracteres)." }, 400, cors);
    if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(occurred) || occurred.slice(0, 10) > today) return json({ ok: false, error: "Fecha y hora no válidas." }, 400, cors);
    let empId = null, person = str(body.personName, 120);
    if (body.employeeId && mgr) {
      const e = await env.DB.prepare("SELECT id, full_name FROM employee_records WHERE id = ?").bind(body.employeeId).first();
      if (e) { empId = e.id; person = e.full_name; }
    } else if (["accidente", "enfermedad"].includes(kind) && body.self !== false && myEmp) { empId = myEmp.id; person = person || myEmp.full_name; }
    const id = D.makeId("sstinc");
    await env.DB.prepare("INSERT INTO sst_incidents (id, kind, occurred_at, employee_id, person_name, area, place, description, injury, body_part, reported_by_id, reported_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, kind, occurred, empId, person, str(body.area, 60) || myEmp?.area || "", str(body.place, 120), description, str(body.injury, 300), str(body.bodyPart, 80), authUser.id, authUser.name, nowIso, nowIso).run();
    await audit("sst_reported", KINDS[kind] + (person ? " · " + person : ""), description.slice(0, 200));
    const urgent = kind === "accidente" || kind === "enfermedad";
    await D.notifySstManagers(authUser, { kind: "sst", urgent, title: (urgent ? "Reporte de " : "Nuevo reporte: ") + KINDS[kind].toLowerCase() + (person ? " · " + person : ""), body: (kind === "accidente" ? "Hay 2 días hábiles para reportarlo a la ARL (FURAT). " : "") + description.slice(0, 200), section: "sst", refId: id }).catch(() => {});
    return json({ ok: true, id }, 200, cors);
  }
  const ackM = p.match(/^\/api\/sst\/deliveries\/([a-z0-9_]+)\/ack$/);
  if (ackM && request.method === "POST") {
    const d = await env.DB.prepare("SELECT * FROM sst_deliveries WHERE id = ?").bind(ackM[1]).first();
    if (!d || !myEmp || d.employee_id !== myEmp.id) return json({ ok: false, error: "Esa entrega no es tuya." }, 403, cors);
    if (d.ack_at) return json({ ok: true }, 200, cors);
    await env.DB.prepare("UPDATE sst_deliveries SET ack_at = ? WHERE id = ?").bind(nowIso, d.id).run();
    await audit("sst_delivery_ack", d.employee_name, (d.kind === "epp" ? "EPP" : "Dotación") + " del " + d.delivered_on + ": " + d.items.slice(0, 150));
    return json({ ok: true }, 200, cors);
  }

  if (!mgr) return json({ ok: false, error: "Solo quien administra el SG-SST." }, 403, cors);
  const year = Number(url.searchParams.get("year") || body.year) || Number(today.slice(0, 4));

  if (p === "/api/sst" && request.method === "GET") {
    const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
    const [activities, risks, incidents, exams, deliveries, meetings, standards, employees, cfg] = await Promise.all([
      all("SELECT * FROM sst_activities WHERE year = ? ORDER BY due_date IS NULL, due_date, created_at", year),
      all("SELECT * FROM sst_risks WHERE archived = 0 ORDER BY area, process, activity"),
      all("SELECT * FROM sst_incidents WHERE substr(occurred_at, 1, 4) = ? OR status != 'cerrado' ORDER BY occurred_at DESC", String(year)),
      all("SELECT * FROM sst_exams ORDER BY exam_date DESC LIMIT 400"),
      all("SELECT * FROM sst_deliveries WHERE substr(delivered_on, 1, 4) = ? ORDER BY delivered_on DESC", String(year)),
      all("SELECT * FROM sst_meetings WHERE substr(meeting_date, 1, 4) = ? ORDER BY meeting_date DESC", String(year)),
      all("SELECT * FROM sst_standards WHERE year = ?", year),
      all("SELECT id, user_id, full_name, area, job_title, contract_type, monthly_pay_cop, start_date, exit_date, status FROM employee_records ORDER BY full_name"),
      D.getPayrollSettings(env).catch(() => ({}))
    ]);
    const smmlv = Number(cfg.smmlv) || 0;
    const workers = employees.filter((e) => e.contract_type !== "prestacion");
    const activeOn = (e, from, to) => (!e.start_date || e.start_date <= to) && (!e.exit_date || e.exit_date >= from) && !(e.status === "retirado" && !e.exit_date);
    // Indicadores mínimos (Resolución 0312, art. 30), mes a mes.
    const months = [];
    const nov = await all("SELECT n.type, n.quantity, n.date_from, n.employee_id FROM payroll_novelties n WHERE n.type IN ('incapacidad_comun', 'incapacidad_laboral') AND n.status = 'aprobada' AND substr(n.date_from, 1, 4) = ?", String(year)).catch(() => []);
    for (let m = 1; m <= 12; m++) {
      const mm = String(m).padStart(2, "0"), from = `${year}-${mm}-01`;
      const last = new Date(Date.UTC(year, m, 0)).getUTCDate(), to = `${year}-${mm}-${last}`;
      if (from > today) break;
      const n = workers.filter((e) => activeOn(e, from, to)).length;
      const inc = incidents.filter((i) => i.occurred_at.slice(0, 7) === `${year}-${mm}`);
      const at = inc.filter((i) => i.kind === "accidente");
      const el = inc.filter((i) => i.kind === "enfermedad");
      const daysAt = at.reduce((a, i) => a + (i.days_lost || 0) + (i.days_charged || 0), 0);
      const absent = nov.filter((x) => x.date_from.slice(0, 7) === `${year}-${mm}`).reduce((a, x) => a + (Number(x.quantity) || 0), 0);
      const pct = (a, b, k = 100) => (b ? Math.round((a / b) * k * 100) / 100 : 0);
      months.push({ month: `${year}-${mm}`, workers: n, accidents: at.length, frequency: pct(at.length, n), severity: pct(daysAt, n), fatal: pct(at.filter((i) => i.fatal).length, at.length), disease: el.length, incidence: pct(el.length, n, 100000), absenteeism: pct(absent, n * 30) });
    }
    // Alertas: reportes a la ARL (2 días hábiles), investigaciones (15 días), exámenes, dotación y plan.
    const alerts = [];
    for (const i of incidents) {
      if (i.kind === "accidente" || i.kind === "enfermedad") {
        if (!i.arl_reported_on) { const due = D.businessDaysAfter(i.occurred_at.slice(0, 10), 2); alerts.push({ level: due < today ? "red" : "amber", text: `Reportar a la ARL ${KINDS[i.kind].toLowerCase()} de ${i.person_name || "—"} (FURAT) a más tardar el ${due}.`, ref: i.id }); }
        if (!i.investigated_on) { const due = D.addDaysIso(i.occurred_at.slice(0, 10), 15); alerts.push({ level: due < today ? "red" : "amber", text: `Investigar ${KINDS[i.kind].toLowerCase()} de ${i.person_name || "—"} con el COPASST a más tardar el ${due} (Res. 1401 de 2007).`, ref: i.id }); }
      } else if (i.kind === "incidente" && !i.investigated_on && i.status !== "cerrado") alerts.push({ level: "amber", text: `Investigar el incidente del ${i.occurred_at.slice(0, 10)}.`, ref: i.id });
    }
    const lastExam = new Map();
    for (const e of exams) if (!lastExam.has(e.employee_id)) lastExam.set(e.employee_id, e);
    const active = workers.filter((e) => e.status !== "retirado");
    for (const e of active) {
      const x = lastExam.get(e.id);
      if (!x) alerts.push({ level: "amber", text: `${e.full_name} no tiene examen médico ocupacional registrado.`, ref: e.id });
      else if (x.next_due && x.next_due <= D.addDaysIso(today, 30)) alerts.push({ level: x.next_due < today ? "red" : "amber", text: `Examen periódico de ${e.full_name} ${x.next_due < today ? "vencido desde" : "vence"} el ${x.next_due}.`, ref: e.id });
    }
    const allDel = await all("SELECT employee_id, kind, delivered_on FROM sst_deliveries WHERE kind = 'dotacion' AND substr(delivered_on, 1, 4) = ?", String(year));
    const dotacion = DOTACION.map(([deadline, start]) => {
      const dl = `${year}-${deadline}`, st = `${year}-${start}`;
      const eligible = active.filter((e) => smmlv && Number(e.monthly_pay_cop) <= 2 * smmlv && e.start_date && D.addDaysIso(e.start_date, 90) <= dl);
      const pending = eligible.filter((e) => !allDel.some((d) => d.employee_id === e.id && d.delivered_on >= st && d.delivered_on <= dl)).map((e) => e.full_name);
      if (pending.length && dl >= today && D.addDaysIso(today, 30) >= dl) alerts.push({ level: "amber", text: `Entregar dotación antes del ${dl} a: ${pending.join(", ")}.` });
      if (pending.length && dl < today && dl >= D.addDaysIso(today, -120)) alerts.push({ level: "red", text: `Dotación no entregada antes del ${dl}: ${pending.join(", ")}.` });
      return { deadline: dl, eligible: eligible.length, pending };
    });
    for (const a of activities) if (a.status !== "hecho" && a.due_date && a.due_date < today) alerts.push({ level: "red", text: `Actividad del plan vencida: ${a.title} (${a.due_date}).`, ref: a.id });
    const stdMap = Object.fromEntries(standards.map((s) => [s.key, s]));
    const stdList = STANDARDS.map(([key, label]) => ({ key, label, status: stdMap[key]?.status || "pendiente", notes: stdMap[key]?.notes || "", updatedBy: stdMap[key]?.updated_by_name || "", updatedAt: stdMap[key]?.updated_at || "" }));
    return json({
      ok: true, year, today, kinds: KINDS, hazardClasses: HAZARD_CLASSES, examKinds: EXAM_KINDS, bodies: BODIES,
      activities, risks: risks.map((r) => ({ ...r, ...riskLevel(r.nd, r.ne, r.nc) })), incidents, exams, deliveries, meetings,
      standards: stdList, compliance: Math.round((stdList.filter((s) => s.status === "cumple" || s.status === "no_aplica").length / stdList.length) * 100),
      employees: active.map((e) => ({ id: e.id, name: e.full_name, area: e.area, jobTitle: e.job_title })), indicators: months, dotacion, alerts
    }, 200, cors);
  }

  // Plan anual
  if (p === "/api/sst/activities" && request.method === "POST") {
    if (body.template) {
      const have = new Set(((await env.DB.prepare("SELECT title FROM sst_activities WHERE year = ?").bind(year).all()).results || []).map((r) => r.title));
      const add = PLAN_TEMPLATE.filter(([, t]) => !have.has(t));
      if (add.length) await env.DB.batch(add.map(([c, t, d]) => env.DB.prepare("INSERT INTO sst_activities (id, year, cycle, title, due_date, created_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(D.makeId("sstact"), year, c, t, `${year}-${d}`, authUser.name, nowIso, nowIso)));
      await audit("sst_plan", "Plan anual " + year, add.length + " actividades base");
      return json({ ok: true, added: add.length }, 200, cors);
    }
    const title = str(body.title, 200);
    if (title.length < 3) return json({ ok: false, error: "Escribe la actividad." }, 400, cors);
    const id = D.makeId("sstact");
    await env.DB.prepare("INSERT INTO sst_activities (id, year, cycle, title, due_date, responsible_name, notes, created_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, year, ["planear", "hacer", "verificar", "actuar"].includes(body.cycle) ? body.cycle : "hacer", title, date(body.dueDate), str(body.responsibleName, 80), str(body.notes, 1000), authUser.name, nowIso, nowIso).run();
    await audit("sst_plan", title, "Actividad agregada");
    return json({ ok: true, id }, 200, cors);
  }
  const actM = p.match(/^\/api\/sst\/activities\/([a-z0-9_]+)$/);
  if (actM && request.method === "PATCH") {
    const a = await env.DB.prepare("SELECT * FROM sst_activities WHERE id = ?").bind(actM[1]).first();
    if (!a) return json({ ok: false, error: "No existe." }, 404, cors);
    const status = ["pendiente", "en_curso", "hecho"].includes(body.status) ? body.status : a.status;
    await env.DB.prepare("UPDATE sst_activities SET status = ?, done_on = ?, due_date = ?, responsible_name = ?, notes = ?, updated_at = ? WHERE id = ?")
      .bind(status, status === "hecho" ? a.done_on || today : null, body.dueDate !== undefined ? date(body.dueDate) : a.due_date, body.responsibleName !== undefined ? str(body.responsibleName, 80) : a.responsible_name, body.notes !== undefined ? str(body.notes, 1000) : a.notes, nowIso, a.id).run();
    await audit("sst_plan", a.title, "Estado: " + status);
    return json({ ok: true }, 200, cors);
  }

  // Matriz de peligros
  if (p === "/api/sst/risks" && request.method === "POST") {
    const lvl = (v, ok) => (ok.includes(Number(v)) ? Number(v) : ok[1]);
    const f = { area: str(body.area, 60), process: str(body.process, 80), activity: str(body.activity, 160), routine: body.routine === false ? 0 : 1, hazard_class: HAZARD_CLASSES.includes(body.hazardClass) ? body.hazardClass : "", hazard: str(body.hazard, 200), effects: str(body.effects, 300), controls: str(body.controls, 500), nd: lvl(body.nd, [0, 2, 6, 10]), ne: lvl(body.ne, [1, 2, 3, 4]), nc: lvl(body.nc, [10, 25, 60, 100]), exposed: Math.max(1, Math.min(500, Number(body.exposed) || 1)), measures: str(body.measures, 800) };
    if (!f.area || !f.activity || !f.hazard_class || !f.hazard) return json({ ok: false, error: "Completa área, actividad, clase de peligro y peligro." }, 400, cors);
    if (body.id) {
      const r = await env.DB.prepare("SELECT id FROM sst_risks WHERE id = ?").bind(body.id).first();
      if (!r) return json({ ok: false, error: "No existe." }, 404, cors);
      if (body.archive) { await env.DB.prepare("UPDATE sst_risks SET archived = 1, updated_by_name = ?, updated_at = ? WHERE id = ?").bind(authUser.name, nowIso, r.id).run(); await audit("sst_risk", f.hazard, "Archivado"); return json({ ok: true }, 200, cors); }
      await env.DB.prepare("UPDATE sst_risks SET " + Object.keys(f).map((k) => k + " = ?").join(", ") + ", updated_by_name = ?, updated_at = ? WHERE id = ?").bind(...Object.values(f), authUser.name, nowIso, r.id).run();
      await audit("sst_risk", f.hazard, "Valoración " + riskLevel(f.nd, f.ne, f.nc).level);
      return json({ ok: true, id: r.id }, 200, cors);
    }
    const id = D.makeId("sstrsk");
    await env.DB.prepare("INSERT INTO sst_risks (id, " + Object.keys(f).join(", ") + ", updated_by_name, created_at, updated_at) VALUES (?, " + Object.keys(f).map(() => "?").join(", ") + ", ?, ?, ?)").bind(id, ...Object.values(f), authUser.name, nowIso, nowIso).run();
    await audit("sst_risk", f.hazard, "Agregado · nivel " + riskLevel(f.nd, f.ne, f.nc).level);
    return json({ ok: true, id }, 200, cors);
  }

  // Seguimiento de un reporte: ARL, investigación, causas, acciones y cierre.
  const incM = p.match(/^\/api\/sst\/incidents\/([a-z0-9_]+)$/);
  if (incM && request.method === "PATCH") {
    const i = await env.DB.prepare("SELECT * FROM sst_incidents WHERE id = ?").bind(incM[1]).first();
    if (!i) return json({ ok: false, error: "No existe." }, 404, cors);
    const status = ["abierto", "investigado", "cerrado"].includes(body.status) ? body.status : i.status;
    if (status === "cerrado" && ["accidente", "enfermedad"].includes(i.kind) && !(body.investigatedOn ?? i.investigated_on)) return json({ ok: false, error: "Antes de cerrar, registra la investigación." }, 400, cors);
    const num = (v, d) => (v === undefined ? d : Math.max(0, Math.min(6000, Math.round(Number(v) || 0))));
    await env.DB.prepare("UPDATE sst_incidents SET kind = ?, days_lost = ?, days_charged = ?, fatal = ?, arl_reported_on = ?, furat_number = ?, investigated_on = ?, causes = ?, actions = ?, status = ?, injury = ?, body_part = ?, updated_at = ? WHERE id = ?")
      .bind(KINDS[body.kind] ? body.kind : i.kind, num(body.daysLost, i.days_lost), num(body.daysCharged, i.days_charged), body.fatal === undefined ? i.fatal : body.fatal ? 1 : 0,
        body.arlReportedOn !== undefined ? date(body.arlReportedOn) : i.arl_reported_on, body.furatNumber !== undefined ? str(body.furatNumber, 40) : i.furat_number,
        body.investigatedOn !== undefined ? date(body.investigatedOn) : i.investigated_on, body.causes !== undefined ? str(body.causes, 2000) : i.causes, body.actions !== undefined ? str(body.actions, 2000) : i.actions,
        status, body.injury !== undefined ? str(body.injury, 300) : i.injury, body.bodyPart !== undefined ? str(body.bodyPart, 80) : i.body_part, nowIso, i.id).run();
    await audit("sst_incident", (KINDS[i.kind] || i.kind) + " · " + (i.person_name || i.occurred_at.slice(0, 10)), "Estado: " + status);
    return json({ ok: true }, 200, cors);
  }

  // Exámenes médicos (solo el concepto de aptitud; la historia clínica la guarda la IPS).
  if (p === "/api/sst/exams" && request.method === "POST") {
    const e = await env.DB.prepare("SELECT id, full_name FROM employee_records WHERE id = ?").bind(body.employeeId || "").first();
    if (!e) return json({ ok: false, error: "Elige la persona." }, 400, cors);
    const ed = date(body.examDate);
    if (!ed || ed > today) return json({ ok: false, error: "Fecha del examen no válida." }, 400, cors);
    const kind = EXAM_KINDS[body.kind] ? body.kind : "periodico";
    const result = ["apto", "apto_restricciones", "aplazado", "no_apto"].includes(body.result) ? body.result : "apto";
    const next = date(body.nextDue) || (kind === "egreso" ? null : D.addDaysIso(ed, 365));
    const id = D.makeId("sstexm");
    await env.DB.prepare("INSERT INTO sst_exams (id, employee_id, employee_name, kind, exam_date, provider, result, restrictions, next_due, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, e.id, e.full_name, kind, ed, str(body.provider, 120), result, str(body.restrictions, 1000), next, authUser.name, nowIso).run();
    await audit("sst_exam", e.full_name, EXAM_KINDS[kind] + " · " + result);
    return json({ ok: true, id }, 200, cors);
  }

  // Entregas de dotación y EPP: la persona confirma desde su cuenta.
  if (p === "/api/sst/deliveries" && request.method === "POST") {
    const e = await env.DB.prepare("SELECT id, full_name, user_id FROM employee_records WHERE id = ?").bind(body.employeeId || "").first();
    if (!e) return json({ ok: false, error: "Elige la persona." }, 400, cors);
    const items = str(body.items, 600);
    const dd = date(body.deliveredOn) || today;
    if (items.length < 3) return json({ ok: false, error: "Escribe qué se entregó (prendas, tallas, elementos)." }, 400, cors);
    const kind = body.kind === "epp" ? "epp" : "dotacion";
    const id = D.makeId("sstdel");
    await env.DB.prepare("INSERT INTO sst_deliveries (id, employee_id, employee_name, user_id, kind, delivered_on, items, delivered_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, e.id, e.full_name, e.user_id || null, kind, dd, items, authUser.name, nowIso).run();
    await audit("sst_delivery", e.full_name, (kind === "epp" ? "EPP: " : "Dotación: ") + items.slice(0, 150));
    if (e.user_id) await D.notify(authUser, [e.user_id], { kind: "sst", title: (kind === "epp" ? "Te entregaron elementos de protección" : "Te entregaron dotación") + " · confirma que los recibiste", body: items.slice(0, 200), section: "sst", refId: id }).catch(() => {});
    return json({ ok: true, id }, 200, cors);
  }

  // Actas de comités
  if (p === "/api/sst/meetings" && request.method === "POST") {
    const md = date(body.meetingDate);
    const minutes = str(body.minutes, 6000);
    if (!BODIES[body.body] || !md || minutes.length < 10) return json({ ok: false, error: "Elige el comité, la fecha y escribe el acta." }, 400, cors);
    const id = D.makeId("sstmtg");
    await env.DB.prepare("INSERT INTO sst_meetings (id, body, meeting_date, attendees, minutes, commitments, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, body.body, md, str(body.attendees, 600), minutes, str(body.commitments, 2000), authUser.name, nowIso).run();
    await audit("sst_meeting", BODIES[body.body] + " · " + md, minutes.slice(0, 150));
    return json({ ok: true, id }, 200, cors);
  }

  // Autoevaluación de estándares mínimos
  if (p === "/api/sst/standards" && request.method === "PUT") {
    const key = String(body.key || "");
    if (!STANDARDS.some(([k]) => k === key)) return json({ ok: false, error: "Estándar no válido." }, 400, cors);
    const status = ["pendiente", "cumple", "no_cumple", "no_aplica"].includes(body.status) ? body.status : "pendiente";
    await env.DB.prepare("INSERT INTO sst_standards (year, key, status, notes, updated_by_name, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(year, key) DO UPDATE SET status = excluded.status, notes = excluded.notes, updated_by_name = excluded.updated_by_name, updated_at = excluded.updated_at")
      .bind(year, key, status, str(body.notes, 1000), authUser.name, nowIso).run();
    await audit("sst_standard", STANDARDS.find(([k]) => k === key)[1].slice(0, 80), year + " · " + status);
    return json({ ok: true }, 200, cors);
  }
  return json({ ok: false, error: "Ruta no encontrada." }, 404, cors);
}

export async function sstAttachmentLabel(env, id) {
  const pre = String(id).split("_")[0];
  const q = { sstinc: "SELECT kind || ' · ' || occurred_at AS l FROM sst_incidents WHERE id = ?", sstact: "SELECT title AS l FROM sst_activities WHERE id = ?", sstexm: "SELECT employee_name || ' · examen ' || exam_date AS l FROM sst_exams WHERE id = ?", sstmtg: "SELECT body || ' · ' || meeting_date AS l FROM sst_meetings WHERE id = ?", sstrsk: "SELECT hazard AS l FROM sst_risks WHERE id = ?", sstdel: "SELECT employee_name || ' · entrega ' || delivered_on AS l FROM sst_deliveries WHERE id = ?" }[pre];
  if (!q) return null;
  return (await env.DB.prepare(q).bind(id).first())?.l || null;
}
