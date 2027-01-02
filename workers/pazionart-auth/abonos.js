// Plata de las reservas: abonos, devoluciones y saldo. De aquí salen la caja del día, la contabilidad y la proyección.
// Los pagos hechos en la página (web_payments) se suman para el saldo, pero se contabilizan por su lado.
const n = (v) => Math.round(Number(v) || 0);
const METHODS = { efectivo: "Efectivo", transferencia: "Transferencia", tarjeta: "Tarjeta" };
const KINDS = { abono: "Abono", devolucion: "Devolución", aplicado: "Abono aplicado a la cuenta" };
const cop = (v) => "$ " + new Intl.NumberFormat("es-CO").format(v);
/** Lo que queda en nuestras manos por una reserva (abonos menos lo devuelto y lo ya aplicado a la cuenta). */
const HELD = "COALESCE((SELECT SUM(CASE kind WHEN 'abono' THEN amount_cop ELSE -amount_cop END) FROM reservation_payments WHERE reservation_id = ? AND voided_at IS NULL), 0)";
/** Lo que el huésped lleva pagado (aplicar el abono a la cuenta no cambia lo pagado). */
const PAID = "COALESCE((SELECT SUM(CASE kind WHEN 'abono' THEN amount_cop WHEN 'devolucion' THEN -amount_cop ELSE 0 END) FROM reservation_payments WHERE reservation_id = ? AND voided_at IS NULL), 0)";
const WEB = "COALESCE((SELECT SUM(amount_cop) FROM web_payments WHERE reservation_id = ? AND status = 'aprobado'), 0)";

export async function reservationMoney(env, id) {
  const r = await env.DB.prepare("SELECT " + PAID + " AS paid, " + HELD + " AS held, " + WEB + " AS web").bind(id, id, id).first();
  return { paid: n(r.paid) + n(r.web), held: n(r.held), web: n(r.web) };
}

