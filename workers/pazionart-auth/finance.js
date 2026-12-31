// Cartera (cuentas por cobrar), conciliación bancaria y activos fijos. Todo se contabiliza solo en la contabilidad.
import { handleQuotes, publicToken } from "./cotizaciones.js";
import { handleProjection } from "./proyeccion.js";

const R = Math.round;
const n = (v) => R(Number(v) || 0);

export const ASSET_CATEGORIES = {
  terrenos: { label: "Terrenos (no se deprecian)", account: "150405", dep: null, life: 0 },
  construcciones: { label: "Construcciones y edificaciones", account: "151605", dep: "516005", life: 540 },
  maquinaria: { label: "Maquinaria y equipo (cocina, lavandería)", account: "152005", dep: "516010", life: 120 },
  muebles: { label: "Muebles, enseres y equipo de oficina", account: "152405", dep: "516015", life: 120 },
  computo: { label: "Equipo de cómputo y comunicación", account: "152805", dep: "516020", life: 60 },
  vehiculos: { label: "Flota y equipo de transporte", account: "154005", dep: "516035", life: 120 }
};
export const FINANCE_PUC = {
  "1504": "Terrenos", "150405": "Terrenos", "1520": "Maquinaria y equipo", "152005": "Maquinaria y equipo", "1540": "Flota y equipo de transporte", "154005": "Vehículos",
  "5160": "Depreciaciones", "516005": "Depreciación de construcciones", "516010": "Depreciación de maquinaria y equipo", "516015": "Depreciación de muebles y equipo de oficina",
  "516020": "Depreciación de equipo de cómputo", "516035": "Depreciación de flota y equipo de transporte",
  "5310": "Pérdida en venta y retiro de bienes", "531015": "Retiro de propiedades, planta y equipo", "530515": "Gravamen a los movimientos financieros (4x1000)"
};
export const INCOME = { "414005": "Alojamiento", "414010": "Restaurante y eventos", "413595": "Tienda", "429595": "Otros ingresos" };
export const TAX = { none: ["Sin impuesto", 0, null], iva: ["IVA 19 %", 19, "240805"], inc: ["Impuesto al consumo 8 %", 8, "249505"] };
const ADJUST = { "530505": "Comisiones y gastos bancarios", "530515": "4x1000 (GMF)", "421005": "Intereses ganados", "429595": "Otro ingreso", "519595": "Otro gasto" };
const methodAcc = (m) => (m === "efectivo" ? "110505" : "111005");
const monthsBetween = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
const nextMonth = (iso) => { const [y, m] = iso.slice(0, 7).split("-").map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`; };

/** Depreciación de un activo en un mes (línea recta) y lo acumulado al cierre de ese mes. */
export function depreciation(a, period) {
  const cat = ASSET_CATEGORIES[a.category];
  const base = n(a.cost_cop) - n(a.residual_cop);
  if (!cat?.dep || !a.life_months || base <= 0) return { month: 0, accumulated: n(a.accumulated_opening_cop), book: n(a.cost_cop) - n(a.accumulated_opening_cop) };
  const monthly = base / a.life_months;
  const cap = base - n(a.accumulated_opening_cop);
  const cum = (k) => Math.min(cap, R(monthly * Math.max(0, k)));
  const lastIdx = a.status === "baja" && a.disposed_on ? monthsBetween(a.dep_start, a.disposed_on.slice(0, 7)) : Infinity; // deprecia hasta el mes de la baja
  const idx = monthsBetween(a.dep_start, period); // 0 = primer mes que deprecia
  const done = Math.max(0, Math.min(idx + 1, lastIdx + 1));
  const month = idx >= 0 && idx <= lastIdx ? cum(idx + 1) - cum(idx) : 0;
  const accumulated = n(a.accumulated_opening_cop) + cum(done);
  return { month, accumulated, book: n(a.cost_cop) - accumulated, monthly: R(monthly) };
}

/** Comprobantes que salen de este módulo en un mes (los usa la contabilidad). */
export async function buildFinanceExpected(D, env, period, from, to) {
  const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all().catch(() => ({ results: [] }))).results || [];
  const out = [];
  for (const i of await all("SELECT * FROM ar_invoices WHERE status != 'anulada' AND issue_date BETWEEN ? AND ?", from, to)) {
    const third = { third_id: String(i.customer_nit || "").replace(/[^\d-]/g, ""), third_name: i.customer_name };
    const t = TAX[i.tax] || TAX.none;
    const lines = [{ account: "130505", debit: n(i.total_cop), cost_center: i.cost_center, description: i.concept + (i.reference ? " · fact. " + i.reference : ""), ...third },
      { account: i.income_account, credit: n(i.subtotal_cop), cost_center: i.cost_center, description: i.concept, ...third }];
    if (t[2] && n(i.tax_cop)) lines.push({ account: t[2], credit: n(i.tax_cop), cost_center: i.cost_center, description: t[0], ...third });
    out.push({ key: "ar:" + i.id, type: "VT", date: i.issue_date, description: "Venta a crédito · " + i.customer_name + " · " + i.concept, lines });
  }
  // Lo que pagaron antes del día de la venta (anticipos) se cruza ese día con la cuenta del cliente.
  for (const a of await all("SELECT i.id, i.customer_name, i.customer_nit, i.cost_center, i.concept, i.issue_date, SUM(p.amount_cop) AS advance FROM ar_invoices i JOIN ar_payments p ON p.invoice_id = i.id AND p.paid_on < i.issue_date WHERE i.status != 'anulada' AND i.issue_date BETWEEN ? AND ? GROUP BY i.id", from, to)) {
    const third = { third_id: String(a.customer_nit || "").replace(/[^\d-]/g, ""), third_name: a.customer_name };
    out.push({ key: "aradv:" + a.id, type: "AJ", date: a.issue_date, description: "Cruce del anticipo de " + a.customer_name + " · " + a.concept, lines: [
      { account: "280505", debit: n(a.advance), cost_center: a.cost_center, description: "Anticipo aplicado a la venta", ...third },
      { account: "130505", credit: n(a.advance), cost_center: a.cost_center, description: "Anticipo aplicado a la venta", ...third }] });
  }
  for (const p of await all("SELECT p.*, i.customer_name, i.customer_nit, i.cost_center, i.issue_date FROM ar_payments p JOIN ar_invoices i ON i.id = p.invoice_id WHERE i.status != 'anulada' AND p.paid_on BETWEEN ? AND ?", from, to)) {
    const third = { third_id: String(p.customer_nit || "").replace(/[^\d-]/g, ""), third_name: p.customer_name };
    const early = p.paid_on < p.issue_date;
    out.push({ key: "arpay:" + p.id, type: "RC", date: p.paid_on, description: (early ? "Anticipo de " : "Abono de ") + p.customer_name + (p.reference ? " · " + p.reference : ""), lines: [
      { account: methodAcc(p.method), debit: n(p.amount_cop), cost_center: p.cost_center, description: "Abono a cartera (" + p.method + ")", ...third },
      { account: early ? "280505" : "130505", credit: n(p.amount_cop), cost_center: p.cost_center, description: early ? "Anticipo recibido antes de la venta" : "Abono a cartera", ...third }] });
  }
  // Ajustes del extracto que no estaban en libros (comisiones, 4x1000, intereses).
  for (const l of await all("SELECT * FROM bank_lines WHERE adjust_account IS NOT NULL AND status = 'ajuste' AND line_date BETWEEN ? AND ?", from, to)) {
    const v = Math.abs(n(l.amount_cop));
    const desc = (ADJUST[l.adjust_account] || "Ajuste bancario") + " · " + (l.description || "").slice(0, 60);
    out.push({ key: "bank:" + l.id, type: n(l.amount_cop) < 0 ? "CE" : "RC", date: l.line_date, description: desc, lines: n(l.amount_cop) < 0
      ? [{ account: l.adjust_account, debit: v, cost_center: "general", description: desc }, { account: "111005", credit: v, cost_center: "general", description: "Según extracto" }]
      : [{ account: "111005", debit: v, cost_center: "general", description: "Según extracto" }, { account: l.adjust_account, credit: v, cost_center: "general", description: desc }] });
  }
  // Activos: compra de contado (si no entró por Cuentas por pagar ni es saldo inicial), depreciación del mes y bajas.
  const assets = await all("SELECT * FROM fixed_assets");
  for (const a of assets) {
    const cat = ASSET_CATEGORIES[a.category];
    if (!cat) continue;
    if (!a.opening && !a.payable_id && a.acquired_on >= from && a.acquired_on <= to)
      out.push({ key: "asset:" + a.id, type: "CE", date: a.acquired_on, description: "Compra de activo · " + a.name, lines: [
        { account: cat.account, debit: n(a.cost_cop), cost_center: a.cost_center, description: a.name }, { account: "111005", credit: n(a.cost_cop), cost_center: a.cost_center, description: "Pago de " + a.name }] });
    if (a.status === "baja" && a.disposed_on && a.disposed_on >= from && a.disposed_on <= to) {
      const d = depreciation(a, period);
      const lines = [];
      if (d.accumulated) lines.push({ account: "159205", debit: d.accumulated, cost_center: a.cost_center, description: "Depreciación acumulada de " + a.name });
      if (n(a.cost_cop) - d.accumulated > 0) lines.push({ account: "531015", debit: n(a.cost_cop) - d.accumulated, cost_center: a.cost_center, description: "Valor en libros dado de baja" });
      lines.push({ account: cat.account, credit: n(a.cost_cop), cost_center: a.cost_center, description: "Baja de " + a.name + " · " + a.disposal_reason });
      out.push({ key: "assetbaja:" + a.id, type: "AJ", date: a.disposed_on, description: "Baja de activo · " + a.name, lines });
    }
  }
  const depLines = [];
  let depTotal = 0;
  for (const a of assets) {
    const cat = ASSET_CATEGORIES[a.category];
    if (!cat?.dep) continue;
    const d = depreciation(a, period);
    if (!d.month) continue;
    depTotal += d.month;
    depLines.push({ account: cat.dep, debit: d.month, cost_center: a.cost_center, description: "Depreciación · " + a.name });
  }
  if (depTotal) out.push({ key: "dep:" + period, type: "AJ", date: to, description: "Depreciación de activos fijos " + period, lines: [...depLines, { account: "159205", credit: depTotal, cost_center: "general", description: "Depreciación acumulada del mes" }] });
  return out;
}

/** Activos comprados por Cuentas por pagar: la factura se contabiliza contra el activo, no contra el gasto. */
export async function assetByPayable(env) {
  const rows = (await env.DB.prepare("SELECT payable_id, category FROM fixed_assets WHERE payable_id IS NOT NULL").all().catch(() => ({ results: [] }))).results || [];
  return new Map(rows.map((r) => [r.payable_id, ASSET_CATEGORIES[r.category]?.account]).filter(([, v]) => v));
}

function parseCsv(text) {
  const firstLines = text.split(/\r?\n/).slice(0, 15).join("\n");
  const delim = [";", "\t", ","].map((d) => [d, (firstLines.match(new RegExp(d === "\t" ? "\t" : "\\" + d, "g")) || []).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let cur = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') q = false; else field += c; continue; }
    if (c === '"') q = true;
    else if (c === delim) { cur.push(field); field = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; cur.push(field); rows.push(cur); cur = []; field = ""; }
    else field += c;
  }
  if (field || cur.length) { cur.push(field); rows.push(cur); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}
function parseAmount(s) {
  let t = String(s || "").replace(/[$\sCOP]/gi, "");
  if (!t) return null;
  const neg = /^\(.*\)$/.test(t) || t.startsWith("-") || t.endsWith("-");
  t = t.replace(/[()\-]/g, "");
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/,/g, "");
  if (/^\d+\.\d{3}(\.\d{3})*$/.test(t)) t = t.replace(/\./g, "");
  const v = Number(t);
  return Number.isFinite(v) ? R(neg ? -v : v) : null;
}
function parseDate(s, year) {
  const t = String(s || "").trim();
  let m = t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (m) return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})[-/](\d{1,2})$/);
  if (m && year) return `${year}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}
