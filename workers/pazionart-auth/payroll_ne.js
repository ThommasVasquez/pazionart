// Nómina electrónica (Resolución DIAN 000013 de 2021): documento soporte de pago de nómina, uno por empleado y mes.
// La intranet arma los datos con la estructura de la DIAN, los numera y guarda el CUNE y las notas de ajuste.
// La firma digital y la transmisión las hace el proveedor tecnológico o la solución gratuita de la DIAN.

const R = Math.round;
const n = (v) => R(Number(v) || 0);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
const isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m || ""));

// Devengados por renglón del desprendible → elemento del anexo técnico.
const HOURS = {
  "Hora extra diurna": "HED", "Hora extra nocturna": "HEN", "Recargo nocturno": "HRN", "Dominical o festivo diurno": "HRDDF",
  "Dominical o festivo nocturno": "HRNDF", "Extra dominical o festiva diurna": "HEDDF", "Extra dominical o festiva nocturna": "HENDF"
};
const CONTRACT = { fijo: "1", indefinido: "2", obra: "3", aprendizaje: "4", practicas: "5" };
const DOC_TYPE = { CC: "13", CE: "22", TI: "12", PA: "41", PEP: "47", PPT: "48", NIT: "31" };
const days = (detail) => Number((String(detail || "").match(/(\d+(?:[.,]\d+)?)\s*d[ií]a/) || [])[1]?.replace(",", ".") || 0);
const hours = (detail) => Number((String(detail || "").match(/(\d+(?:[.,]\d+)?)\s*h\b/) || [])[1]?.replace(",", ".") || 0);
const factor = (detail) => Number((String(detail || "").match(/×\s*([\d.]+)\s*$/) || [])[1] || 0);