/** Agrega a cada reserva lo abonado y sus movimientos (solo para quien administra reservas). */
export async function withPayments(env, rows) {
  const pays = (await env.DB.prepare("SELECT id, reservation_id, kind, paid_on, amount_cop, method, reference, created_by_name, voided_at, voided_by_name, void_reason FROM reservation_payments WHERE reservation_id IN (SELECT value FROM json_each(?)) ORDER BY paid_on, created_at").bind(JSON.stringify(rows.map((r) => r.id))).all()).results || [];
  const web = (await env.DB.prepare("SELECT reservation_id, reference, amount_cop, updated_at FROM web_payments WHERE status = 'aprobado' AND reservation_id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(rows.map((r) => r.id))).all()).results || [];
  const by = new Map(rows.map((r) => [r.id, { payments: [], paid: 0, held: 0, web: 0 }]));
  for (const p of pays) {
    const x = by.get(p.reservation_id);
    x.payments.push(p);
    if (p.voided_at) continue;
    if (p.kind !== "aplicado") x.paid += p.kind === "abono" ? n(p.amount_cop) : -n(p.amount_cop);
    x.held += p.kind === "abono" ? n(p.amount_cop) : -n(p.amount_cop);
  }
  for (const w of web) { const x = by.get(w.reservation_id); x.paid += n(w.amount_cop); x.web += n(w.amount_cop); }
  return rows.map((r) => { const x = by.get(r.id); return { ...r, payments: x.payments, paid_cop: x.paid, held_cop: x.held, web_paid_cop: x.web }; });
}

/** Revisa los datos de un movimiento. Devuelve { error } o los datos limpios. */
export async function cleanPayment(env, D, raw, today) {
  const amount = n(raw?.amount), on = raw?.paidOn ? String(raw.paidOn) : today;
  const kind = KINDS[raw?.kind] ? raw.kind : "abono", method = METHODS[raw?.method] ? raw.method : null;
  if (amount <= 0 || amount > 1e9) return { error: "Escribe cuánto fue." };
  if (!method) return { error: "Elige el medio de pago." };
  if (!D.isIsoDate(on) || on < "2020-01-01") return { error: "Revisa la fecha del pago." };
  if (on > today) return { error: "La fecha del pago no puede ser futura." };
  const closed = await closedDay(env, on);
  if (closed) return { error: closed };
  return { amount, on, kind, method, reference: String(raw?.reference || "").trim().slice(0, 120) };
}
// El cierre ya comparó lo contado con lo esperado: mover plata de ese día lo descuadraría.
async function closedDay(env, day) {
  return await env.DB.prepare("SELECT day FROM cash_closings WHERE day = ?").bind(day).first()
    ? "La caja del " + day + " ya está cerrada. Usa la fecha de hoy o reabre ese cierre." : null;
}

const INSERT = "INSERT INTO reservation_payments (id, reservation_id, kind, paid_on, amount_cop, method, reference, created_by, created_by_name, created_at) ";
export function firstPaymentStmt(env, D, user, reservationId, p, nowIso) {
  return env.DB.prepare(INSERT + "VALUES (?, ?, 'abono', ?, ?, ?, ?, ?, ?, ?)").bind(D.makeId("rpay"), reservationId, p.on, p.amount, p.method, p.reference, user.id, user.name, nowIso);
}

/** POST /api/reservations/:id/payments y /api/reservations/:id/payments/:pago/void */
export async function handleReservationPayments(request, env, url, cors, user, D) {
  const m = url.pathname.match(/^\/api\/reservations\/([A-Za-z0-9_-]+)\/payments(?:\/([A-Za-z0-9_-]+)\/void)?$/);
  if (!m || request.method !== "POST") return D.json({ ok: false, error: "No existe." }, 404, cors);
  const r = await env.DB.prepare("SELECT * FROM reservations WHERE id = ?").bind(m[1]).first();
  if (!r) return D.json({ ok: false, error: "Reserva no encontrada." }, 404, cors);
  const body = await request.json().catch(() => null) || {};
  const today = D.todayBogotaIso(), nowIso = new Date().toISOString();
  const fail = (error, status = 400) => D.json({ ok: false, error }, status, cors);
  const audit = (action, details) => D.logAudit(env, user, { action, category: "reservations", targetLabel: r.space_name + " · " + r.guest_name, details });
  if (m[2]) {
    const p = await env.DB.prepare("SELECT * FROM reservation_payments WHERE id = ? AND reservation_id = ?").bind(m[2], r.id).first();
    if (!p) return fail("Ese pago no existe.", 404);
    if (p.voided_at) return fail("Ese pago ya estaba anulado.", 409);
    const reason = String(body.reason || "").trim().slice(0, 300);
    if (reason.length < 4) return fail("Escribe por qué se anula.");
    const closed = await closedDay(env, p.paid_on);
    if (closed) return fail(closed, 409);
    const done = await env.DB.prepare("UPDATE reservation_payments SET voided_at = ?, voided_by_name = ?, void_reason = ? WHERE id = ? AND voided_at IS NULL AND (kind != 'abono' OR " + HELD + " >= amount_cop) AND (kind != 'devolucion' OR ? <= 0 OR " + PAID + " + " + WEB + " + amount_cop <= ?)")
      .bind(nowIso, user.name, reason, p.id, r.id, n(r.total_cop), r.id, r.id, n(r.total_cop)).run();
    if (!done.meta.changes) return fail(p.kind === "abono" ? "Parte de ese abono ya se devolvió o se aplicó: anula primero ese movimiento." : "Si anulas esa devolución, lo pagado pasaría del valor de la reserva.", 409);
    await audit("reservation_payment_voided", KINDS[p.kind] + " " + cop(n(p.amount_cop)) + " · " + reason);
    return D.json({ ok: true }, 200, cors);
  }
  const p = await cleanPayment(env, D, body, today);
  if (p.error) return fail(p.error);
  if (p.kind === "abono" && r.status === "cancelada") return fail("La reserva está cancelada.", 409);
  if (p.kind === "aplicado" && r.type !== "restaurante") return fail("Eso es solo para reservas del restaurante.");
  if (p.kind === "abono" && r.type === "chalet" && !n(r.total_cop)) return fail("Primero ponle el valor total a la reserva.");
  // El tope se revisa dentro del mismo INSERT: dos personas registrando a la vez no se pasan.
  const base = [D.makeId("rpay"), r.id, p.kind, p.on, p.amount, p.method, p.reference, user.id, user.name, nowIso];
  const res = p.kind === "abono"
    ? await env.DB.prepare(INSERT + "SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ? = 0 OR " + PAID + " + " + WEB + " + ? <= ?").bind(...base, n(r.total_cop), r.id, r.id, p.amount, n(r.total_cop)).run()
    : await env.DB.prepare(INSERT + "SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE " + HELD + " >= ?").bind(...base, r.id, p.amount).run();
  if (!res.meta.changes) {
    const x = await reservationMoney(env, r.id);
    if (p.kind === "abono") return fail("El saldo es " + cop(Math.max(0, n(r.total_cop) - x.paid)) + ": el abono no puede ser mayor.", 409);
    return fail("Solo hay " + cop(Math.max(0, x.held)) + " abonados aquí." + (x.web ? " Lo pagado en la página se devuelve desde Wompi." : ""), 409);
  }
  if (p.kind === "abono") await D.confirmByPayment(env, r.id, nowIso);
  await audit(p.kind === "abono" ? "reservation_payment" : p.kind === "devolucion" ? "reservation_refund" : "reservation_deposit_applied", KINDS[p.kind] + " " + cop(p.amount) + " · " + METHODS[p.method] + (p.reference ? " · " + p.reference : ""));
  return D.json({ ok: true, ...(await reservationMoney(env, r.id)) }, 201, cors);
}

/** Lo que estos movimientos ponen en la caja de un día. Una devolución por banco no sale de la caja. */
export async function cashFromReservations(env, day) {
  const out = { efectivo: 0, tarjeta: 0, transferencia: 0 };
  for (const p of (await env.DB.prepare("SELECT kind, method, amount_cop FROM reservation_payments WHERE voided_at IS NULL AND paid_on = ?").bind(day).all()).results || []) {
    if (p.kind === "abono") out[p.method] += n(p.amount_cop);
    else if (p.kind === "aplicado" || p.method === "efectivo") out[p.method] -= n(p.amount_cop);
  }
  return out;
}

/**
 * Comprobantes de un mes. Lo recibido antes del día de salida es un anticipo (280505) y ese día se cruza con el huésped;
 * los del restaurante o de una reserva cancelada siguen como anticipo hasta aplicarse o devolverse.
 */
export async function reservationVouchers(env, from, to, thirdOf, methodAccount) {
  const out = [];
  const SELECT = "SELECT p.*, r.type, r.status AS rstatus, r.total_cop, r.space_name, r.guest_name, COALESCE(r.check_out, r.check_in) AS stay_end, c.guests_json FROM reservation_payments p JOIN reservations r ON r.id = p.reservation_id LEFT JOIN guest_checkins c ON c.reservation_id = r.id WHERE p.voided_at IS NULL AND ";
  const isStay = (p) => p.type === "chalet" && p.rstatus !== "cancelada" && n(p.total_cop) > 0;
  for (const p of (await env.DB.prepare(SELECT + "p.paid_on BETWEEN ? AND ? ORDER BY p.paid_on, p.created_at").bind(from, to).all()).results || []) {
    const cc = p.type === "restaurante" ? "restaurante" : "chalets", third = thirdOf(p.guest_name, p.guests_json), v = n(p.amount_cop);
    const adv = isStay(p) && p.paid_on >= p.stay_end ? "130505" : "280505";
    const what = p.kind === "abono" ? (adv === "280505" ? "Anticipo de " : "Abono de ") : p.kind === "devolucion" ? "Devolución a " : "Anticipo aplicado a la cuenta de ";
    const money = { account: methodAccount(p.method), cost_center: cc, description: KINDS[p.kind] + " (" + p.method + ")", ...third };
    const guest = { account: adv, cost_center: cc, description: p.space_name + " · " + p.guest_name, ...third };
    out.push({ key: "rpay:" + p.id, type: p.kind === "abono" ? "RC" : p.kind === "devolucion" ? "CE" : "AJ", date: p.paid_on, description: what + p.guest_name + " · " + p.space_name + (p.reference ? " · " + p.reference : ""),
      lines: p.kind === "abono" ? [{ ...money, debit: v }, { ...guest, credit: v }] : [{ ...guest, debit: v }, { ...money, credit: v }] });
  }
  const early = new Map();
  for (const p of (await env.DB.prepare(SELECT + "r.type = 'chalet' AND p.paid_on < COALESCE(r.check_out, r.check_in) AND COALESCE(r.check_out, r.check_in) BETWEEN ? AND ?").bind(from, to).all()).results || []) {
    if (!isStay(p)) continue;
    const x = early.get(p.reservation_id) || { p, sum: 0 };
    x.sum += p.kind === "abono" ? n(p.amount_cop) : -n(p.amount_cop);
    early.set(p.reservation_id, x);
  }
  for (const [id, { p, sum }] of early) {
    if (sum <= 0) continue;
    const line = { cost_center: "chalets", description: "Anticipo aplicado a la estadía", ...thirdOf(p.guest_name, p.guests_json) };
    out.push({ key: "resadv:" + id, type: "AJ", date: p.stay_end, description: "Cruce del anticipo de " + p.guest_name + " · " + p.space_name, lines: [{ account: "280505", debit: sum, ...line }, { account: "130505", credit: sum, ...line }] });
  }
  return out;
}
