// Talento humano: inducción y capacitaciones, evaluaciones de desempeño y documentos con firma electrónica.

const TRAINING_KINDS = { induccion: "Inducción", reinduccion: "Reinducción", capacitacion: "Capacitación", sst: "Capacitación en SST", manipulacion: "Manipulación de alimentos" };
const DOC_KINDS = { contrato: "Contrato de trabajo", otrosi: "Otrosí", politica: "Política", reglamento: "Reglamento interno", carta: "Carta o memorando", acuerdo: "Acuerdo de confidencialidad", otro: "Otro documento" };
const CRITERIA = [
  ["calidad", "Calidad del trabajo"], ["servicio", "Servicio al huésped y al cliente"], ["equipo", "Trabajo en equipo"], ["puntualidad", "Puntualidad y cumplimiento"],
  ["iniciativa", "Iniciativa y solución de problemas"], ["normas", "Cumplimiento de normas, higiene y SST"], ["comunicacion", "Comunicación"]
];
const normDoc = (s) => String(s || "").replace(/\D/g, "");
const MATERIAL_TYPES = { "application/pdf": "pdf", "video/mp4": "video", "video/webm": "video", "video/quicktime": "video", "image/jpeg": "imagen", "image/png": "imagen", "image/webp": "imagen" };
/** Id de un video de YouTube, o null. */
function youtubeId(u) {
  const m = String(u || "").match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? m[1] : null;
}
const isVideo = (m) => m.kind === "video" || m.kind === "youtube";
const SURVEY_LABELS = ["", "Mala", "Regular", "Buena", "Muy buena", "Excelente"];
const parse = (s, d) => { try { return JSON.parse(s || ""); } catch { return d; } };
/** Fecha ISO + n meses (el día se ajusta al último del mes si no existe). */
function addMonthsIso(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return t.getUTCFullYear() + "-" + String(t.getUTCMonth() + 1).padStart(2, "0") + "-" + String(Math.min(d, last)).padStart(2, "0");
}
function addDaysIso(iso, n) {
  const t = new Date(iso + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
const daysBetween = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
/** ¿La capacitación es obligatoria para esta persona? */
function requiredFor(t, e) {
  const r = parse(t.required_json, {}) || {};
  if (t.archived) return false;
  if (r.all) return true;
  return (r.areas || []).includes(e.area) || (r.jobTitles || []).includes(e.job_title);
}
const hasRequirement = (t) => { const r = parse(t.required_json, {}) || {}; return Boolean(r.all || (r.areas || []).length || (r.jobTitles || []).length); };
/** Material para quien la presenta: sin respuestas de las preguntas del video. */
const publicMaterial = (m) => ({ kind: m.kind, title: m.title, url: m.url || null, fileType: m.fileType || null, videoId: m.videoId || null, checkpoints: (m.checkpoints || []).map((c) => ({ at: c.at, q: c.q, options: c.options })) });
function cleanCheckpoints(list) {
  return (Array.isArray(list) ? list : []).map((c) => ({ at: Math.max(1, Math.round(Number(c.at) || 0)), q: String(c.q || "").trim().slice(0, 300), options: (Array.isArray(c.options) ? c.options : []).map((o) => String(o || "").trim().slice(0, 150)).filter(Boolean).slice(0, 5), answer: Number(c.answer) }))
    .filter((c) => c.q && c.options.length >= 2 && Number.isInteger(c.answer) && c.answer >= 0 && c.answer < c.options.length).sort((a, b) => a.at - b.at).slice(0, 20);
}
/** Estado de una persona en una capacitación virtual: qué le falta para poder firmar. */
function virtualProgress(t, a) {
  const materials = parse(t.materials_json, []);
  const quiz = parse(t.quiz_json, []);
  const viewed = parse(a.viewed_json, []);
  const allViewed = materials.every((_, i) => viewed.includes(i));
  const passed = !quiz.length || (a.score != null && a.score >= t.pass_score);
  return { materials, quiz, viewed, allViewed, passed, canSign: allViewed && passed };
}
/** Estado de cumplimiento de una inscripción. */
function attendanceState(a, today) {
  if (a.signed_at) {
    if (a.expires_on && a.expires_on < today) return "vencida";
    if (a.expires_on && daysBetween(today, a.expires_on) <= 30) return "por_vencer";
    return "vigente";
  }
  return a.due_date && a.due_date < today ? "atrasada" : "pendiente";
}

/** Tarea diaria: inscribe a quien le toca por cargo, renueva las vencidas y recuerda plazos. */
export async function talentDaily(env, D) {
  const today = D.todayBogotaIso();
  const nowIso = new Date().toISOString();
  const sys = { id: "talent", name: "Capacitaciones" };
  const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
  const trainings = await all("SELECT * FROM trainings WHERE archived = 0");
  const emps = await all("SELECT id, user_id, full_name, area, job_title FROM employee_records WHERE status != 'retirado'");
  const att = await all("SELECT a.*, t.title, t.due_days, t.validity_months FROM training_attendance a JOIN trainings t ON t.id = a.training_id WHERE t.archived = 0");
  const enrolled = new Set(att.map((a) => a.training_id + "|" + a.employee_id));
  const notes = [];
  const push = (uid, n) => uid && notes.push([uid, n]);
  // 1. Obligatorias por cargo, área o todo el equipo: inscribir a quien falte (p. ej. quien acaba de entrar).
  const stmts = [];
  for (const t of trainings.filter((x) => x.modality === "virtual" && hasRequirement(x))) {
    for (const e of emps.filter((x) => requiredFor(t, x) && !enrolled.has(t.id + "|" + x.id))) {
      const due = addDaysIso(today, t.due_days || 30);
      stmts.push(env.DB.prepare("INSERT OR IGNORE INTO training_attendance (training_id, employee_id, employee_name, user_id, due_date, assigned_at) VALUES (?, ?, ?, ?, ?, ?)").bind(t.id, e.id, e.full_name, e.user_id || null, due, nowIso));
      push(e.user_id, { title: "Nueva capacitación obligatoria: " + t.title, body: "Hazla antes del " + due + " en tu ficha laboral.", refId: t.id });
    }
  }
  // 2. Vencidas: se reinician para renovarlas. 3. Por vencer y plazos: recordatorios una sola vez por etapa.
  const late = [];
  for (const a of att) {
    if (a.signed_at && a.expires_on) {
      if (a.expires_on <= today) {
        const due = addDaysIso(today, a.due_days || 30);
        stmts.push(env.DB.prepare("UPDATE training_attendance SET signed_at = NULL, viewed_json = '[]', score = NULL, attempts = 0, restarts = 0, progress_json = '{}', quiz_session_json = '{}', rating = NULL, feedback = '', due_date = ?, assigned_at = ?, reminded = '', cert_number = '', cert_code = '', expires_on = NULL WHERE training_id = ? AND employee_id = ?").bind(due, nowIso, a.training_id, a.employee_id));
        push(a.user_id, { title: "Renueva tu capacitación: " + a.title, body: "Se venció tu certificado. Hazla de nuevo antes del " + due + ".", refId: a.training_id, urgent: true });
      } else if (daysBetween(today, a.expires_on) <= 30 && a.reminded !== "vence:" + a.expires_on) {
        stmts.push(env.DB.prepare("UPDATE training_attendance SET reminded = ? WHERE training_id = ? AND employee_id = ?").bind("vence:" + a.expires_on, a.training_id, a.employee_id));
        push(a.user_id, { title: "Tu capacitación vence pronto: " + a.title, body: "Vence el " + a.expires_on + ". Ese día se abre de nuevo para que la renueves.", refId: a.training_id });
      }
      continue;
    }
    if (a.signed_at || !a.due_date) continue;
    const d = daysBetween(today, a.due_date);
    const stage = d < 0 ? "atrasada" : d === 0 ? "hoy" : d <= 3 ? "d3" : d <= 7 ? "d7" : "";
    if (d < 0) late.push(a);
    if (!stage || a.reminded === stage || (stage === "atrasada" && a.reminded.startsWith("atrasada") && new Date().getUTCDay() !== 1)) continue;
    stmts.push(env.DB.prepare("UPDATE training_attendance SET reminded = ? WHERE training_id = ? AND employee_id = ?").bind(stage, a.training_id, a.employee_id));
    push(a.user_id, { title: (d < 0 ? "Atrasada: " : d === 0 ? "Hoy vence: " : "Te quedan " + d + " días: ") + a.title, body: d < 0 ? "Debías terminarla el " + a.due_date + ". Hazla cuanto antes." : "Termínala en tu ficha laboral antes del " + a.due_date + ".", refId: a.training_id, urgent: d <= 0 });
  }
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  for (const [uid, n] of notes) await D.notifyUsers(env, sys, [uid], { kind: "payroll", section: "myrecord", ...n }).catch(() => {});
  // Los lunes, a quien administra: resumen de atrasadas.
  if (late.length && new Date().getUTCDay() === 1) {
    const ids = await D.managerIds(env);
    const names = Array.from(new Set(late.map((a) => a.employee_name)));
    await D.notifyUsers(env, sys, ids, { kind: "payroll", section: "talent", title: late.length + " capacitaciones atrasadas", body: names.slice(0, 8).join(", ") + (names.length > 8 ? " y " + (names.length - 8) + " más" : "") }).catch(() => {});
  }
  return { notes: notes.length, late: late.length };
}

export async function handleTalent(request, env, url, cors, authUser, D) {
  const json = D.json;
  const p = url.pathname;
  const nowIso = new Date().toISOString();
  const today = D.todayBogotaIso();
  const mgr = Boolean(authUser.canManagePayroll);
  const ip = String(request.headers.get("CF-Connecting-IP") || "").slice(0, 64);
  const ua = String(request.headers.get("User-Agent") || "").slice(0, 200);
  const str = (v, k = 500) => String(v ?? "").trim().slice(0, k);
  const date = (v) => (D.isIsoDate(v) ? v : null);
  const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
  const audit = (action, label, details = "") => D.logAudit(env, authUser, { action, category: "payroll", targetLabel: label, details }).catch(() => {});
  const isJson = (request.headers.get("Content-Type") || "").includes("json");
  const body = request.method === "GET" || !isJson ? {} : await request.json().catch(() => ({}));
  const me = await env.DB.prepare("SELECT id, full_name, document_number FROM employee_records WHERE user_id = ? AND status != 'retirado'").bind(authUser.id).first().catch(() => null);

  // ---- Lo de cada persona ----
  // Mi vida laboral: todo lo de la persona en un solo lugar (pendientes, línea de tiempo y documentos).
  if (p === "/api/talent/me/life" && request.method === "GET") {
    const e = await env.DB.prepare("SELECT * FROM employee_records WHERE user_id = ? ORDER BY CASE status WHEN 'activo' THEN 0 ELSE 1 END LIMIT 1").bind(authUser.id).first();
    if (!e) return json({ ok: true, life: null }, 200, cors);
    const [att, comps, docs, reviews, exams, deliveries, vac, recs, reqs, goals, creds] = await Promise.all([
      all("SELECT a.training_id, a.signed_at, a.due_date, a.expires_on, a.cert_code, a.score, t.title, t.modality, t.archived, t.validity_months FROM training_attendance a JOIN trainings t ON t.id = a.training_id WHERE a.employee_id = ?", e.id),
      all("SELECT c.completed_at, c.score, c.hours, c.expires_on, c.cert_number, c.cert_code, t.title FROM training_completions c JOIN trainings t ON t.id = c.training_id WHERE c.employee_id = ? ORDER BY c.completed_at DESC LIMIT 200", e.id),
      all("SELECT id, kind, title, status, signed_at, issued_number, issued_code, due_date, created_at FROM sign_documents WHERE employee_id = ? AND status != 'anulado' ORDER BY created_at DESC LIMIT 100", e.id),
      all("SELECT id, period_label, reviewer_name, overall, status, employee_signed_at, created_at FROM performance_reviews WHERE employee_id = ? AND status != 'borrador' ORDER BY created_at DESC LIMIT 50", e.id),
      all("SELECT kind, exam_date, result, next_due FROM sst_exams WHERE employee_id = ? ORDER BY exam_date DESC LIMIT 30", e.id).catch(() => []),
      all("SELECT id, kind, delivered_on, items, ack_at FROM sst_deliveries WHERE employee_id = ? ORDER BY delivered_on DESC LIMIT 50", e.id).catch(() => []),
      all("SELECT date_from, date_to, quantity FROM payroll_novelties WHERE employee_id = ? AND type = 'vacaciones' AND status = 'aprobada' ORDER BY date_from DESC LIMIT 30", e.id).catch(() => []),
      all("SELECT from_name, source, value, message, created_at FROM recognitions WHERE employee_id = ? ORDER BY created_at DESC LIMIT 100", e.id).catch(() => []),
      all("SELECT kind, status, created_at, decided_at FROM employee_requests WHERE employee_id = ? ORDER BY created_at DESC LIMIT 100", e.id).catch(() => []),
      all("SELECT title, due_date, status, progress, updated_at FROM career_goals WHERE employee_id = ?", e.id).catch(() => []),
      all("SELECT title, expires_on FROM employee_credentials WHERE employee_id = ? AND archived = 0 AND expires_on IS NOT NULL", e.id).catch(() => []),
    ]);
    const todo = [];
    for (const a of att) {
      if (a.archived) continue;
      const st = attendanceState({ ...a }, today);
      if (!a.signed_at) todo.push({ kind: "training", urgent: st === "atrasada", date: a.due_date, title: (a.modality === "virtual" ? "Hacer la capacitación: " : "Firmar asistencia: ") + a.title, section: "mine" });
      else if (a.expires_on && daysBetween(today, a.expires_on) <= 30) todo.push({ kind: "training", urgent: a.expires_on < today, date: a.expires_on, title: "Renovar: " + a.title, section: "mine" });
    }
    for (const d of docs) if (d.status === "pendiente") todo.push({ kind: "doc", urgent: Boolean(d.due_date && d.due_date < today), date: d.due_date, title: "Firmar: " + d.title, section: "mine" });
    for (const r of reviews) if (r.status === "enviada" && !r.employee_signed_at) todo.push({ kind: "review", urgent: false, date: null, title: "Revisar y firmar tu evaluación " + r.period_label, section: "mine" });
    for (const d of deliveries) if (!d.ack_at) todo.push({ kind: "delivery", urgent: false, date: d.delivered_on, title: "Confirmar que recibiste: " + d.items, section: "#dotacion" });
    const lastExam = exams[0];
    if (lastExam?.next_due && daysBetween(today, lastExam.next_due) <= 45) todo.push({ kind: "exam", urgent: lastExam.next_due < today, date: lastExam.next_due, title: "Examen médico periódico", section: "#vencimientos" });
    for (const c of creds) if (daysBetween(today, c.expires_on) <= 30) todo.push({ kind: "credential", urgent: c.expires_on < today, date: c.expires_on, title: (c.expires_on < today ? "Se venció: " : "Renovar: ") + c.title, section: "#vencimientos" });
    if (e.end_date && e.status !== "retirado" && daysBetween(today, e.end_date) <= 45 && e.end_date >= today) todo.push({ kind: "contract", urgent: false, date: e.end_date, title: "Tu contrato vence: habla con Dirección", section: null });
    todo.sort((x, y) => Number(y.urgent) - Number(x.urgent) || String(x.date || "9999").localeCompare(String(y.date || "9999")));
    const events = [{ date: e.start_date, kind: "start", title: "Ingresaste a Pazionart", detail: [e.job_title, e.area].filter(Boolean).join(" · ") }];
    const startY = Number(e.start_date.slice(0, 4));
    for (let y = startY + 1; y <= Number(today.slice(0, 4)); y++) {
      const d = y + e.start_date.slice(4);
      if (d <= today && (!e.exit_date || d <= e.exit_date)) events.push({ date: d, kind: "anniversary", title: (y - startY) + (y - startY === 1 ? " año" : " años") + " en Pazionart", detail: "" });
    }
    for (const c of comps) events.push({ date: c.completed_at.slice(0, 10), kind: "training", title: "Terminaste " + c.title, detail: [c.hours ? c.hours + " h" : "", c.score != null ? c.score + "%" : "", c.cert_number].filter(Boolean).join(" · "), certCode: c.cert_code });
    for (const d of docs) if (d.signed_at) events.push({ date: d.signed_at.slice(0, 10), kind: "doc", title: "Firmaste " + d.title, detail: d.issued_number || "" });
    for (const r of reviews) events.push({ date: r.created_at.slice(0, 10), kind: "review", title: "Evaluación de desempeño " + r.period_label, detail: (r.overall ? Math.round(r.overall * 10) / 10 + " de 5 · " : "") + "por " + r.reviewer_name });
    for (const x of exams) events.push({ date: x.exam_date, kind: "exam", title: "Examen médico " + x.kind, detail: x.result === "apto" ? "Apto" : x.result === "apto_restricciones" ? "Apto con recomendaciones" : x.result });
    for (const d of deliveries) events.push({ date: d.delivered_on, kind: "delivery", title: d.kind === "dotacion" ? "Recibiste dotación" : "Recibiste elementos de protección", detail: d.items });
    for (const v of vac) events.push({ date: v.date_from, kind: "vacation", title: "Vacaciones", detail: v.quantity + " días" + (v.date_to ? " hasta " + v.date_to : "") });
    for (const r of recs) events.push({ date: r.created_at.slice(0, 10), kind: "recognition", title: "Reconocimiento: " + r.value, detail: "«" + r.message + "» — " + r.from_name });
    for (const g of goals) if (g.status === "lograda") events.push({ date: g.updated_at.slice(0, 10), kind: "goal", title: "Lograste tu meta", detail: g.title });
    for (const g of goals) if (g.status === "en_curso" && g.due_date && daysBetween(today, g.due_date) <= 21) todo.push({ kind: "goal", urgent: g.due_date < today, date: g.due_date, title: "Meta: " + g.title + " (" + g.progress + "%)", section: "career" });
        if (e.exit_date && e.status === "retirado") events.push({ date: e.exit_date, kind: "exit", title: "Terminó tu vínculo", detail: e.exit_reason || "" });
    events.sort((x, y) => y.date.localeCompare(x.date));
    todo.sort((x, y) => Number(y.urgent) - Number(x.urgent) || String(x.date || "9999").localeCompare(String(y.date || "9999")));
    const certs = comps.filter((c) => c.cert_code).map((c) => ({ title: c.title, number: c.cert_number, code: c.cert_code, date: c.completed_at.slice(0, 10), expiresOn: c.expires_on, vigente: !c.expires_on || c.expires_on >= today }));
    // Solo el certificado más reciente de cada capacitación cuenta como vigente.
    const seenT = new Set();
    for (const c of certs) { if (seenT.has(c.title)) c.vigente = false; seenT.add(c.title); }
    const totalHours = Math.round(comps.reduce((x, c) => x + (Number(c.hours) || 0), 0) * 10) / 10;
    const signedReviews = reviews.filter((r) => r.overall);
    return json({ ok: true, life: {
      today, todo: todo.slice(0, 30), events: events.slice(0, 300), certs,
      docs: docs.map((d) => ({ id: d.id, kind: DOC_KINDS[d.kind] || d.kind, title: d.title, status: d.status, signedAt: d.signed_at, number: d.issued_number, code: d.issued_code })),
      reviews: reviews.map((r) => ({ id: r.id, period: r.period_label, overall: r.overall, reviewer: r.reviewer_name, status: r.status, signedAt: r.employee_signed_at, date: r.created_at.slice(0, 10) })),
      stats: { recognitions: recs.length, goalsDone: goals.filter((g) => g.status === "lograda").length, goalsOpen: goals.filter((g) => g.status === "en_curso").length, requestsPending: reqs.filter((r) => r.status === "pendiente").length, trainings: comps.length, hours: totalHours, certsValid: certs.filter((c) => c.vigente).length, lastReview: signedReviews[0]?.overall ?? null, docsSigned: docs.filter((d) => d.signed_at).length },
      employment: { status: e.status, startDate: e.start_date, endDate: e.end_date, contractType: e.contract_type, jobTitle: e.job_title, area: e.area }
    } }, 200, cors);
  }
  // Certificado laboral con QR, al instante (con o sin salario).
  if (p === "/api/talent/me/work-certificate" && request.method === "POST") {
    const e = await env.DB.prepare("SELECT * FROM employee_records WHERE user_id = ? ORDER BY CASE status WHEN 'activo' THEN 0 ELSE 1 END LIMIT 1").bind(authUser.id).first();
    if (!e) return json({ ok: false, error: "Todavía no tienes ficha laboral." }, 404, cors);
    if (!e.document_number) return json({ ok: false, error: "Tu ficha no tiene número de documento. Pídele a Dirección que lo agregue." }, 400, cors);
    const withPay = Boolean(body.salary) && Number(e.monthly_pay_cop) > 0;
    const contract = { indefinido: "a término indefinido", fijo: "a término fijo", obra: "por obra o labor", prestacion: "de prestación de servicios", aprendizaje: "de aprendizaje" }[e.contract_type] || e.contract_type;
    const active = e.status !== "retirado";
    const values = { holder: e.full_name, docType: e.document_type || "CC", doc: e.document_number, jobTitle: e.job_title || "", contract, start: e.start_date, end: active ? null : e.exit_date, active, pay: withPay ? Number(e.monthly_pay_cop) : null, prestacion: e.contract_type === "prestacion", issuedOn: today };
    const fmtCop = (n) => "$" + Math.round(n).toLocaleString("es-CO");
    const summary = [["Persona", e.full_name], ["Documento", values.docType + " ••••" + String(values.doc).slice(-4)], ["Cargo", values.jobTitle || "—"], ["Contrato", contract], ["Desde", e.start_date], ["Hasta", active ? "Vigente" : e.exit_date || "—"], ...(withPay ? [[values.prestacion ? "Honorarios mensuales" : "Salario mensual", fmtCop(values.pay)]] : []), ["Expedido", today]];
    const issued = await D.issueDocument(env, authUser, { kind: "laboral", refKey: "laboral:" + e.id + ":" + (withPay ? "s" : "n") + ":" + today, title: "Certificado laboral · " + e.full_name, holderName: e.full_name, summary, values });
    await audit("work_certificate", e.full_name, withPay ? "Con salario" : "Sin salario");
    return json({ ok: true, certificate: { ...values, number: issued.number, code: issued.code } }, 200, cors);
  }
  if (p === "/api/talent/me" && request.method === "GET") {
    const trainings = (await all("SELECT t.id, t.title, t.kind, t.training_date, t.hours, t.facilitator, t.content, t.modality, t.materials_json, t.quiz_json, t.pass_score, t.quiz_size, t.max_attempts, t.time_limit_min, t.survey, t.validity_months, a.due_date, a.signed_at, a.viewed_json, a.score, a.attempts, a.restarts, a.cert_number, a.cert_code, a.expires_on FROM training_attendance a JOIN trainings t ON t.id = a.training_id WHERE a.user_id = ? ORDER BY a.signed_at IS NOT NULL, a.due_date, t.training_date DESC LIMIT 80", authUser.id)).map((t) => {
      const v = virtualProgress(t, t);
      const { materials_json, quiz_json, viewed_json, ...rest } = t;
      const qCount = v.quiz.length ? (t.quiz_size > 0 ? Math.min(t.quiz_size, v.quiz.length) : v.quiz.length) : 0;
      return { ...rest, state: attendanceState(t, today), materials: v.materials.map(publicMaterial), quizCount: qCount, attemptsLeft: t.max_attempts > 0 ? Math.max(0, t.max_attempts - t.attempts) : null, viewed: v.viewed, passed: v.passed, canSign: t.modality !== "virtual" || v.canSign };
    });
    const history = await all("SELECT c.*, t.title FROM training_completions c JOIN trainings t ON t.id = c.training_id WHERE c.employee_id = ? ORDER BY c.completed_at DESC LIMIT 100", me?.id || "-");
    const reviews = await all("SELECT * FROM performance_reviews WHERE user_id = ? AND status != 'borrador' ORDER BY created_at DESC LIMIT 20", authUser.id);
    const docs = await all("SELECT id, kind, title, body, file_name, file_key IS NOT NULL AS has_file, content_hash, status, signed_at, issued_number, issued_code, due_date, created_by_name, created_at, reject_reason FROM sign_documents WHERE user_id = ? ORDER BY status = 'pendiente' DESC, created_at DESC LIMIT 60", authUser.id);
    return json({ ok: true, today, trainingKinds: TRAINING_KINDS, docKinds: DOC_KINDS, criteria: Object.fromEntries(CRITERIA), trainings, history, reviews: reviews.map((r) => ({ ...r, criteria: D.safeJsonParse(r.criteria_json, []) })), docs, manager: mgr, hasRecord: Boolean(me) }, 200, cors);
  }
  // Datos del certificado para imprimir (la persona el suyo; quien administra, cualquiera).
  const cert = p.match(/^\/api\/talent\/certificates\/([A-Z0-9-]+)$/);
  if (cert && request.method === "GET") {
    const c = await env.DB.prepare("SELECT c.*, t.title, t.kind, t.modality, t.facilitator, t.content, e.document_number, e.job_title, e.user_id FROM training_completions c JOIN trainings t ON t.id = c.training_id LEFT JOIN employee_records e ON e.id = c.employee_id WHERE c.cert_code = ?").bind(cert[1]).first();
    if (!c || (!mgr && c.user_id !== authUser.id)) return json({ ok: false, error: "No existe ese certificado." }, 404, cors);
    return json({ ok: true, certificate: { number: c.cert_number, code: c.cert_code, holder: c.employee_name, document: c.document_number || "", jobTitle: c.job_title || "", title: c.title, kind: TRAINING_KINDS[c.kind] || c.kind, modality: c.modality, facilitator: c.facilitator || "", content: c.content || "", hours: c.hours, completedAt: c.completed_at, score: c.score, expiresOn: c.expires_on } }, 200, cors);
  }
  const tSign = p.match(/^\/api\/talent\/trainings\/([a-z0-9_]+)\/sign$/);
  if (tSign && request.method === "POST") {
    const a = await env.DB.prepare("SELECT a.*, t.title FROM training_attendance a JOIN trainings t ON t.id = a.training_id WHERE a.training_id = ? AND a.user_id = ?").bind(tSign[1], authUser.id).first();
    if (!a) return json({ ok: false, error: "No estás en la lista de esa capacitación." }, 403, cors);
    if (a.signed_at) return json({ ok: true, code: a.cert_code }, 200, cors);
    const t = await env.DB.prepare("SELECT * FROM trainings WHERE id = ?").bind(a.training_id).first();
    if (t.modality === "virtual") {
      const v = virtualProgress(t, a);
      if (!v.allViewed) return json({ ok: false, error: "Primero revisa todo el material." }, 400, cors);
      if (!v.passed) return json({ ok: false, error: "Primero aprueba la evaluación." }, 400, cors);
    }
    const rating = Math.round(Number(body.rating) || 0);
    if (t.survey && t.modality === "virtual" && (rating < 1 || rating > 5)) return json({ ok: false, error: "Califica la capacitación antes de firmar." }, 400, cors);
    const expires = t.validity_months > 0 ? addMonthsIso(today, t.validity_months) : null;
    const issued = await D.issueDocument(env, authUser, {
      kind: "capacitacion", refKey: "cap:" + t.id + ":" + a.employee_id + ":" + nowIso, title: t.title, holderName: a.employee_name,
      summary: [["Capacitación", TRAINING_KINDS[t.kind] || t.kind], ["Modalidad", t.modality === "virtual" ? "Virtual" : "Presencial"], ["Horas", String(t.hours)], ["Terminada", today], ...(a.score != null ? [["Puntaje", a.score + " %"]] : []), ["Vigente hasta", expires || "Sin vencimiento"]],
      values: { t: t.id, e: a.employee_id, at: nowIso, score: a.score }
    });
    await env.DB.batch([
      env.DB.prepare("UPDATE training_attendance SET signed_at = ?, signed_ip = ?, comment = ?, rating = ?, feedback = ?, cert_number = ?, cert_code = ?, expires_on = ?, quiz_session_json = '{}' WHERE training_id = ? AND employee_id = ?").bind(nowIso, ip, str(body.comment, 500), rating || null, str(body.feedback, 1000), issued.number, issued.code, expires, a.training_id, a.employee_id),
      env.DB.prepare("INSERT INTO training_completions (id, training_id, employee_id, employee_name, completed_at, score, hours, expires_on, cert_number, cert_code, rating, feedback) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(D.makeId("tcp"), t.id, a.employee_id, a.employee_name, nowIso, a.score ?? null, t.hours, expires, issued.number, issued.code, rating || null, str(body.feedback, 1000))
    ]);
    await audit("training_signed", a.title, a.employee_name + (t.modality === "virtual" ? " terminó la capacitación virtual" + (a.score != null ? " (" + a.score + "%)" : "") : " firmó la asistencia") + " · " + issued.number);
    return json({ ok: true, number: issued.number, code: issued.code }, 200, cors);
  }
  // Capacitación virtual: material, videos con preguntas, evaluación.
  const tv = p.match(/^\/api\/talent\/trainings\/([a-z0-9_]+)\/(viewed|start|checkpoint|quiz|quiz\/start|files\/(\d+))$/);
  if (tv) {
    const t = await env.DB.prepare("SELECT * FROM trainings WHERE id = ?").bind(tv[1]).first();
    if (!t) return json({ ok: false, error: "No existe esa capacitación." }, 404, cors);
    const a = await env.DB.prepare("SELECT * FROM training_attendance WHERE training_id = ? AND user_id = ?").bind(t.id, authUser.id).first();
    if (!a && !mgr) return json({ ok: false, error: "No estás inscrito en esa capacitación." }, 403, cors);
    const materials = parse(t.materials_json, []);
    if (tv[3] !== undefined && request.method === "GET") {
      const m = materials[Number(tv[3])];
      if (!m?.key) return json({ ok: false, error: "No existe ese archivo." }, 404, cors);
      const obj = await env.FILES.get(m.key);
      if (!obj) return json({ ok: false, error: "No se encontró el archivo." }, 404, cors);
      return new Response(obj.body, { status: 200, headers: { ...cors, "Content-Type": m.fileType || "application/octet-stream", "Content-Disposition": 'inline; filename="' + String(m.title).replace(/[^\w.\- ]/g, "_") + '"', "Cache-Control": "private, max-age=3600" } });
    }
    if (!a) return json({ ok: false, error: "No estás inscrito en esa capacitación." }, 403, cors);
    if (request.method !== "POST") return json({ ok: false, error: "Método no permitido." }, 405, cors);
    if (a.signed_at) return json({ ok: false, error: "Ya la terminaste." }, 409, cors);
    const setA = (sql, ...b) => env.DB.prepare("UPDATE training_attendance SET " + sql + " WHERE training_id = ? AND employee_id = ?").bind(...b, t.id, a.employee_id).run();
    const prevViewed = parse(a.viewed_json, []);
    const idx = Number(body.index);
    const inOrder = () => Number.isInteger(idx) && idx >= 0 && idx < materials.length && materials.slice(0, idx).every((_, j) => prevViewed.includes(j));
    const prog = parse(a.progress_json, {}) || {};
    // Empezar (o reiniciar) un video: el servidor anota la hora para comprobar que se vio completo.
    if (tv[2] === "start") {
      if (!inOrder()) return json({ ok: false, error: "Termina primero el material anterior." }, 400, cors);
      if (!isVideo(materials[idx])) return json({ ok: false, error: "Ese material no es un video." }, 400, cors);
      const duration = Math.max(1, Math.min(6 * 3600, Number(body.duration) || 0));
      const restart = prog.index === idx && !prevViewed.includes(idx);
      await setA("progress_json = ?, restarts = restarts + ?", JSON.stringify({ index: idx, startedAt: Date.now(), duration, cps: [], reason: str(body.reason, 60) }), restart ? 1 : 0);
      return json({ ok: true }, 200, cors);
    }
    // Pregunta dentro del video: si falla, el video empieza de nuevo.
    if (tv[2] === "checkpoint") {
      const cps = materials[idx]?.checkpoints || [];
      const k = Number(body.cp);
      if (prog.index !== idx || !cps[k]) return json({ ok: false, error: "Empieza el video de nuevo." }, 400, cors);
      if (Date.now() - prog.startedAt < cps[k].at * 1000 - 4000) return json({ ok: false, error: "El video debe verse sin adelantar. Empieza de nuevo." }, 400, cors);
      const correct = Number(body.answer) === cps[k].answer;
      if (correct) await setA("progress_json = ?", JSON.stringify({ ...prog, cps: Array.from(new Set([...(prog.cps || []), k])) }));
      else await setA("progress_json = '{}', restarts = restarts + 1");
      return json({ ok: true, correct }, 200, cors);
    }
    if (tv[2] === "viewed") {
      if (!inOrder()) return json({ ok: false, error: "Termina primero el material anterior." }, 400, cors);
      if (isVideo(materials[idx]) && !prevViewed.includes(idx)) {
        if (prog.index !== idx || Date.now() - prog.startedAt < prog.duration * 1000 - 4000) return json({ ok: false, error: "El video debe verse completo, sin pausar ni adelantar. Empieza de nuevo." }, 400, cors);
        const cps = materials[idx].checkpoints || [];
        // Una pregunta puesta después del final del video nunca aparece: no se exige.
        if (cps.some((c, k) => Number(c.at) < Number(prog.duration) - 1 && !(prog.cps || []).includes(k))) return json({ ok: false, error: "Faltan preguntas del video por responder. Empieza de nuevo." }, 400, cors);
      }
      const viewed = Array.from(new Set([...prevViewed, idx])).sort((x, y) => x - y);
      await setA("viewed_json = ?", JSON.stringify(viewed));
      return json({ ok: true, viewed }, 200, cors);
    }
    const quiz = parse(t.quiz_json, []);
    // Empezar un intento: el servidor elige las preguntas (banco), baraja las opciones y anota la hora.
    if (tv[2] === "quiz/start") {
      if (!quiz.length) return json({ ok: false, error: "Esta capacitación no tiene evaluación." }, 400, cors);
      if (!virtualProgress(t, a).allViewed) return json({ ok: false, error: "Primero revisa todo el material." }, 400, cors);
      if (t.max_attempts > 0 && a.attempts >= t.max_attempts) return json({ ok: false, error: "Se acabaron tus intentos. Pídele a quien administra las capacitaciones que te habilite otro." }, 403, cors);
      const shuffle = (arr) => { const x = [...arr]; for (let i = x.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; };
      let order = quiz.map((_, i) => i);
      if (t.shuffle || (t.quiz_size > 0 && t.quiz_size < quiz.length)) order = shuffle(order);
      if (t.quiz_size > 0) order = order.slice(0, t.quiz_size);
      const qs = order.map((i) => ({ i, opts: t.shuffle ? shuffle(quiz[i].options.map((_, k) => k)) : quiz[i].options.map((_, k) => k) }));
      await setA("quiz_session_json = ?", JSON.stringify({ qs, startedAt: Date.now() }));
      return json({ ok: true, questions: qs.map((s) => ({ q: quiz[s.i].q, options: s.opts.map((k) => quiz[s.i].options[k]) })), timeLimitMin: t.time_limit_min || 0, attemptsLeft: t.max_attempts > 0 ? t.max_attempts - a.attempts : null }, 200, cors);
    }
    if (tv[2] === "quiz") {
      const sess = parse(a.quiz_session_json, {}) || {};
      if (!sess.qs?.length) return json({ ok: false, error: "Empieza la evaluación de nuevo." }, 400, cors);
      const late = t.time_limit_min > 0 && Date.now() - sess.startedAt > t.time_limit_min * 60000 + 30000;
      const answers = Array.isArray(body.answers) ? body.answers : [];
      const right = late ? 0 : sess.qs.filter((s, n) => s.opts[Number(answers[n])] === quiz[s.i].answer).length;
      const score = Math.round((right / sess.qs.length) * 100);
      await setA("score = ?, attempts = attempts + 1, quiz_session_json = '{}'", Math.max(score, a.score ?? 0));
      const left = t.max_attempts > 0 ? Math.max(0, t.max_attempts - a.attempts - 1) : null;
      return json({ ok: true, score, right, total: sess.qs.length, passed: score >= t.pass_score, passScore: t.pass_score, late, attemptsLeft: left }, 200, cors);
    }
    return json({ ok: false, error: "Ruta no encontrada." }, 404, cors);
  }
  const rSign = p.match(/^\/api\/talent\/reviews\/([a-z0-9_]+)\/sign$/);
  if (rSign && request.method === "POST") {
    const r = await env.DB.prepare("SELECT * FROM performance_reviews WHERE id = ? AND user_id = ?").bind(rSign[1], authUser.id).first();
    if (!r || r.status === "borrador") return json({ ok: false, error: "Esa evaluación no es tuya." }, 403, cors);
    if (r.employee_signed_at) return json({ ok: false, error: "Ya la firmaste." }, 409, cors);
    await env.DB.prepare("UPDATE performance_reviews SET employee_comment = ?, employee_signed_at = ?, status = 'firmada', updated_at = ? WHERE id = ?").bind(str(body.comment, 2000), nowIso, nowIso, r.id).run();
    await audit("review_signed", r.employee_name + " · " + r.period_label, "Comentario: " + str(body.comment, 150));
    await D.notifyManagers(authUser, { kind: "payroll", title: r.employee_name + " firmó su evaluación de desempeño", body: r.period_label + (body.comment ? " · «" + str(body.comment, 120) + "»" : ""), section: "talent", refId: r.id }).catch(() => {});
    return json({ ok: true }, 200, cors);
  }
  const dM = p.match(/^\/api\/talent\/documents\/([a-z0-9_]+)\/(sign|reject|file)$/);
  if (dM) {
    const d = await env.DB.prepare("SELECT * FROM sign_documents WHERE id = ?").bind(dM[1]).first();
    if (!d || (d.user_id !== authUser.id && !mgr)) return json({ ok: false, error: "Ese documento no es tuyo." }, 403, cors);
    if (dM[2] === "file" && request.method === "GET") {
      if (!d.file_key) return json({ ok: false, error: "No tiene archivo." }, 404, cors);
      const obj = await env.FILES.get(d.file_key);
      if (!obj) return json({ ok: false, error: "No se encontró el archivo." }, 404, cors);
      return new Response(obj.body, { status: 200, headers: { ...cors, "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="' + (d.file_name || "documento.pdf").replace(/[^\w.\- ]/g, "_") + '"', "Cache-Control": "no-store" } });
    }
    if (request.method !== "POST") return json({ ok: false, error: "Método no permitido." }, 405, cors);
    if (d.user_id !== authUser.id) return json({ ok: false, error: "Solo la persona puede firmar o rechazar su documento." }, 403, cors);
    if (d.status !== "pendiente") return json({ ok: false, error: "Ese documento ya fue " + d.status + "." }, 409, cors);
    if (dM[2] === "reject") {
      const reason = str(body.reason, 500);
      if (reason.length < 5) return json({ ok: false, error: "Cuéntanos por qué no lo firmas." }, 400, cors);
      await env.DB.prepare("UPDATE sign_documents SET status = 'rechazado', reject_reason = ?, updated_at = ? WHERE id = ?").bind(reason, nowIso, d.id).run();
      await audit("document_rejected", d.title + " · " + d.employee_name, reason);
      await D.notifyManagers(authUser, { kind: "payroll", urgent: false, title: d.employee_name + " no firmó «" + d.title + "»", body: reason, section: "talent", refId: d.id }).catch(() => {});
      return json({ ok: true }, 200, cors);
    }
    // Firma: la persona confirma con su número de documento que leyó y acepta exactamente este contenido.
    if (!body.accept) return json({ ok: false, error: "Marca que leíste y aceptas el documento." }, 400, cors);
    if (!d.employee_doc || normDoc(body.document) !== normDoc(d.employee_doc)) return json({ ok: false, error: "El número de documento no coincide con tu ficha laboral." }, 400, cors);
    if (String(body.contentHash || "") !== d.content_hash) return json({ ok: false, error: "El documento cambió mientras lo leías. Ábrelo de nuevo." }, 409, cors);
    const evidence = await D.sha256Hex([d.id, d.content_hash, authUser.id, authUser.email || "", nowIso, ip, ua].join("|"));
    const issued = await D.issueDocument(env, authUser, { kind: "firma", refKey: "firma:" + d.id, title: d.title, holderName: d.employee_name, summary: [["Documento", DOC_KINDS[d.kind] || d.kind], ["Firmado", new Date(nowIso).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" })], ["Huella del contenido", d.content_hash.slice(0, 16) + "…"]], values: { id: d.id, hash: d.content_hash, evidence } });
    await env.DB.prepare("UPDATE sign_documents SET status = 'firmado', signed_at = ?, signed_ip = ?, signed_ua = ?, evidence_hash = ?, issued_number = ?, issued_code = ?, updated_at = ? WHERE id = ?").bind(nowIso, ip, ua, evidence, issued.number, issued.code, nowIso, d.id).run();
    await audit("document_signed", d.title + " · " + d.employee_name, issued.number + " · IP " + ip);
    return json({ ok: true, number: issued.number, code: issued.code }, 200, cors);
  }

  if (!mgr) return json({ ok: false, error: "Solo quien administra la nómina." }, 403, cors);
  async function notifyTraining(id, only) {
    const t = await env.DB.prepare("SELECT * FROM trainings WHERE id = ?").bind(id).first();
    const users = only || (await all("SELECT user_id FROM training_attendance WHERE training_id = ? AND user_id IS NOT NULL AND signed_at IS NULL", id)).map((r) => r.user_id);
    if (!users.length) return;
    const virtual = t.modality === "virtual";
    await D.notify(authUser, users, { kind: "payroll", title: (virtual ? "Capacitación virtual: " : "Firma tu asistencia: ") + t.title, body: virtual ? "Mira el material" + (parse(t.quiz_json, []).length ? ", presenta la evaluación" : "") + " y firma" + (t.due_date ? " antes del " + t.due_date : "") : TRAINING_KINDS[t.kind] + " del " + t.training_date, section: "myrecord", refId: id }).catch(() => {});
  }
  const employees = async () => (await all("SELECT id, user_id, full_name, document_number, area, job_title FROM employee_records WHERE status != 'retirado' ORDER BY full_name"));
  const cleanRequired = (r) => ({ all: Boolean(r?.all), areas: (Array.isArray(r?.areas) ? r.areas : []).map((x) => str(x, 80)).filter(Boolean).slice(0, 30), jobTitles: (Array.isArray(r?.jobTitles) ? r.jobTitles : []).map((x) => str(x, 80)).filter(Boolean).slice(0, 60) });
  const enrollStmt = (t, e, due) => env.DB.prepare("INSERT OR IGNORE INTO training_attendance (training_id, employee_id, employee_name, user_id, due_date, assigned_at) VALUES (?, ?, ?, ?, ?, ?)").bind(t, e.id, e.full_name, e.user_id || null, due, nowIso);
  /** Todo lo de capacitaciones que ve quien administra, más la matriz de cumplimiento. */
  async function trainingData() {
    const [trainings, att, emps] = await Promise.all([
      all("SELECT * FROM trainings ORDER BY archived, training_date DESC LIMIT 300"),
      all("SELECT training_id, employee_id, employee_name, signed_at, score, attempts, viewed_json, restarts, due_date, expires_on, rating, feedback, cert_code, cert_number FROM training_attendance"),
      employees()
    ]);
    const byT = {};
    for (const a of att) (byT[a.training_id] ||= []).push({ ...a, viewed: parse(a.viewed_json, []).length, state: attendanceState(a, today) });
    const inducted = new Set(att.filter((a) => trainings.find((t) => t.id === a.training_id && t.kind === "induccion" && (t.modality !== "virtual" || a.signed_at))).map((a) => a.employee_id));
    const required = trainings.filter((t) => hasRequirement(t) && !t.archived);
    const matrix = emps.map((e) => {
      const cells = required.filter((t) => requiredFor(t, e)).map((t) => {
        const a = (byT[t.id] || []).find((x) => x.employee_id === e.id);
        return { trainingId: t.id, state: a ? a.state : "sin_asignar", expiresOn: a?.expires_on || null, dueDate: a?.due_date || null };
      });
      const ok = cells.filter((c) => c.state === "vigente" || c.state === "por_vencer").length;
      return { employeeId: e.id, name: e.full_name, jobTitle: e.job_title || "", area: e.area || "", cells, percent: cells.length ? Math.round((ok / cells.length) * 100) : null };
    });
    return {
      trainings: trainings.map((t) => {
        const at = byT[t.id] || [];
        const ratings = at.filter((a) => a.rating).map((a) => a.rating);
        return { ...t, required: parse(t.required_json, {}), materials: parse(t.materials_json, []).map((m) => ({ ...publicMaterial(m), checkpoints: m.checkpoints || [] })), quiz: parse(t.quiz_json, []), attendees: at, rating: ratings.length ? Math.round((ratings.reduce((x, y) => x + y, 0) / ratings.length) * 10) / 10 : null, feedback: at.filter((a) => a.feedback).map((a) => ({ name: a.employee_name, rating: a.rating, text: a.feedback })) };
      }),
      requiredIds: required.map((t) => t.id), matrix, emps,
      withoutInduction: emps.filter((e) => !inducted.has(e.id)).map((e) => e.full_name),
      areas: Array.from(new Set(emps.map((e) => e.area).filter(Boolean))).sort(), jobTitles: Array.from(new Set(emps.map((e) => e.job_title).filter(Boolean))).sort()
    };
  }

  if (p === "/api/talent" && request.method === "GET") {
    const [td, reviews, docs] = await Promise.all([
      trainingData(),
      all("SELECT * FROM performance_reviews ORDER BY created_at DESC LIMIT 300"),
      all("SELECT id, batch_id, employee_id, employee_name, kind, title, file_name, status, signed_at, signed_ip, issued_number, issued_code, reject_reason, due_date, created_by_name, created_at FROM sign_documents ORDER BY created_at DESC LIMIT 500")
    ]);
    return json({
      ok: true, today, trainingKinds: TRAINING_KINDS, docKinds: DOC_KINDS, criteria: CRITERIA.map(([key, label]) => ({ key, label })),
      trainings: td.trainings, requiredIds: td.requiredIds, matrix: td.matrix, areas: td.areas, jobTitles: td.jobTitles,
      reviews: reviews.map((r) => ({ ...r, criteria: D.safeJsonParse(r.criteria_json, []) })), docs,
      employees: td.emps.map((e) => ({ id: e.id, name: e.full_name, area: e.area, jobTitle: e.job_title, hasUser: Boolean(e.user_id), hasDoc: Boolean(e.document_number) })),
      withoutInduction: td.withoutInduction
    }, 200, cors);
  }
  // Informe en Excel para SST, la ARL o una auditoría.
  if (p === "/api/talent/report" && request.method === "GET") {
    const year = /^\d{4}$/.test(url.searchParams.get("year") || "") ? url.searchParams.get("year") : today.slice(0, 4);
    const td = await trainingData();
    const comps = await all("SELECT c.*, t.title, t.kind, t.modality FROM training_completions c JOIN trainings t ON t.id = c.training_id WHERE substr(c.completed_at, 1, 4) = ? ORDER BY c.completed_at", year);
    const empById = Object.fromEntries(td.emps.map((e) => [e.id, e]));
    const STATE = { vigente: "Vigente", por_vencer: "Por vencer", vencida: "Vencida", pendiente: "Pendiente", atrasada: "Atrasada", sin_asignar: "Sin asignar" };
    const yearTr = td.trainings.filter((t) => String(t.training_date).startsWith(year) || comps.some((c) => c.training_id === t.id));
    const sheets = [
      { name: "Resumen", heading: "Capacitaciones " + year, tab: "A45D41", columns: [{ h: "Capacitación", w: 34 }, { h: "Tipo", w: 18 }, { h: "Modalidad", w: 11 }, { h: "Fecha", w: 11 }, { h: "Horas", w: 7 }, { h: "Inscritos", w: 9 }, { h: "Terminaron", w: 10 }, { h: "% cobertura", w: 10 }, { h: "Puntaje promedio", w: 10 }, { h: "Satisfacción (1-5)", w: 11 }, { h: "Horas-persona", w: 11 }, { h: "Obligatoria", w: 22 }, { h: "Vigencia (meses)", w: 9 }],
        rows: yearTr.map((t) => { const done = t.attendees.filter((a) => a.signed_at); const sc = done.filter((a) => a.score != null); const r = t.required || {}; return [t.title, TRAINING_KINDS[t.kind] || t.kind, t.modality === "virtual" ? "Virtual" : "Presencial", t.training_date, t.hours, t.attendees.length, done.length, t.attendees.length ? Math.round((done.length / t.attendees.length) * 100) : 0, sc.length ? Math.round(sc.reduce((x, a) => x + a.score, 0) / sc.length) : "", t.rating ?? "", Math.round(t.hours * done.length * 10) / 10, r.all ? "Todo el equipo" : [...(r.jobTitles || []), ...(r.areas || [])].join(", "), t.validity_months || ""]; }) },
      { name: "Detalle", heading: "Quién hizo qué", tab: "8D996E", columns: [{ h: "Persona", w: 24 }, { h: "Cargo", w: 18 }, { h: "Área", w: 14 }, { h: "Capacitación", w: 32 }, { h: "Estado", w: 11 }, { h: "Plazo", w: 11 }, { h: "Terminó", w: 11 }, { h: "Puntaje", w: 8 }, { h: "Intentos", w: 8 }, { h: "Reinicios de video", w: 9 }, { h: "Vence", w: 11 }, { h: "Certificado", w: 16 }],
        rows: yearTr.flatMap((t) => t.attendees.map((a) => { const e = empById[a.employee_id] || {}; return [a.employee_name, e.job_title || "", e.area || "", t.title, STATE[a.state], a.due_date || "", a.signed_at ? a.signed_at.slice(0, 10) : "", a.score ?? "", a.attempts || 0, a.restarts || 0, a.expires_on || "", a.cert_number || ""]; })) },
      { name: "Historial " + year, heading: "Cada vez que alguien terminó una capacitación en " + year, tab: "1A2219", columns: [{ h: "Fecha", w: 11 }, { h: "Persona", w: 24 }, { h: "Capacitación", w: 32 }, { h: "Horas", w: 7 }, { h: "Puntaje", w: 8 }, { h: "Vence", w: 11 }, { h: "Certificado", w: 16 }, { h: "Código", w: 16 }], rows: comps.map((c) => [c.completed_at.slice(0, 10), c.employee_name, c.title, c.hours, c.score ?? "", c.expires_on || "", c.cert_number, c.cert_code]) },
      { name: "Cumplimiento", heading: "Capacitaciones obligatorias por persona", tab: "A45D41", columns: [{ h: "Persona", w: 24 }, { h: "Cargo", w: 18 }, { h: "% cumplimiento", w: 11 }, ...td.trainings.filter((t) => td.requiredIds.includes(t.id)).map((t) => ({ h: t.title, w: 16 }))],
        rows: td.matrix.map((m) => [m.name, m.jobTitle, m.percent ?? "", ...td.requiredIds.map((id) => { const c = m.cells.find((x) => x.trainingId === id); return c ? STATE[c.state] : "No aplica"; })]) },
      { name: "Encuesta", heading: "Opiniones de quienes terminaron", tab: "8D996E", columns: [{ h: "Capacitación", w: 32 }, { h: "Persona", w: 24 }, { h: "Calificación", w: 10 }, { h: "Comentario", w: 70 }], rows: yearTr.flatMap((t) => t.feedback.map((f) => [t.title, f.name, f.rating ? f.rating + " · " + SURVEY_LABELS[f.rating] : "", f.text])) }
    ];
    const bytes = D.buildXlsx(sheets, { title: "Pazionart · Capacitaciones " + year, subtitle: "Informe de formación para SST, la ARL o auditorías · generado el " + today });
    await audit("training_report", "Informe de capacitaciones " + year, "");
    return new Response(bytes, { status: 200, headers: { ...cors, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="capacitaciones-' + year + '.xlsx"', "Cache-Control": "no-store" } });
  }
  if (p === "/api/talent/trainings" && request.method === "POST") {
    const title = str(body.title, 200), td = date(body.trainingDate);
    const virtual = body.modality === "virtual";
    const required = virtual ? cleanRequired(body.required) : cleanRequired({});
    const reqOn = required.all || required.areas.length || required.jobTitles.length;
    const ids = Array.isArray(body.employeeIds) ? body.employeeIds.map(String).slice(0, 200) : [];
    if (!title || !td || (!ids.length && !reqOn)) return json({ ok: false, error: "Completa tema, fecha y a quiénes va." }, 400, cors);
    const id = D.makeId("trn");
    const kind = TRAINING_KINDS[body.kind] ? body.kind : "capacitacion";
    const links = virtual ? (Array.isArray(body.links) ? body.links : []).map((l) => { const url = str(l.url, 600); const yt = youtubeId(url); return { kind: yt ? "youtube" : "enlace", title: str(l.title, 150) || (yt ? "Video" : "Enlace"), url, ...(yt ? { videoId: yt, checkpoints: cleanCheckpoints(l.checkpoints) } : {}) }; }).filter((l) => /^https:\/\//i.test(l.url)).slice(0, 20) : [];
    const quiz = virtual ? (Array.isArray(body.quiz) ? body.quiz : []).map((q) => ({ q: str(q.q, 400), options: (Array.isArray(q.options) ? q.options : []).map((o) => str(o, 200)).filter(Boolean).slice(0, 6), answer: Number(q.answer) })).filter((q) => q.q && q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length).slice(0, 100) : [];
    if (virtual && !links.length && !body.willUpload) return json({ ok: false, error: "Agrega al menos un enlace o un archivo con el material." }, 400, cors);
    const n = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Math.round(Number(v) || d)));
    const passScore = n(body.passScore, 50, 100, 80);
    const dueDays = n(body.dueDays, 1, 365, 30);
    const validity = [0, 3, 6, 12, 18, 24, 36].includes(Number(body.validityMonths)) ? Number(body.validityMonths) : 0;
    const quizSize = Number(body.quizSize) > 0 && Number(body.quizSize) < quiz.length ? Math.round(Number(body.quizSize)) : 0;
    const emps = await employees();
    const chosen = emps.filter((e) => ids.includes(e.id) || (reqOn && requiredFor({ required_json: JSON.stringify(required), archived: 0 }, e)));
    const due = virtual ? date(body.dueDate) || addDaysIso(td > today ? td : today, dueDays) : null;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO trainings (id, title, kind, training_date, hours, facilitator, content, modality, materials_json, quiz_json, pass_score, due_date, validity_months, due_days, required_json, quiz_size, shuffle, max_attempts, time_limit_min, survey, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, title, kind, td, Math.max(0.25, Math.min(200, Number(body.hours) || 1)), str(body.facilitator, 120), str(body.content, 3000), virtual ? "virtual" : "presencial", JSON.stringify(links), JSON.stringify(quiz), passScore, due, validity, dueDays, JSON.stringify(required), quizSize, body.shuffle === false ? 0 : 1, n(body.maxAttempts, 0, 20, 0), n(body.timeLimitMin, 0, 240, 0), body.survey === false ? 0 : 1, authUser.name, nowIso),
      ...chosen.map((e) => enrollStmt(id, e, due))
    ]);
    // Presencial ya dictada: si vence, cuenta desde la fecha en que se dictó.
    await audit("training_created", title, TRAINING_KINDS[kind] + (virtual ? " virtual" : "") + " · " + chosen.length + " personas" + (quiz.length ? " · evaluación de " + (quizSize || quiz.length) + (quizSize ? " de " + quiz.length : "") + " preguntas" : "") + (validity ? " · vigencia " + validity + " meses" : ""));
    if (!(virtual && body.willUpload)) await notifyTraining(id);
    return json({ ok: true, id }, 200, cors);
  }
  // Editar una capacitación ya creada (como al crearla). El material que se conserva guarda lo que cada quien ya vio.
  const em = p.match(/^\/api\/talent\/trainings\/([a-z0-9_]+)\/edit$/);
  if (em && request.method === "POST") {
    const t = await env.DB.prepare("SELECT * FROM trainings WHERE id = ?").bind(em[1]).first();
    if (!t) return json({ ok: false, error: "No existe esa capacitación." }, 404, cors);
    const title = str(body.title, 200), td = date(body.trainingDate);
    if (!title || !td) return json({ ok: false, error: "Completa tema y fecha." }, 400, cors);
    const virtual = t.modality === "virtual";
    const kind = TRAINING_KINDS[body.kind] ? body.kind : t.kind;
    const old = parse(t.materials_json, []);
    const sameId = (m) => m.key || m.url;
    let materials = old;
    if (virtual) {
      materials = (Array.isArray(body.materials) ? body.materials : []).map((m) => {
        if (Number.isInteger(m.ref) && old[m.ref]) {
          const o = old[m.ref];
          return { ...o, title: str(m.title, 150) || o.title, ...(o.kind === "video" || o.kind === "youtube" ? { checkpoints: cleanCheckpoints(m.checkpoints) } : {}) };
        }
        const url = str(m.url, 600);
        if (!/^https:\/\//i.test(url)) return null;
        const yt = youtubeId(url);
        return { kind: yt ? "youtube" : "enlace", title: str(m.title, 150) || (yt ? "Video" : "Enlace"), url, ...(yt ? { videoId: yt, checkpoints: cleanCheckpoints(m.checkpoints) } : {}) };
      }).filter(Boolean).filter((m, i, arr) => arr.findIndex((x) => sameId(x) === sameId(m)) === i).slice(0, 20);
      if (!materials.length && !body.willUpload) return json({ ok: false, error: "Deja al menos un material." }, 400, cors);
    }
    const quiz = virtual ? (Array.isArray(body.quiz) ? body.quiz : []).map((q) => ({ q: str(q.q, 400), options: (Array.isArray(q.options) ? q.options : []).map((o) => str(o, 200)).filter(Boolean).slice(0, 6), answer: Number(q.answer) })).filter((q) => q.q && q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length).slice(0, 100) : [];
    const n = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Math.round(Number(v) || d)));
    const required = virtual ? cleanRequired(body.required) : cleanRequired({});
    const reqOn = required.all || required.areas.length || required.jobTitles.length;
    const dueDays = n(body.dueDays, 1, 365, t.due_days || 30);
    const validity = [0, 3, 6, 12, 18, 24, 36].includes(Number(body.validityMonths)) ? Number(body.validityMonths) : t.validity_months;
    const quizSize = Number(body.quizSize) > 0 && Number(body.quizSize) < quiz.length ? Math.round(Number(body.quizSize)) : 0;
    const removed = old.filter((m) => m.key && !materials.some((x) => x.key === m.key));
    const stmts = [env.DB.prepare("UPDATE trainings SET title = ?, kind = ?, training_date = ?, hours = ?, facilitator = ?, content = ?, materials_json = ?, quiz_json = ?, pass_score = ?, validity_months = ?, due_days = ?, required_json = ?, quiz_size = ?, shuffle = ?, max_attempts = ?, time_limit_min = ?, survey = ? WHERE id = ?")
      .bind(title, kind, td, Math.max(0.25, Math.min(200, Number(body.hours) || 1)), str(body.facilitator, 120), str(body.content, 3000), JSON.stringify(materials), JSON.stringify(quiz), n(body.passScore, 50, 100, 80), validity, dueDays, JSON.stringify(required), quizSize, body.shuffle === false ? 0 : 1, n(body.maxAttempts, 0, 20, 0), n(body.timeLimitMin, 0, 240, 0), body.survey === false ? 0 : 1, t.id)];
    // Lo ya visto se conserva si ese material sigue; el video a medias empieza de nuevo.
    if (virtual) {
      for (const a of await all("SELECT employee_id, viewed_json FROM training_attendance WHERE training_id = ? AND signed_at IS NULL", t.id)) {
        const seen = new Set(parse(a.viewed_json, []).map((i) => old[i] && sameId(old[i])).filter(Boolean));
        const viewed = materials.map((m, i) => (seen.has(sameId(m)) ? i : -1)).filter((i) => i >= 0);
        stmts.push(env.DB.prepare("UPDATE training_attendance SET viewed_json = ?, progress_json = '{}', quiz_session_json = '{}' WHERE training_id = ? AND employee_id = ?").bind(JSON.stringify(viewed), t.id, a.employee_id));
      }
    }
    const ids = Array.isArray(body.employeeIds) ? body.employeeIds.map(String).slice(0, 200) : [];
    const have = new Set((await all("SELECT employee_id FROM training_attendance WHERE training_id = ?", t.id)).map((r) => r.employee_id));
    const nt = { required_json: JSON.stringify(required), archived: t.archived };
    const add = (await employees()).filter((e) => !have.has(e.id) && (ids.includes(e.id) || (reqOn && requiredFor(nt, e))));
    stmts.push(...add.map((e) => enrollStmt(t.id, e, virtual ? addDaysIso(today, dueDays) : null)));
    await env.DB.batch(stmts);
    for (const m of removed) await env.FILES.delete(m.key).catch(() => {});
    if (add.length) await notifyTraining(t.id, add.map((e) => e.user_id).filter(Boolean));
    await audit("training_edited", title, materials.length + " materiales" + (removed.length ? " · " + removed.length + " archivos quitados" : "") + (add.length ? " · " + add.length + " personas inscritas" : ""));
    return json({ ok: true, id: t.id, added: add.length }, 200, cors);
  }
  const tm = p.match(/^\/api\/talent\/trainings\/([a-z0-9_]+)\/(files|publish|attendees|settings|reset)$/);
  if (tm && request.method === "POST") {
    const t = await env.DB.prepare("SELECT * FROM trainings WHERE id = ?").bind(tm[1]).first();
    if (!t) return json({ ok: false, error: "No existe esa capacitación." }, 404, cors);
    if (tm[2] === "files") {
      const type = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
      if (!MATERIAL_TYPES[type]) return json({ ok: false, error: "Sube PDF, video (MP4, WebM o MOV) o imagen." }, 400, cors);
      const buf = await request.arrayBuffer();
      if (buf.byteLength > 95 * 1024 * 1024) return json({ ok: false, error: "El archivo pasa de 95 MB. Para videos largos, súbelo a YouTube y pega el enlace." }, 413, cors);
      const materials = parse(t.materials_json, []);
      if (materials.length >= 20) return json({ ok: false, error: "Máximo 20 materiales." }, 400, cors);
      const key = "talent/trainings/" + t.id + "/" + D.makeId("mat");
      await env.FILES.put(key, buf, { httpMetadata: { contentType: type } });
      const kind = MATERIAL_TYPES[type];
      materials.push({ kind, title: str(url.searchParams.get("name"), 150) || "Material", key, fileType: type, ...(kind === "video" ? { checkpoints: cleanCheckpoints(D.safeJsonParse(url.searchParams.get("cp") || "[]", [])) } : {}) });
      await env.DB.prepare("UPDATE trainings SET materials_json = ? WHERE id = ?").bind(JSON.stringify(materials), t.id).run();
      return json({ ok: true, count: materials.length }, 200, cors);
    }
    if (tm[2] === "publish") {
      await notifyTraining(t.id);
      return json({ ok: true }, 200, cors);
    }
    // Reglas: a quién es obligatoria, vigencia, plazo, archivar.
    if (tm[2] === "settings") {
      const required = t.modality === "virtual" ? cleanRequired(body.required) : cleanRequired({});
      const validity = [0, 3, 6, 12, 18, 24, 36].includes(Number(body.validityMonths)) ? Number(body.validityMonths) : t.validity_months;
      const dueDays = Math.max(1, Math.min(365, Math.round(Number(body.dueDays) || t.due_days)));
      const maxAttempts = Math.max(0, Math.min(20, Math.round(Number(body.maxAttempts ?? t.max_attempts))));
      await env.DB.prepare("UPDATE trainings SET required_json = ?, validity_months = ?, due_days = ?, max_attempts = ?, archived = ? WHERE id = ?").bind(JSON.stringify(required), validity, dueDays, maxAttempts, body.archived ? 1 : 0, t.id).run();
      let added = 0;
      if (!body.archived && t.modality === "virtual") {
        const have = new Set((await all("SELECT employee_id FROM training_attendance WHERE training_id = ?", t.id)).map((r) => r.employee_id));
        const nt = { required_json: JSON.stringify(required), archived: 0 };
        const add = (await employees()).filter((e) => requiredFor(nt, e) && !have.has(e.id));
        if (add.length) {
          await env.DB.batch(add.map((e) => enrollStmt(t.id, e, addDaysIso(today, dueDays))));
          await notifyTraining(t.id, add.map((e) => e.user_id).filter(Boolean));
        }
        added = add.length;
      }
      await audit("training_settings", t.title, (body.archived ? "Archivada" : "Reglas actualizadas") + (added ? " · " + added + " personas inscritas" : ""));
      return json({ ok: true, added }, 200, cors);
    }
    // Habilitar otro intento (o reiniciar) a una persona.
    if (tm[2] === "reset") {
      const a = await env.DB.prepare("SELECT * FROM training_attendance WHERE training_id = ? AND employee_id = ?").bind(t.id, str(body.employeeId, 60)).first();
      if (!a) return json({ ok: false, error: "Esa persona no está inscrita." }, 404, cors);
      if (body.full) await env.DB.prepare("UPDATE training_attendance SET signed_at = NULL, viewed_json = '[]', score = NULL, attempts = 0, restarts = 0, progress_json = '{}', quiz_session_json = '{}', due_date = ?, reminded = '', cert_number = '', cert_code = '', expires_on = NULL WHERE training_id = ? AND employee_id = ?").bind(addDaysIso(today, t.due_days || 30), t.id, a.employee_id).run();
      else await env.DB.prepare("UPDATE training_attendance SET attempts = 0 WHERE training_id = ? AND employee_id = ?").bind(t.id, a.employee_id).run();
      await audit("training_settings", t.title, (body.full ? "Se reinició para " : "Se habilitaron intentos para ") + a.employee_name);
      if (a.user_id) await D.notify(authUser, [a.user_id], { kind: "payroll", title: (body.full ? "Repite la capacitación: " : "Tienes nuevos intentos: ") + t.title, body: "Entra a tu ficha laboral.", section: "myrecord", refId: t.id }).catch(() => {});
      return json({ ok: true }, 200, cors);
    }
    // Agregar personas (p. ej. quien acaba de entrar, a la inducción virtual ya armada).
    const ids = Array.isArray(body.employeeIds) ? body.employeeIds.map(String) : [];
    const have = new Set((await all("SELECT employee_id FROM training_attendance WHERE training_id = ?", t.id)).map((r) => r.employee_id));
    const emps = (await employees()).filter((e) => ids.includes(e.id) && !have.has(e.id));
    if (!emps.length) return json({ ok: false, error: "Esas personas ya están inscritas." }, 400, cors);
    await env.DB.batch(emps.map((e) => enrollStmt(t.id, e, t.modality === "virtual" ? addDaysIso(today, t.due_days || 30) : null)));
    await audit("training_created", t.title, "Se agregaron " + emps.map((e) => e.full_name).join(", "));
    await notifyTraining(t.id, emps.map((e) => e.user_id).filter(Boolean));
    return json({ ok: true, added: emps.length }, 200, cors);
  }
  if (p === "/api/talent/reviews" && request.method === "POST") {
    const e = (await employees()).find((x) => x.id === body.employeeId);
    if (!e) return json({ ok: false, error: "Elige la persona." }, 400, cors);
    const crit = CRITERIA.map(([key, label]) => {
      const c = (Array.isArray(body.criteria) ? body.criteria : []).find((x) => x.key === key) || {};
      return { key, label, score: Math.max(1, Math.min(5, Math.round(Number(c.score) || 3))), comment: str(c.comment, 300) };
    });
    const overall = Math.round((crit.reduce((a, c) => a + c.score, 0) / crit.length) * 10) / 10;
    const status = body.send ? "enviada" : "borrador";
    const fields = [str(body.periodLabel, 60) || today.slice(0, 4), JSON.stringify(crit), overall, str(body.strengths, 2000), str(body.improvements, 2000), str(body.goals, 2000), status, nowIso];
    let id = body.id;
    if (id) {
      const r = await env.DB.prepare("SELECT status FROM performance_reviews WHERE id = ?").bind(id).first();
      if (!r) return json({ ok: false, error: "No existe." }, 404, cors);
      if (r.status !== "borrador") return json({ ok: false, error: "Ya se envió: no se puede cambiar." }, 409, cors);
      await env.DB.prepare("UPDATE performance_reviews SET period_label = ?, criteria_json = ?, overall = ?, strengths = ?, improvements = ?, goals = ?, status = ?, updated_at = ? WHERE id = ?").bind(...fields, id).run();
    } else {
      id = D.makeId("rev");
      await env.DB.prepare("INSERT INTO performance_reviews (id, employee_id, employee_name, user_id, reviewer_name, period_label, criteria_json, overall, strengths, improvements, goals, status, updated_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, e.id, e.full_name, e.user_id || null, authUser.name, ...fields, nowIso).run();
    }
    await audit("review_saved", e.full_name + " · " + fields[0], (status === "enviada" ? "Enviada" : "Borrador") + " · " + overall + "/5");
    if (status === "enviada" && e.user_id) await D.notify(authUser, [e.user_id], { kind: "payroll", title: "Tu evaluación de desempeño está lista", body: fields[0] + " · revísala, comenta y fírmala", section: "myrecord", refId: id }).catch(() => {});
    return json({ ok: true, id }, 200, cors);
  }
  // Documento para firmar: texto escrito aquí o PDF subido; a una persona o a varias (cada una firma el suyo).
  if (p === "/api/talent/documents" && request.method === "POST") {
    let meta = body, pdf = null;
    if (!isJson) {
      meta = D.safeJsonParse(decodeURIComponent(url.searchParams.get("meta") || "{}"), {}) || {};
      const buf = new Uint8Array(await request.arrayBuffer());
      if (buf.length > 12 * 1024 * 1024) return json({ ok: false, error: "El PDF pasa de 12 MB." }, 413, cors);
      if (!(buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46)) return json({ ok: false, error: "Sube el documento en PDF." }, 400, cors);
      pdf = buf;
    }
    const title = str(meta.title, 200), text = str(meta.body, 60000);
    const kind = DOC_KINDS[meta.kind] ? meta.kind : "otro";
    const ids = Array.isArray(meta.employeeIds) ? meta.employeeIds.map(String).slice(0, 200) : [];
    if (!title || (!pdf && text.length < 20) || !ids.length) return json({ ok: false, error: "Completa título, contenido (o PDF) y a quién va." }, 400, cors);
    const emps = (await employees()).filter((e) => ids.includes(e.id));
    const noUser = emps.filter((e) => !e.user_id || !e.document_number).map((e) => e.full_name);
    if (noUser.length) return json({ ok: false, error: "Sin cuenta en la intranet o sin número de documento en la ficha: " + noUser.join(", ") + "." }, 400, cors);
    const batch = D.makeId("sdb");
    const hash = pdf ? Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", pdf)), (b) => b.toString(16).padStart(2, "0")).join("") : await D.sha256Hex(title + "\n" + text);
    let fileKey = null;
    if (pdf) { fileKey = "talent/docs/" + batch + ".pdf"; await env.FILES.put(fileKey, pdf, { httpMetadata: { contentType: "application/pdf" } }); }
    const due = date(meta.dueDate);
    await env.DB.batch(emps.map((e) => env.DB.prepare("INSERT INTO sign_documents (id, batch_id, employee_id, employee_name, employee_doc, user_id, kind, title, body, file_key, file_name, content_hash, due_date, created_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(D.makeId("sdoc"), batch, e.id, e.full_name, e.document_number, e.user_id, kind, title, pdf ? "" : text, fileKey, pdf ? str(meta.fileName, 120) || "documento.pdf" : null, hash, due, authUser.name, nowIso, nowIso)));
    await audit("document_sent", title, DOC_KINDS[kind] + " · " + emps.length + " personas · huella " + hash.slice(0, 12));
    await D.notify(authUser, emps.map((e) => e.user_id), { kind: "payroll", urgent: kind === "contrato" || kind === "otrosi", title: "Tienes un documento para firmar: " + title, body: DOC_KINDS[kind] + (due ? " · antes del " + due : ""), section: "myrecord", refId: batch }).catch(() => {});
    return json({ ok: true, batch, count: emps.length }, 200, cors);
  }
  return json({ ok: false, error: "Ruta no encontrada." }, 404, cors);
}