export function buildEmployeeMonth(month, emp, slips, employer, cfg) {
  const dev = { basico: { dias: 0, sueldo: 0 }, transporte: 0, horas: [], vacaciones: [], incapacidades: [], licencias: [], bonificaciones: { s: 0, ns: 0 }, comisiones: 0, otros: [] };
  const ded = { salud: 0, pension: 0, fsp: 0, retencion: 0, anticipos: 0, deudas: 0, otras: [] };
  const pagos = [];
  for (const s of slips) {
    pagos.push(s.payDate);
    for (const e of s.earnings || []) {
      const l = String(e.label || "");
      const a = n(e.amount);
      if (l === "Salario básico") { dev.basico.dias += days(e.detail); dev.basico.sueldo += a; }
      else if (l === "Auxilio de transporte") dev.transporte += a;
      else if (HOURS[l]) dev.horas.push({ tipo: HOURS[l], cantidad: hours(e.detail), porcentaje: R((factor(e.detail) - (/^Hora extra|^Extra/.test(l) ? 1 : 0)) * 100 * 100) / 100, pago: a });
      else if (l === "Vacaciones") dev.vacaciones.push({ cantidad: days(e.detail), pago: a });
      else if (/^Incapacidad/.test(l)) dev.incapacidades.push({ tipo: /laboral/.test(l) ? "3" : "1", cantidad: days(e.detail), pago: a });
      else if (/^Licencia de (maternidad|paternidad)/.test(l)) dev.licencias.push({ tipo: "MP", cantidad: days(e.detail), pago: a });
      else if (/^Licencia remunerada/.test(l)) dev.licencias.push({ tipo: "R", cantidad: days(e.detail), pago: a });
      else if (/^Licencia no remunerada/.test(l)) dev.licencias.push({ tipo: "NR", cantidad: days(e.detail), pago: 0 });
      else if (/^Bonificaci[oó]n salarial/.test(l)) dev.bonificaciones.s += a;
      else if (/^Bonificaci[oó]n no salarial/.test(l)) dev.bonificaciones.ns += a;
      else if (/^Comisi/.test(l)) dev.comisiones += a;
      else if (/^Ausencia/.test(l)) continue;
      else if (a) dev.otros.push({ descripcion: l, salarial: Boolean(e.salarial), pago: a });
    }
    for (const d of s.deductions || []) {
      const l = String(d.label || "");
      const a = n(d.amount);
      if (/^Salud/.test(l)) ded.salud += a;
      else if (/^Pensi/.test(l)) ded.pension += a;
      else if (/solidaridad/i.test(l)) ded.fsp += a;
      else if (/^Retenci/.test(l)) ded.retencion += a;
      else if (/^Anticipo/.test(l)) ded.anticipos += a;
      else if (/pr[eé]stamo/i.test(l)) ded.deudas += a;
      else if (a) ded.otras.push({ descripcion: l, pago: a });
    }
  }
  const earned = slips.reduce((a, s) => a + n(s.totalEarnings), 0);
  const deducted = slips.reduce((a, s) => a + n(s.totalDeductions), 0);
  const last = String(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate()).padStart(2, "0");
  const names = String(emp.full_name || "").trim().split(/\s+/);
  const [n1, n2, a1, a2] = names.length >= 4 ? [names[0], names.slice(1, -2).join(" "), names[names.length - 2], names[names.length - 1]] : names.length === 3 ? [names[0], "", names[1], names[2]] : [names[0] || "", "", names[1] || "", ""];
  return {
    periodo: { fechaIngreso: emp.start_date, fechaRetiro: emp.status === "retirado" ? emp.exit_date || "" : "", inicio: month + "-01", fin: month + "-" + last },
    periodoNomina: "4", // quincenal
    empleador: employer,
    trabajador: {
      tipoTrabajador: "01", subTipo: "00", altoRiesgo: "false", tipoDocumento: DOC_TYPE[emp.document_type] || "13", numeroDocumento: emp.document_number || "",
      primerApellido: a1, segundoApellido: a2, primerNombre: n1, otrosNombres: n2, salarioIntegral: "false", tipoContrato: CONTRACT[emp.contract_type] || "2",
      sueldo: n(emp.monthly_pay_cop), codigo: emp.id
    },
    pago: { forma: "1", metodo: emp.bank_account_number ? "42" : "10", banco: emp.bank_name || "", tipoCuenta: emp.bank_account_type || "", numeroCuenta: emp.bank_account_number || "" },
    fechasPagos: pagos,
    devengados: dev,
    deducciones: { ...ded, porcentajeSalud: Number(cfg.pct_salud) || 4, porcentajePension: Number(cfg.pct_pension) || 4 },
    totales: { devengados: earned, deducciones: deducted, comprobante: earned - deducted }
  };
}