/** Lee el extracto: busca la fila de encabezados (fecha, descripción, valor o débito/crédito). */
export function parseStatement(text, period) {
  const rows = parseCsv(text.replace(/^﻿/, ""));
  const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  let h = -1, col = {};
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const r = rows[i].map(norm);
    const f = r.findIndex((x) => /^fecha/.test(x));
    if (f < 0) continue;
    col = { date: f, desc: r.findIndex((x) => /descrip|concepto|detalle|referencia|transacci/.test(x)), amount: r.findIndex((x) => /^(valor|monto|importe)/.test(x)), debit: r.findIndex((x) => /debito|cargo|retiro|egreso|salida/.test(x)), credit: r.findIndex((x) => /credito|abono|deposito|ingreso|entrada/.test(x)) };
    if (col.amount >= 0 || col.debit >= 0 || col.credit >= 0) { h = i; break; }
  }
  if (h < 0) return { error: "No encontré las columnas del extracto. Debe tener «Fecha», «Descripción» y «Valor» (o «Débito» y «Crédito»)." };
  const lines = [];
  for (const r of rows.slice(h + 1)) {
    const d = parseDate(r[col.date], period.slice(0, 4));
    if (!d) continue;
    let v = col.amount >= 0 ? parseAmount(r[col.amount]) : null;
    if (v === null) { const de = col.debit >= 0 ? parseAmount(r[col.debit]) : null, cr = col.credit >= 0 ? parseAmount(r[col.credit]) : null; v = (cr ? Math.abs(cr) : 0) - (de ? Math.abs(de) : 0); }
    if (!v) continue;
    lines.push({ date: d, description: col.desc >= 0 ? r[col.desc].slice(0, 200) : "", amount: v });
  }
  if (!lines.length) return { error: "El archivo no tiene movimientos con fecha y valor." };
  return { lines };
}

