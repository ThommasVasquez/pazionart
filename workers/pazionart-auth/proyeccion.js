// Cobros que se repiten, ganancia por evento y proyección de caja.
// Los cobros repetidos crean cuentas por cobrar normales: la contabilidad sale de ahí (finance.js).
import { INCOME, TAX } from "./finance.js";
import { publicToken } from "./cotizaciones.js";

const R = Math.round;
const n = (v) => R(Number(v) || 0);
const str = (v, k = 300) => String(v ?? "").trim().slice(0, k);
const MONTHS = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");
const EVERY = [1, 2, 3, 6, 12];
const pad = (v) => String(v).padStart(2, "0");
const taxOf = (sub, tax) => R((sub * (TAX[tax] || TAX.none)[1]) / 100);
const monthAdd = (ym, k) => { const t = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 + k; return Math.floor(t / 12) + "-" + pad((t % 12) + 1); };
const lastDay = (ym) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
/** El 31 en febrero es el 28: se guarda el día pedido y se ajusta mes a mes. */
const onDay = (ym, day) => ym + "-" + pad(Math.min(day, lastDay(ym)));
export const nextDate = (iso, day, every) => onDay(monthAdd(iso.slice(0, 7), every), day);

/** Crea los cobros a los que ya les llegó el día. El id sale de la fecha: correrlo dos veces no duplica. */
export async function runRecurring(env, D, onlyId = null) {
  const today = D.todayBogotaIso(), nowIso = new Date().toISOString();
  const rows = (await env.DB.prepare("SELECT * FROM recurring_invoices WHERE status = 'activa' AND next_on <= ?" + (onlyId ? " AND id = ?" : "")).bind(...[today, onlyId].filter(Boolean)).all()).results || [];
  const created = [];
  for (const r of rows) {
    let on = r.next_on;
    const stmts = [], dates = [];
    for (let i = 0; i < 24 && on <= today && !(r.ends_on && on > r.ends_on); i++) {
      const tax = taxOf(n(r.subtotal_cop), r.tax);
      stmts.push(env.DB.prepare("INSERT OR IGNORE INTO ar_invoices (id, customer_name, customer_nit, customer_contact, concept, reference, cost_center, income_account, tax, issue_date, due_date, subtotal_cop, tax_cop, total_cop, notes, created_by_name, created_at, updated_at, token) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, 'Cobro que se repite', ?, ?, ?, ?)")
        .bind("arr_" + r.id.replace(/[^a-z0-9]/gi, "").toLowerCase() + on.replace(/-/g, ""), r.customer_name, r.customer_nit, r.customer_contact, r.concept + " · " + MONTHS[Number(on.slice(5, 7)) - 1] + " " + on.slice(0, 4), r.cost_center, r.income_account, r.tax, on, D.addDaysIso(on, n(r.pay_days)), n(r.subtotal_cop), tax, n(r.subtotal_cop) + tax, r.created_by_name, nowIso, nowIso, publicToken(env)));
      dates.push(on);
      on = nextDate(on, r.day, r.every_months);
    }
    const done = r.ends_on && on > r.ends_on;
    stmts.push(env.DB.prepare("UPDATE recurring_invoices SET next_on = ?, status = ?, updated_at = ? WHERE id = ? AND next_on = ?").bind(on, done ? "terminada" : "activa", nowIso, r.id, r.next_on));
    const res = await env.DB.batch(stmts);
    dates.forEach((d, i) => { if (res[i].meta?.changes) created.push({ customer: r.customer_name, total: n(r.subtotal_cop) + taxOf(n(r.subtotal_cop), r.tax) }); });
  }
  return created;
}

