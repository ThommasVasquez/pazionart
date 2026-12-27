// Ficha completa: solicitudes con aprobación, plan de carrera (metas y ruta por cargo) y reconocimientos.
const REQUEST_KINDS = {
  permiso: "Permiso",
  cambio_turno: "Cambio de turno",
  datos_bancarios: "Cambio de cuenta de pago",
  datos_personales: "Actualizar mis datos",
  otro: "Otra solicitud",
};
const VALUES = ["Servicio excepcional", "Trabajo en equipo", "Iniciativa", "Buena actitud", "Compromiso", "Liderazgo", "Aprendizaje"];
const SOURCES = { equipo: "Del equipo", huesped: "De un huésped", direccion: "De Dirección" };
const PERSONAL_FIELDS = { phone: "Teléfono", email: "Correo", address: "Dirección", emergency_name: "Contacto de emergencia", emergency_phone: "Teléfono de emergencia" };
const BANK_TYPES = ["ahorros", "corriente", "nequi", "daviplata"];

function parse(s, d) {
  try {
    return s ? JSON.parse(s) : d;
  } catch {
    return d;
  }
}

export async function handleCareer(request, env, url, cors, authUser, D) {
  const json = D.json;
  const p = url.pathname;
  const nowIso = new Date().toISOString();
  const today = D.todayBogotaIso();
  const mgr = Boolean(authUser.canManagePayroll);
  const str = (v, k = 500) => String(v ?? "").trim().slice(0, k);
  const date = (v) => (D.isIsoDate(v) ? v : null);
  const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
  const audit = (action, label, details = "") => D.logAudit(env, authUser, { action, category: "payroll", targetLabel: label, details }).catch(() => {});
  const body = request.method === "GET" ? {} : await request.json().catch(() => ({}));
  const me = await env.DB.prepare("SELECT * FROM employee_records WHERE user_id = ? AND status != 'retirado'").bind(authUser.id).first();
  const goalsOut = (g) => ({ id: g.id, employeeId: g.employee_id, employeeName: g.employee_name, reviewId: g.review_id, title: g.title, dueDate: g.due_date, status: g.status, progress: g.progress, note: g.employee_note, createdBy: g.created_by_name, updatedAt: g.updated_at });
  const reqOut = (r) => ({ id: r.id, employeeId: r.employee_id, employeeName: r.employee_name, kind: r.kind, kindLabel: REQUEST_KINDS[r.kind] || r.kind, data: parse(r.data_json, {}), status: r.status, response: r.response, decidedBy: r.decided_by_name, decidedAt: r.decided_at, createdAt: r.created_at });
  const recOut = (r) => ({ id: r.id, employeeId: r.employee_id, employeeName: r.employee_name, fromName: r.from_name, source: r.source, sourceLabel: SOURCES[r.source] || r.source, value: r.value, message: r.message, createdAt: r.created_at });

  // Capacitaciones sugeridas para el cargo al que apunta la persona (o el suyo), que aún no hizo.
  async function suggested(emp, target) {
    const roles = [target, emp.job_title].map((x) => String(x || "").trim().toLowerCase()).filter(Boolean);
    const trainings = await all("SELECT id, title, kind, hours, required_json, modality FROM trainings WHERE archived = 0 AND modality = 'virtual'");
    const mine = new Set((await all("SELECT training_id FROM training_attendance WHERE employee_id = ?", emp.id)).map((r) => r.training_id));
    return trainings.filter((t) => !mine.has(t.id)).map((t) => {
      const req = parse(t.required_json, {});
      const forRole = (req.jobTitles || []).find((j) => roles.includes(String(j).toLowerCase()));
      return { id: t.id, title: t.title, hours: t.hours, reason: forRole ? (String(forRole).toLowerCase() === String(target || "").toLowerCase() ? "Para el cargo de " + forRole : "Para tu cargo") : "Abierta a todo el equipo" , priority: forRole ? 0 : 1 };
    }).sort((a, b) => a.priority - b.priority).slice(0, 12);
  }

  if (p === "/api/career/me" && request.method === "GET") {
    if (!me) return json({ ok: true, none: true, requestKinds: REQUEST_KINDS, values: VALUES, team: [] }, 200, cors);
    const [requests, goals, plan, recs, shifts, team] = await Promise.all([
      all("SELECT * FROM employee_requests WHERE employee_id = ? ORDER BY created_at DESC LIMIT 50", me.id),
      all("SELECT * FROM career_goals WHERE employee_id = ? ORDER BY CASE status WHEN 'en_curso' THEN 0 ELSE 1 END, COALESCE(due_date, '9999') LIMIT 50", me.id),
      env.DB.prepare("SELECT * FROM career_plans WHERE employee_id = ?").bind(me.id).first(),
      all("SELECT * FROM recognitions WHERE employee_id = ? ORDER BY created_at DESC LIMIT 60", me.id),
      all("SELECT id, shift_date, start_time, end_time FROM staff_shifts WHERE employee_id = ? AND shift_date >= ? ORDER BY shift_date, start_time LIMIT 40", me.id, today).catch(() => []),
      all("SELECT id, full_name, job_title FROM employee_records WHERE status != 'retirado' AND user_id IS NOT NULL AND id != ? ORDER BY full_name", me.id),
    ]);
    return json({
      ok: true, today, requestKinds: REQUEST_KINDS, values: VALUES, personalFields: PERSONAL_FIELDS,
      requests: requests.map(reqOut), goals: goals.map(goalsOut), recognitions: recs.map(recOut),
      plan: { currentRole: me.job_title || "", targetRole: plan?.target_role || "", notes: plan?.notes || "", updatedBy: plan?.updated_by_name || "" },
      suggested: await suggested(me, plan?.target_role),
      shifts, team: team.map((t) => ({ id: t.id, name: t.full_name, jobTitle: t.job_title })),
      current: { phone: me.phone, email: me.email, address: me.address, emergency_name: me.emergency_name, emergency_phone: me.emergency_phone, bank: me.bank_name ? me.bank_name + " ••••" + String(me.bank_account_number || "").slice(-4) : "" },
    }, 200, cors);
  }

  // ---- Solicitudes ----
  if (p === "/api/career/requests" && request.method === "POST") {
    if (!me) return json({ ok: false, error: "Todavía no tienes ficha laboral." }, 400, cors);
    const kind = REQUEST_KINDS[body.kind] ? body.kind : null;
    if (!kind) return json({ ok: false, error: "Elige qué quieres solicitar." }, 400, cors);
    const d = body.data || {};
    let data;
    if (kind === "permiso") {
      const from = date(d.from), to = date(d.to) || from;
      if (!from || to < from) return json({ ok: false, error: "Elige la fecha del permiso." }, 400, cors);
      const reason = str(d.reason, 600);
      if (reason.length < 5) return json({ ok: false, error: "Cuéntale a Dirección el motivo." }, 400, cors);
      data = { from, to, partial: Boolean(d.partial), hours: str(d.hours, 40), paid: Boolean(d.paid), reason };
    } else if (kind === "cambio_turno") {
      const shift = await env.DB.prepare("SELECT * FROM staff_shifts WHERE id = ? AND employee_id = ?").bind(str(d.shiftId, 60), me.id).first();
      if (!shift || shift.shift_date < today) return json({ ok: false, error: "Elige uno de tus próximos turnos." }, 400, cors);
      const mate = d.colleagueId ? await env.DB.prepare("SELECT id, full_name, user_id FROM employee_records WHERE id = ? AND status != 'retirado'").bind(str(d.colleagueId, 60)).first() : null;
      data = { shiftId: shift.id, shift: shift.shift_date + " " + shift.start_time + "–" + shift.end_time, colleagueId: mate?.id || null, colleague: mate?.full_name || "", reason: str(d.reason, 600) };
      if (mate?.user_id) await D.notify(authUser, [mate.user_id], { kind: "payroll", title: me.full_name + " pidió que cubras su turno", body: data.shift + " · Dirección lo aprueba.", section: "myrecord" }).catch(() => {});
    } else if (kind === "datos_bancarios") {
      const bank = str(d.bank, 60), type = BANK_TYPES.includes(d.type) ? d.type : null, number = str(d.number, 30).replace(/[^\d]/g, "");
      if (!bank || !type || number.length < 6) return json({ ok: false, error: "Completa banco, tipo y número de cuenta." }, 400, cors);
      data = { bank, type, number };
    } else if (kind === "datos_personales") {
      data = Object.fromEntries(Object.keys(PERSONAL_FIELDS).filter((k) => str(d[k], 200)).map((k) => [k, str(d[k], 200)]));
      if (!Object.keys(data).length) return json({ ok: false, error: "Escribe al menos un dato nuevo." }, 400, cors);
    } else {
      const text = str(d.text, 1500);
      if (text.length < 5) return json({ ok: false, error: "Escribe tu solicitud." }, 400, cors);
      data = { text };
    }
    const id = D.makeId("req");
    await env.DB.prepare("INSERT INTO employee_requests (id, employee_id, employee_name, user_id, kind, data_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, me.id, me.full_name, authUser.id, kind, JSON.stringify(data), nowIso).run();
    await audit("request_created", me.full_name, REQUEST_KINDS[kind]);
    await D.notifyManagers(authUser, { kind: "payroll", urgent: kind === "datos_bancarios", title: "Solicitud de " + me.full_name + ": " + REQUEST_KINDS[kind].toLowerCase(), body: "Revísala en Talento humano › Solicitudes.", section: "talent", refId: id }).catch(() => {});
    return json({ ok: true, id }, 200, cors);
  }
  const rq = p.match(/^\/api\/career\/requests\/([a-z0-9_]+)\/(cancel|decide)$/);
  if (rq && request.method === "POST") {
    const r = await env.DB.prepare("SELECT * FROM employee_requests WHERE id = ?").bind(rq[1]).first();
    if (!r) return json({ ok: false, error: "No existe esa solicitud." }, 404, cors);
    if (r.status !== "pendiente") return json({ ok: false, error: "Esa solicitud ya se resolvió." }, 409, cors);
    if (rq[2] === "cancel") {
      if (r.user_id !== authUser.id) return json({ ok: false, error: "No es tuya." }, 403, cors);
      await env.DB.prepare("UPDATE employee_requests SET status = 'cancelada', decided_at = ? WHERE id = ?").bind(nowIso, r.id).run();
      return json({ ok: true }, 200, cors);
    }
    if (!mgr) return json({ ok: false, error: "Solo quien lleva la nómina aprueba solicitudes." }, 403, cors);
    if (r.user_id === authUser.id && !authUser.canManagePermissions) return json({ ok: false, error: "Otra persona de Dirección debe aprobar tu propia solicitud." }, 403, cors);
    const approve = Boolean(body.approve), response = str(body.response, 600);
    if (!approve && response.length < 3) return json({ ok: false, error: "Cuéntale por qué no se aprueba." }, 400, cors);
    const d = parse(r.data_json, {});
    const stmts = [env.DB.prepare("UPDATE employee_requests SET status = ?, response = ?, decided_by_name = ?, decided_at = ? WHERE id = ?").bind(approve ? "aprobada" : "rechazada", response, authUser.name, nowIso, r.id)];
    let applied = "";
    if (approve) {
      if (r.kind === "datos_bancarios") {
        stmts.push(env.DB.prepare("UPDATE employee_records SET bank_name = ?, bank_account_type = ?, bank_account_number = ?, updated_by = ?, updated_at = ? WHERE id = ?").bind(d.bank, d.type, d.number, authUser.id, nowIso, r.employee_id));
        applied = "Se actualizó la cuenta de pago.";
      } else if (r.kind === "datos_personales") {
        const keys = Object.keys(d).filter((k) => PERSONAL_FIELDS[k]);
        if (keys.length) stmts.push(env.DB.prepare("UPDATE employee_records SET " + keys.map((k) => k + " = ?").join(", ") + ", updated_by = ?, updated_at = ? WHERE id = ?").bind(...keys.map((k) => d[k]), authUser.id, nowIso, r.employee_id));
        applied = "Se actualizaron tus datos.";
      } else if (r.kind === "permiso" && !d.partial) {
        const days = Math.round((Date.parse(d.to) - Date.parse(d.from)) / 864e5) + 1;
        stmts.push(env.DB.prepare("INSERT INTO payroll_novelties (id, employee_id, period_id, type, date_from, date_to, quantity, amount_cop, notes, status, requested_by, reviewed_by, reviewed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'aprobada', ?, ?, ?, ?, ?)")
          .bind(D.makeId("nov"), r.employee_id, D.payrollPeriodOf(d.from), d.paid ? "licencia_remunerada" : "licencia_no_remunerada", d.from, d.to, days, "[Solicitud] " + d.reason, r.user_id || authUser.id, authUser.id, nowIso, nowIso, nowIso));
        applied = "Quedó como novedad de nómina (" + days + (days === 1 ? " día" : " días") + (d.paid ? ", remunerado" : ", no remunerado") + ").";
      } else if (r.kind === "cambio_turno" && d.colleagueId) {
        const sh = await env.DB.prepare("SELECT id, shift_date FROM staff_shifts WHERE id = ? AND employee_id = ?").bind(d.shiftId, r.employee_id).first();
        if (sh) {
          stmts.push(env.DB.prepare("UPDATE staff_shifts SET employee_id = ? WHERE id = ?").bind(d.colleagueId, sh.id));
          applied = "El turno pasó a " + d.colleague + ".";
        }
      }
    }
    await env.DB.batch(stmts);
    await audit(approve ? "request_approved" : "request_rejected", r.employee_name, (REQUEST_KINDS[r.kind] || r.kind) + (applied ? " · " + applied : ""));
    if (r.user_id) await D.notify(authUser, [r.user_id], { kind: "payroll", title: (approve ? "Aprobada: " : "No aprobada: ") + (REQUEST_KINDS[r.kind] || r.kind).toLowerCase(), body: [applied, response].filter(Boolean).join(" · ") || "Mira el detalle en tu ficha.", section: "myrecord", refId: r.id }).catch(() => {});
    if (approve && r.kind === "cambio_turno" && d.colleagueId) {
      const mate = await env.DB.prepare("SELECT user_id FROM employee_records WHERE id = ?").bind(d.colleagueId).first();
      if (mate?.user_id) await D.notify(authUser, [mate.user_id], { kind: "payroll", title: "Ahora tienes el turno de " + r.employee_name, body: d.shift, section: "shifts" }).catch(() => {});
    }
    return json({ ok: true, applied }, 200, cors);
  }

  // ---- Metas: la persona actualiza su avance ----
  const gp = p.match(/^\/api\/career\/goals\/([a-z0-9_]+)\/progress$/);
  if (gp && request.method === "POST") {
    const g = await env.DB.prepare("SELECT * FROM career_goals WHERE id = ?").bind(gp[1]).first();
    if (!g || !me || g.employee_id !== me.id) return json({ ok: false, error: "Esa meta no es tuya." }, 403, cors);
    const progress = Math.max(0, Math.min(100, Math.round(Number(body.progress) || 0)));
    await env.DB.prepare("UPDATE career_goals SET progress = ?, employee_note = ?, updated_at = ? WHERE id = ?").bind(progress, str(body.note, 600), nowIso, g.id).run();
    if (progress === 100 && g.progress < 100) await D.notifyManagers(authUser, { kind: "payroll", title: g.employee_name + " completó una meta", body: g.title, section: "talent", refId: g.id }).catch(() => {});
    return json({ ok: true }, 200, cors);
  }
  // Inscribirse en una capacitación sugerida.
  const en = p.match(/^\/api\/career\/enroll\/([a-z0-9_]+)$/);
  if (en && request.method === "POST") {
    if (!me) return json({ ok: false, error: "Todavía no tienes ficha laboral." }, 400, cors);
    const t = await env.DB.prepare("SELECT id, title, due_days FROM trainings WHERE id = ? AND archived = 0 AND modality = 'virtual'").bind(en[1]).first();
    if (!t) return json({ ok: false, error: "Esa capacitación no está disponible." }, 404, cors);
    const due = new Date(Date.parse(today + "T12:00:00Z") + (t.due_days || 30) * 864e5).toISOString().slice(0, 10);
    await env.DB.prepare("INSERT OR IGNORE INTO training_attendance (training_id, employee_id, employee_name, user_id, due_date, assigned_at) VALUES (?, ?, ?, ?, ?, ?)").bind(t.id, me.id, me.full_name, authUser.id, due, nowIso).run();
    await audit("training_self_enroll", t.title, me.full_name);
    return json({ ok: true }, 200, cors);
  }

  // ---- Reconocimientos ----
  if (p === "/api/career/recognitions" && request.method === "POST") {
    const source = mgr && SOURCES[body.source] ? body.source : "equipo";
    const e = await env.DB.prepare("SELECT id, full_name, user_id FROM employee_records WHERE id = ? AND status != 'retirado'").bind(str(body.employeeId, 60)).first();
    if (!e) return json({ ok: false, error: "Elige a quién reconoces." }, 400, cors);
    if (me && e.id === me.id) return json({ ok: false, error: "No puedes reconocerte a ti mismo." }, 400, cors);
    const value = VALUES.includes(body.value) ? body.value : VALUES[0];
    const message = str(body.message, 600);
    if (message.length < 8) return json({ ok: false, error: "Cuenta qué hizo (mínimo 8 caracteres)." }, 400, cors);
    const fromName = source === "huesped" ? str(body.guestName, 80) || "Un huésped" : authUser.name;
    const id = D.makeId("rec");
    await env.DB.prepare("INSERT INTO recognitions (id, employee_id, employee_name, user_id, from_user_id, from_name, source, value, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, e.id, e.full_name, e.user_id, authUser.id, fromName, source, value, message, nowIso).run();
    await audit("recognition", e.full_name, value + " · " + SOURCES[source]);
    if (e.user_id) await D.notify(authUser, [e.user_id], { kind: "payroll", title: "🌟 " + (source === "huesped" ? fromName + " te felicitó" : fromName + " te reconoció") + ": " + value, body: message.slice(0, 140), section: "myrecord", refId: id }).catch(() => {});
    return json({ ok: true, id }, 200, cors);
  }

  // ---- Quien administra ----
  if (!mgr) return json({ ok: false, error: "Solo quien lleva la nómina." }, 403, cors);
  if (p === "/api/career" && request.method === "GET") {
    const [requests, goals, plans, recs, emps, reviews] = await Promise.all([
      all("SELECT * FROM employee_requests ORDER BY CASE status WHEN 'pendiente' THEN 0 ELSE 1 END, created_at DESC LIMIT 200"),
      all("SELECT * FROM career_goals ORDER BY employee_name, CASE status WHEN 'en_curso' THEN 0 ELSE 1 END, COALESCE(due_date, '9999') LIMIT 500"),
      all("SELECT * FROM career_plans"),
      all("SELECT * FROM recognitions ORDER BY created_at DESC LIMIT 100"),
      all("SELECT id, full_name, job_title, area FROM employee_records WHERE status != 'retirado' ORDER BY full_name"),
      all("SELECT id, employee_id, period_label, goals FROM performance_reviews WHERE status != 'borrador' AND goals != '' ORDER BY created_at DESC LIMIT 200"),
    ]);
    const jobTitles = [...new Set(emps.map((e) => e.job_title).filter(Boolean))].sort();
    return json({
      ok: true, today, requestKinds: REQUEST_KINDS, values: VALUES, sources: SOURCES,
      requests: requests.map(reqOut), goals: goals.map(goalsOut), recognitions: recs.map(recOut), jobTitles,
      employees: emps.map((e) => ({ id: e.id, name: e.full_name, jobTitle: e.job_title, area: e.area, plan: plans.find((x) => x.employee_id === e.id) || null, reviews: reviews.filter((r) => r.employee_id === e.id).map((r) => ({ id: r.id, period: r.period_label, goals: r.goals })) })),
    }, 200, cors);
  }
  if (p === "/api/career/goals" && request.method === "POST") {
    const e = await env.DB.prepare("SELECT id, full_name, user_id FROM employee_records WHERE id = ?").bind(str(body.employeeId, 60)).first();
    if (!e) return json({ ok: false, error: "Elige la persona." }, 400, cors);
    const titles = (Array.isArray(body.titles) ? body.titles : [body.title]).map((t) => str(t, 300)).filter((t) => t.length >= 3).slice(0, 10);
    if (!titles.length) return json({ ok: false, error: "Escribe la meta." }, 400, cors);
    await env.DB.batch(titles.map((t) => env.DB.prepare("INSERT INTO career_goals (id, employee_id, employee_name, review_id, title, due_date, created_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(D.makeId("goal"), e.id, e.full_name, str(body.reviewId, 60) || null, t, date(body.dueDate), authUser.name, nowIso, nowIso)));
    await audit("goal_created", e.full_name, titles.join(" · "));
    if (e.user_id) await D.notify(authUser, [e.user_id], { kind: "payroll", title: titles.length === 1 ? "Nueva meta: " + titles[0] : titles.length + " metas nuevas en tu plan de carrera", body: "Mira y actualiza tu avance en tu ficha laboral.", section: "myrecord" }).catch(() => {});
    return json({ ok: true }, 200, cors);
  }
  const gm = p.match(/^\/api\/career\/goals\/([a-z0-9_]+)$/);
  if (gm && request.method === "POST") {
    const g = await env.DB.prepare("SELECT * FROM career_goals WHERE id = ?").bind(gm[1]).first();
    if (!g) return json({ ok: false, error: "No existe esa meta." }, 404, cors);
    if (body.delete) {
      await env.DB.prepare("DELETE FROM career_goals WHERE id = ?").bind(g.id).run();
      return json({ ok: true }, 200, cors);
    }
    const status = ["en_curso", "lograda", "no_lograda"].includes(body.status) ? body.status : g.status;
    await env.DB.prepare("UPDATE career_goals SET title = ?, due_date = ?, status = ?, progress = ?, updated_at = ? WHERE id = ?").bind(str(body.title, 300) || g.title, body.dueDate === undefined ? g.due_date : date(body.dueDate), status, status === "lograda" ? 100 : g.progress, nowIso, g.id).run();
    return json({ ok: true }, 200, cors);
  }
  if (p === "/api/career/plans" && request.method === "POST") {
    const e = await env.DB.prepare("SELECT id, full_name, user_id FROM employee_records WHERE id = ?").bind(str(body.employeeId, 60)).first();
    if (!e) return json({ ok: false, error: "Elige la persona." }, 400, cors);
    const target = str(body.targetRole, 120);
    await env.DB.prepare("INSERT INTO career_plans (employee_id, target_role, notes, updated_by_name, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(employee_id) DO UPDATE SET target_role = excluded.target_role, notes = excluded.notes, updated_by_name = excluded.updated_by_name, updated_at = excluded.updated_at").bind(e.id, target, str(body.notes, 1500), authUser.name, nowIso).run();
    await audit("career_plan", e.full_name, target ? "Próximo cargo: " + target : "Plan actualizado");
    if (e.user_id && target) await D.notify(authUser, [e.user_id], { kind: "payroll", title: "Tu plan de carrera: " + target, body: "Mira las capacitaciones sugeridas en tu ficha laboral.", section: "myrecord" }).catch(() => {});
    return json({ ok: true }, 200, cors);
  }
  return json({ ok: false, error: "No encontrado." }, 404, cors);
}