export async function handleFinance(request, env, url, cors, authUser, D) {
  const json = D.json;
  if (!authUser.canManageAccounting) return json({ ok: false, error: "No autorizado." }, 403, cors);
  const p = url.pathname;
  const nowIso = new Date().toISOString();
  const today = D.todayBogotaIso();
  const str = (v, k = 300) => String(v ?? "").trim().slice(0, k);
  const date = (v) => (D.isIsoDate(v) ? v : null);
  const audit = (action, label, details = "") => D.logAudit(env, authUser, { action, category: "accounting", targetLabel: label, details }).catch(() => {});
  const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results || [];
  const body = request.method === "GET" ? {} : await request.json().catch(() => ({}));

  const quoted = p.startsWith("/api/finance/quotes") ? await handleQuotes(request, env, url, cors, authUser, D, body) : null;
  if (quoted) return quoted;
  const projected = /^\/api\/finance\/(recurring|events|cashflow)(\/|$)/.test(p) ? await handleProjection(request, env, url, cors, authUser, D, body) : null;
  if (projected) return projected;

  // ---- Cartera ----
  if (p === "/api/finance/receivables" && request.method === "GET") {
    const inv = await all("SELECT * FROM ar_invoices ORDER BY status = 'abierta' DESC, due_date LIMIT 500");
    const pays = await all("SELECT * FROM ar_payments ORDER BY paid_on");
    const byInv = {};
    for (const x of pays) (byInv[x.invoice_id] ||= []).push(x);
    const aging = { corriente: 0, d30: 0, d60: 0, d90: 0, mas90: 0 };
    const items = inv.map((i) => {
      const paid = (byInv[i.id] || []).reduce((a, x) => a + n(x.amount_cop), 0);
      const balance = i.status === "anulada" ? 0 : n(i.total_cop) - paid;
      const days = Math.floor((Date.parse(today) - Date.parse(i.due_date)) / 864e5);
      if (balance > 0) aging[days <= 0 ? "corriente" : days <= 30 ? "d30" : days <= 60 ? "d60" : days <= 90 ? "d90" : "mas90"] += balance;
      return { ...i, paid, balance, daysOverdue: balance > 0 ? Math.max(0, days) : 0, payments: byInv[i.id] || [] };
    });
    return json({ ok: true, today, items, aging, income: INCOME, taxes: Object.fromEntries(Object.entries(TAX).map(([k, v]) => [k, v[0]])) }, 200, cors);
  }
  if (p === "/api/finance/receivables" && request.method === "POST") {
    const customer = str(body.customerName, 120), concept = str(body.concept, 200);
    const issue = date(body.issueDate) || today, due = date(body.dueDate) || D.addDaysIso(issue, 30);
    const sub = n(body.subtotal);
    if (!customer || !concept || sub <= 0) return json({ ok: false, error: "Completa cliente, concepto y valor." }, 400, cors);
    if (due < issue) return json({ ok: false, error: "El vencimiento no puede ser antes de la fecha de la factura." }, 400, cors);
    const tax = TAX[body.tax] ? body.tax : "none";
    const taxCop = R((sub * TAX[tax][1]) / 100);
    const id = D.makeId("ar");
    await env.DB.prepare("INSERT INTO ar_invoices (id, customer_name, customer_nit, customer_contact, concept, reference, cost_center, income_account, tax, issue_date, due_date, subtotal_cop, tax_cop, total_cop, notes, created_by_name, created_at, updated_at, token) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, customer, str(body.customerNit, 20), str(body.customerContact, 120), concept, str(body.reference, 40), str(body.costCenter, 20) || "general", INCOME[body.incomeAccount] ? body.incomeAccount : "429595", tax, issue, due, sub, taxCop, sub + taxCop, str(body.notes, 1000), authUser.name, nowIso, nowIso, publicToken(env)).run();
    await audit("receivable_created", customer + " · " + concept, "Total " + (sub + taxCop) + " · vence " + due);
    return json({ ok: true, id }, 200, cors);
  }
  const arM = p.match(/^\/api\/finance\/receivables\/([a-z0-9_]+)\/(payments|void)$/);
  if (arM && request.method === "POST") {
    const i = await env.DB.prepare("SELECT * FROM ar_invoices WHERE id = ?").bind(arM[1]).first();
    if (!i) return json({ ok: false, error: "No existe." }, 404, cors);
    if (i.status === "anulada") return json({ ok: false, error: "Esa cuenta está anulada." }, 409, cors);
    const paid = n((await env.DB.prepare("SELECT SUM(amount_cop) AS s FROM ar_payments WHERE invoice_id = ?").bind(i.id).first())?.s);
    if (arM[2] === "void") {
      const reason = str(body.reason, 300);
      if (reason.length < 5) return json({ ok: false, error: "Escribe el motivo." }, 400, cors);
      if (paid) return json({ ok: false, error: "Tiene abonos: no se puede anular." }, 409, cors);
      await env.DB.prepare("UPDATE ar_invoices SET status = 'anulada', void_reason = ?, updated_at = ? WHERE id = ?").bind(reason, nowIso, i.id).run();
      if (i.quote_id) await env.DB.prepare("UPDATE quotes SET status = 'anulada', decision_note = ?, updated_at = ? WHERE id = ?").bind(reason, nowIso, i.quote_id).run();
      await audit("receivable_voided", i.customer_name + " · " + i.concept, reason);
      return json({ ok: true }, 200, cors);
    }
    const amount = n(body.amount), on = date(body.paidOn) || today;
    if (amount <= 0 || amount > n(i.total_cop) - paid) return json({ ok: false, error: "El abono debe ser mayor que cero y no pasar el saldo (" + (n(i.total_cop) - paid) + ")." }, 400, cors);
    if (on > today) return json({ ok: false, error: "La fecha del abono no puede ser futura." }, 400, cors);
    const method = ["efectivo", "transferencia", "tarjeta", "consignacion"].includes(body.method) ? body.method : "transferencia";
    await env.DB.prepare("INSERT INTO ar_payments (id, invoice_id, paid_on, amount_cop, method, reference, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(D.makeId("arp"), i.id, on, amount, method, str(body.reference, 80), authUser.name, nowIso).run();
    if (paid + amount >= n(i.total_cop)) await env.DB.prepare("UPDATE ar_invoices SET status = 'pagada', updated_at = ? WHERE id = ?").bind(nowIso, i.id).run();
    await audit("receivable_payment", i.customer_name + " · " + i.concept, "Abono " + amount + " (" + method + ")");
    return json({ ok: true }, 200, cors);
  }

  // ---- Conciliación bancaria ----
  if (p === "/api/finance/bank" && request.method === "GET") {
    const period = /^\d{4}-\d{2}$/.test(url.searchParams.get("period") || "") ? url.searchParams.get("period") : today.slice(0, 7);
    const from = period + "-01", to = period + "-" + new Date(Date.UTC(+period.slice(0, 4), +period.slice(5, 7), 0)).getUTCDate();
    const statements = await all("SELECT * FROM bank_statements WHERE period = ? ORDER BY created_at", period);
    const lines = statements.length ? await all("SELECT * FROM bank_lines WHERE statement_id IN (" + statements.map(() => "?").join(",") + ") ORDER BY line_date, amount_cop", ...statements.map((s) => s.id)) : [];
    const book = await all("SELECT e.id, e.debit, e.credit, e.description, e.third_name, v.number, v.date, v.source_key FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE e.account_code = '111005' AND v.status = 'contabilizado' AND v.date BETWEEN ? AND ? ORDER BY v.date", from, to).catch(() => []);
    const matched = new Set(lines.filter((l) => l.entry_id).map((l) => l.entry_id));
    // Los ajustes salen del propio extracto: su asiento ya cuadra con la línea.
    const posted = new Set(book.filter((e) => String(e.source_key || "").startsWith("bank:")).map((e) => { matched.add(e.id); return e.source_key.slice(5); }));
    const bal = await env.DB.prepare("SELECT COALESCE(SUM(e.debit - e.credit), 0) AS s FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE e.account_code = '111005' AND v.status = 'contabilizado' AND v.date <= ?").bind(to).first().catch(() => ({ s: 0 }));
    const closing = statements.length ? statements[statements.length - 1].closing_cop : null;
    const pendBank = lines.filter((l) => l.status === "pendiente" || (l.status === "ajuste" && !posted.has(l.id))).reduce((a, l) => a + n(l.amount_cop), 0);
    const pendBook = book.filter((e) => !matched.has(e.id)).reduce((a, e) => a + n(e.debit) - n(e.credit), 0);
    return json({ ok: true, period, statements, lines, book: book.map((e) => ({ ...e, amount: n(e.debit) - n(e.credit), matched: matched.has(e.id) })), bookBalance: n(bal?.s), closing, pendingBank: pendBank, pendingBook: pendBook, adjustAccounts: ADJUST,
      difference: closing === null ? null : closing - (n(bal?.s) + pendBank - pendBook) }, 200, cors);
  }
  if (p === "/api/finance/bank/statements" && request.method === "POST") {
    const period = /^\d{4}-\d{2}$/.test(body.period || "") ? body.period : null;
    if (!period) return json({ ok: false, error: "Mes inválido." }, 400, cors);
    const parsed = parseStatement(String(body.csv || "").slice(0, 2_000_000), period);
    if (parsed.error) return json({ ok: false, error: parsed.error }, 400, cors);
    const inPeriod = parsed.lines.filter((l) => l.date.slice(0, 7) === period);
    if (!inPeriod.length) return json({ ok: false, error: "Ningún movimiento del archivo es de " + period + "." }, 400, cors);
    const id = D.makeId("bst");
    const num = (v) => (v === "" || v === null || v === undefined ? null : parseAmount(v));
    const stmts = [env.DB.prepare("INSERT INTO bank_statements (id, period, bank_name, opening_cop, closing_cop, file_name, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, period, str(body.bankName, 60), num(body.opening), num(body.closing), str(body.fileName, 120), authUser.name, nowIso)];
    for (const l of inPeriod) stmts.push(env.DB.prepare("INSERT INTO bank_lines (id, statement_id, line_date, description, amount_cop) VALUES (?, ?, ?, ?, ?)").bind(D.makeId("bln"), id, l.date, l.description, l.amount));
    for (let i = 0; i < stmts.length; i += 90) await env.DB.batch(stmts.slice(i, i + 90));
    await audit("bank_statement", "Extracto " + period, inPeriod.length + " movimientos" + (parsed.lines.length > inPeriod.length ? " (" + (parsed.lines.length - inPeriod.length) + " de otros meses ignorados)" : ""));
    return json({ ok: true, id, lines: inPeriod.length, skipped: parsed.lines.length - inPeriod.length }, 200, cors);
  }
  if (p === "/api/finance/bank/auto" && request.method === "POST") {
    const period = /^\d{4}-\d{2}$/.test(body.period || "") ? body.period : null;
    if (!period) return json({ ok: false, error: "Mes inválido." }, 400, cors);
    const from = D.addDaysIso(period + "-01", -5), to = D.addDaysIso(period + "-28", 10);
    const lines = await all("SELECT l.* FROM bank_lines l JOIN bank_statements s ON s.id = l.statement_id WHERE s.period = ? AND l.status = 'pendiente'", period);
    const used = new Set((await all("SELECT entry_id FROM bank_lines WHERE entry_id IS NOT NULL")).map((r) => r.entry_id));
    const book = (await all("SELECT e.id, e.debit, e.credit, v.number, v.date FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE e.account_code = '111005' AND v.status = 'contabilizado' AND v.date BETWEEN ? AND ?", from, to)).filter((e) => !used.has(e.id));
    const stmts = [];
    for (const l of lines) {
      const cands = book.filter((e) => n(e.debit) - n(e.credit) === n(l.amount_cop) && Math.abs(Date.parse(e.date) - Date.parse(l.line_date)) <= 5 * 864e5);
      if (!cands.length) continue;
      cands.sort((a, b) => Math.abs(Date.parse(a.date) - Date.parse(l.line_date)) - Math.abs(Date.parse(b.date) - Date.parse(l.line_date)));
      const e = cands[0];
      book.splice(book.indexOf(e), 1);
      stmts.push(env.DB.prepare("UPDATE bank_lines SET entry_id = ?, voucher_number = ?, status = 'conciliada', matched_by_name = ?, matched_at = ? WHERE id = ?").bind(e.id, e.number, "Automático", nowIso, l.id));
    }
    for (let i = 0; i < stmts.length; i += 90) await env.DB.batch(stmts.slice(i, i + 90));
    await audit("bank_reconciled", "Conciliación " + period, stmts.length + " cruces automáticos");
    return json({ ok: true, matched: stmts.length, pending: lines.length - stmts.length }, 200, cors);
  }
  const blM = p.match(/^\/api\/finance\/bank\/lines\/([a-z0-9_]+)$/);
  if (blM && request.method === "PATCH") {
    const l = await env.DB.prepare("SELECT * FROM bank_lines WHERE id = ?").bind(blM[1]).first();
    if (!l) return json({ ok: false, error: "No existe." }, 404, cors);
    if (body.action === "unmatch") {
      await env.DB.prepare("UPDATE bank_lines SET entry_id = NULL, voucher_number = '', adjust_account = NULL, status = 'pendiente', matched_by_name = ?, matched_at = ? WHERE id = ?").bind(authUser.name, nowIso, l.id).run();
    } else if (body.action === "adjust") {
      if (!ADJUST[body.account]) return json({ ok: false, error: "Elige la cuenta del ajuste." }, 400, cors);
      if (l.entry_id) return json({ ok: false, error: "Ya está cruzada con un movimiento de libros." }, 409, cors);
      await env.DB.prepare("UPDATE bank_lines SET adjust_account = ?, status = 'ajuste', matched_by_name = ?, matched_at = ? WHERE id = ?").bind(body.account, authUser.name, nowIso, l.id).run();
    } else if (body.action === "match") {
      const e = await env.DB.prepare("SELECT e.id, e.debit, e.credit, v.number FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE e.id = ? AND e.account_code = '111005' AND v.status = 'contabilizado'").bind(body.entryId || "").first();
      if (!e) return json({ ok: false, error: "Ese movimiento no está en Bancos." }, 400, cors);
      if (await env.DB.prepare("SELECT id FROM bank_lines WHERE entry_id = ? AND id != ?").bind(e.id, l.id).first()) return json({ ok: false, error: "Ese movimiento ya está cruzado con otra línea." }, 409, cors);
      await env.DB.prepare("UPDATE bank_lines SET entry_id = ?, voucher_number = ?, adjust_account = NULL, status = 'conciliada', matched_by_name = ?, matched_at = ? WHERE id = ?").bind(e.id, e.number, authUser.name, nowIso, l.id).run();
    } else return json({ ok: false, error: "Acción no válida." }, 400, cors);
    await audit("bank_reconciled", "Extracto " + l.line_date + " · " + l.amount_cop, body.action + (body.account ? " " + body.account : ""));
    return json({ ok: true }, 200, cors);
  }

  // ---- Activos fijos ----
  if (p === "/api/finance/assets" && request.method === "GET") {
    const period = today.slice(0, 7);
    const assets = await all("SELECT a.*, p.payee_name, p.invoice_ref FROM fixed_assets a LEFT JOIN payables p ON p.id = a.payable_id ORDER BY a.status, a.category, a.name");
    const payables = await all("SELECT id, payee_name, concept, invoice_ref, amount_cop, issue_date FROM payables WHERE status != 'anulada' AND id NOT IN (SELECT payable_id FROM fixed_assets WHERE payable_id IS NOT NULL) ORDER BY COALESCE(issue_date, created_at) DESC LIMIT 200");
    return json({ ok: true, period, categories: Object.fromEntries(Object.entries(ASSET_CATEGORIES).map(([k, v]) => [k, { label: v.label, life: v.life }])), assets: assets.map((a) => ({ ...a, ...depreciation(a, period) })), payables }, 200, cors);
  }
  if (p === "/api/finance/assets" && request.method === "POST") {
    const cat = ASSET_CATEGORIES[body.category];
    const name = str(body.name, 120), acquired = date(body.acquiredOn), cost = n(body.cost);
    if (!cat || !name || !acquired || cost <= 0) return json({ ok: false, error: "Completa nombre, categoría, fecha de compra y costo." }, 400, cors);
    if (acquired > today) return json({ ok: false, error: "La fecha de compra no puede ser futura." }, 400, cors);
    const st = await env.DB.prepare("SELECT value FROM acc_settings WHERE key = 'start_period'").first().catch(() => null);
    const startPeriod = st?.value || "2026-12";
    const opening = acquired.slice(0, 7) < startPeriod;
    const life = cat.life ? Math.max(1, Math.min(1200, n(body.lifeMonths) || cat.life)) : 0;
    const residual = Math.max(0, Math.min(cost, n(body.residual)));
    const accOpening = opening ? Math.max(0, Math.min(cost - residual, n(body.accumulatedOpening))) : 0;
    let payableId = null;
    if (body.payableId && !opening) {
      const pay = await env.DB.prepare("SELECT id FROM payables WHERE id = ? AND status != 'anulada'").bind(body.payableId).first();
      if (!pay) return json({ ok: false, error: "Esa factura no existe." }, 400, cors);
      if (await env.DB.prepare("SELECT id FROM fixed_assets WHERE payable_id = ?").bind(pay.id).first()) return json({ ok: false, error: "Esa factura ya está enlazada a otro activo." }, 409, cors);
      payableId = pay.id;
    }
    const id = D.makeId("fa");
    await env.DB.prepare("INSERT INTO fixed_assets (id, name, category, cost_center, serial, location, responsible, acquired_on, cost_cop, residual_cop, life_months, dep_start, payable_id, opening, accumulated_opening_cop, notes, created_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, name, body.category, str(body.costCenter, 20) || "general", str(body.serial, 60), str(body.location, 80), str(body.responsible, 80), acquired, cost, residual, life, opening ? startPeriod : nextMonth(acquired), payableId, opening ? 1 : 0, accOpening, str(body.notes, 1000), authUser.name, nowIso, nowIso).run();
    await audit("asset_created", name, cat.label + " · " + cost + (opening ? " · saldo inicial" : payableId ? " · desde cuentas por pagar" : " · compra de contado"));
    return json({ ok: true, id, opening }, 200, cors);
  }
  const faM = p.match(/^\/api\/finance\/assets\/([a-z0-9_]+)\/dispose$/);
  if (faM && request.method === "POST") {
    const a = await env.DB.prepare("SELECT * FROM fixed_assets WHERE id = ?").bind(faM[1]).first();
    if (!a) return json({ ok: false, error: "No existe." }, 404, cors);
    if (a.status === "baja") return json({ ok: false, error: "Ya está dado de baja." }, 409, cors);
    const on = date(body.disposedOn) || today, reason = str(body.reason, 300);
    if (reason.length < 5 || on > today || on < a.acquired_on) return json({ ok: false, error: "Fecha y motivo de la baja (venta, daño, pérdida, donación)." }, 400, cors);
    await env.DB.prepare("UPDATE fixed_assets SET status = 'baja', disposed_on = ?, disposal_reason = ?, updated_at = ? WHERE id = ?").bind(on, reason, nowIso, a.id).run();
    await audit("asset_disposed", a.name, on + " · " + reason);
    return json({ ok: true }, 200, cors);
  }
  return json({ ok: false, error: "Ruta no encontrada." }, 404, cors);
}