/** 8 a. m.: crea los cobros del día y le avisa a contabilidad para enviarlos. */
export async function remindRecurring(env, D) {
  const created = await runRecurring(env, D);
  if (!created.length) return;
  const users = ((await env.DB.prepare("SELECT * FROM users WHERE disabled = 0").all()).results || []).map((u) => D.formatUser(u)).filter((u) => u.canManageAccounting).map((u) => u.id);
  await D.notifyUsers(env, { id: "cobros", name: "Cobros" }, users, {
    kind: "receivables", section: "accounting", title: created.length === 1 ? "Se creó un cobro que se repite" : "Se crearon " + created.length + " cobros que se repiten",
    body: created.slice(0, 3).map((c) => c.customer).join(", ") + (created.length > 3 ? "…" : "") + ". En Contabilidad → Cartera puedes enviar el link de pago."
  }).catch(() => {});
}

async function eventRows(env) {
  const all = async (sql) => (await env.DB.prepare(sql).all()).results || [];
  const [inv, costs] = await Promise.all([
    all("SELECT i.id, i.customer_name, i.concept, i.reference, i.issue_date, i.cost_center, i.subtotal_cop, i.total_cop, i.quote_id, COALESCE((SELECT SUM(amount_cop) FROM ar_payments WHERE invoice_id = i.id), 0) AS paid FROM ar_invoices i WHERE i.status != 'anulada' ORDER BY i.issue_date DESC LIMIT 300"),
    all("SELECT c.*, p.payee_name, p.status AS payable_status FROM event_costs c LEFT JOIN payables p ON p.id = c.payable_id ORDER BY c.created_at")
  ]);
  const by = {};
  for (const c of costs) if (c.payable_status !== "anulada") (by[c.invoice_id] ||= []).push({ id: c.id, label: c.label, amount: n(c.amount_cop), payableId: c.payable_id, payee: c.payee_name || "" });
  return inv.map((i) => {
    const list = by[i.id] || [], cost = list.reduce((a, c) => a + c.amount, 0), income = n(i.subtotal_cop);
    return { id: i.id, customer: i.customer_name, concept: i.concept, reference: i.reference, date: i.issue_date, quoted: Boolean(i.quote_id), income, cost, profit: income - cost, margin: income ? (income - cost) / income : 0, pending: n(i.total_cop) - n(i.paid), costs: list };
  });
}