export function neXml(doc, data, settings) {
  const d = data.devengados, x = data.deducciones, t = data.trabajador, p = data.periodo, e = data.empleador;
  const money = (v) => (Number(v) || 0).toFixed(2);
  const horas = d.horas.map((h) => `<${h.tipo}s><${h.tipo} Cantidad="${h.cantidad}" Porcentaje="${h.porcentaje.toFixed(2)}" Pago="${money(h.pago)}"/></${h.tipo}s>`).join("");
  const root = doc.kind === "103" ? "NominaIndividualDeAjuste" : "NominaIndividual";
  const body = `<Periodo FechaIngreso="${esc(p.fechaIngreso)}"${p.fechaRetiro ? ` FechaRetiro="${esc(p.fechaRetiro)}"` : ""} FechaLiquidacionInicio="${p.inicio}" FechaLiquidacionFin="${p.fin}" TiempoLaborado="${d.basico.dias}" FechaGen="${doc.created_at.slice(0, 10)}"/>
<NumeroSecuenciaXML Prefijo="${esc(doc.prefix)}" Consecutivo="${doc.consecutive}" Numero="${esc(doc.number)}"/>
<LugarGeneracionXML Pais="CO" DepartamentoEstado="05" MunicipioCiudad="05001" Idioma="es"/>
<ProveedorXML RazonSocial="${esc(settings.provider_name || "")}" NIT="${esc(settings.provider_nit || "")}" SoftwareID="" SoftwareSC=""/>
<InformacionGeneral Version="V1.0: Documento Soporte de Pago de Nómina Electrónica" Ambiente="2" TipoXML="${doc.kind}" CUNE="${esc(doc.cune)}" EncripCUNE="CUNE-SHA384" FechaGen="${doc.created_at.slice(0, 10)}" HoraGen="${doc.created_at.slice(11, 19)}-05:00" PeriodoNomina="${data.periodoNomina}" TipoMoneda="COP"/>
<Empleador RazonSocial="${esc(e.name)}" NIT="${esc(e.nit)}" DV="${esc(e.dv)}" Pais="CO" DepartamentoEstado="05" MunicipioCiudad="05001" Direccion="${esc(e.address)}"/>
<Trabajador TipoTrabajador="${t.tipoTrabajador}" SubTipoTrabajador="${t.subTipo}" AltoRiesgoPension="${t.altoRiesgo}" TipoDocumento="${t.tipoDocumento}" NumeroDocumento="${esc(t.numeroDocumento)}" PrimerApellido="${esc(t.primerApellido)}" SegundoApellido="${esc(t.segundoApellido)}" PrimerNombre="${esc(t.primerNombre)}" OtrosNombres="${esc(t.otrosNombres)}" LugarTrabajoPais="CO" LugarTrabajoDepartamentoEstado="05" LugarTrabajoMunicipioCiudad="05001" LugarTrabajoDireccion="${esc(e.address)}" SalarioIntegral="${t.salarioIntegral}" TipoContrato="${t.tipoContrato}" Sueldo="${money(t.sueldo)}" CodigoTrabajador="${esc(t.codigo)}"/>
<Pago Forma="${data.pago.forma}" Metodo="${data.pago.metodo}"${data.pago.banco ? ` Banco="${esc(data.pago.banco)}" TipoCuenta="${esc(data.pago.tipoCuenta)}" NumeroCuenta="${esc(data.pago.numeroCuenta)}"` : ""}/>
<FechasPagos>${data.fechasPagos.map((f) => `<FechaPago>${esc(f)}</FechaPago>`).join("")}</FechasPagos>
<Devengados><Basico DiasTrabajados="${d.basico.dias}" SueldoTrabajado="${money(d.basico.sueldo)}"/>${d.transporte ? `<Transporte AuxilioTransporte="${money(d.transporte)}"/>` : ""}${horas}${d.vacaciones.length ? `<Vacaciones>${d.vacaciones.map((v) => `<VacacionesComunes Cantidad="${v.cantidad}" Pago="${money(v.pago)}"/>`).join("")}</Vacaciones>` : ""}${d.incapacidades.length ? `<Incapacidades>${d.incapacidades.map((i) => `<Incapacidad Cantidad="${i.cantidad}" Tipo="${i.tipo}" Pago="${money(i.pago)}"/>`).join("")}</Incapacidades>` : ""}${d.licencias.length ? `<Licencias>${d.licencias.map((l) => (l.tipo === "NR" ? `<LicenciaNR Cantidad="${l.cantidad}"/>` : `<Licencia${l.tipo} Cantidad="${l.cantidad}" Pago="${money(l.pago)}"/>`)).join("")}</Licencias>` : ""}${d.bonificaciones.s || d.bonificaciones.ns ? `<Bonificaciones><Bonificacion${d.bonificaciones.s ? ` BonificacionS="${money(d.bonificaciones.s)}"` : ""}${d.bonificaciones.ns ? ` BonificacionNS="${money(d.bonificaciones.ns)}"` : ""}/></Bonificaciones>` : ""}${d.comisiones ? `<Comisiones><Comision>${money(d.comisiones)}</Comision></Comisiones>` : ""}${d.otros.length ? `<OtrosConceptos>${d.otros.map((o) => `<OtroConcepto DescripcionConcepto="${esc(o.descripcion)}" ${o.salarial ? "ConceptoS" : "ConceptoNS"}="${money(o.pago)}"/>`).join("")}</OtrosConceptos>` : ""}</Devengados>
<Deducciones><Salud Porcentaje="${x.porcentajeSalud.toFixed(2)}" Deduccion="${money(x.salud)}"/><FondoPension Porcentaje="${x.porcentajePension.toFixed(2)}" Deduccion="${money(x.pension)}"/>${x.fsp ? `<FondoSP Porcentaje="1.00" DeduccionSP="${money(x.fsp)}"/>` : ""}${x.retencion ? `<RetencionFuente>${money(x.retencion)}</RetencionFuente>` : ""}${x.anticipos ? `<Anticipos><Anticipo>${money(x.anticipos)}</Anticipo></Anticipos>` : ""}${x.deudas ? `<Deuda>${money(x.deudas)}</Deuda>` : ""}${x.otras.length ? `<OtrasDeducciones>${x.otras.map((o) => `<OtraDeduccion>${money(o.pago)}</OtraDeduccion>`).join("")}</OtrasDeducciones>` : ""}</Deducciones>
<DevengadosTotal>${money(data.totales.devengados)}</DevengadosTotal><DeduccionesTotal>${money(data.totales.deducciones)}</DeduccionesTotal><ComprobanteTotal>${money(data.totales.comprobante)}</ComprobanteTotal>`;
  const adjust = doc.kind === "103" ? `<TipoNota>${doc.adjust_type === "eliminar" ? "2" : "1"}</TipoNota>` : "";
  const ref = doc.kind === "103" && doc.ref_number ? `<${doc.adjust_type === "eliminar" ? "EliminandoPredecesor" : "ReemplazandoPredecesor"} NumeroPred="${esc(doc.ref_number)}" CUNEPred="${esc(doc.ref_cune || "")}" FechaGenPred="${esc(doc.ref_date || "")}"/>` : "";
  const inner = doc.kind === "103" && doc.adjust_type === "eliminar" ? `${ref}<NumeroSecuenciaXML Prefijo="${esc(doc.prefix)}" Consecutivo="${doc.consecutive}" Numero="${esc(doc.number)}"/><Empleador RazonSocial="${esc(e.name)}" NIT="${esc(e.nit)}" DV="${esc(e.dv)}" Pais="CO" DepartamentoEstado="05" MunicipioCiudad="05001" Direccion="${esc(e.address)}"/>` : ref + body;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Borrador sin firma digital generado por la intranet de Pazionart: el proveedor tecnológico lo firma, calcula el CUNE y lo transmite a la DIAN. -->
<${root} xmlns="dian:gov:co:facturaelectronica:${root}" xsi:schemaLocation="dian:gov:co:facturaelectronica:${root} ${root}Elec.xsd" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
${adjust}${inner}
</${root}>`;
}

export async function handlePayrollNe(request, env, url, cors, authUser, D) {
  const json = D.json;
  if (!authUser.canManagePayroll) return json({ ok: false, error: "No autorizado." }, 403, cors);
  const nowIso = new Date().toISOString();
  const p = url.pathname;
  const st = Object.fromEntries((((await env.DB.prepare("SELECT key, value FROM payables_settings").all().catch(() => ({ results: [] }))).results) || []).map((r) => [r.key, r.value]));
  const accRows = Object.fromEntries((((await env.DB.prepare("SELECT key, value FROM acc_settings WHERE key LIKE 'ne_%'").all().catch(() => ({ results: [] }))).results) || []).map((r) => [r.key, r.value]));
  const neSettings = { ne_prefix: accRows.ne_prefix || "NE", ne_start: accRows.ne_start || "1", provider_name: accRows.ne_provider_name || "", provider_nit: accRows.ne_provider_nit || "" };
  const nitRaw = String(st.buyer_nit || "");
  const [nitNum, nitDv] = nitRaw.includes("-") ? nitRaw.split("-") : [nitRaw, ""];
  const employer = { name: st.buyer_name || "", nit: nitNum.replace(/\D/g, ""), dv: nitDv.replace(/\D/g, ""), address: st.buyer_address || "" };

  // Lo que la nómina dice hoy para un mes: una entrada por empleado con contrato laboral.
  const monthData = async (month) => {
    const cfg = await D.getPayrollSettings(env);
    const periods = (await env.DB.prepare("SELECT id, results_json, closed_at FROM payroll_periods WHERE id IN (?, ?)").bind(month + "-Q1", month + "-Q2").all()).results || [];
    const closed = periods.map((x) => x.id);
    const byEmp = {};
    for (const pr of periods) {
      const range = D.payrollPeriodRange(pr.id);
      for (const r of D.safeJsonParse(pr.results_json, []) || []) {
        if (r.contractType === "prestacion") continue;
        (byEmp[r.employeeId] ||= []).push({ ...r, payDate: pr.closed_at.slice(0, 10) < range.end ? range.end : pr.closed_at.slice(0, 10) });
      }
    }
    const ids = Object.keys(byEmp);
    const emps = {};
    for (let i = 0; i < ids.length; i += 90) {
      const chunk = ids.slice(i, i + 90);
      for (const e of (await env.DB.prepare("SELECT * FROM employee_records WHERE id IN (" + chunk.map(() => "?").join(",") + ")").bind(...chunk).all()).results || []) emps[e.id] = e;
    }
    const items = ids.filter((id) => emps[id]).map((id) => ({ emp: emps[id], data: buildEmployeeMonth(month, emps[id], byEmp[id], employer, cfg) }));
    return { closed, items };
  };
  const docsOf = async (month) => (await env.DB.prepare("SELECT * FROM payroll_e_docs WHERE month = ? ORDER BY employee_name, created_at").bind(month).all()).results || [];
  const nextNumber = async () => {
    const max = await env.DB.prepare("SELECT MAX(consecutive) AS m FROM payroll_e_docs WHERE prefix = ?").bind(neSettings.ne_prefix).first();
    return Math.max(Number(max?.m) || 0, (Number(neSettings.ne_start) || 1) - 1) + 1;
  };
  const insertDoc = async ({ month, emp, data, kind = "102", adjustType = "", refId = null, reason = "" }) => {
    const hash = await D.sha256Hex(JSON.stringify(data));
    for (let attempt = 0; attempt < 5; attempt++) {
      const cons = await nextNumber();
      const id = D.makeId("ne");
      try {
        await env.DB.prepare("INSERT INTO payroll_e_docs (id, month, employee_id, employee_name, document_number, kind, adjust_type, ref_id, prefix, consecutive, number, earned_cop, deducted_cop, net_cop, data_json, data_hash, status, reason, created_by_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'preparado', ?, ?, ?, ?)")
          .bind(id, month, emp.id, emp.full_name, emp.document_number || "", kind, adjustType, refId, neSettings.ne_prefix, cons, neSettings.ne_prefix + cons, data.totales.devengados, data.totales.deducciones, data.totales.comprobante, JSON.stringify(data), hash, reason, authUser.name, nowIso, nowIso).run();
        return id;
      } catch (err) {
        if (/UNIQUE/i.test(String(err)) && attempt < 4) continue;
        throw err;
      }
    }
  };
  const fmt = (r, current) => ({
    id: r.id, month: r.month, employeeId: r.employee_id, employeeName: r.employee_name, documentNumber: r.document_number, kind: r.kind, adjustType: r.adjust_type,
    refId: r.ref_id, number: r.number, earned: r.earned_cop, deducted: r.deducted_cop, net: r.net_cop, status: r.status, cune: r.cune, dianMessage: r.dian_message,
    reason: r.reason, createdByName: r.created_by_name, createdAt: r.created_at, updatedAt: r.updated_at, changed: current ? current !== r.data_hash : false
  });

  if (p === "/api/payroll-ne/month" && request.method === "GET") {
    const month = url.searchParams.get("month");
    if (!isMonth(month)) return json({ ok: false, error: "Mes inválido." }, 400, cors);
    const { closed, items } = await monthData(month);
    const docs = await docsOf(month);
    const hashes = {};
    for (const it of items) hashes[it.emp.id] = await D.sha256Hex(JSON.stringify(it.data));
    const rows = items.map((it) => {
      const mine = docs.filter((d) => d.employee_id === it.emp.id);
      const live = [...mine].reverse().find((d) => d.status !== "ajustado" && !(d.kind === "103" && d.adjust_type === "eliminar"));
      return { employeeId: it.emp.id, name: it.emp.full_name, document: it.emp.document_number, earned: it.data.totales.devengados, deducted: it.data.totales.deducciones, net: it.data.totales.comprobante, docs: mine.map((d) => fmt(d, hashes[it.emp.id])), current: live ? fmt(live, hashes[it.emp.id]) : null };
    });
    const missing = [];
    if (!employer.nit || !employer.name) missing.push("razón social y NIT del empleador (Cuentas por pagar › Doc. soporte › Configuración)");
    return json({ ok: true, month, closed, rows, settings: neSettings, missing, due: (() => { const [y, m] = month.split("-").map(Number); const nm = m === 12 ? (y + 1) + "-01" : y + "-" + String(m + 1).padStart(2, "0"); return nm + "-10"; })() }, 200, cors);
  }
  if (p === "/api/payroll-ne/prepare" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const month = String(body.month || "");
    if (!isMonth(month)) return json({ ok: false, error: "Mes inválido." }, 400, cors);
    const { closed, items } = await monthData(month);
    if (closed.length < 2) return json({ ok: false, error: "Cierra las dos quincenas de " + month + " antes de preparar la nómina electrónica." }, 409, cors);
    const docs = await docsOf(month);
    let created = 0, replaced = 0, same = 0;
    for (const it of items) {
      const hash = await D.sha256Hex(JSON.stringify(it.data));
      const mine = docs.filter((d) => d.employee_id === it.emp.id && d.status !== "ajustado");
      const live = mine[mine.length - 1];
      if (live && live.data_hash === hash) { same++; continue; }
      if (!live) { await insertDoc({ month, emp: it.emp, data: it.data }); created++; continue; }
      if (live.status === "preparado" && live.kind === "102") {
        // Aún no se transmitió: se reemplaza el borrador conservando el registro (queda «ajustado»).
        await env.DB.prepare("UPDATE payroll_e_docs SET status = 'ajustado', reason = 'Cambió la nómina antes de transmitir', updated_at = ? WHERE id = ?").bind(nowIso, live.id).run();
        await insertDoc({ month, emp: it.emp, data: it.data });
      } else {
        await insertDoc({ month, emp: it.emp, data: it.data, kind: "103", adjustType: "reemplazar", refId: live.id, reason: "La nómina cambió después de transmitir " + live.number });
        await env.DB.prepare("UPDATE payroll_e_docs SET status = 'ajustado', updated_at = ? WHERE id = ?").bind(nowIso, live.id).run();
      }
      replaced++;
    }
    await D.logAudit(env, authUser, { action: "payroll_ne_prepared", category: "payroll", targetLabel: "Nómina electrónica " + month, details: created + " nuevos, " + replaced + " reemplazados, " + same + " sin cambios" }).catch(() => {});
    return json({ ok: true, created, replaced, same }, 200, cors);
  }
  const docM = p.match(/^\/api\/payroll-ne\/docs\/([a-z0-9_]+)\/(status|delete-note)$/);
  if (docM && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const doc = await env.DB.prepare("SELECT * FROM payroll_e_docs WHERE id = ?").bind(docM[1]).first();
    if (!doc) return json({ ok: false, error: "No existe ese documento." }, 404, cors);
    if (docM[2] === "status") {
      const status = String(body.status || "");
      if (!["transmitido", "aceptado", "rechazado"].includes(status)) return json({ ok: false, error: "Estado inválido." }, 400, cors);
      if (doc.status === "ajustado") return json({ ok: false, error: "Ese documento ya fue reemplazado." }, 409, cors);
      const cune = String(body.cune || doc.cune || "").trim();
      if (status === "aceptado" && !/^[0-9a-f]{96}$/i.test(cune)) return json({ ok: false, error: "El CUNE es un código de 96 caracteres (SHA-384) que devuelve la DIAN." }, 400, cors);
      const message = String(body.message || "").trim().slice(0, 300);
      await env.DB.prepare("UPDATE payroll_e_docs SET status = ?, cune = ?, dian_message = ?, updated_at = ? WHERE id = ?").bind(status, cune, message, nowIso, doc.id).run();
      await D.logAudit(env, authUser, { action: "payroll_ne_status", category: "payroll", targetLabel: doc.number + " · " + doc.employee_name, details: status + (cune ? " · CUNE " + cune.slice(0, 12) + "…" : "") + (message ? " · " + message : "") }).catch(() => {});
      return json({ ok: true }, 200, cors);
    }
    // Nota de ajuste para eliminar un documento transmitido por error.
    const reason = String(body.reason || "").trim();
    if (reason.length < 5) return json({ ok: false, error: "Escribe el motivo." }, 400, cors);
    if (!["aceptado", "transmitido"].includes(doc.status)) return json({ ok: false, error: "Solo se elimina con nota de ajuste un documento ya transmitido." }, 409, cors);
    const emp = await env.DB.prepare("SELECT * FROM employee_records WHERE id = ?").bind(doc.employee_id).first() || { id: doc.employee_id, full_name: doc.employee_name, document_number: doc.document_number };
    const data = D.safeJsonParse(doc.data_json, {});
    await insertDoc({ month: doc.month, emp, data, kind: "103", adjustType: "eliminar", refId: doc.id, reason });
    await env.DB.prepare("UPDATE payroll_e_docs SET status = 'ajustado', updated_at = ? WHERE id = ?").bind(nowIso, doc.id).run();
    await D.logAudit(env, authUser, { action: "payroll_ne_deleted", category: "payroll", targetLabel: doc.number + " · " + doc.employee_name, details: "Nota de ajuste para eliminar · " + reason }).catch(() => {});
    return json({ ok: true }, 200, cors);
  }
  if (p === "/api/payroll-ne/export" && request.method === "GET") {
    const month = url.searchParams.get("month");
    const format = url.searchParams.get("format") === "xml" ? "xml" : "xlsx";
    if (!isMonth(month)) return json({ ok: false, error: "Mes inválido." }, 400, cors);
    const docs = (await docsOf(month)).filter((d) => d.status !== "ajustado");
    if (!docs.length) return json({ ok: false, error: "Primero prepara la nómina electrónica del mes." }, 409, cors);
    const byId = Object.fromEntries((await docsOf(month)).map((d) => [d.id, d]));
    if (format === "xml") {
      const files = docs.map((d) => {
        const ref = d.ref_id ? byId[d.ref_id] : null;
        return { name: d.number + "-" + String(d.document_number || d.employee_id) + ".xml", data: new TextEncoder().encode(neXml({ ...d, ref_number: ref?.number, ref_cune: ref?.cune, ref_date: ref?.created_at?.slice(0, 10) }, D.safeJsonParse(d.data_json, {}), neSettings)) };
      });
      await D.logAudit(env, authUser, { action: "payroll_ne_export", category: "payroll", targetLabel: "Nómina electrónica " + month, details: files.length + " XML" }).catch(() => {});
      return new Response(D.zipStore(files), { status: 200, headers: { ...cors, "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="nomina-electronica-' + month + '.zip"', "Cache-Control": "no-store" } });
    }
    const rows = docs.map((d) => {
      const x = D.safeJsonParse(d.data_json, {});
      const dv = x.devengados || {}, de = x.deducciones || {}, t = x.trabajador || {};
      const hrs = (dv.horas || []).reduce((a, h) => a + h.pago, 0);
      const inc = (dv.incapacidades || []).reduce((a, h) => a + h.pago, 0);
      const lic = (dv.licencias || []).reduce((a, h) => a + h.pago, 0);
      const vac = (dv.vacaciones || []).reduce((a, h) => a + h.pago, 0);
      const otros = (dv.otros || []).reduce((a, h) => a + h.pago, 0);
      const otrasD = (de.otras || []).reduce((a, h) => a + h.pago, 0) + (de.anticipos || 0) + (de.deudas || 0);
      return [d.number, d.kind === "103" ? "Ajuste · " + d.adjust_type : "Individual", t.tipoDocumento, t.numeroDocumento, [t.primerNombre, t.otrosNombres, t.primerApellido, t.segundoApellido].filter(Boolean).join(" "), t.tipoContrato, t.sueldo, x.periodo?.fechaIngreso || "", dv.basico?.dias || 0, dv.basico?.sueldo || 0, dv.transporte || 0, hrs, vac, inc, lic, (dv.bonificaciones?.s || 0) + (dv.bonificaciones?.ns || 0), dv.comisiones || 0, otros, d.earned_cop, de.salud || 0, (de.pension || 0) + (de.fsp || 0), de.retencion || 0, otrasD, d.deducted_cop, d.net_cop, (x.fechasPagos || []).join(", "), d.status, d.cune];
    });
    const m = (h, w = 13) => ({ h, w, money: true });
    const sheets = [{
      name: "Nómina electrónica", heading: "Documento soporte de pago de nómina electrónica · " + month + " · empleador " + employer.name + " NIT " + employer.nit, tab: "A45D41", total: true,
      columns: [{ h: "Número", w: 10 }, { h: "Tipo", w: 14 }, { h: "Tipo doc.", w: 7 }, { h: "Documento", w: 13 }, { h: "Nombre", w: 26 }, { h: "Contrato", w: 7 }, m("Sueldo"), { h: "Ingreso", w: 11 }, { h: "Días", w: 6 }, m("Básico"), m("Aux. transporte"), m("Extras y recargos"), m("Vacaciones"), m("Incapacidades"), m("Licencias"), m("Bonificaciones"), m("Comisiones"), m("Otros devengados"), m("Total devengado", 15), m("Salud"), m("Pensión y FSP"), m("Retención"), m("Otras deducciones"), m("Total deducido", 15), m("Neto", 15), { h: "Fechas de pago", w: 22 }, { h: "Estado", w: 11 }, { h: "CUNE", w: 30 }],
      rows
    }];
    const bytes = D.buildXlsx(sheets, { title: "Pazionart · Nómina electrónica " + month, subtitle: "Datos para el proveedor tecnológico o la solución gratuita de la DIAN · transmitir a más tardar el día 10 del mes siguiente" });
    await D.logAudit(env, authUser, { action: "payroll_ne_export", category: "payroll", targetLabel: "Nómina electrónica " + month, details: rows.length + " empleados en Excel" }).catch(() => {});
    return new Response(bytes, { status: 200, headers: { ...cors, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="nomina-electronica-' + month + '.xlsx"', "Cache-Control": "no-store" } });
  }
  if (p === "/api/payroll-ne/settings" && request.method === "PUT") {
    const body = await request.json().catch(() => ({}));
    const stmts = [];
    const put = (k, v) => stmts.push(env.DB.prepare("INSERT INTO acc_settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at").bind(k, v, authUser.name, nowIso));
    if (body.prefix !== undefined) { const v = String(body.prefix).trim().toUpperCase(); if (!/^[A-Z0-9]{1,4}$/.test(v)) return json({ ok: false, error: "El prefijo tiene de 1 a 4 letras o números." }, 400, cors); put("ne_prefix", v); }
    if (body.start !== undefined) { const v = Number(body.start); if (!(v >= 1)) return json({ ok: false, error: "Consecutivo inicial inválido." }, 400, cors); put("ne_start", String(Math.floor(v))); }
    if (body.providerName !== undefined) put("ne_provider_name", String(body.providerName).trim().slice(0, 120));
    if (body.providerNit !== undefined) put("ne_provider_nit", String(body.providerNit).replace(/[^\d-]/g, "").slice(0, 20));
    if (stmts.length) await env.DB.batch(stmts);
    await D.logAudit(env, authUser, { action: "payroll_ne_settings", category: "payroll", targetLabel: "Nómina electrónica", details: JSON.stringify(body).slice(0, 300) }).catch(() => {});
    return json({ ok: true }, 200, cors);
  }
  return json({ ok: false, error: "Ruta no encontrada." }, 404, cors);
}
