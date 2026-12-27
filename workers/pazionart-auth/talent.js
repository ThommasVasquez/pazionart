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
/** Preguntas sin la respuesta correcta, para quien presenta la evaluación. */
const publicQuiz = (q) => q.map((x) => ({ q: x.q, options: x.options }));
/** Estado de una persona en una capacitación virtual: qué le falta para poder firmar. */
function virtualProgress(t, a) {
  const materials = JSON.parse(t.materials_json || "[]");
  const quiz = JSON.parse(t.quiz_json || "[]");
  const viewed = JSON.parse(a.viewed_json || "[]");
  const allViewed = materials.every((_, i) => viewed.includes(i));
  const passed = !quiz.length || (a.score != null && a.score >= t.pass_score);
  return { materials, quiz, viewed, allViewed, passed, canSign: allViewed && passed };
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
  if (p === "/api/talent/me" && request.method === "GET") {
    const trainings = (await all("SELECT t.id, t.title, t.kind, t.training_date, t.hours, t.facilitator, t.content, t.modality, t.materials_json, t.quiz_json, t.pass_score, t.due_date, a.signed_at, a.viewed_json, a.score, a.attempts, a.restarts FROM training_attendance a JOIN trainings t ON t.id = a.training_id WHERE a.user_id = ? ORDER BY a.signed_at IS NOT NULL, t.training_date DESC LIMIT 80", authUser.id)).map((t) => {
      const v = virtualProgress(t, t);
      const { materials_json, quiz_json, viewed_json, progress_json, ...rest } = t;
      return { ...rest, materials: v.materials.map((m) => ({ kind: m.kind, title: m.title, url: m.url || null, fileType: m.fileType || null, videoId: m.videoId || null })), quiz: publicQuiz(v.quiz), viewed: v.viewed, passed: v.passed, canSign: t.modality !== "virtual" || v.canSign };
    });
    const reviews = await all("SELECT * FROM performance_reviews WHERE user_id = ? AND status != 'borrador' ORDER BY created_at DESC LIMIT 20", authUser.id);
    const docs = await all("SELECT id, kind, title, body, file_name, file_key IS NOT NULL AS has_file, content_hash, status, signed_at, issued_number, issued_code, due_date, created_by_name, created_at, reject_reason FROM sign_documents WHERE user_id = ? ORDER BY status = 'pendiente' DESC, created_at DESC LIMIT 60", authUser.id);
    return json({ ok: true, trainingKinds: TRAINING_KINDS, docKinds: DOC_KINDS, criteria: Object.fromEntries(CRITERIA), trainings, reviews: reviews.map((r) => ({ ...r, criteria: D.safeJsonParse(r.criteria_json, []) })), docs, manager: mgr, hasRecord: Boolean(me) }, 200, cors);
  }
  const tSign = p.match(/^\/api\/talent\/trainings\/([a-z0-9_]+)\/sign$/);
  if (tSign && request.method === "POST") {
    const a = await env.DB.prepare("SELECT a.*, t.title FROM training_attendance a JOIN trainings t ON t.id = a.training_id WHERE a.training_id = ? AND a.user_id = ?").bind(tSign[1], authUser.id).first();
    if (!a) return json({ ok: false, error: "No estás en la lista de esa capacitación." }, 403, cors);
    if (a.signed_at) return json({ ok: true }, 200, cors);
    const t = await env.DB.prepare("SELECT * FROM trainings WHERE id = ?").bind(a.training_id).first();
    if (t.modality === "virtual") {
      const v = virtualProgress(t, a);
      if (!v.allViewed) return json({ ok: false, error: "Primero revisa todo el material." }, 400, cors);
      if (!v.passed) return json({ ok: false, error: "Primero aprueba la evaluación." }, 400, cors);
    }
    await env.DB.prepare("UPDATE training_attendance SET signed_at = ?, signed_ip = ?, comment = ? WHERE training_id = ? AND employee_id = ?").bind(nowIso, ip, str(body.comment, 500), a.training_id, a.employee_id).run();
    await audit("training_signed", a.title, a.employee_name + (t.modality === "virtual" ? " terminó la capacitación virtual" + (a.score != null ? " (" + a.score + "%)" : "") : " firmó la asistencia"));
    return json({ ok: true }, 200, cors);
  }
  // Capacitación virtual: material, marcar visto y evaluación.
  const tv = p.match(/^\/api\/talent\/trainings\/([a-z0-9_]+)\/(viewed|start|quiz|files\/(\d+))$/);
  if (tv) {
    const t = await env.DB.prepare("SELECT * FROM trainings WHERE id = ?").bind(tv[1]).first();
    if (!t) return json({ ok: false, error: "No existe esa capacitación." }, 404, cors);
    const a = await env.DB.prepare("SELECT * FROM training_attendance WHERE training_id = ? AND user_id = ?").bind(t.id, authUser.id).first();
    if (!a && !mgr) return json({ ok: false, error: "No estás inscrito en esa capacitación." }, 403, cors);
    const materials = JSON.parse(t.materials_json || "[]");
    if (tv[3] !== undefined && request.method === "GET") {
      const m = materials[Number(tv[3])];
      if (!m?.key) return json({ ok: false, error: "No existe ese archivo." }, 404, cors);
      const obj = await env.FILES.get(m.key);
      if (!obj) return json({ ok: false, error: "No se encontró el archivo." }, 404, cors);
      return new Response(obj.body, { status: 200, headers: { ...cors, "Content-Type": m.fileType || "application/octet-stream", "Content-Disposition": 'inline; filename="' + String(m.title).replace(/[^\w.\- ]/g, "_") + '"', "Cache-Control": "private, max-age=3600" } });
    }
    if (!a) return json({ ok: false, error: "No estás inscrito en esa capacitación." }, 403, cors);
    const prevViewed = JSON.parse(a.viewed_json || "[]");
    const idx = Number(body.index);
    const inOrder = () => Number.isInteger(idx) && idx >= 0 && idx < materials.length && materials.slice(0, idx).every((_, j) => prevViewed.includes(j));
    // Empezar (o reiniciar) un video: el servidor anota la hora para comprobar que se vio completo.
    if (tv[2] === "start" && request.method === "POST") {
      if (!inOrder()) return json({ ok: false, error: "Termina primero el material anterior." }, 400, cors);
      if (!isVideo(materials[idx])) return json({ ok: false, error: "Ese material no es un video." }, 400, cors);
      const duration = Math.max(1, Math.min(6 * 3600, Number(body.duration) || 0));
      const prog = JSON.parse(a.progress_json || "{}");
      const restart = prog.index === idx && !prevViewed.includes(idx);
      await env.DB.prepare("UPDATE training_attendance SET progress_json = ?, restarts = restarts + ? WHERE training_id = ? AND employee_id = ?").bind(JSON.stringify({ index: idx, startedAt: Date.now(), duration, reason: str(body.reason, 60) }), restart ? 1 : 0, t.id, a.employee_id).run();
      return json({ ok: true }, 200, cors);
    }
    if (tv[2] === "viewed" && request.method === "POST") {
      if (!inOrder()) return json({ ok: false, error: "Termina primero el material anterior." }, 400, cors);
      if (isVideo(materials[idx]) && !prevViewed.includes(idx)) {
        const prog = JSON.parse(a.progress_json || "{}");
        if (prog.index !== idx || Date.now() - prog.startedAt < prog.duration * 1000 - 4000) return json({ ok: false, error: "El video debe verse completo, sin pausar ni adelantar. Empieza de nuevo." }, 400, cors);
      }
      const i = idx;
      const viewed = Array.from(new Set([...prevViewed, i])).sort((x, y) => x - y);
      await env.DB.prepare("UPDATE training_attendance SET viewed_json = ? WHERE training_id = ? AND employee_id = ?").bind(JSON.stringify(viewed), t.id, a.employee_id).run();
      return json({ ok: true, viewed }, 200, cors);
    }
    if (tv[2] === "quiz" && request.method === "POST") {
      const quiz = JSON.parse(t.quiz_json || "[]");
      if (!quiz.length) return json({ ok: false, error: "Esta capacitación no tiene evaluación." }, 400, cors);
      if (a.signed_at) return json({ ok: false, error: "Ya la terminaste." }, 409, cors);
      if (!virtualProgress(t, a).allViewed) return json({ ok: false, error: "Primero revisa todo el material." }, 400, cors);
      const answers = Array.isArray(body.answers) ? body.answers : [];
      const right = quiz.filter((q, i) => Number(answers[i]) === q.answer).length;
      const score = Math.round((right / quiz.length) * 100);
      const best = Math.max(score, a.score ?? 0);
      await env.DB.prepare("UPDATE training_attendance SET score = ?, attempts = attempts + 1 WHERE training_id = ? AND employee_id = ?").bind(best, t.id, a.employee_id).run();
      return json({ ok: true, score, right, total: quiz.length, passed: score >= t.pass_score, passScore: t.pass_score }, 200, cors);
    }
    return json({ ok: false, error: "Método no permitido." }, 405, cors);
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
    await D.notify(authUser, users, { kind: "payroll", title: (virtual ? "Capacitación virtual: " : "Firma tu asistencia: ") + t.title, body: virtual ? "Mira el material" + (JSON.parse(t.quiz_json || "[]").length ? ", presenta la evaluación" : "") + " y firma" + (t.due_date ? " antes del " + t.due_date : "") : TRAINING_KINDS[t.kind] + " del " + t.training_date, section: "talent", refId: id }).catch(() => {});
  }
  const employees = async () => (await all("SELECT id, user_id, full_name, document_number, area, job_title FROM employee_records WHERE status != 'retirado' ORDER BY full_name"));

  if (p === "/api/talent" && request.method === "GET") {
    const [trainings, att, reviews, docs, emps] = await Promise.all([
      all("SELECT * FROM trainings ORDER BY training_date DESC LIMIT 200"),
      all("SELECT training_id, employee_id, employee_name, signed_at, score, attempts, viewed_json, restarts FROM training_attendance"),
      all("SELECT * FROM performance_reviews ORDER BY created_at DESC LIMIT 300"),
      all("SELECT id, batch_id, employee_id, employee_name, kind, title, file_name, status, signed_at, signed_ip, issued_number, issued_code, reject_reason, due_date, created_by_name, created_at FROM sign_documents ORDER BY created_at DESC LIMIT 500"),
      employees()
    ]);
    const byT = {};
    for (const a of att) (byT[a.training_id] ||= []).push(a);
    // Quién no tiene inducción registrada.
    const inducted = new Set(att.filter((a) => trainings.find((t) => t.id === a.training_id && t.kind === "induccion" && (t.modality !== "virtual" || a.signed_at))).map((a) => a.employee_id));
    return json({
      ok: true, today, trainingKinds: TRAINING_KINDS, docKinds: DOC_KINDS, criteria: CRITERIA.map(([key, label]) => ({ key, label })),
      trainings: trainings.map((t) => ({ ...t, materials: JSON.parse(t.materials_json || "[]").map((m) => ({ kind: m.kind, title: m.title, url: m.url || null, fileType: m.fileType || null })), quiz: JSON.parse(t.quiz_json || "[]"), attendees: (byT[t.id] || []).map((a) => ({ ...a, viewed: JSON.parse(a.viewed_json || "[]").length })) })), reviews: reviews.map((r) => ({ ...r, criteria: D.safeJsonParse(r.criteria_json, []) })), docs,
      employees: emps.map((e) => ({ id: e.id, name: e.full_name, area: e.area, jobTitle: e.job_title, hasUser: Boolean(e.user_id), hasDoc: Boolean(e.document_number) })),
      withoutInduction: emps.filter((e) => !inducted.has(e.id)).map((e) => e.full_name)
    }, 200, cors);
  }
  if (p === "/api/talent/trainings" && request.method === "POST") {
    const title = str(body.title, 200), td = date(body.trainingDate);
    const ids = Array.isArray(body.employeeIds) ? body.employeeIds.map(String).slice(0, 200) : [];
    if (!title || !td || !ids.length) return json({ ok: false, error: "Completa tema, fecha y quiénes asistieron." }, 400, cors);
    const emps = (await employees()).filter((e) => ids.includes(e.id));
    const id = D.makeId("trn");
    const kind = TRAINING_KINDS[body.kind] ? body.kind : "capacitacion";
    const virtual = body.modality === "virtual";
    const links = virtual ? (Array.isArray(body.links) ? body.links : []).map((l) => { const url = str(l.url, 600); const yt = youtubeId(url); return { kind: yt ? "youtube" : "enlace", title: str(l.title, 150) || (yt ? "Video" : "Enlace"), url, ...(yt ? { videoId: yt } : {}) }; }).filter((l) => /^https:\/\//i.test(l.url)).slice(0, 20) : [];
    const quiz = virtual ? (Array.isArray(body.quiz) ? body.quiz : []).map((q) => ({ q: str(q.q, 400), options: (Array.isArray(q.options) ? q.options : []).map((o) => str(o, 200)).filter(Boolean).slice(0, 6), answer: Number(q.answer) })).filter((q) => q.q && q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length).slice(0, 40) : [];
    if (virtual && !links.length && !body.willUpload) return json({ ok: false, error: "Agrega al menos un enlace o un archivo con el material." }, 400, cors);
    const passScore = Math.max(50, Math.min(100, Math.round(Number(body.passScore) || 80)));
    await env.DB.batch([
      env.DB.prepare("INSERT INTO trainings (id, title, kind, training_date, hours, facilitator, content, modality, materials_json, quiz_json, pass_score, due_date, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, title, kind, td, Math.max(0.25, Math.min(200, Number(body.hours) || 1)), str(body.facilitator, 120), str(body.content, 3000), virtual ? "virtual" : "presencial", JSON.stringify(links), JSON.stringify(quiz), passScore, virtual ? date(body.dueDate) : null, authUser.name, nowIso),
      ...emps.map((e) => env.DB.prepare("INSERT INTO training_attendance (training_id, employee_id, employee_name, user_id) VALUES (?, ?, ?, ?)").bind(id, e.id, e.full_name, e.user_id || null))
    ]);
    await audit("training_created", title, TRAINING_KINDS[kind] + (virtual ? " virtual" : "") + " · " + emps.length + " personas" + (quiz.length ? " · evaluación de " + quiz.length + " preguntas" : ""));
    // Las virtuales con archivos avisan cuando termina la subida (POST …/publish).
    if (!(virtual && body.willUpload)) await notifyTraining(id);
    return json({ ok: true, id }, 200, cors);
  }
  const tm = p.match(/^\/api\/talent\/trainings\/([a-z0-9_]+)\/(files|publish|attendees)$/);
  if (tm && request.method === "POST") {
    const t = await env.DB.prepare("SELECT * FROM trainings WHERE id = ?").bind(tm[1]).first();
    if (!t) return json({ ok: false, error: "No existe esa capacitación." }, 404, cors);
    if (tm[2] === "files") {
      const type = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
      if (!MATERIAL_TYPES[type]) return json({ ok: false, error: "Sube PDF, video (MP4, WebM o MOV) o imagen." }, 400, cors);
      const buf = await request.arrayBuffer();
      if (buf.byteLength > 95 * 1024 * 1024) return json({ ok: false, error: "El archivo pasa de 95 MB. Para videos largos, súbelo a YouTube o Drive y pega el enlace." }, 413, cors);
      const materials = JSON.parse(t.materials_json || "[]");
      if (materials.length >= 20) return json({ ok: false, error: "Máximo 20 materiales." }, 400, cors);
      const key = "talent/trainings/" + t.id + "/" + D.makeId("mat");
      await env.FILES.put(key, buf, { httpMetadata: { contentType: type } });
      materials.push({ kind: MATERIAL_TYPES[type], title: str(url.searchParams.get("name"), 150) || "Material", key, fileType: type });
      await env.DB.prepare("UPDATE trainings SET materials_json = ? WHERE id = ?").bind(JSON.stringify(materials), t.id).run();
      return json({ ok: true, count: materials.length }, 200, cors);
    }
    if (tm[2] === "publish") {
      await notifyTraining(t.id);
      return json({ ok: true }, 200, cors);
    }
    // Agregar personas (p. ej. quien acaba de entrar, a la inducción virtual ya armada).
    const ids = Array.isArray(body.employeeIds) ? body.employeeIds.map(String) : [];
    const have = new Set((await all("SELECT employee_id FROM training_attendance WHERE training_id = ?", t.id)).map((r) => r.employee_id));
    const emps = (await employees()).filter((e) => ids.includes(e.id) && !have.has(e.id));
    if (!emps.length) return json({ ok: false, error: "Esas personas ya están inscritas." }, 400, cors);
    await env.DB.batch(emps.map((e) => env.DB.prepare("INSERT INTO training_attendance (training_id, employee_id, employee_name, user_id) VALUES (?, ?, ?, ?)").bind(t.id, e.id, e.full_name, e.user_id || null)));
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
    if (status === "enviada" && e.user_id) await D.notify(authUser, [e.user_id], { kind: "payroll", title: "Tu evaluación de desempeño está lista", body: fields[0] + " · revísala, comenta y fírmala", section: "talent", refId: id }).catch(() => {});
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
    await D.notify(authUser, emps.map((e) => e.user_id), { kind: "payroll", urgent: kind === "contrato" || kind === "otrosi", title: "Tienes un documento para firmar: " + title, body: DOC_KINDS[kind] + (due ? " · antes del " + due : ""), section: "talent", refId: batch }).catch(() => {});
    return json({ ok: true, batch, count: emps.length }, 200, cors);
  }
  return json({ ok: false, error: "Ruta no encontrada." }, 404, cors);
}