/** Lo que entra y sale cada mes, con lo que ya se sabe y el promedio de lo vendido. */
export async function cashflow(env, D, months) {
  const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all().catch(() => ({ results: [] }))).results || [];
  const today = D.todayBogotaIso(), first = today.slice(0, 7), list = Array.from({ length: months }, (_, i) => monthAdd(first, i));
  const end = onDay(list[months - 1], 31), yesterday = D.addDaysIso(today, -1), since = D.addDaysIso(today, -90);
  const lines = {}, notes = [];
  const add = (side, key, label, ym, v) => { const i = list.indexOf(ym); if (i < 0 || !v) return; (lines[key] ||= { key, label, side, values: list.map(() => 0) }).values[i] += v; };
  // Lo vencido se espera este mes.
  const monthOf = (iso) => (iso < today ? first : iso.slice(0, 7));
  const daysLeft = (ym) => (ym === first ? lastDay(ym) - Number(today.slice(8)) + 1 : lastDay(ym));

  const saved = await env.DB.prepare("SELECT value FROM acc_settings WHERE key = 'cashflow_start'").first().then((r) => JSON.parse(r?.value || "null")).catch(() => null);
  const book = n((await env.DB.prepare("SELECT SUM(e.debit - e.credit) AS s FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE e.account_code IN ('110505', '111005') AND v.status = 'contabilizado' AND v.date <= ?").bind(today).first().catch(() => null))?.s);

  // ---- Entra
  let late = 0;
  for (const i of await all("SELECT i.due_date, i.total_cop, COALESCE((SELECT SUM(amount_cop) FROM ar_payments WHERE invoice_id = i.id), 0) AS paid FROM ar_invoices i WHERE i.status = 'abierta'")) {
    const v = Math.max(0, n(i.total_cop) - n(i.paid));
    if (i.due_date < today) late += v;
    add("in", "cobros", "Cuentas por cobrar", monthOf(i.due_date), v);
  }
  if (late) notes.push({ key: "vencido", amount: late });
  for (const r of await all("SELECT * FROM recurring_invoices WHERE status = 'activa'")) {
    const v = n(r.subtotal_cop) + taxOf(n(r.subtotal_cop), r.tax);
    for (let on = r.next_on, k = 0; on <= end && k < 40 && !(r.ends_on && on > r.ends_on); on = nextDate(on, r.day, r.every_months), k++) add("in", "repetidos", "Cobros que se repiten", monthOf(D.addDaysIso(on, n(r.pay_days))), v);
  }
  let unpriced = 0;
  for (const r of await all("SELECT r.guest_name, r.created_by, r.check_in, r.total_cop, COALESCE((SELECT SUM(amount_cop) FROM web_payments WHERE reservation_id = r.id AND status = 'aprobado'), 0) + COALESCE((SELECT SUM(CASE kind WHEN 'abono' THEN amount_cop WHEN 'devolucion' THEN -amount_cop ELSE 0 END) FROM reservation_payments WHERE reservation_id = r.id AND voided_at IS NULL), 0) AS paid FROM reservations r WHERE r.status NOT IN ('cancelada', 'check_out') AND r.check_in BETWEEN ? AND ?", today, end)) {
    if (r.created_by === "ical" && /^Bloqueo /.test(r.guest_name || "")) continue;
    if (!n(r.total_cop)) { unpriced++; continue; }
    add("in", "reservas", "Reservas ya hechas", r.check_in.slice(0, 7), Math.max(0, n(r.total_cop) - n(r.paid)));
  }
  if (unpriced) notes.push({ key: "sin_valor", count: unpriced });

  const budgets = await all("SELECT month, item, amount_cop FROM monthly_budgets WHERE item IN ('restaurante', 'tienda', 'mercado', 'nomina') ORDER BY month");
  const budget = (item, ym) => { const b = budgets.filter((x) => x.item === item); return n((b.find((x) => x.month === ym) || b.filter((x) => x.month < ym).pop())?.amount_cop); };
  /** Promedio por día desde el primer movimiento de los últimos 90 días; con menos de dos semanas de datos se usa el presupuesto. */
  const estimate = (side, key, label, items, days, from = today) => {
    const start = days.map((d) => d.date).sort()[0], span = start ? R((Date.parse(yesterday) - Date.parse(start)) / 864e5) + 1 : 0;
    const daily = span >= 14 ? days.reduce((a, d) => a + d.v, 0) / span : 0;
    let used = daily ? "promedio" : "sin_datos";
    for (const ym of list) {
      if (onDay(ym, 31) < from) continue;
      const k = from > today && ym === from.slice(0, 7) ? lastDay(ym) - Number(from.slice(8)) + 1 : daysLeft(ym);
      if (daily) add(side, key, label, ym, R(daily * k));
      else { const b = items.reduce((a, i) => a + budget(i, ym), 0); if (b) { used = "presupuesto"; add(side, key, label, ym, R((b * k) / lastDay(ym))); } }
    }
    notes.push({ key: "estimado", line: key, label, used, daily: R(daily), days: span });
  };
  const rep = await D.computeReport(env, since, yesterday);
  estimate("in", "ventas", "Ventas de restaurante y tienda", ["restaurante", "tienda"], rep.daily.map((d) => ({ date: d.date, v: d.restaurante + d.tienda })).filter((d) => d.v));

  // ---- Sale
  for (const p of await all("SELECT p.due_date, p.amount_cop, COALESCE((SELECT SUM(amount_cop) FROM payable_payments WHERE payable_id = p.id), 0) AS paid FROM payables p WHERE p.status = 'pendiente'")) add("out", "pagos", "Cuentas por pagar", monthOf(p.due_date), Math.max(0, n(p.amount_cop) - n(p.paid)));
  const services = await all("SELECT s.*, (SELECT amount_cop FROM payables WHERE service_id = s.id AND estimated = 0 AND status != 'anulada' ORDER BY due_date DESC LIMIT 1) AS last_cop FROM utility_services s WHERE s.active = 1");
  const billed = new Set((await all("SELECT service_id, due_date FROM payables WHERE service_id IS NOT NULL AND due_date >= ?", first + "-01")).flatMap((p) => [p.service_id + p.due_date, p.service_id + p.due_date.slice(0, 7)]));
  for (const s of services) {
    const v = n(s.last_cop) || n(s.estimated_cop);
    if (s.frequency === "semanal") {
      const gap = (n(s.weekday ?? 6) - new Date(today + "T12:00:00Z").getUTCDay() + 7) % 7;
      for (let d = D.addDaysIso(today, gap); d <= end; d = D.addDaysIso(d, 7)) if (!billed.has(s.id + d) && !(s.starts_on && d < s.starts_on)) add("out", "fijos", "Servicios y pagos fijos", d.slice(0, 7), v);
    } else for (const ym of list) if (!billed.has(s.id + ym) && !(s.starts_on && onDay(ym, n(s.due_day) || 15) < s.starts_on)) add("out", "fijos", "Servicios y pagos fijos", ym, v);
  }
  // El mercado a crédito de ahora se paga en un mes; lo que ya se debe está en Cuentas por pagar.
  const market = await all("SELECT purchase_date AS date, total_cop AS v, payment_method FROM rest_purchases WHERE purchase_date BETWEEN ? AND ?", since, yesterday);
  const cash = market.filter((m) => m.payment_method !== "credito"), credit = market.filter((m) => m.payment_method === "credito");
  estimate("out", "mercado", "Mercado del restaurante", ["mercado"], cash.length ? cash.map((m) => ({ date: market.map((x) => x.date).sort()[0], v: n(m.v) })) : []);
  if (credit.length && cash.length) estimate("out", "mercado", "Mercado del restaurante", [], credit.map((m) => ({ date: market.map((x) => x.date).sort()[0], v: n(m.v) })), D.addDaysIso(today, 30));

  // Nómina: el promedio de las últimas quincenas cerradas, el 15 y el último día.
  const periods = (await all("SELECT id, results_json FROM payroll_periods ORDER BY id DESC LIMIT 4")).map((p) => ({ id: p.id, rows: (() => { try { return JSON.parse(p.results_json) || []; } catch { return []; } })() }));
  const tip = D.tipLabel, avg = (f) => (periods.length ? periods.reduce((a, p) => a + p.rows.reduce((s, x) => s + f(x), 0), 0) / periods.length : 0);
  const gross = R(avg((x) => (Number(x.totalEarnings) || 0) - (x.earnings || []).filter((l) => l.label === tip).reduce((s, l) => s + (Number(l.amount) || 0), 0)));
  const pila = services.some((s) => /pila|seguridad social|parafiscal/i.test(s.name + " " + s.provider)) ? 0 : R(avg((x) => Number(x.employer?.total) || (x.employer?.lines || []).reduce((s, l) => s + (Number(l.amount) || 0), 0)));
  const closed = new Set((await all("SELECT id FROM payroll_periods WHERE id >= ?", first)).map((p) => p.id));
  for (const ym of list) {
    if (gross) for (const [q, day] of [["Q1", 15], ["Q2", 31]]) { if (onDay(ym, day) >= today && !closed.has(ym + "-" + q)) add("out", "nomina", "Nómina", ym, gross + pila); }
    else add("out", "nomina", "Nómina", ym, R((budget("nomina", ym) * daysLeft(ym)) / lastDay(ym)));
  }
  notes.push({ key: "estimado", line: "nomina", label: "Nómina", used: gross ? "quincenas" : lines.nomina ? "presupuesto" : "sin_datos", daily: 0, days: periods.length });

  const start = saved ? n(saved.amount) : book;
  let run = start;
  const L = Object.values(lines), sum = (side, i) => L.filter((l) => l.side === side).reduce((a, l) => a + l.values[i], 0);
  const totals = list.map((ym, i) => { const inn = sum("in", i), out = sum("out", i); run += inn - out; return { month: ym, in: inn, out, balance: run }; });
  return { today, start: { amount: start, on: saved?.on || today, manual: Boolean(saved), book }, months: totals, lines: L, notes, firstNegative: totals.find((t) => t.balance < 0)?.month || null };
}

