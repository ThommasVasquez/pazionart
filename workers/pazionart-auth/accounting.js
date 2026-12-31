import { reservationVouchers } from "./abonos.js";
import { buildFinanceExpected, assetByPayable, FINANCE_PUC } from "./finance.js";
// Contabilidad por partida doble de Pazionart: plan de cuentas basado en el PUC, comprobantes automáticos
// desde ventas, reservas, compras, pagos y nómina; comprobantes de ajuste; cierres de mes; libros y estados financieros.
// Regla de oro (C. Co. arts. 56 y 57): un comprobante contabilizado no se edita ni se borra; se anula con otro.

// Plan de cuentas inicial (PUC, Decreto 2650 de 1993, como base práctica). El contador puede agregar o desactivar cuentas.
export const PUC = {
  "1": "Activo", "11": "Disponible", "1105": "Caja", "110505": "Caja general", "1110": "Bancos", "111005": "Bancos moneda nacional",
  "13": "Deudores", "1305": "Clientes", "130505": "Clientes nacionales", "1325": "Cuentas por cobrar a socios", "132505": "Retiros de socios por legalizar", "1330": "Anticipos y avances", "133005": "Anticipos a proveedores",
  "1355": "Anticipo de impuestos y contribuciones", "135515": "Retención en la fuente a favor", "135517": "IVA retenido a favor", "135518": "ICA retenido a favor",
  "14": "Inventarios", "1405": "Materias primas", "140505": "Insumos del restaurante", "1435": "Mercancías no fabricadas por la empresa", "143505": "Inventario de la tienda",
  "15": "Propiedades, planta y equipo", "1516": "Construcciones y edificaciones", "151605": "Chalets y edificaciones", "1524": "Equipo de oficina", "152405": "Muebles y enseres",
  "1528": "Equipo de cómputo y comunicación", "152805": "Equipo de procesamiento de datos", "1592": "Depreciación acumulada", "159205": "Depreciación acumulada",
  "2": "Pasivo", "21": "Obligaciones financieras", "2105": "Bancos nacionales", "210505": "Sobregiros y préstamos",
  "22": "Proveedores", "2205": "Proveedores nacionales", "220505": "Proveedores nacionales",
  "23": "Cuentas por pagar", "2335": "Costos y gastos por pagar", "233595": "Otros costos y gastos por pagar",
  "2365": "Retención en la fuente", "236505": "Retención por salarios", "236515": "Retención por honorarios", "236525": "Retención por servicios",
  "236530": "Retención por arrendamientos", "236540": "Retención por compras", "2367": "Impuesto a las ventas retenido", "236701": "ReteIVA",
  "2368": "Impuesto de industria y comercio retenido", "236801": "ReteICA",
  "2370": "Retenciones y aportes de nómina", "237005": "Aportes a EPS", "237006": "Aportes a ARL", "237010": "Aportes parafiscales (caja, ICBF, SENA)",
  "2380": "Acreedores varios", "238030": "Fondos de pensiones", "238095": "Otros descuentos de nómina",
  "24": "Impuestos, gravámenes y tasas", "2404": "Impuesto de renta", "240405": "Renta del año", "2408": "IVA por pagar", "240805": "IVA generado", "240810": "IVA descontable",
  "2412": "Industria y comercio", "241205": "ICA por pagar", "2495": "Otros impuestos", "249505": "Impuesto nacional al consumo", "249510": "Contribución parafiscal al turismo (Fontur)",
  "25": "Obligaciones laborales", "2505": "Salarios por pagar", "250505": "Salarios por pagar", "2510": "Cesantías consolidadas", "251010": "Cesantías",
  "2515": "Intereses sobre cesantías", "251505": "Intereses sobre cesantías", "2520": "Prima de servicios", "252005": "Prima de servicios", "2525": "Vacaciones consolidadas", "252505": "Vacaciones",
  "28": "Otros pasivos", "2805": "Anticipos y avances recibidos", "280505": "Anticipos de clientes", "2815": "Ingresos recibidos para terceros", "281505": "Propinas por repartir",
  "3": "Patrimonio", "31": "Capital social", "3105": "Capital", "310505": "Capital", "36": "Resultados del ejercicio", "3605": "Utilidad del ejercicio", "360505": "Utilidad del ejercicio",
  "3610": "Pérdida del ejercicio", "361005": "Pérdida del ejercicio", "37": "Resultados de ejercicios anteriores", "3705": "Utilidades acumuladas", "370505": "Utilidades acumuladas",
  "4": "Ingresos", "41": "Ingresos operacionales", "4135": "Comercio al por mayor y al por menor", "413595": "Ventas de la tienda",
  "4140": "Hoteles y restaurantes", "414005": "Alojamiento en chalets", "414006": "Alojamiento exento de IVA (huéspedes extranjeros)", "414010": "Restaurante", "4175": "Devoluciones en ventas", "417595": "Devoluciones y descuentos",
  "42": "Ingresos no operacionales", "4210": "Financieros", "421005": "Intereses", "4295": "Diversos", "429553": "Sobrantes de caja", "429595": "Otros ingresos",
  "5": "Gastos", "51": "Gastos operacionales de administración", "5105": "Gastos de personal", "510506": "Sueldos", "510515": "Horas extras y recargos",
  "510518": "Comisiones", "510527": "Auxilio de transporte", "510530": "Cesantías", "510533": "Intereses sobre cesantías", "510536": "Prima de servicios",
  "510539": "Vacaciones", "510551": "Dotación a trabajadores", "510568": "Aportes a ARL", "510569": "Aportes a salud", "510570": "Aportes a pensión",
  "510572": "Aportes a caja de compensación", "510575": "Aportes ICBF", "510578": "Aportes SENA", "510595": "Otros pagos laborales",
  "5110": "Honorarios", "511095": "Honorarios", "5115": "Impuestos", "511505": "Industria y comercio", "511595": "Otros impuestos",
  "5120": "Arrendamientos", "512010": "Arrendamiento de construcciones", "5135": "Servicios", "513525": "Acueducto y alcantarillado", "513530": "Energía eléctrica",
  "513535": "Teléfono e internet", "513595": "Otros servicios", "5145": "Mantenimiento y reparaciones", "514510": "Mantenimiento de construcciones",
  "5195": "Diversos", "519525": "Elementos de aseo y cafetería", "519560": "Casino y restaurante (alimentación del equipo)", "519595": "Otros gastos", "53": "Gastos no operacionales", "5305": "Financieros", "530505": "Gastos bancarios",
  "530520": "Comisiones de plataformas y datáfono", "5395": "Gastos diversos", "539595": "Faltantes de caja y otros",
  "6": "Costos de ventas", "61": "Costo de ventas", "6135": "Comercio al por mayor y al por menor", "613595": "Costo de ventas de la tienda",
  "6140": "Hoteles y restaurantes", "614010": "Costo de ventas del restaurante"
};
Object.assign(PUC, FINANCE_PUC);
export const COST_CENTERS = { chalets: "Chalets", restaurante: "Restaurante", tienda: "Tienda", fundacion: "Fundación", casinew: "Casi New", personal: "Personal", general: "General" };
export const VOUCHER_TYPES = {
  VT: "Ventas del día", FA: "Alojamiento", RC: "Recibo de caja", CC: "Compra o gasto", CE: "Comprobante de egreso", NM: "Nómina", AJ: "Ajuste contable", AN: "Anulación"
};
export const ACC_DEFAULTS = {
  start_period: "2026-12", regime: "ordinario", iva_responsable: "1", iva_rate: "19", inc_responsable: "1", inc_rate: "8",
  niif_group: "2", ica_alojamiento: "10", ica_restaurante: "10", ica_comercio: "7", fontur_rate: "2.5", provisions: "1",
  iva_period: "bimestral", ica_avisos: "0", fontur_restaurant: "0", taxpayer: "juridica", renta_rate: "35",
  // Cuentas que confirma el contador (se cambian en Parámetros).
  acct_merma: "614010", acct_consumo: "519560", acct_ajuste: "614010", acct_faltante: "539595", acct_sobrante: "429553", acct_gasto_caja: "519595", acct_retiro: "132505"
};
// En qué se fue el efectivo que salió de la caja. Con `account`, el cierre lo contabiliza; sin ella, ya lo contabiliza el módulo donde se registró.
export const CASH_OUT_KINDS = {
  mercado: { label: "Mercado (registrado en Restaurante)" },
  cuenta: { label: "Pago de una cuenta por pagar" },
  propinas: { label: "Propinas entregadas al equipo" },
  banco: { label: "Consignación al banco", account: () => "111005" },
  gasto: { label: "Gasto menor", account: (st) => st.acct_gasto_caja },
  retiro: { label: "Retiro de Dirección", account: (st) => st.acct_retiro }
};
const CONSUMER = { id: "222222222222", name: "Consumidor final" };
const nature = (code) => (/^[2-4]/.test(code) ? "C" : "D");
const R = Math.round;
const n = (v) => R(Number(v) || 0);
const isPeriod = (p) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(p || ""));
const periodEnd = (p) => p + "-" + String(new Date(Date.UTC(Number(p.slice(0, 4)), Number(p.slice(5, 7)), 0)).getUTCDate()).padStart(2, "0");
const nextPeriod = (p) => { const y = Number(p.slice(0, 4)), m = Number(p.slice(5, 7)); return m === 12 ? y + 1 + "-01" : y + "-" + String(m + 1).padStart(2, "0"); };

export async function accountName(env, code) {
  const r = await env.DB.prepare("SELECT name FROM acc_accounts WHERE code = ?").bind(code).first().catch(() => null);
  return r?.name || PUC[code] || code;
}
async function accountMap(env) {
  const rows = (await env.DB.prepare("SELECT code, name, active, custom FROM acc_accounts").all()).results || [];
  const map = Object.fromEntries(Object.entries(PUC).map(([code, name]) => [code, { code, name, active: true, custom: false }]));
  for (const r of rows) map[r.code] = { code: r.code, name: r.name, active: Boolean(r.active), custom: Boolean(r.custom) };
  return map;
}
export async function getAccSettings(env) {
  const rows = (await env.DB.prepare("SELECT key, value FROM acc_settings").all().catch(() => ({ results: [] }))).results || [];
  return { ...ACC_DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
}
async function periodStatus(env, period) {
  const r = await env.DB.prepare("SELECT status FROM acc_periods WHERE period = ?").bind(period).first();
  return r?.status === "cerrado" ? "cerrado" : "abierto";
}

// ---- Comprobantes ----
function balanceLines(lines) {
  const out = lines.filter((l) => n(l.debit) || n(l.credit)).map((l) => ({ ...l, debit: n(l.debit), credit: n(l.credit), cost_center: l.cost_center || "general", third_id: l.third_id || "", third_name: l.third_name || "" }));
  // Débito y crédito negativos se pasan al lado contrario.
  for (const l of out) {
    if (l.debit < 0) { l.credit += -l.debit; l.debit = 0; }
    if (l.credit < 0) { l.debit += -l.credit; l.credit = 0; }
  }
  const d = out.reduce((a, l) => a + l.debit, 0), c = out.reduce((a, l) => a + l.credit, 0);
  return { lines: out, debit: d, credit: c, balanced: d === c && d > 0 };
}

async function postVoucher(D, env, user, { type, date, description, source, sourceKey = null, version = 1, hash = "", lines, reversesId = null }) {
  const b = balanceLines(lines);
  if (!b.balanced) throw new Error("El comprobante no cuadra: débitos " + b.debit + " y créditos " + b.credit + ".");
  const year = date.slice(0, 4);
  const nowIso = new Date().toISOString();
  for (let attempt = 0; attempt < 5; attempt++) {
    const max = await env.DB.prepare("SELECT MAX(consecutive) AS m FROM acc_vouchers WHERE type = ? AND year = ?").bind(type, year).first();
    const cons = (Number(max?.m) || 0) + 1;
    const id = D.makeId("cmp");
    const number = type + "-" + year + "-" + String(cons).padStart(5, "0");
    const stmts = [env.DB.prepare("INSERT INTO acc_vouchers (id, type, year, consecutive, number, date, period, description, source, source_key, source_version, content_hash, status, reverses_id, total_cop, created_by, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'contabilizado', ?, ?, ?, ?, ?)")
      .bind(id, type, year, cons, number, date, date.slice(0, 7), String(description).slice(0, 300), source, sourceKey, version, hash, reversesId, b.debit, user?.id || "sistema", user?.name || "Sistema", nowIso)];
    b.lines.forEach((l, i) => stmts.push(env.DB.prepare("INSERT INTO acc_entries (id, voucher_id, line, account_code, third_id, third_name, cost_center, description, debit, credit) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(D.makeId("asi"), id, i + 1, l.account, String(l.third_id).slice(0, 30), String(l.third_name).slice(0, 120), l.cost_center, String(l.description || "").slice(0, 200), l.debit, l.credit)));
    if (reversesId) stmts.push(env.DB.prepare("UPDATE acc_vouchers SET status = 'anulado', reversed_by = ? WHERE id = ?").bind(id, reversesId));
    try {
      await env.DB.batch(stmts);
      return { id, number };
    } catch (err) {
      if (/UNIQUE/i.test(String(err)) && /number|consecutive|type/i.test(String(err)) && attempt < 4) continue;
      throw err;
    }
  }
  throw new Error("No se pudo asignar el consecutivo del comprobante.");
}

async function reverseVoucher(D, env, user, v, reason, date) {
  const entries = (await env.DB.prepare("SELECT * FROM acc_entries WHERE voucher_id = ? ORDER BY line").bind(v.id).all()).results || [];
  return postVoucher(D, env, user, {
    type: "AN", date, description: "Anula " + v.number + " · " + reason, source: "anulacion", sourceKey: null, reversesId: v.id,
    lines: entries.map((e) => ({ account: e.account_code, third_id: e.third_id, third_name: e.third_name, cost_center: e.cost_center, description: e.description, debit: e.credit, credit: e.debit }))
  });
}

// ---- Lo que debería estar contabilizado en un mes, según los módulos de la intranet ----
const methodAccount = (m) => (m === "efectivo" ? "110505" : m === "credito" || m === "cargo_chalet" ? "130505" : "111005");
export const SPLIT_METHODS = ["efectivo", "tarjeta", "transferencia"];
/** Cobro de una mesa por medio de pago. Un pago mixto se reparte como se anotó al cobrar; sin ese detalle (cuentas viejas) queda «mixto». */
export function ticketByMethod(t) {
  const sub = n(t.subtotal_cop), tip = n(t.tip_cop), method = t.payment_method || "efectivo";
  if (method === "mixto") {
    let split = null;
    try { split = JSON.parse(t.payment_split_json || "null"); } catch { /* sin detalle */ }
    const parts = split ? SPLIT_METHODS.map((k) => [k, n(split[k])]).filter(([, v]) => v > 0) : [];
    if (parts.length && parts.reduce((a, [, v]) => a + v, 0) === sub + tip) {
      let left = tip;
      return parts.map(([k, v], i) => {
        const tp = i === parts.length - 1 ? left : Math.min(left, R((tip * v) / (sub + tip)));
        left -= tp;
        return { method: k, sub: v - tp, tip: tp };
      });
    }
  }
  return [{ method, sub, tip }];
}
/** Centro de costo de una persona según el área de su ficha (o su cargo, si no tiene área). */
export function payrollCenter(area, jobTitle = "") {
  const t = String(area || "").trim() || String(jobTitle || "");
  const x = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/restaur|cocin|\bchef\b|meser|\bbar\b|barman|bartender|barista/.test(x)) return "restaurante";
  if (/chalet|aloja|hosped|recepci/.test(x)) return "chalets";
  if (/tienda/.test(x)) return "tienda";
  if (/fundaci/.test(x)) return "fundacion";
  if (/casi ?new/.test(x)) return "casinew";
  return "general";
}
// Inventario inicial: lo que se crea con existencias, o la primera vez que se cuenta un insumo. No es ganancia ni pérdida:
// entra con los saldos iniciales, así que no se contabiliza solo.
const OPENING_SQL = "(m.reason LIKE 'Inventario inicial%' OR NOT EXISTS (SELECT 1 FROM rest_movements a WHERE a.ingredient_id = m.ingredient_id AND a.id != m.id AND a.created_at < m.created_at))";
const refKey = (ref, amount) => String(ref || "").toLowerCase().replace(/[^a-z0-9]/g, "") + "|" + n(amount);
/** Facturas ya registradas a mano en Cuentas por pagar: el mismo mercado no se contabiliza otra vez. */
async function payableRefs(env) {
  const rows = (await env.DB.prepare("SELECT invoice_ref, amount_cop FROM payables WHERE status != 'anulada' AND source != 'compra' AND invoice_ref != ''").all().catch(() => ({ results: [] }))).results || [];
  return new Set(rows.map((r) => refKey(r.invoice_ref, r.amount_cop)).filter((k) => !k.startsWith("|")));
}
function payableAccounts(p, st) {
  const cls = String(p.classification || "").toLowerCase();
  const cc = COST_CENTERS[p.company] ? p.company : COST_CENTERS[p.area] ? p.area : "general";
  let expense = "519595", ret = "236540";
  if (cls.startsWith("arrendamiento")) { expense = "512010"; ret = "236530"; }
  else if (cls.startsWith("honorarios")) { expense = "511095"; ret = "236515"; }
  else if (cls.startsWith("servicios") || p.kind === "servicio") { expense = "513595"; ret = "236525"; }
  else if (p.area === "restaurante") expense = "140505";
  else if (p.area === "tienda") expense = "143505";
  else expense = "519525";
  if (p.kind === "servicio") {
    const t = String(p.concept || p.payee_name || "").toLowerCase();
    if (/energ|epm luz|electric/.test(t)) expense = "513530";
    else if (/acueduct|agua/.test(t)) expense = "513525";
    else if (/internet|tel[eé]fon|celular|claro|tigo|movistar/.test(t)) expense = "513535";
  }
  // Pagos de impuestos y aportes: no son gasto, cancelan el pasivo que se causó antes.
  const t2 = (String(p.concept || "") + " " + String(p.payee_name || "")).toLowerCase();
  let liability = false;
  if (/retenci[oó]n en la fuente|formulario 350|\b350\b/.test(t2)) { expense = "236505"; liability = true; }
  else if (/fontur|parafiscal.*turismo|contribuci[oó]n.*turismo/.test(t2)) { expense = "249510"; liability = true; }
  else if (/impuesto al consumo|formulario 310/.test(t2)) { expense = "249505"; liability = true; }
  else if (/declaraci[oó]n.*iva|formulario 300/.test(t2)) { expense = "240805"; liability = true; }
  else if (/industria y comercio|\bica\b/.test(t2)) { expense = "241205"; liability = true; }
  else if (/\bpila\b|planilla|seguridad social|aportes parafiscales/.test(t2)) { expense = "237005"; liability = true; }
  const payableAcc = p.kind === "proveedor" ? "220505" : "233595";
  return { expense, ret, cc, payableAcc, ivaAcc: st.iva_responsable === "1" ? "240810" : null };
}

export async function buildExpected(D, env, period) {
  const st = await getAccSettings(env);
  const from = period + "-01", to = periodEnd(period);
  const { start, end } = D.bogotaUtcBounds(from, to);
  const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all().catch(() => ({ results: [] }))).results || [];
  const bogDay = (iso) => new Date(Date.parse(iso) - 5 * 36e5).toISOString().slice(0, 10);
  const out = [];
  const ivaRate = Number(st.iva_rate) || 19, incRate = Number(st.inc_rate) || 8;
  const ivaOn = st.iva_responsable === "1" && st.regime !== "simple";
  const incOn = st.inc_responsable === "1" && st.regime !== "simple";

  // Restaurante: un comprobante por día. Lo vendido sale de los platos registrados; las formas de pago y propinas, de las cuentas cerradas.
  const dishes = await all("SELECT substr(datetime(created_at, '-5 hours'), 1, 10) AS d, SUM(revenue_cop) AS rev, SUM(cost_cop) AS cost FROM rest_movements WHERE movement_type = 'venta_receta' AND ingredient_id IS NULL AND created_at >= ? AND created_at < ? GROUP BY d", start, end);
  const tickets = await all("SELECT closed_at, subtotal_cop, tip_cop, payment_method, payment_split_json FROM rest_tickets WHERE status = 'cerrada' AND closed_at >= ? AND closed_at < ?", start, end);
  const restDays = {};
  for (const r of dishes) { const x = restDays[r.d] ||= { rev: 0, cost: 0, methods: {}, tips: {}, ticketSub: 0 }; x.rev += n(r.rev); x.cost += n(r.cost); }
  for (const t of tickets) {
    const d = bogDay(t.closed_at);
    const x = restDays[d] ||= { rev: 0, cost: 0, methods: {}, tips: {}, ticketSub: 0 };
    for (const p of ticketByMethod(t)) {
      x.methods[p.method] = (x.methods[p.method] || 0) + p.sub;
      x.tips[p.method] = (x.tips[p.method] || 0) + p.tip;
    }
    x.ticketSub += n(t.subtotal_cop);
  }
  for (const [d, x] of Object.entries(restDays)) {
    const gross = Math.max(x.rev, x.ticketSub);
    if (!gross && !Object.values(x.tips).some(Boolean)) continue;
    const base = incOn ? R(gross / (1 + incRate / 100)) : gross;
    const lines = [];
    const rest = gross - x.ticketSub;
    for (const [m, v] of Object.entries(x.methods)) lines.push({ account: methodAccount(m), debit: v + (x.tips[m] || 0), cost_center: "restaurante", description: "Cobros " + m, ...CONSUMER_T });
    if (rest > 0) lines.push({ account: "110505", debit: rest, cost_center: "restaurante", description: "Ventas directas", ...CONSUMER_T });
    lines.push({ account: "414010", credit: base, cost_center: "restaurante", description: "Ventas del restaurante", ...CONSUMER_T });
    if (gross - base) lines.push({ account: "249505", credit: gross - base, cost_center: "restaurante", description: "Impuesto al consumo " + incRate + " %", ...CONSUMER_T });
    const tips = Object.values(x.tips).reduce((a, v) => a + v, 0);
    if (tips) lines.push({ account: "281505", credit: tips, cost_center: "restaurante", description: "Propinas recibidas (Ley 1935 de 2018)" });
    if (x.cost) {
      lines.push({ account: "614010", debit: x.cost, cost_center: "restaurante", description: "Costo de los platos vendidos" });
      lines.push({ account: "140505", credit: x.cost, cost_center: "restaurante", description: "Salida de insumos" });
    }
    out.push({ key: "rest:" + d, type: "VT", date: d, description: "Ventas del restaurante del " + d, lines });
  }

  // Mercado pagado de una vez (el de crédito entra por Cuentas por pagar).
  const buys = await all("SELECT id, purchase_date, supplier_name, payment_method, invoice_ref, total_cop FROM rest_purchases WHERE payment_method != 'credito' AND total_cop > 0 AND purchase_date BETWEEN ? AND ?", from, to);
  if (buys.length) {
    const refs = await payableRefs(env);
    const nits = Object.fromEntries((await all("SELECT name, nit FROM payees WHERE nit != ''")).map((p) => [String(p.name).trim().toLowerCase(), p.nit]));
    for (const b of buys) {
      if (refs.has(refKey(b.invoice_ref, b.total_cop))) continue;
      const third = { third_id: String(nits[String(b.supplier_name || "").trim().toLowerCase()] || "").replace(/[^\d-]/g, ""), third_name: b.supplier_name || "Mercado general" };
      out.push({ key: "compra:" + b.id, type: "CE", date: b.purchase_date, description: "Mercado · " + third.third_name + (b.invoice_ref ? " · fact. " + b.invoice_ref : ""), lines: [
        { account: "140505", debit: n(b.total_cop), cost_center: "restaurante", description: "Insumos comprados", ...third },
        { account: b.payment_method === "efectivo" ? "110505" : "111005", credit: n(b.total_cop), cost_center: "restaurante", description: "Pago " + b.payment_method, ...third }] });
    }
  }

  // Salidas de inventario que no son venta: mermas, consumo del equipo y diferencias de conteo, un comprobante por día.
  const moves = await all("SELECT substr(datetime(m.created_at, '-5 hours'), 1, 10) AS d, m.movement_type AS t, SUM(CASE WHEN m.qty_delta < 0 THEN m.cost_cop ELSE 0 END) AS less, SUM(CASE WHEN m.qty_delta > 0 THEN m.cost_cop ELSE 0 END) AS more FROM rest_movements m WHERE m.movement_type IN ('merma', 'consumo_interno', 'ajuste') AND m.created_at >= ? AND m.created_at < ? AND NOT (m.movement_type = 'ajuste' AND " + OPENING_SQL + ") GROUP BY d, t ORDER BY d, t", start, end);
  const MOVES = { merma: [st.acct_merma, "Mermas de cocina"], consumo_interno: [st.acct_consumo, "Consumo interno del equipo"], ajuste: [st.acct_ajuste, "Diferencias de inventario"] };
  const moveDays = {};
  for (const m of moves) {
    const [account, label] = MOVES[m.t];
    const lines = moveDays[m.d] ||= [];
    if (n(m.less)) lines.push({ account, debit: n(m.less), cost_center: "restaurante", description: label }, { account: "140505", credit: n(m.less), cost_center: "restaurante", description: label });
    if (n(m.more)) lines.push({ account: "140505", debit: n(m.more), cost_center: "restaurante", description: label + " (sobrante)" }, { account, credit: n(m.more), cost_center: "restaurante", description: label + " (sobrante)" });
  }
  for (const [d, lines] of Object.entries(moveDays)) if (lines.length) out.push({ key: "inv:" + d, type: "AJ", date: d, description: "Mermas, consumo interno y ajustes de inventario del " + d, lines });

  // Cierre de caja: diferencias del arqueo y salidas de efectivo que no se registran en otro módulo.
  const closings = await all("SELECT * FROM cash_closings WHERE day BETWEEN ? AND ?", from, to);
  for (const c of closings) {
    const lines = [];
    // Un mixto sin detalle se contabilizó en bancos: se descuenta de lo que sobró en tarjeta y transferencias.
    const mixed = n(D.safeJsonParse(c.expected_json, {})?.expected?.mixto);
    const cash = n(c.diff_cash), bank = n(c.diff_card) + n(c.diff_transfer) - mixed, diff = cash + bank;
    if (cash) lines.push({ account: "110505", debit: cash, cost_center: "restaurante", description: "Diferencia en efectivo" });
    if (bank) lines.push({ account: "111005", debit: bank, cost_center: "restaurante", description: "Diferencia en tarjeta y transferencias" });
    if (diff) lines.push(diff < 0
      ? { account: st.acct_faltante, debit: -diff, cost_center: "restaurante", description: "Faltante de caja · cerró " + c.closed_by_name }
      : { account: st.acct_sobrante, credit: diff, cost_center: "restaurante", description: "Sobrante de caja · cerró " + c.closed_by_name });
    for (const o of D.safeJsonParse(c.cash_out_json, []) || []) {
      const account = CASH_OUT_KINDS[o.kind]?.account?.(st);
      if (!account || !n(o.amount)) continue;
      const label = CASH_OUT_KINDS[o.kind].label + (o.note ? " · " + o.note : "");
      lines.push({ account, debit: n(o.amount), cost_center: "restaurante", description: label }, { account: "110505", credit: n(o.amount), cost_center: "restaurante", description: label });
    }
    if (lines.length) out.push({ key: "caja:" + c.day, type: "AJ", date: c.day, description: "Cierre de caja del " + c.day, lines });
  }

  // Tienda: un comprobante por día.
  const sales = await all("SELECT substr(sale_date, 1, 10) AS d, payment_method, total_cop, cost_cop FROM shop_sales WHERE status = 'completada' AND substr(sale_date, 1, 10) BETWEEN ? AND ?", from, to);
  const shopDays = {};
  for (const s of sales) {
    const x = shopDays[s.d] ||= { methods: {}, total: 0, cost: 0 };
    const m = s.payment_method || "efectivo";
    x.methods[m] = (x.methods[m] || 0) + n(s.total_cop);
    x.total += n(s.total_cop); x.cost += n(s.cost_cop);
  }
  for (const [d, x] of Object.entries(shopDays)) {
    if (!x.total) continue;
    const base = ivaOn ? R(x.total / (1 + ivaRate / 100)) : x.total;
    const lines = Object.entries(x.methods).map(([m, v]) => ({ account: methodAccount(m), debit: v, cost_center: "tienda", description: "Cobros " + m, ...CONSUMER_T }));
    lines.push({ account: "413595", credit: base, cost_center: "tienda", description: "Ventas de la tienda", ...CONSUMER_T });
    if (x.total - base) lines.push({ account: "240805", credit: x.total - base, cost_center: "tienda", description: "IVA generado " + ivaRate + " %", ...CONSUMER_T });
    if (x.cost) {
      lines.push({ account: "613595", debit: x.cost, cost_center: "tienda", description: "Costo de la mercancía vendida" });
      lines.push({ account: "143505", credit: x.cost, cost_center: "tienda", description: "Salida de inventario" });
    }
    out.push({ key: "shop:" + d, type: "VT", date: d, description: "Ventas de la tienda del " + d, lines });
  }

  // Alojamiento: el ingreso se reconoce el día de salida. Huéspedes todos extranjeros: exentos de IVA (art. 481 lit. d E.T.).
  const resv = await all("SELECT r.id, r.space_name, r.guest_name, r.source, r.check_in, r.check_out, r.total_cop, c.guests_json FROM reservations r LEFT JOIN guest_checkins c ON c.reservation_id = r.id WHERE r.type = 'chalet' AND r.status != 'cancelada' AND r.total_cop > 0 AND COALESCE(r.check_out, r.check_in) BETWEEN ? AND ?", from, to);
  for (const r of resv) {
    const guests = D.safeJsonParse(r.guests_json, []) || [];
    const foreign = guests.length > 0 && guests.every((g) => g.nationality && g.nationality !== "CO");
    const total = n(r.total_cop);
    const base = ivaOn && !foreign ? R(total / (1 + ivaRate / 100)) : total;
    const third = guestThird(r.guest_name, guests);
    const d = r.check_out || r.check_in;
    const lines = [{ account: "130505", debit: total, cost_center: "chalets", description: r.space_name + " " + r.check_in + " a " + d, ...third },
      { account: foreign && ivaOn ? "414006" : "414005", credit: base, cost_center: "chalets", description: "Alojamiento " + r.space_name + (foreign && ivaOn ? " · exento de IVA (art. 481 lit. d E.T.)" : ""), ...third }];
    if (total - base) lines.push({ account: "240805", credit: total - base, cost_center: "chalets", description: "IVA generado " + ivaRate + " %", ...third });
    out.push({ key: "res:" + r.id, type: "FA", date: d, description: "Alojamiento " + r.space_name + " · " + r.guest_name, lines });
  }
  // Abonos y devoluciones de reservas registrados por el equipo.
  out.push(...await reservationVouchers(env, from, to, (name, guests) => guestThird(name, D.safeJsonParse(guests, []) || []), methodAccount));
  // Pagos en línea de reservas (Wompi).
  const pays = await all("SELECT reference, product_label, amount_cop, guest_name, updated_at FROM web_payments WHERE status = 'aprobado' AND updated_at >= ? AND updated_at < ?", start, end);
  for (const p of pays) {
    const d = bogDay(p.updated_at);
    const third = { third_id: "", third_name: p.guest_name };
    out.push({ key: "web:" + p.reference, type: "RC", date: d, description: "Pago en línea " + p.reference + " · " + p.product_label, lines: [
      { account: "111005", debit: n(p.amount_cop), cost_center: p.product_label && /restaurante/i.test(p.product_label) ? "restaurante" : "chalets", description: "Pago Wompi " + p.reference, ...third },
      { account: "130505", credit: n(p.amount_cop), cost_center: p.product_label && /restaurante/i.test(p.product_label) ? "restaurante" : "chalets", description: "Abono a la reserva", ...third }] });
  }

  // Compras y gastos (cuentas por pagar), en la fecha de la factura.
  const payables = await all("SELECT * FROM payables WHERE status != 'anulada' AND COALESCE(issue_date, substr(datetime(created_at, '-5 hours'), 1, 10)) BETWEEN ? AND ?", from, to);
  const assetAcc = await assetByPayable(env);
  for (const p of payables) {
    const a = payableAccounts(p, st);
    // Compra de un activo fijo: va a propiedades, planta y equipo, no al gasto.
    if (assetAcc.has(p.id)) a.expense = assetAcc.get(p.id);
    const total = n(p.amount_cop), iva = n(p.iva_cop), ret = n(p.retention_cop);
    const third = { third_id: String(p.nit || "").replace(/[^\d-]/g, ""), third_name: p.payee_name };
    const lines = [];
    const expense = total + ret - (a.ivaAcc ? iva : 0);
    lines.push({ account: a.expense, debit: expense, cost_center: a.cc, description: (p.concept || p.payee_name) + (p.invoice_ref ? " · fact. " + p.invoice_ref : ""), ...third });
    if (a.ivaAcc && iva) lines.push({ account: a.ivaAcc, debit: iva, cost_center: a.cc, description: "IVA descontable", ...third });
    if (ret) lines.push({ account: a.ret, credit: ret, cost_center: a.cc, description: "Retención en la fuente", ...third });
    lines.push({ account: a.payableAcc, credit: total, cost_center: a.cc, description: "Por pagar a " + p.payee_name, ...third });
    const d = p.issue_date || bogDay(p.created_at);
    out.push({ key: "pay:" + p.id, type: "CC", date: d, description: (p.concept || "Compra") + " · " + p.payee_name, lines });
  }
  // Pagos a proveedores.
  const pps = await all("SELECT pp.id, pp.amount_cop, pp.paid_at, pp.method, pp.reference, p.payee_name, p.nit, p.kind, p.area, p.company, p.classification, p.concept FROM payable_payments pp JOIN payables p ON p.id = pp.payable_id WHERE p.status != 'anulada' AND pp.paid_at BETWEEN ? AND ?", from, to);
  for (const pp of pps) {
    const a = payableAccounts(pp, st);
    const third = { third_id: String(pp.nit || "").replace(/[^\d-]/g, ""), third_name: pp.payee_name };
    out.push({ key: "pp:" + pp.id, type: "CE", date: pp.paid_at, description: "Pago a " + pp.payee_name + (pp.reference ? " · " + pp.reference : ""), lines: [
      { account: a.payableAcc, debit: n(pp.amount_cop), cost_center: a.cc, description: pp.concept || "Pago", ...third },
      { account: methodAccount(pp.method), credit: n(pp.amount_cop), cost_center: a.cc, description: "Pago " + (pp.method || ""), ...third }] });
  }

  // Nómina: causación de cada quincena cerrada (fecha de fin) y su pago.
  const periods = await all("SELECT id, results_json, closed_at FROM payroll_periods WHERE id LIKE ?", period + "-Q%");
  const staff = Object.fromEntries((await all("SELECT id, area, job_title FROM employee_records")).map((e) => [e.id, e]));
  for (const pr of periods) {
    const range = D.payrollPeriodRange(pr.id);
    const results = D.safeJsonParse(pr.results_json, []) || [];
    const lines = [];
    let net = 0;
    for (const r of results) {
      const third = { third_id: r.documentNumber || "", third_name: r.fullName };
      // Manda el área que tenía al liquidar la quincena; las quincenas viejas no la guardaban y usan la de la ficha.
      const cc = payrollCenter(r.area || staff[r.employeeId]?.area, r.jobTitle || staff[r.employeeId]?.job_title);
      const contractor = r.contractType === "prestacion";
      let salarial = 0, aux = 0;
      for (const e of r.earnings || []) {
        const lbl = String(e.label || "");
        let acc = "510506";
        if (contractor || /honorario/i.test(lbl)) acc = "511095";
        else if (/auxilio de transporte/i.test(lbl)) { acc = "510527"; aux += n(e.amount); }
        else if (/propina/i.test(lbl)) acc = "281505";
        else if (/comisi/i.test(lbl)) acc = "510518";
        else if (/vacacion/i.test(lbl)) acc = "252505";
        else if (/extra|recargo|dominical|festiv|nocturn/i.test(lbl)) acc = "510515";
        else if (e.salarial === false) acc = "510595";
        if (e.salarial && acc !== "252505") salarial += n(e.amount);
        lines.push({ account: acc, debit: n(e.amount), cost_center: cc, description: lbl, ...third });
      }
      for (const dd of r.deductions || []) {
        const lbl = String(dd.label || "");
        const acc = /^salud/i.test(lbl) ? "237005" : /pensi|solidaridad/i.test(lbl) ? "238030" : /retenci/i.test(lbl) ? (contractor ? "236515" : "236505") : "238095";
        lines.push({ account: acc, credit: n(dd.amount), cost_center: cc, description: lbl, ...third });
      }
      lines.push({ account: "250505", credit: n(r.net), cost_center: cc, description: "Neto a pagar", ...third });
      net += n(r.net);
      const EMP = { salud: ["510569", "237005"], pension: ["510570", "238030"], arl: ["510568", "237006"], caja: ["510572", "237010"], icbf: ["510575", "237010"], sena: ["510578", "237010"] };
      for (const l of r.employer?.lines || []) {
        const acc = EMP[l.key];
        if (!acc || !l.amount) continue;
        lines.push({ account: acc[0], debit: n(l.amount), cost_center: cc, description: l.label, ...third });
        lines.push({ account: acc[1], credit: n(l.amount), cost_center: cc, description: l.label, ...third });
      }
      if (!contractor && st.provisions === "1" && salarial + aux > 0) {
        const prov = [["510530", "251010", (salarial + aux) * 0.0833, "Provisión de cesantías 8,33 %"], ["510533", "251505", (salarial + aux) * 0.01, "Provisión de intereses sobre cesantías 1 %"],
          ["510536", "252005", (salarial + aux) * 0.0833, "Provisión de prima 8,33 %"], ["510539", "252505", salarial * 0.0417, "Provisión de vacaciones 4,17 %"]];
        for (const [dAcc, cAcc, v, label] of prov) {
          lines.push({ account: dAcc, debit: R(v), cost_center: cc, description: label, ...third });
          lines.push({ account: cAcc, credit: R(v), cost_center: cc, description: label, ...third });
        }
      }
    }
    if (lines.length) out.push({ key: "nom:" + pr.id, type: "NM", date: range.end, description: "Nómina " + pr.id, lines });
    if (net) {
      const pd = bogDay(pr.closed_at) < range.end ? range.end : bogDay(pr.closed_at);
      if (pd.slice(0, 7) === period) out.push({ key: "nompago:" + pr.id, type: "CE", date: pd, description: "Pago de la nómina " + pr.id, lines: [
        ...results.filter((r) => n(r.net)).map((r) => ({ account: "250505", debit: n(r.net), cost_center: "general", description: "Pago nómina", third_id: r.documentNumber || "", third_name: r.fullName })),
        { account: "111005", credit: net, cost_center: "general", description: "Transferencias de nómina" }] });
    }
  }
  // Nóminas cerradas el mes siguiente a su quincena: el pago cae en este mes.
  const prevLate = await all("SELECT id, results_json, closed_at FROM payroll_periods WHERE closed_at >= ? AND closed_at < ? AND id NOT LIKE ?", start, end, period + "-Q%");
  for (const pr of prevLate) {
    const results = D.safeJsonParse(pr.results_json, []) || [];
    const net = results.reduce((a, r) => a + n(r.net), 0);
    const range = D.payrollPeriodRange(pr.id);
    if (!net || !range || range.end >= from) continue;
    out.push({ key: "nompago:" + pr.id, type: "CE", date: bogDay(pr.closed_at), description: "Pago de la nómina " + pr.id, lines: [
      ...results.filter((r) => n(r.net)).map((r) => ({ account: "250505", debit: n(r.net), cost_center: "general", description: "Pago nómina", third_id: r.documentNumber || "", third_name: r.fullName })),
      { account: "111005", credit: net, cost_center: "general", description: "Transferencias de nómina" }] });
  }
  // Prestaciones pagadas (prima, cesantías, intereses, dotación).
  const bens = await all("SELECT b.id, b.kind, b.period_label, b.amount_cop, b.paid_at, e.full_name, e.document_number, e.area, e.job_title FROM payroll_benefit_payments b LEFT JOIN employee_records e ON e.id = b.employee_id WHERE b.paid_at BETWEEN ? AND ?", from, to);
  const BEN = { prima: ["252005", "111005", "Pago de prima"], cesantias: ["251010", "111005", "Consignación de cesantías al fondo"], intereses: ["251505", "111005", "Pago de intereses sobre cesantías"], dotacion: ["510551", "111005", "Dotación"] };
  for (const b of bens) {
    const acc = BEN[b.kind];
    if (!acc || !n(b.amount_cop)) continue;
    const third = { third_id: b.document_number || "", third_name: b.full_name || "" };
    out.push({ key: "ben:" + b.id, type: "CE", date: b.paid_at, description: acc[2] + " " + b.period_label + " · " + (b.full_name || ""), lines: [
      { account: acc[0], debit: n(b.amount_cop), cost_center: b.kind === "dotacion" ? payrollCenter(b.area, b.job_title) : "general", description: acc[2], ...third },
      { account: acc[1], credit: n(b.amount_cop), cost_center: "general", description: acc[2], ...third }] });
  }
  // Propinas repartidas por fuera de la nómina.
  const tipsOut = await all("SELECT id, period_id, total_cop, payout, created_at FROM tip_distributions WHERE payout = 'aparte' AND created_at >= ? AND created_at < ?", start, end);
  for (const t of tipsOut) {
    if (!n(t.total_cop)) continue;
    out.push({ key: "tip:" + t.id, type: "CE", date: bogDay(t.created_at), description: "Reparto de propinas " + t.period_id, lines: [
      { account: "281505", debit: n(t.total_cop), cost_center: "restaurante", description: "Propinas repartidas al equipo" },
      { account: "110505", credit: n(t.total_cop), cost_center: "restaurante", description: "Entrega en efectivo" }] });
  }
  out.push(...await buildFinanceExpected(D, env, period, from, to));
  return out.filter((v) => v.date && v.date.slice(0, 7) === period);
}
/** Lo que a propósito no se contabiliza solo, para que nadie crea que se perdió. */
export async function accountingNotices(D, env, period) {
  const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all().catch(() => ({ results: [] }))).results || [];
  const from = period + "-01", to = periodEnd(period);
  const { start, end } = D.bogotaUtcBounds(from, to);
  const cop = (v) => "$" + new Intl.NumberFormat("es-CO").format(n(v));
  const out = [];
  const [op] = await all("SELECT COUNT(*) AS c, SUM(CASE WHEN m.qty_delta < 0 THEN -m.cost_cop ELSE m.cost_cop END) AS v FROM rest_movements m WHERE m.movement_type = 'ajuste' AND m.created_at >= ? AND m.created_at < ? AND " + OPENING_SQL, start, end);
  if (n(op?.v)) out.push("Inventario inicial del restaurante por " + cop(op.v) + " (" + n(op.c) + (n(op.c) === 1 ? " insumo" : " insumos") + "): va con los saldos iniciales que registra el contador, no como ganancia.");
  const buys = await all("SELECT supplier_name, invoice_ref, total_cop FROM rest_purchases WHERE payment_method != 'credito' AND invoice_ref != '' AND purchase_date BETWEEN ? AND ?", from, to);
  if (buys.length) {
    const refs = await payableRefs(env);
    for (const b of buys.filter((x) => refs.has(refKey(x.invoice_ref, x.total_cop)))) out.push("El mercado de " + (b.supplier_name || "Mercado general") + " (fact. " + b.invoice_ref + ", " + cop(b.total_cop) + ") ya está en Cuentas por pagar: se contabiliza una sola vez, por allá.");
  }
  return out;
}
const CONSUMER_T = { third_id: CONSUMER.id, third_name: CONSUMER.name };
function guestThird(name, guests) {
  const g = guests.find((x) => x.docNumber) || null;
  return { third_id: g ? String(g.docNumber).slice(0, 30) : "", third_name: g ? (g.firstName + " " + g.lastName).trim() : name || "" };
}

// Lleva el mes al estado que muestran los módulos: comprobantes nuevos, y los que cambiaron se anulan y se rehacen.
// `before` (AAAA-MM-DD): deja quietos los documentos de ese día en adelante, para no contabilizar un día a medias.
export async function syncPeriod(D, env, user, period, { before = null } = {}) {
  if ((await periodStatus(env, period)) === "cerrado") throw Object.assign(new Error("El mes " + period + " está cerrado. Reábrelo para contabilizar cambios."), { status: 409 });
  const st = await getAccSettings(env);
  if (period < st.start_period) throw Object.assign(new Error("La contabilidad empieza en " + st.start_period + ". Cámbialo en Parámetros para contabilizar meses anteriores."), { status: 409 });
  const expected = await buildExpected(D, env, period);
  const current = (await env.DB.prepare("SELECT * FROM acc_vouchers WHERE source = 'auto' AND status = 'contabilizado' AND period = ?").bind(period).all()).results || [];
  const byKey = new Map(current.map((v) => [v.source_key, v]));
  const res = { created: 0, replaced: 0, annulled: 0, unchanged: 0, errors: [] };
  for (const e of expected) {
    if (before && e.date >= before) { byKey.delete(e.key); continue; }
    const b = balanceLines(e.lines);
    if (!b.balanced) { res.errors.push(e.description + ": no cuadra (" + b.debit + " / " + b.credit + ")"); continue; }
    const hash = await D.sha256Hex(JSON.stringify([e.date, e.type, b.lines.map((l) => [l.account, l.debit, l.credit, l.third_id, l.cost_center])]));
    const prev = byKey.get(e.key);
    byKey.delete(e.key);
    if (prev && prev.content_hash === hash) { res.unchanged++; continue; }
    try {
      if (prev) await reverseVoucher(D, env, user, prev, "el documento de origen cambió", prev.date);
      const last = await env.DB.prepare("SELECT MAX(source_version) AS m FROM acc_vouchers WHERE source_key = ?").bind(e.key).first();
      await postVoucher(D, env, user, { type: e.type, date: e.date, description: e.description, source: "auto", sourceKey: e.key, version: (Number(last?.m) || 0) + 1, hash, lines: e.lines });
      prev ? res.replaced++ : res.created++;
    } catch (err) {
      res.errors.push(e.description + ": " + String(err.message || err));
    }
  }
  // Documentos que ya no existen (anulados, cancelados): se anula su comprobante.
  for (const v of byKey.values()) {
    try { await reverseVoucher(D, env, user, v, "el documento de origen se anuló o se borró", v.date); res.annulled++; } catch (err) { res.errors.push(v.number + ": " + String(err.message || err)); }
  }
  return res;
}

/** Cada noche: contabiliza hasta ayer el mes en curso y el anterior, si siguen abiertos. */
export async function nightlyAccounting(D, env) {
  const user = { id: null, name: "Contabilización automática" };
  const today = D.todayBogotaIso(), nowIso = new Date().toISOString();
  const cur = today.slice(0, 7), prev = D.addDaysIso(cur + "-01", -1).slice(0, 7);
  const st = await getAccSettings(env);
  const run = { at: nowIso, created: 0, replaced: 0, annulled: 0, errors: [] };
  for (const period of [prev, cur]) {
    if (period < st.start_period || (await periodStatus(env, period)) === "cerrado") continue;
    try {
      const r = await syncPeriod(D, env, user, period, { before: today });
      run.created += r.created; run.replaced += r.replaced; run.annulled += r.annulled; run.errors.push(...r.errors);
    } catch (err) { run.errors.push(period + ": " + String(err.message || err)); }
  }
  run.errors = run.errors.slice(0, 10);
  const last = await lastAutoSync(D, env);
  await env.DB.prepare("INSERT INTO acc_settings (key, value, updated_by, updated_at) VALUES ('auto_sync_last', ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at").bind(JSON.stringify(run), user.name, nowIso).run();
  if (run.created + run.replaced + run.annulled + run.errors.length) await D.logAudit(env, user, { action: "accounting_sync", category: "accounting", targetLabel: "Automática", details: run.created + " nuevos, " + run.replaced + " rehechos, " + run.annulled + " anulados" + (run.errors.length ? ", " + run.errors.length + " con error" : "") }).catch(() => {});
  return { ...run, newErrors: run.errors.length > 0 && JSON.stringify(run.errors) !== JSON.stringify(last?.errors || []) };
}
async function lastAutoSync(D, env) {
  const r = await env.DB.prepare("SELECT value FROM acc_settings WHERE key = 'auto_sync_last'").first().catch(() => null);
  return r ? D.safeJsonParse(r.value, null) : null;
}

// ---- Libros ----
async function balances(env, { from = null, to }) {
  // Saldos por cuenta hasta `to` (inclusive) y movimientos desde `from`.
  const rows = (await env.DB.prepare("SELECT e.account_code AS code, SUM(CASE WHEN v.date < ? THEN e.debit - e.credit ELSE 0 END) AS initial, SUM(CASE WHEN v.date >= ? THEN e.debit ELSE 0 END) AS debit, SUM(CASE WHEN v.date >= ? THEN e.credit ELSE 0 END) AS credit FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE v.date <= ? GROUP BY e.account_code ORDER BY e.account_code")
    .bind(from || "0000-00-00", from || "0000-00-00", from || "0000-00-00", to).all()).results || [];
  return rows.map((r) => ({ code: r.code, initial: n(r.initial), debit: n(r.debit), credit: n(r.credit), final: n(r.initial) + n(r.debit) - n(r.credit) }));
}
function rollUp(rows, names) {
  // Suma cada cuenta auxiliar en sus niveles superiores (clase 1, grupo 2, cuenta 4, subcuenta 6).
  const agg = {};
  for (const r of rows) {
    for (const len of new Set([1, 2, 4, 6, r.code.length].filter((l) => l <= r.code.length))) {
      const k = r.code.slice(0, len);
      const a = agg[k] ||= { code: k, name: names[k]?.name || PUC[k] || k, level: len, initial: 0, debit: 0, credit: 0, final: 0 };
      a.initial += r.initial; a.debit += r.debit; a.credit += r.credit; a.final += r.final;
    }
  }
  return Object.values(agg).sort((a, b) => a.code.localeCompare(b.code));
}
export async function statements(env, period) {
  const end = periodEnd(period);
  const yearStart = period.slice(0, 4) + "-01-01";
  const bal = await balances(env, { from: yearStart, to: end });
  const names = await accountMap(env);
  const sumClass = (rows, re, field) => rows.filter((r) => re.test(r.code)).reduce((a, r) => a + r[field], 0);
  // Resultados del año (movimiento desde el 1 de enero), con signo natural: ingresos positivos.
  const pl = (re, credit) => bal.filter((r) => re.test(r.code)).map((r) => ({ code: r.code, name: names[r.code]?.name || r.code, value: credit ? r.credit - r.debit : r.debit - r.credit })).filter((r) => r.value);
  const income = pl(/^41/, true), otherIncome = pl(/^42/, true), costs = pl(/^6|^7/, false), admin = pl(/^51/, false), sales = pl(/^52/, false), nonOp = pl(/^53/, false), tax = pl(/^54/, false);
  const tot = (a) => a.reduce((s, r) => s + r.value, 0);
  const gross = tot(income) - tot(costs);
  const operating = gross - tot(admin) - tot(sales);
  const beforeTax = operating + tot(otherIncome) - tot(nonOp);
  const netResult = beforeTax - tot(tax);
  // Situación financiera al cierre del mes: saldos acumulados de las clases 1, 2 y 3 más el resultado del año.
  const bs = (re, credit) => bal.filter((r) => re.test(r.code)).map((r) => ({ code: r.code, name: names[r.code]?.name || r.code, value: credit ? -r.final : r.final })).filter((r) => r.value);
  const prevResult = -sumClass(bal, /^[4-7]/, "initial");
  const assets = bs(/^1/, false), liabilities = bs(/^2/, true), equity = bs(/^3/, true);
  if (prevResult) equity.push({ code: "3705", name: "Resultados de meses anteriores sin cerrar", value: prevResult });
  return {
    period, end, yearStart,
    income: { income, costs, gross, admin, sales, operating, otherIncome, nonOp, beforeTax, tax, net: netResult },
    balance: { assets, liabilities, equity, totalAssets: tot(assets), totalLiabilities: tot(liabilities), totalEquity: tot(equity) + netResult, result: netResult }
  };
}


// ---- Impuestos: borradores calculados desde la contabilidad ----
// Saldo neto por cuenta (créditos − débitos) entre dos fechas; prefix filtra por inicio del código.
async function movementBy(env, from, to) {
  const rows = (await env.DB.prepare("SELECT e.account_code AS code, SUM(e.debit) AS d, SUM(e.credit) AS c FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE v.date BETWEEN ? AND ? GROUP BY e.account_code").bind(from, to).all()).results || [];
  const m = {};
  for (const r of rows) m[r.code] = { d: n(r.d), c: n(r.c) };
  const credit = (re) => Object.entries(m).filter(([k]) => re.test(k)).reduce((a, [, v]) => a + v.c - v.d, 0);
  const debit = (re) => -credit(re);
  return { credit, debit };
}
export const TAX_KINDS = {
  iva: { label: "IVA (formulario 300)", period: "bimestral o cuatrimestral" },
  inc: { label: "Impuesto nacional al consumo (formulario 310)", period: "bimestral" },
  ret: { label: "Retenciones en la fuente (formulario 350)", period: "mensual" },
  ica: { label: "Industria y comercio de Medellín", period: "anual con anticipos" },
  fontur: { label: "Contribución parafiscal al turismo (Fontur)", period: "trimestral" },
  renta: { label: "Resumen para la declaración de renta", period: "anual" }
};
export async function taxDraft(env, kind, fromP, toP) {
  const st = await getAccSettings(env);
  const from = fromP + "-01", to = periodEnd(toP);
  const mv = await movementBy(env, from, to);
  const ivaRate = Number(st.iva_rate) || 19, incRate = Number(st.inc_rate) || 8;
  const lines = [];
  const notes = [];
  const add = (label, value, opts = {}) => lines.push({ label, value: R(value), ...opts });
  if (kind === "iva") {
    const gravAloj = mv.credit(/^414005/), gravShop = mv.credit(/^413595/), exento = mv.credit(/^414006/);
    const generated = mv.credit(/^240805/), descontable = mv.debit(/^240810/), retenido = mv.debit(/^135517/);
    add("Ingresos por alojamiento gravados al " + ivaRate + " %", gravAloj);
    add("Ingresos de la tienda gravados al " + ivaRate + " %", gravShop);
    add("Ingresos exentos: alojamiento a extranjeros no residentes (art. 481 lit. d E.T.)", exento);
    add("Ingresos excluidos o no gravados (restaurante, con impuesto al consumo)", mv.credit(/^414010/));
    add("Total ingresos brutos del periodo", gravAloj + gravShop + exento + mv.credit(/^414010/), { strong: true });
    add("IVA generado", generated, { strong: true });
    add("IVA descontable en compras y servicios", descontable);
    add("Retenciones de IVA que le practicaron", retenido);
    const saldo = generated - descontable - retenido;
    add(saldo >= 0 ? "Saldo a pagar" : "Saldo a favor", Math.abs(saldo), { total: true });
    if (st.regime === "simple" || st.iva_responsable !== "1") notes.push("Los parámetros dicen que no es responsable de IVA: si es así, no se presenta.");
    notes.push("Periodicidad " + st.iva_period + " según los ingresos brutos del año anterior (art. 600 E.T.).");
    if (exento) notes.push("Para la exención a extranjeros se conserva copia del pasaporte y del sello o registro migratorio de cada huésped (Decreto 297 de 2016).");
  } else if (kind === "inc") {
    const base = mv.credit(/^414010/), tax = mv.credit(/^249505/);
    add("Ventas del restaurante (base gravable)", base);
    add("Impuesto nacional al consumo generado al " + incRate + " %", tax, { strong: true });
    add("Saldo a pagar", tax, { total: true });
    notes.push("El impuesto al consumo no es descontable y se declara bimestralmente (art. 512-1 E.T.).");
    if (st.regime === "simple") notes.push("En el SIMPLE, el restaurante no es responsable del impuesto al consumo (art. 915 E.T.).");
  } else if (kind === "ret") {
    const CONCEPTS = [["236505", "Rentas de trabajo (salarios)"], ["236515", "Honorarios"], ["236525", "Servicios"], ["236530", "Arrendamientos"], ["236540", "Compras"], ["236701", "Retención de IVA (ReteIVA)"], ["236801", "Retención de ICA (ReteICA, se declara al municipio)"]];
    // Base de cada concepto: lo que se causó en los mismos comprobantes que tienen la retención.
    const rows = (await env.DB.prepare("SELECT e.voucher_id, e.account_code AS code, e.third_id, SUM(e.debit) AS d, SUM(e.credit) AS c FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE v.date BETWEEN ? AND ? GROUP BY e.voucher_id, e.account_code, e.third_id").bind(from, to).all()).results || [];
    const byV = {};
    for (const r of rows) (byV[r.voucher_id + "|" + r.third_id] ||= []).push(r);
    const acc = {};
    for (const list of Object.values(byV)) {
      const base = list.filter((r) => /^(1[45]|5|6)/.test(r.code) && !/^1355/.test(r.code)).reduce((a, r) => a + n(r.d) - n(r.c), 0);
      for (const r of list) {
        const k = CONCEPTS.find(([code]) => r.code.startsWith(code));
        if (!k) continue;
        if (!(n(r.c) > n(r.d))) continue; // un débito a la retención es su pago a la DIAN, no una retención practicada
        const x = acc[k[0]] ||= { base: 0, value: 0 };
        x.value += n(r.c) - n(r.d);
        x.base += base;
      }
    }
    let total = 0;
    for (const [code, label] of CONCEPTS) {
      const x = acc[code];
      if (!x || !x.value) continue;
      add(label, x.value, { base: x.base });
      if (code !== "236801") total += x.value;
    }
    add("Total retenciones a declarar a la DIAN", total, { total: true });
    notes.push("La base sale de lo causado en el mismo comprobante. Revisa que los pagos de retenciones a la DIAN no se mezclen: aparecen como débito en la misma cuenta.");
    notes.push("Se declara cada mes, aunque no haya retenciones no se presenta en ceros (art. 606 E.T.).");
  } else if (kind === "ica") {
    const aloj = mv.credit(/^41400[56]/), rest = mv.credit(/^414010/), shop = mv.credit(/^413595/), other = mv.credit(/^42/);
    const ta = Number(st.ica_alojamiento) || 0, tr = Number(st.ica_restaurante) || 0, tc = Number(st.ica_comercio) || 0;
    add("Alojamiento · tarifa " + ta + " por mil", aloj * ta / 1000, { base: aloj });
    add("Restaurante · tarifa " + tr + " por mil", rest * tr / 1000, { base: rest });
    add("Tienda · tarifa " + tc + " por mil", shop * tc / 1000, { base: shop });
    if (other) add("Ingresos no operacionales (revisar si son gravados)", 0, { base: other });
    const ica = (aloj * ta + rest * tr + shop * tc) / 1000;
    add("Impuesto de industria y comercio", ica, { strong: true });
    if (st.ica_avisos === "1") add("Avisos y tableros (15 % del ICA)", ica * 0.15);
    add("Retenciones de ICA que le practicaron", mv.debit(/^135518/));
    add("Total a pagar", ica * (st.ica_avisos === "1" ? 1.15 : 1) - mv.debit(/^135518/), { total: true });
    notes.push("Las tarifas por actividad son las del Acuerdo municipal vigente de Medellín: confírmalas con el contador en Parámetros. La sobretasa bomberil y los anticipos se agregan en el formulario oficial.");
  } else if (kind === "fontur") {
    const aloj = mv.credit(/^41400[56]/), rest = st.fontur_restaurant === "1" ? mv.credit(/^414010/) : 0;
    const rate = Number(st.fontur_rate) || 2.5;
    add("Ingresos operacionales de alojamiento", aloj);
    if (st.fontur_restaurant === "1") add("Ingresos del restaurante (prestador turístico gastronómico)", rest);
    add("Contribución a " + rate + " por mil", (aloj + rest) * rate / 1000, { total: true });
    notes.push("Ley 1101 de 2006, art. 3: se liquida sobre los ingresos operacionales vinculados a la actividad turística y se declara trimestralmente a Fontur.");
  } else if (kind === "renta") {
    const income = mv.credit(/^4/), devol = mv.debit(/^4175/);
    const costs = mv.debit(/^[67]/), expenses = mv.debit(/^5/) - mv.debit(/^54/);
    const net = income - costs - expenses;
    add("Ingresos brutos", income + devol);
    add("Devoluciones, rebajas y descuentos", devol);
    add("Costos", costs);
    add("Gastos (administración, ventas y no operacionales)", expenses);
    add(net >= 0 ? "Renta líquida antes de ajustes fiscales" : "Pérdida líquida antes de ajustes fiscales", Math.abs(net), { strong: true });
    const bal = await balances(env, { to });
    const sumF = (re) => bal.filter((r) => re.test(r.code)).reduce((a, r) => a + r.final, 0);
    add("Patrimonio bruto (activos al cierre)", sumF(/^1/));
    add("Deudas (pasivos al cierre)", -sumF(/^2/));
    add("Patrimonio líquido", sumF(/^1/) + sumF(/^2/), { strong: true });
    if (st.taxpayer === "juridica" && net > 0) add("Impuesto de renta estimado a la tarifa general del " + (Number(st.renta_rate) || 35) + " %", net * (Number(st.renta_rate) || 35) / 100, { total: true });
    add("Retenciones en la fuente que le practicaron (anticipos)", mv.debit(/^135515/));
    notes.push("Es un resumen contable: la depuración fiscal (gastos no deducibles, rentas exentas, descuentos, anticipo y tasa mínima de tributación) la hace el contador en el formulario " + (st.taxpayer === "juridica" ? "110" : "210") + ".");
    if (st.regime === "simple") notes.push("En el SIMPLE se presenta la declaración anual del régimen (formulario 260) y sus anticipos bimestrales (2593), no el 110.");
  } else return null;
  return { kind, label: TAX_KINDS[kind].label, from: fromP, to: toP, lines, notes, settings: { regime: st.regime, iva_period: st.iva_period, taxpayer: st.taxpayer } };
}

// Información exógena (medios magnéticos): formatos por tercero desde la contabilidad del año.
const EXO_1001 = [[/^510(506|515|518|527|595)/, "5001", "Salarios y demás pagos laborales"], [/^5110/, "5002", "Honorarios"], [/^5135|^5145/, "5004", "Servicios"], [/^5120/, "5005", "Arrendamientos"], [/^1405|^1435/, "5007", "Compras de activos movibles (inventarios)"], [/^15/, "5008", "Compras de activos fijos"], [/^5105(72|75|78)/, "5010", "Aportes parafiscales"], [/^510569/, "5011", "Aportes a seguridad social en salud"], [/^5105(68|70)/, "5012", "Aportes a pensión y riesgos laborales"], [/^5[13]/, "5016", "Otros costos y deducciones"]];
export async function buildExogena(D, env, year) {
  const from = year + "-01-01", to = year + "-12-31";
  // Un comprobante anulado en el mismo año y su anulación se compensan: no son pagos. Los movimientos de inventario (inv:) tampoco.
  const rows = (await env.DB.prepare("SELECT e.voucher_id, e.account_code AS code, e.third_id, e.third_name, SUM(e.debit) AS d, SUM(e.credit) AS c FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id LEFT JOIN acc_vouchers x ON x.id = COALESCE(v.reversed_by, v.reverses_id) WHERE v.date BETWEEN ? AND ? AND (x.id IS NULL OR x.date NOT BETWEEN ? AND ?) AND COALESCE(v.source_key, x.source_key, '') NOT LIKE 'inv:%' GROUP BY e.voucher_id, e.account_code, e.third_id, e.third_name").bind(from, to, from, to).all()).results || [];
  const payees = (await env.DB.prepare("SELECT nit, name, id_type, address, city FROM payees").all().catch(() => ({ results: [] }))).results || [];
  const pmap = Object.fromEntries(payees.filter((p) => p.nit).map((p) => [String(p.nit).replace(/[^\d]/g, "").slice(0, 10), p]));
  const third = (id, name) => {
    const clean = String(id || "").replace(/[^\d-]/g, "");
    const [num, dv] = clean.includes("-") ? clean.split("-") : [clean, ""];
    const p = pmap[num.slice(0, 10)];
    return { type: p?.id_type || (num.length >= 9 && /^[89]/.test(num) ? "31" : "13"), num: num || "222222222", dv: dv || "", name: p?.name || name || "Cuantías menores", address: p?.address || "", city: p?.city || "" };
  };
  const key = (t) => t.num + "|" + t.name;
  // 1001: pagos o abonos en cuenta y retenciones practicadas, por concepto y tercero.
  const byVT = {};
  for (const r of rows) (byVT[r.voucher_id + "|" + r.third_id + "|" + r.third_name] ||= []).push(r);
  const f1001 = {};
  for (const list of Object.values(byVT)) {
    const t = third(list[0].third_id, list[0].third_name);
    const ret = list.filter((r) => /^2365/.test(r.code)).reduce((a, r) => a + n(r.c) - n(r.d), 0);
    const reteiva = list.filter((r) => /^2367/.test(r.code)).reduce((a, r) => a + n(r.c) - n(r.d), 0);
    let retAssigned = false;
    for (const r of list) {
      const c = EXO_1001.find(([re]) => re.test(r.code));
      if (!c || !(n(r.d) - n(r.c) > 0)) continue;
      const x = f1001[c[1] + "|" + key(t)] ||= { concept: c[1], conceptLabel: c[2], t, ded: 0, ret: 0, reteiva: 0 };
      x.ded += n(r.d) - n(r.c);
      if (!retAssigned) { x.ret += ret; x.reteiva += reteiva; retAssigned = true; }
    }
  }
  // 1005 IVA descontable y 1006 IVA generado, por tercero.
  const ivaBy = (re, sign) => {
    const out = {};
    for (const r of rows) {
      if (!re.test(r.code)) continue;
      const t = third(r.third_id, r.third_name);
      const x = out[key(t)] ||= { t, value: 0 };
      x.value += sign * (n(r.d) - n(r.c));
    }
    return Object.values(out).filter((x) => x.value);
  };
  // 1007 ingresos recibidos por tercero.
  const f1007 = {};
  for (const r of rows) {
    if (!/^4/.test(r.code)) continue;
    const t = third(r.third_id, r.third_name);
    const x = f1007[key(t)] ||= { t, value: 0, devol: 0 };
    if (/^4175/.test(r.code)) x.devol += n(r.d) - n(r.c); else x.value += n(r.c) - n(r.d);
  }
  // 1008 cuentas por cobrar y 1009 cuentas por pagar al 31 de diciembre.
  const saldos = (await env.DB.prepare("SELECT e.account_code AS code, e.third_id, e.third_name, SUM(e.debit - e.credit) AS s FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE v.date <= ? AND (e.account_code LIKE '13%' OR e.account_code LIKE '2%') GROUP BY e.account_code, e.third_id, e.third_name").bind(to).all()).results || [];
  const f1008 = [], f1009 = [];
  for (const r of saldos) {
    const s = n(r.s);
    if (!s) continue;
    const t = third(r.third_id, r.third_name);
    if (/^13/.test(r.code) && s > 0) f1008.push({ t, code: r.code, value: s });
    if (/^2/.test(r.code) && s < 0 && !/^24|^2365|^2367|^2368/.test(r.code)) f1009.push({ t, code: r.code, value: -s });
  }
  const tcols = [{ h: "Tipo doc.", w: 7 }, { h: "Número", w: 14 }, { h: "DV", w: 4 }, { h: "Nombre o razón social", w: 32 }, { h: "Dirección", w: 22 }, { h: "Ciudad", w: 12 }];
  const trow = (t) => [t.type, t.num, t.dv, t.name, t.address, t.city];
  return [
    { name: "1001 Pagos", heading: "Formato 1001 · Pagos o abonos en cuenta y retenciones practicadas · " + year, tab: "A45D41", total: true, columns: [{ h: "Concepto", w: 8 }, { h: "Descripción", w: 26 }, ...tcols, { h: "Pago deducible", w: 15, money: true }, { h: "Retención en la fuente", w: 15, money: true }, { h: "ReteIVA", w: 13, money: true }],
      rows: Object.values(f1001).sort((a, b) => a.concept.localeCompare(b.concept) || b.ded - a.ded).map((x) => [x.concept, x.conceptLabel, ...trow(x.t), x.ded, x.ret, x.reteiva]) },
    { name: "1005 IVA descontable", heading: "Formato 1005 · IVA descontable · " + year, tab: "5B6D49", total: true, columns: [...tcols, { h: "IVA descontable", w: 15, money: true }], rows: ivaBy(/^240810/, 1).map((x) => [...trow(x.t), x.value]) },
    { name: "1006 IVA generado", heading: "Formato 1006 · IVA generado · " + year, tab: "5B6D49", total: true, columns: [...tcols, { h: "IVA generado", w: 15, money: true }], rows: ivaBy(/^240805/, -1).map((x) => [...trow(x.t), x.value]) },
    { name: "1007 Ingresos", heading: "Formato 1007 · Ingresos recibidos · " + year, tab: "8D996E", total: true, columns: [{ h: "Concepto", w: 8 }, ...tcols, { h: "Ingresos brutos", w: 15, money: true }, { h: "Devoluciones", w: 13, money: true }], rows: Object.values(f1007).map((x) => ["4001", ...trow(x.t), x.value, x.devol]) },
    { name: "1008 Por cobrar", heading: "Formato 1008 · Saldos de cuentas por cobrar al 31 de diciembre de " + year, tab: "8D996E", total: true, columns: [{ h: "Concepto", w: 8 }, ...tcols, { h: "Saldo", w: 15, money: true }], rows: f1008.map((x) => ["1315", ...trow(x.t), x.value]) },
    { name: "1009 Por pagar", heading: "Formato 1009 · Saldos de cuentas por pagar al 31 de diciembre de " + year, tab: "8D996E", total: true, columns: [{ h: "Concepto", w: 8 }, { h: "Cuenta", w: 9 }, ...tcols, { h: "Saldo", w: 15, money: true }], rows: f1009.map((x) => [/^25/.test(x.code) ? "2203" : /^2205/.test(x.code) ? "2201" : "2206", x.code, ...trow(x.t), x.value]) }
  ];
}

// ---- API ----
export async function handleAccounting(request, env, url, cors, authUser, D) {
  const json = D.json;
  if (!authUser.canManageAccounting) return json({ ok: false, error: "No tienes acceso a la contabilidad." }, 403, cors);
  const nowIso = new Date().toISOString();
  const today = D.todayBogotaIso();
  const p = url.pathname;
  const body = request.method === "POST" || request.method === "PUT" ? await request.json().catch(() => ({})) : {};

  if (p === "/api/accounting/overview" && request.method === "GET") {
    const period = isPeriod(url.searchParams.get("period")) ? url.searchParams.get("period") : today.slice(0, 7);
    const st = await getAccSettings(env);
    const expected = period >= st.start_period ? await buildExpected(D, env, period) : [];
    const current = (await env.DB.prepare("SELECT source_key, content_hash FROM acc_vouchers WHERE source = 'auto' AND status = 'contabilizado' AND period = ?").bind(period).all()).results || [];
    const posted = new Set(current.map((v) => v.source_key));
    const pending = expected.filter((e) => !posted.has(e.key)).length;
    const counts = (await env.DB.prepare("SELECT type, COUNT(*) AS c, SUM(total_cop) AS t FROM acc_vouchers WHERE period = ? AND status = 'contabilizado' GROUP BY type").bind(period).all()).results || [];
    const pr = await env.DB.prepare("SELECT * FROM acc_periods WHERE period = ?").bind(period).first();
    const st2 = await statements(env, period);
    const closedList = (await env.DB.prepare("SELECT period, status, closed_by_name, closed_at, reopened_by_name, reopened_at, reopen_reason FROM acc_periods ORDER BY period DESC LIMIT 24").all()).results || [];
    return json({ ok: true, period, settings: st, status: pr?.status === "cerrado" ? "cerrado" : "abierto", periodInfo: pr || null, expected: expected.length, pending, counts, result: st2.income.net, income: st2.income, periods: closedList, before: period < st.start_period, autoSync: await lastAutoSync(D, env), notices: period >= st.start_period ? await accountingNotices(D, env, period) : [] }, 200, cors);
  }
  if (p === "/api/accounting/sync" && request.method === "POST") {
    const period = String(body.period || "");
    if (!isPeriod(period)) return json({ ok: false, error: "Mes inválido." }, 400, cors);
    try {
      const r = await syncPeriod(D, env, authUser, period);
      await D.logAudit(env, authUser, { action: "accounting_sync", category: "accounting", targetLabel: period, details: r.created + " nuevos, " + r.replaced + " rehechos, " + r.annulled + " anulados" + (r.errors.length ? ", " + r.errors.length + " con error" : "") }).catch(() => {});
      return json({ ok: true, result: r }, 200, cors);
    } catch (err) {
      return json({ ok: false, error: String(err.message || err) }, err.status || 500, cors);
    }
  }
  const closeM = p.match(/^\/api\/accounting\/periods\/(\d{4}-\d{2})\/(close|reopen)$/);
  if (closeM && request.method === "POST") {
    const period = closeM[1];
    if (!isPeriod(period)) return json({ ok: false, error: "Mes inválido." }, 400, cors);
    if (closeM[2] === "close") {
      if ((await periodStatus(env, period)) === "cerrado") return json({ ok: false, error: "Ese mes ya está cerrado." }, 409, cors);
      const st = await getAccSettings(env);
      let r = null;
      if (period >= st.start_period) {
        try { r = await syncPeriod(D, env, authUser, period); } catch (err) { return json({ ok: false, error: String(err.message || err) }, err.status || 500, cors); }
        if (r.errors.length) return json({ ok: false, error: "Hay comprobantes que no cuadran; revísalos antes de cerrar: " + r.errors.slice(0, 3).join(" · ") }, 409, cors);
      }
      await env.DB.prepare("INSERT INTO acc_periods (period, status, closed_by_name, closed_at) VALUES (?, 'cerrado', ?, ?) ON CONFLICT(period) DO UPDATE SET status = 'cerrado', closed_by_name = excluded.closed_by_name, closed_at = excluded.closed_at").bind(period, authUser.name, nowIso).run();
      await D.logAudit(env, authUser, { action: "accounting_period_closed", category: "accounting", targetLabel: period, details: "Cierre contable del mes" }).catch(() => {});
      return json({ ok: true, result: r }, 200, cors);
    }
    const reason = String(body.reason || "").trim().slice(0, 300);
    if (reason.length < 5) return json({ ok: false, error: "Escribe por qué se reabre el mes." }, 400, cors);
    if ((await periodStatus(env, period)) !== "cerrado") return json({ ok: false, error: "Ese mes no está cerrado." }, 409, cors);
    await env.DB.prepare("UPDATE acc_periods SET status = 'abierto', reopened_by_name = ?, reopened_at = ?, reopen_reason = ? WHERE period = ?").bind(authUser.name, nowIso, reason, period).run();
    await D.logAudit(env, authUser, { action: "accounting_period_reopened", category: "accounting", targetLabel: period, details: reason }).catch(() => {});
    return json({ ok: true }, 200, cors);
  }
  if (p === "/api/accounting/vouchers" && request.method === "GET") {
    const period = isPeriod(url.searchParams.get("period")) ? url.searchParams.get("period") : today.slice(0, 7);
    const type = String(url.searchParams.get("type") || "");
    const q = String(url.searchParams.get("q") || "").trim().toLowerCase();
    let sql = "SELECT * FROM acc_vouchers WHERE period = ?";
    const binds = [period];
    if (VOUCHER_TYPES[type]) { sql += " AND type = ?"; binds.push(type); }
    if (q) { sql += " AND (lower(description) LIKE ? OR lower(number) LIKE ?)"; binds.push("%" + q + "%", "%" + q + "%"); }
    sql += " ORDER BY date, type, consecutive LIMIT 600";
    const vs = (await env.DB.prepare(sql).bind(...binds).all()).results || [];
    const ids = vs.map((v) => v.id);
    const entries = [];
    for (let i = 0; i < ids.length; i += 90) {
      const chunk = ids.slice(i, i + 90);
      entries.push(...((await env.DB.prepare("SELECT * FROM acc_entries WHERE voucher_id IN (" + chunk.map(() => "?").join(",") + ") ORDER BY line").bind(...chunk).all()).results || []));
    }
    const names = await accountMap(env);
    const byV = {};
    for (const e of entries) (byV[e.voucher_id] ||= []).push({ line: e.line, account: e.account_code, accountName: names[e.account_code]?.name || e.account_code, thirdId: e.third_id, thirdName: e.third_name, costCenter: e.cost_center, description: e.description, debit: e.debit, credit: e.credit });
    const numbers = Object.fromEntries(vs.map((v) => [v.id, v.number]));
    return json({ ok: true, period, vouchers: vs.map((v) => ({ id: v.id, type: v.type, typeLabel: VOUCHER_TYPES[v.type], number: v.number, date: v.date, description: v.description, source: v.source, status: v.status, total: v.total_cop, createdByName: v.created_by_name, createdAt: v.created_at, reverses: v.reverses_id ? numbers[v.reverses_id] || v.reverses_id : null, reversedBy: v.reversed_by ? numbers[v.reversed_by] || "otro mes" : null, entries: byV[v.id] || [] })) }, 200, cors);
  }
  if (p === "/api/accounting/vouchers" && request.method === "POST") {
    const date = String(body.date || "");
    if (!D.isIsoDate(date)) return json({ ok: false, error: "Fecha inválida." }, 400, cors);
    if ((await periodStatus(env, date.slice(0, 7))) === "cerrado") return json({ ok: false, error: "El mes " + date.slice(0, 7) + " está cerrado." }, 409, cors);
    const description = String(body.description || "").trim();
    if (description.length < 4) return json({ ok: false, error: "Describe el comprobante." }, 400, cors);
    const names = await accountMap(env);
    const lines = [];
    for (const l of Array.isArray(body.lines) ? body.lines.slice(0, 80) : []) {
      const code = String(l.account || "").trim();
      if (!code) continue;
      if (!names[code] || !names[code].active) return json({ ok: false, error: "La cuenta " + code + " no existe o está inactiva." }, 400, cors);
      if (code.length < 6) return json({ ok: false, error: "Usa cuentas auxiliares (6 dígitos o más): " + code + " es de nivel superior." }, 400, cors);
      lines.push({ account: code, debit: Math.max(0, n(l.debit)), credit: Math.max(0, n(l.credit)), third_id: String(l.thirdId || "").trim(), third_name: String(l.thirdName || "").trim(), cost_center: COST_CENTERS[l.costCenter] ? l.costCenter : "general", description: String(l.description || "").trim() });
    }
    const b = balanceLines(lines);
    if (b.lines.length < 2 || !b.balanced) return json({ ok: false, error: "El comprobante debe tener al menos dos líneas y los débitos deben ser iguales a los créditos (" + b.debit + " / " + b.credit + ")." }, 400, cors);
    const v = await postVoucher(D, env, authUser, { type: "AJ", date, description, source: "manual", lines });
    await D.logAudit(env, authUser, { action: "accounting_voucher_created", category: "accounting", targetLabel: v.number, details: description + " · " + b.debit }).catch(() => {});
    return json({ ok: true, voucher: v }, 200, cors);
  }
  const annulM = p.match(/^\/api\/accounting\/vouchers\/([a-z0-9_]+)\/annul$/);
  if (annulM && request.method === "POST") {
    const v = await env.DB.prepare("SELECT * FROM acc_vouchers WHERE id = ?").bind(annulM[1]).first();
    if (!v) return json({ ok: false, error: "No existe el comprobante." }, 404, cors);
    if (v.status !== "contabilizado") return json({ ok: false, error: "Ese comprobante ya está anulado." }, 409, cors);
    if (v.source !== "manual") return json({ ok: false, error: "Este comprobante sale de otro módulo: corrige el documento de origen y vuelve a contabilizar el mes." }, 409, cors);
    const reason = String(body.reason || "").trim();
    if (reason.length < 5) return json({ ok: false, error: "Escribe el motivo de la anulación." }, 400, cors);
    const date = (await periodStatus(env, v.period)) === "cerrado" ? today : v.date;
    if ((await periodStatus(env, date.slice(0, 7))) === "cerrado") return json({ ok: false, error: "El mes actual está cerrado." }, 409, cors);
    const r = await reverseVoucher(D, env, authUser, v, reason, date);
    await D.logAudit(env, authUser, { action: "accounting_voucher_annulled", category: "accounting", targetLabel: v.number, details: "Anulado con " + r.number + " · " + reason }).catch(() => {});
    return json({ ok: true, voucher: r }, 200, cors);
  }
  if (p === "/api/accounting/trial-balance" && request.method === "GET") {
    const from = isPeriod(url.searchParams.get("from")) ? url.searchParams.get("from") : today.slice(0, 7);
    const to = isPeriod(url.searchParams.get("to")) ? url.searchParams.get("to") : from;
    const rows = await balances(env, { from: from + "-01", to: periodEnd(to) });
    const names = await accountMap(env);
    const accounts = rollUp(rows, names);
    return json({ ok: true, from, to, accounts, totals: { debit: rows.reduce((a, r) => a + r.debit, 0), credit: rows.reduce((a, r) => a + r.credit, 0) } }, 200, cors);
  }
  if (p === "/api/accounting/auxiliary" && request.method === "GET") {
    const from = isPeriod(url.searchParams.get("from")) ? url.searchParams.get("from") : today.slice(0, 7);
    const to = isPeriod(url.searchParams.get("to")) ? url.searchParams.get("to") : from;
    const account = String(url.searchParams.get("account") || "").replace(/\D/g, "");
    const third = String(url.searchParams.get("third") || "").trim();
    if (!account && !third) return json({ ok: false, error: "Elige una cuenta o un tercero." }, 400, cors);
    const cond = [], binds = [];
    if (account) { cond.push("e.account_code LIKE ?"); binds.push(account + "%"); }
    if (third) { cond.push("(e.third_id = ? OR lower(e.third_name) LIKE ?)"); binds.push(third, "%" + third.toLowerCase() + "%"); }
    const where = cond.join(" AND ");
    const init = await env.DB.prepare("SELECT SUM(e.debit - e.credit) AS s FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE " + where + " AND v.date < ?").bind(...binds, from + "-01").first();
    const rows = (await env.DB.prepare("SELECT v.date, v.number, v.description AS vdesc, e.account_code, e.third_id, e.third_name, e.cost_center, e.description, e.debit, e.credit FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE " + where + " AND v.date BETWEEN ? AND ? ORDER BY v.date, v.number, e.line LIMIT 3000").bind(...binds, from + "-01", periodEnd(to)).all()).results || [];
    let bal = n(init?.s);
    const names = await accountMap(env);
    const lines = rows.map((r) => { bal += r.debit - r.credit; return { date: r.date, number: r.number, account: r.account_code, accountName: names[r.account_code]?.name || r.account_code, thirdId: r.third_id, thirdName: r.third_name, costCenter: r.cost_center, description: r.description || r.vdesc, debit: r.debit, credit: r.credit, balance: bal }; });
    return json({ ok: true, initial: n(init?.s), lines, final: bal }, 200, cors);
  }
  if (p === "/api/accounting/statements" && request.method === "GET") {
    const period = isPeriod(url.searchParams.get("period")) ? url.searchParams.get("period") : today.slice(0, 7);
    return json({ ok: true, statements: await statements(env, period) }, 200, cors);
  }
  if (p === "/api/accounting/cost-centers" && request.method === "GET") {
    const from = isPeriod(url.searchParams.get("from")) ? url.searchParams.get("from") : today.slice(0, 7);
    const to = isPeriod(url.searchParams.get("to")) ? url.searchParams.get("to") : from;
    const rows = (await env.DB.prepare("SELECT e.cost_center AS cc, substr(e.account_code, 1, 1) AS cls, SUM(e.debit) AS d, SUM(e.credit) AS c FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE v.date BETWEEN ? AND ? AND substr(e.account_code, 1, 1) IN ('4', '5', '6', '7') GROUP BY e.cost_center, cls").bind(from + "-01", periodEnd(to)).all()).results || [];
    const out = {};
    for (const r of rows) {
      const x = out[r.cc] ||= { costCenter: r.cc, label: COST_CENTERS[r.cc] || r.cc, income: 0, costs: 0, expenses: 0 };
      if (r.cls === "4") x.income += n(r.c) - n(r.d);
      else if (r.cls === "6" || r.cls === "7") x.costs += n(r.d) - n(r.c);
      else x.expenses += n(r.d) - n(r.c);
    }
    return json({ ok: true, centers: Object.values(out).map((x) => ({ ...x, result: x.income - x.costs - x.expenses })).sort((a, b) => b.income - a.income) }, 200, cors);
  }
  if (p === "/api/accounting/accounts" && request.method === "GET") {
    const names = await accountMap(env);
    const used = new Set(((await env.DB.prepare("SELECT DISTINCT account_code FROM acc_entries").all()).results || []).map((r) => r.account_code));
    return json({ ok: true, accounts: Object.values(names).sort((a, b) => a.code.localeCompare(b.code)).map((a) => ({ ...a, nature: nature(a.code), level: a.code.length, used: used.has(a.code) })) }, 200, cors);
  }
  if (p === "/api/accounting/accounts" && request.method === "POST") {
    const code = String(body.code || "").replace(/\D/g, "");
    const name = String(body.name || "").trim().slice(0, 120);
    if (code.length < 6 || code.length > 10) return json({ ok: false, error: "El código de una cuenta auxiliar tiene entre 6 y 10 dígitos." }, 400, cors);
    if (name.length < 3) return json({ ok: false, error: "Escribe el nombre de la cuenta." }, 400, cors);
    const names = await accountMap(env);
    if (!names[code.slice(0, 4)]) return json({ ok: false, error: "No existe la cuenta mayor " + code.slice(0, 4) + " en el plan." }, 400, cors);
    const exists = Boolean(names[code]);
    await env.DB.prepare("INSERT INTO acc_accounts (code, name, active, custom, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(code) DO UPDATE SET name = excluded.name, active = excluded.active, updated_by = excluded.updated_by, updated_at = excluded.updated_at")
      .bind(code, name, body.active === false ? 0 : 1, PUC[code] ? 0 : 1, authUser.name, nowIso).run();
    await D.logAudit(env, authUser, { action: exists ? "accounting_account_updated" : "accounting_account_created", category: "accounting", targetLabel: code + " " + name, details: body.active === false ? "Inactiva" : "" }).catch(() => {});
    return json({ ok: true }, 200, cors);
  }
  if (p === "/api/accounting/settings" && request.method === "PUT") {
    const cur = await getAccSettings(env);
    const changes = [];
    const stmts = [];
    for (const k of Object.keys(ACC_DEFAULTS)) {
      if (body[k] === undefined) continue;
      let v = String(body[k]).trim().slice(0, 40);
      if (k === "start_period" && !isPeriod(v)) return json({ ok: false, error: "Mes de inicio inválido." }, 400, cors);
      if (k === "regime" && !["ordinario", "simple"].includes(v)) return json({ ok: false, error: "Régimen inválido." }, 400, cors);
      if (k === "iva_period" && !["bimestral", "cuatrimestral"].includes(v)) return json({ ok: false, error: "Periodo de IVA inválido." }, 400, cors);
      if (k === "taxpayer" && !["juridica", "natural"].includes(v)) return json({ ok: false, error: "Tipo de contribuyente inválido." }, 400, cors);
      if (k.startsWith("acct_") && v !== cur[k]) {
        const acc = (await accountMap(env))[v];
        if (!acc || !acc.active || v.length < 6) return json({ ok: false, error: "La cuenta " + (v || "vacía") + " no existe o está inactiva. Créala primero en el plan de cuentas." }, 400, cors);
      }
      if (/rate|^ica_/.test(k) && !(Number(v) >= 0 && Number(v) < 100)) return json({ ok: false, error: "Tarifa inválida: " + k }, 400, cors);
      if (v !== cur[k]) { changes.push(k + ": " + cur[k] + " → " + v); stmts.push(env.DB.prepare("INSERT INTO acc_settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at").bind(k, v, authUser.name, nowIso)); }
    }
    if (stmts.length) await env.DB.batch(stmts);
    if (changes.length) await D.logAudit(env, authUser, { action: "accounting_settings_updated", category: "accounting", targetLabel: "Parámetros contables", details: changes.join(", ") }).catch(() => {});
    return json({ ok: true, settings: await getAccSettings(env) }, 200, cors);
  }
  if (p === "/api/accounting/export" && request.method === "GET") {
    const from = isPeriod(url.searchParams.get("from")) ? url.searchParams.get("from") : today.slice(0, 7);
    const to = isPeriod(url.searchParams.get("to")) ? url.searchParams.get("to") : from;
    const names = await accountMap(env);
    const diary = (await env.DB.prepare("SELECT v.date, v.number, v.description AS vdesc, v.status, e.account_code, e.third_id, e.third_name, e.cost_center, e.description, e.debit, e.credit FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE v.date BETWEEN ? AND ? ORDER BY v.date, v.type, v.consecutive, e.line").bind(from + "-01", periodEnd(to)).all()).results || [];
    const tb = rollUp(await balances(env, { from: from + "-01", to: periodEnd(to) }), names);
    const thirds = (await env.DB.prepare("SELECT e.third_id, e.third_name, e.account_code, SUM(e.debit) AS d, SUM(e.credit) AS c FROM acc_entries e JOIN acc_vouchers v ON v.id = e.voucher_id WHERE v.date BETWEEN ? AND ? AND (e.third_id != '' OR e.third_name != '') GROUP BY e.third_id, e.third_name, e.account_code ORDER BY e.third_name, e.account_code").bind(from + "-01", periodEnd(to)).all()).results || [];
    const stm = await statements(env, to);
    const plRows = [];
    const sec = (label, rows, total) => { plRows.push([label, "", null]); for (const r of rows) plRows.push(["   " + r.code, r.name, r.value]); plRows.push(["Total " + label.toLowerCase(), "", total]); };
    const I = stm.income;
    sec("Ingresos operacionales", I.income, I.income.reduce((a, r) => a + r.value, 0));
    sec("Costo de ventas", I.costs, I.costs.reduce((a, r) => a + r.value, 0));
    plRows.push(["Utilidad bruta", "", I.gross]);
    sec("Gastos de administración", I.admin, I.admin.reduce((a, r) => a + r.value, 0));
    plRows.push(["Utilidad operacional", "", I.operating]);
    sec("Ingresos no operacionales", I.otherIncome, I.otherIncome.reduce((a, r) => a + r.value, 0));
    sec("Gastos no operacionales", I.nonOp, I.nonOp.reduce((a, r) => a + r.value, 0));
    plRows.push(["Resultado del ejercicio", "", I.net]);
    const B = stm.balance;
    const bsRows = [["Activo", "", null], ...B.assets.map((r) => ["   " + r.code, r.name, r.value]), ["Total activo", "", B.totalAssets], ["Pasivo", "", null], ...B.liabilities.map((r) => ["   " + r.code, r.name, r.value]), ["Total pasivo", "", B.totalLiabilities], ["Patrimonio", "", null], ...B.equity.map((r) => ["   " + r.code, r.name, r.value]), ["   ", "Resultado del ejercicio", B.result], ["Total patrimonio", "", B.totalEquity], ["Total pasivo y patrimonio", "", B.totalLiabilities + B.totalEquity]];
    const sheets = [
      { name: "Libro diario", heading: "Libro diario · " + from + " a " + to, tab: "A45D41", total: true, columns: [{ h: "Fecha", w: 11 }, { h: "Comprobante", w: 16 }, { h: "Cuenta", w: 10 }, { h: "Nombre de la cuenta", w: 30 }, { h: "NIT / doc.", w: 14 }, { h: "Tercero", w: 24 }, { h: "Centro de costo", w: 13 }, { h: "Detalle", w: 40 }, { h: "Débito", w: 14, money: true }, { h: "Crédito", w: 14, money: true }],
        rows: diary.map((r) => [r.date, r.number + (r.status === "anulado" ? " (anulado)" : ""), r.account_code, names[r.account_code]?.name || "", r.third_id, r.third_name, COST_CENTERS[r.cost_center] || r.cost_center, r.description || r.vdesc, r.debit, r.credit]) },
      { name: "Mayor y balances", heading: "Libro mayor y balance de prueba · " + from + " a " + to, tab: "5B6D49", columns: [{ h: "Cuenta", w: 10 }, { h: "Nombre", w: 34 }, { h: "Saldo inicial", w: 15, money: true }, { h: "Débitos", w: 15, money: true }, { h: "Créditos", w: 15, money: true }, { h: "Saldo final", w: 15, money: true }],
        rows: tb.map((a) => [a.code, (a.level <= 2 ? "" : a.level === 4 ? "  " : "    ") + a.name, a.initial, a.debit, a.credit, a.final]) },
      { name: "Auxiliar por tercero", heading: "Movimiento por tercero y cuenta · " + from + " a " + to, tab: "8D996E", columns: [{ h: "NIT / doc.", w: 14 }, { h: "Tercero", w: 28 }, { h: "Cuenta", w: 10 }, { h: "Nombre de la cuenta", w: 30 }, { h: "Débitos", w: 15, money: true }, { h: "Créditos", w: 15, money: true }, { h: "Neto", w: 15, money: true }],
        rows: thirds.map((r) => [r.third_id, r.third_name, r.account_code, names[r.account_code]?.name || "", n(r.d), n(r.c), n(r.d) - n(r.c)]) },
      { name: "Estado de resultados", heading: "Estado de resultados · " + stm.yearStart + " a " + stm.end, tab: "A45D41", columns: [{ h: "Concepto", w: 32 }, { h: "Cuenta", w: 34 }, { h: "Valor", w: 16, money: true }], rows: plRows },
      { name: "Situación financiera", heading: "Estado de situación financiera al " + stm.end, tab: "5B6D49", columns: [{ h: "Concepto", w: 32 }, { h: "Cuenta", w: 34 }, { h: "Valor", w: 16, money: true }], rows: bsRows }
    ];
    const bytes = D.buildXlsx(sheets, { title: "Pazionart · Libros contables " + from + (to !== from ? " a " + to : ""), subtitle: "Libros contables · " + from + " a " + to + " · generado el " + today + " · Los estados financieros los certifican el representante legal y el contador" });
    await D.logAudit(env, authUser, { action: "accounting_export", category: "accounting", targetLabel: "Libros " + from + " a " + to, details: diary.length + " asientos" }).catch(() => {});
    return new Response(bytes, { status: 200, headers: { ...cors, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="libros-' + from + (to !== from ? "-a-" + to : "") + '.xlsx"', "Cache-Control": "no-store" } });
  }
  const taxM = p.match(/^\/api\/accounting\/taxes\/(iva|inc|ret|ica|fontur|renta)$/);
  if (taxM && request.method === "GET") {
    const from = isPeriod(url.searchParams.get("from")) ? url.searchParams.get("from") : today.slice(0, 7);
    const to = isPeriod(url.searchParams.get("to")) ? url.searchParams.get("to") : from;
    if (to < from) return json({ ok: false, error: "El periodo termina antes de empezar." }, 400, cors);
    const draft = await taxDraft(env, taxM[1], from, to);
    const open = (await env.DB.prepare("SELECT COUNT(*) AS c FROM acc_periods WHERE status = 'cerrado' AND period BETWEEN ? AND ?").bind(from, to).first())?.c || 0;
    const months = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5)) - Number(from.slice(5)) + 1;
    if (open < months) draft.notes.unshift("Hay meses sin cerrar en este periodo: las cifras pueden cambiar.");
    return json({ ok: true, draft }, 200, cors);
  }
  if (p === "/api/accounting/exogena" && request.method === "GET") {
    const year = String(url.searchParams.get("year") || "");
    if (!/^\d{4}$/.test(year)) return json({ ok: false, error: "Año inválido." }, 400, cors);
    const sheets = await buildExogena(D, env, year);
    const bytes = D.buildXlsx(sheets, { title: "Pazionart · Información exógena " + year, subtitle: "Borrador de medios magnéticos " + year + " · validar conceptos, cuantías mínimas y formatos con la resolución anual de la DIAN" });
    await D.logAudit(env, authUser, { action: "accounting_exogena_export", category: "accounting", targetLabel: "Exógena " + year, details: sheets.map((x) => x.name + ": " + x.rows.length).join(", ") }).catch(() => {});
    return new Response(bytes, { status: 200, headers: { ...cors, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="exogena-' + year + '.xlsx"', "Cache-Control": "no-store" } });
  }
  return json({ ok: false, error: "Ruta no encontrada." }, 404, cors);
}
export { nextPeriod, periodEnd, isPeriod };