/** /api/finance/recurring, /events y /cashflow (el permiso de contabilidad ya se revisó). null = no es de aquí. */
export async function handleProjection(request, env, url, cors, authUser, D, body) {
  const p = url.pathname, json = D.json, today = D.todayBogotaIso(), nowIso = new Date().toISOString(), GET = request.method === "GET", POST = request.method === "POST";
  const audit = (action, label, details = "") => D.logAudit(env, authUser, { action, category: "accounting", targetLabel: label, details }).catch(() => {});
  const bad = (error, status = 400) => json({ ok: false, error }, status, cors);

  if (p === "/api/finance/recurring" && GET) return json({ ok: true, items: (await env.DB.prepare("SELECT * FROM recurring_invoices ORDER BY status = 'activa' DESC, next_on LIMIT 300").all()).results || [] }, 200, cors);
  if (p === "/api/finance/recurring" && POST) {
    const customer = str(body.customerName, 120), concept = str(body.concept, 200), sub = n(body.subtotal), every = Number(body.everyMonths) || 1;
    const start = D.isIsoDate(body.startsOn) ? body.startsOn : today, ends = D.isIsoDate(body.endsOn) ? body.endsOn : null;
    if (!customer || !concept || sub <= 0) return bad("Completa cliente, concepto y valor.");
    if (!EVERY.includes(every)) return bad("Elige cada cuánto se cobra.");
    if (start < today) return bad("El primer cobro no puede ser una fecha pasada.");
    if (ends && ends < start) return bad("El último cobro no puede ser antes del primero.");
    const id = D.makeId("rec");
    await env.DB.prepare("INSERT INTO recurring_invoices (id, customer_name, customer_nit, customer_contact, concept, income_account, cost_center, tax, subtotal_cop, every_months, day, pay_days, next_on, ends_on, created_by, created_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, customer, str(body.customerNit, 20), str(body.customerContact, 120), concept, INCOME[body.incomeAccount] ? body.incomeAccount : "429595", str(body.costCenter, 20) || "general", TAX[body.tax] ? body.tax : "none", sub, every, Number(start.slice(8)), Math.min(180, Math.max(0, n(body.payDays ?? 5))), start, ends, authUser.id, authUser.name, nowIso, nowIso).run();
    await audit("recurring_created", customer + " · " + concept, "Cada " + every + " mes(es) desde " + start);
    const made = await runRecurring(env, D, id);
    return json({ ok: true, id, created: made.length }, 200, cors);
  }
  const rec = p.match(/^\/api\/finance\/recurring\/([a-zA-Z0-9_-]+)$/);
  if (rec && request.method === "PATCH") {
    const r = await env.DB.prepare("SELECT * FROM recurring_invoices WHERE id = ?").bind(rec[1]).first();
    if (!r) return bad("No existe.", 404);
    const status = ["activa", "pausada", "terminada"].includes(body.status) ? body.status : null;
    if (!status || r.status === "terminada") return bad("Ese cobro ya terminó. Crea uno nuevo.", 409);
    // Al reactivar no se cobran de golpe los meses que estuvo en pausa.
    let next = r.next_on;
    if (status === "activa") while (next < today) next = nextDate(next, r.day, r.every_months);
    await env.DB.prepare("UPDATE recurring_invoices SET status = ?, next_on = ?, updated_at = ? WHERE id = ?").bind(status, next, nowIso, r.id).run();
    await audit("recurring_updated", r.customer_name + " · " + r.concept, status);
    return json({ ok: true }, 200, cors);
  }

  if (p === "/api/finance/events" && GET) {
    const payables = (await env.DB.prepare("SELECT p.id, p.payee_name, p.concept, p.amount_cop, p.due_date, COALESCE((SELECT SUM(amount_cop) FROM event_costs WHERE payable_id = p.id), 0) AS used FROM payables p WHERE p.status != 'anulada' ORDER BY COALESCE(p.issue_date, p.due_date) DESC LIMIT 200").all()).results || [];
    return json({ ok: true, items: await eventRows(env), payables: payables.map((x) => ({ id: x.id, payee: x.payee_name, concept: x.concept, date: x.due_date, left: n(x.amount_cop) - n(x.used) })).filter((x) => x.left > 0) }, 200, cors);
  }
  const cost = p.match(/^\/api\/finance\/events\/([a-z0-9_]+)\/costs(?:\/([a-zA-Z0-9_-]+))?$/);
  if (cost) {
    const inv = await env.DB.prepare("SELECT id, customer_name, concept FROM ar_invoices WHERE id = ? AND status != 'anulada'").bind(cost[1]).first();
    if (!inv) return bad("No existe.", 404);
    const label = inv.customer_name + " · " + inv.concept;
    if (POST && !cost[2]) {
      const amount = n(body.amount);
      if (amount <= 0) return bad("Escribe el valor del costo.");
      let name = str(body.label, 160), payable = null;
      if (body.payableId) {
        payable = await env.DB.prepare("SELECT p.id, p.payee_name, p.concept, p.amount_cop - COALESCE((SELECT SUM(amount_cop) FROM event_costs WHERE payable_id = p.id), 0) AS left_cop FROM payables p WHERE p.id = ? AND p.status != 'anulada'").bind(str(body.payableId, 80)).first();
        if (!payable) return bad("Esa cuenta por pagar no existe.", 404);
        if (amount > n(payable.left_cop)) return bad("De esa factura solo quedan " + n(payable.left_cop) + " sin asignar a un evento.");
        name ||= payable.payee_name + (payable.concept ? " · " + payable.concept : "");
      }
      if (!name) return bad("Escribe de qué es el costo.");
      await env.DB.prepare("INSERT INTO event_costs (id, invoice_id, payable_id, label, amount_cop, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(D.makeId("evc"), inv.id, payable?.id || null, name.slice(0, 200), amount, authUser.name, nowIso).run();
      await audit("event_cost_added", label, name + " · " + amount);
      return json({ ok: true }, 200, cors);
    }
    if (request.method === "DELETE" && cost[2]) {
      const r = await env.DB.prepare("DELETE FROM event_costs WHERE id = ? AND invoice_id = ?").bind(cost[2], inv.id).run();
      if (!r.meta?.changes) return bad("No existe.", 404);
      await audit("event_cost_removed", label);
      return json({ ok: true }, 200, cors);
    }
  }

  if (p === "/api/finance/cashflow" && GET) return json({ ok: true, ...await cashflow(env, D, Math.min(12, Math.max(3, Number(url.searchParams.get("months")) || 6))) }, 200, cors);
  if (p === "/api/finance/cashflow/start" && request.method === "PUT") {
    if (body.amount === null) await env.DB.prepare("DELETE FROM acc_settings WHERE key = 'cashflow_start'").run();
    else {
      if (!Number.isFinite(Number(body.amount))) return bad("Escribe cuánta plata hay hoy.");
      await env.DB.prepare("INSERT INTO acc_settings (key, value, updated_by, updated_at) VALUES ('cashflow_start', ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at").bind(JSON.stringify({ amount: n(body.amount), on: today }), authUser.id, nowIso).run();
    }
    await audit("cashflow_start", "Proyección de caja", body.amount === null ? "Vuelve al saldo de los libros" : String(n(body.amount)));
    return json({ ok: true }, 200, cors);
  }
  return null;
}
