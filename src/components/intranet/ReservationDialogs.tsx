"use client";

import { useEffect, useState } from "react";
import { Home, Loader2, UtensilsCrossed } from "lucide-react";
import { IntranetApiError, PAZIONART_SPACES, RESERVATION_STATUS_LABELS, formatCop, getTodayBogota, intranetFetch, type ReservationItem } from "@/lib/intranet";
import { loadStayRequests, type OldAnswer, type StayRequest, type StayRequests } from "./StayRequestsPanel";
import { Field, Modal, fmt, outline, primary } from "./talentUi";

type Tone = React.ComponentProps<typeof Modal>["tone"];
type Kind = "abono" | "devolucion" | "aplicado";
const num = (v: string) => Number(v.replace(/\D/g, "")) || 0;
const dots = (v: string) => (num(v) ? new Intl.NumberFormat("es-CO").format(num(v)) : "");
/** formatCop muestra «—» en cero; aquí el cero también es un dato. */
const cop = (v: number) => (v ? formatCop(v) : "$ 0");
const METHODS: Record<string, string> = { transferencia: "Transferencia (Nequi, Bancolombia…)", efectivo: "Efectivo", tarjeta: "Tarjeta" };
const METHOD_SHORT: Record<string, string> = { transferencia: "Transferencia", efectivo: "Efectivo", tarjeta: "Tarjeta" };
const KIND_LABELS: Record<Kind, string> = { abono: "Abono", devolucion: "Devolución", aplicado: "Aplicado a la cuenta" };
const inputClass = (tone: Tone) => `w-full min-w-0 px-3 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#8D996E] ${tone.isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/25 text-[#F5F2ED]"}`;
const plusDay = (iso: string) => new Date(Date.parse(iso + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);

/** La lista solo trae los pagos a quien administra reservas. */
export const balanceOf = (r: ReservationItem) => Math.max(0, r.total_cop - (r.paid_cop || 0));

function useEscape(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
}

const fullName = (q: OldAnswer | StayRequest) => `${q.guests[0].firstName} ${q.guests[0].lastName}`.trim();

/** Registrar una reserva (con su abono) o editar una que ya existe. Con `request`, lo que llenó el huésped ya viene puesto; si no, se puede elegir aquí. */
export function ReservationFormModal({ reservation: r, request, startAt, tone, onClose, onSaved }: { reservation: ReservationItem | null; request?: StayRequest; startAt?: { spaceName: string; checkIn: string }; tone: Tone; onClose: () => void; onSaved: () => void }) {
  const today = getTodayBogota();
  const [picked, setPicked] = useState<StayRequest | OldAnswer | null>(request || null);
  const q = picked && "chalet" in picked ? picked : null;
  const [filled, setFilled] = useState<StayRequests | null>(null);
  const start = (p: StayRequest | OldAnswer | null) => { const q = p && "chalet" in p ? p : null, from = q ? q.heard_from : (p as OldAnswer | null)?.source || ""; return {
    type: r?.type || "chalet", spaceName: r?.space_name || q?.chalet || startAt?.spaceName || (PAZIONART_SPACES.chalet[0].name as string),
    guestName: r?.guest_name || (p ? fullName(p) : ""), guestContact: r?.guest_contact || p?.phone || "", guestsCount: String(r?.guests_count || p?.guests.length || 2),
    checkIn: r?.check_in || q?.check_in || startAt?.checkIn || today, checkOut: r ? r.check_out || "" : q?.check_out || plusDay(startAt?.checkIn || today), timeSlot: r?.time_slot || "", source: r?.source || (/instagram/i.test(from) ? "instagram" : /\bweb\b/i.test(from) ? "directo" : "whatsapp"), status: r?.status || "confirmada",
    total: r?.total_cop ? dots(String(r.total_cop)) : "", notes: r?.notes || p?.notes || "", deposit: "", method: "transferencia", paidOn: today, reference: "",
  }; };
  const [f, setF] = useState(() => start(picked));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = inputClass(tone);
  const patch = (p: Partial<typeof f>) => { setF((x) => ({ ...x, ...p })); setDirty(true); };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => patch({ [k]: e.target.value });
  const asks = !r && !request;
  useEffect(() => {
    if (!asks) return;
    let active = true;
    loadStayRequests().then((d) => active && setFilled({ ...d, requests: d.requests.filter((x) => x.status === "nueva") })).catch(() => {});
    return () => { active = false; };
  }, [asks]);
  const choose = (id: string) => {
    const p = filled?.requests.find((x) => x.id === id) || filled?.previous.find((x) => x.id === id) || null;
    setPicked(p);
    // El valor, el abono y, si el registro no los trae, el chalet y las fechas se quedan como estaban.
    setF((x) => ({ ...start(p), total: x.total, deposit: x.deposit, method: x.method, paidOn: x.paidOn, reference: x.reference, ...(p && !("chalet" in p) ? { spaceName: x.spaceName, checkIn: x.checkIn, checkOut: x.checkOut } : {}) }));
  };
  const close = () => { if (!busy && (!dirty || window.confirm("¿Cerrar sin guardar? Se pierde lo que escribiste."))) onClose(); };
  useEscape(close);
  const chalet = f.type === "chalet";
  const nights = chalet && f.checkOut > f.checkIn ? Math.round((Date.parse(f.checkOut) - Date.parse(f.checkIn)) / 864e5) : 0;
  const total = num(f.total), paid = r ? r.paid_cop || 0 : num(f.deposit);
  const spaces: readonly { name: string }[] = PAZIONART_SPACES[f.type];

  const save = async (allowClash = false): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(r ? `/api/reservations/${encodeURIComponent(r.id)}` : "/api/reservations", {
        method: r ? "PATCH" : "POST",
        body: JSON.stringify({
          ...(r ? {} : { type: f.type }), spaceName: f.spaceName, guestName: f.guestName, guestContact: f.guestContact, guestsCount: Number(f.guestsCount) || 1,
          checkIn: f.checkIn, checkOut: chalet ? f.checkOut || null : null, timeSlot: f.timeSlot, source: f.source, status: f.status, totalCop: total, notes: f.notes,
          ...(!r && num(f.deposit) ? { deposit: { amount: num(f.deposit), method: f.method, paidOn: f.paidOn, reference: f.reference } } : {}),
          ...(picked && chalet ? { requestId: picked.id } : {}),
          ...(allowClash ? { allowClash: true } : {}),
        }),
      });
      onSaved();
    } catch (e) {
      if (e instanceof IntranetApiError && e.data.clash && !allowClash && window.confirm(`${e.message}\n\n¿Guardar de todas formas?`)) return save(true);
      setError(e instanceof Error ? e.message : "No se pudo guardar la reserva.");
      setBusy(false);
    }
  };

  return (
    <Modal title={r ? "Editar reserva" : "Registrar reserva"} tone={tone} onClose={close}>
      <form onSubmit={(e) => { e.preventDefault(); if (!busy) void save(); }} className="space-y-4">
        {q && <p className={`text-sm rounded-xl border p-3 ${tone.surface}`}>Estos datos los llenó el huésped. Revisa, pon el valor y el abono, y guarda. Su check-in queda hecho.</p>}
        {picked && !q && <p className={`text-sm rounded-xl border p-3 ${tone.surface}`}>Estos datos salen del formulario anterior, que no pedía chalet ni fechas: elígelos aquí.</p>}
        {!r && !picked && (
          <div className="grid grid-cols-2 gap-2">
            {(["chalet", "restaurante"] as const).map((t) => (
              <button key={t} type="button" aria-pressed={f.type === t} onClick={() => patch({ type: t, spaceName: PAZIONART_SPACES[t][0].name, timeSlot: t === "chalet" ? "" : "19:30" })}
                className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer ${f.type === t ? "bg-[#8D996E] border-[#8D996E] text-[#151D14]" : `border-[#8D996E]/30 ${tone.muted}`}`}>
                {t === "chalet" ? <Home className="w-4 h-4" /> : <UtensilsCrossed className="w-4 h-4" />} {t === "chalet" ? "Chalet" : "Restaurante"}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {asks && chalet && filled && filled.requests.length + filled.previous.length > 0 && (
            <Field label="¿Ya llenó el registro?" muted={tone.muted} wide>
              <select value={picked?.id || ""} onChange={(e) => choose(e.target.value)} className={field}>
                <option value="">Elige a la persona o escribe los datos abajo</option>
                {filled.requests.map((x) => <option key={x.id} value={x.id} data-no-i18n>{`${fullName(x)} · ${x.chalet} · ${fmt(x.check_in)} al ${fmt(x.check_out)}`}</option>)}
                {filled.previous.length > 0 && <optgroup label="Formulario anterior">{filled.previous.map((x) => <option key={x.id} value={x.id} data-no-i18n>{`${fullName(x)} · ${fmt(x.filled_on)}`}</option>)}</optgroup>}
              </select>
            </Field>
          )}
          <Field label="Lugar" muted={tone.muted}>
            <select value={f.spaceName} onChange={set("spaceName")} className={field}>
              {!spaces.some((s) => s.name === f.spaceName) && <option value={f.spaceName}>{f.spaceName}</option>}
              {spaces.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Nombre del huésped" muted={tone.muted}><input required value={f.guestName} onChange={set("guestName")} maxLength={120} className={field} /></Field>
          <Field label="Celular, WhatsApp o correo" muted={tone.muted}><input value={f.guestContact} onChange={set("guestContact")} maxLength={120} className={field} /></Field>
          <Field label="Personas" muted={tone.muted}><input type="number" min={1} max={80} required value={f.guestsCount} onChange={set("guestsCount")} className={field} /></Field>
          <Field label={chalet ? "Llegada" : "Fecha"} muted={tone.muted}>
            <input type="date" required value={f.checkIn} onChange={(e) => patch({ checkIn: e.target.value, ...(chalet && e.target.value && f.checkOut <= e.target.value ? { checkOut: plusDay(e.target.value) } : {}) })} className={field} />
          </Field>
          {chalet
            ? <Field label="Salida" muted={tone.muted}><input type="date" required min={f.checkIn ? plusDay(f.checkIn) : undefined} value={f.checkOut} onChange={set("checkOut")} className={field} /></Field>
            : <Field label="Hora" muted={tone.muted}><input type={/^(\d\d:\d\d)?$/.test(f.timeSlot) ? "time" : "text"} value={f.timeSlot} onChange={set("timeSlot")} className={field} /></Field>}
          <Field label="¿Por dónde reservó?" muted={tone.muted}>
            <select value={f.source} onChange={(e) => patch({ source: e.target.value, ...(!r && chalet && e.target.value === "booking" ? { status: "pendiente" } : !r && f.source === "booking" && f.status === "pendiente" ? { status: "confirmada" } : {}) } as Partial<typeof f>)} className={field}>
              <option value="whatsapp">WhatsApp</option><option value="directo">Directo o web</option><option value="airbnb">Airbnb</option><option value="booking">Booking</option><option value="instagram">Instagram</option>
            </select>
          </Field>
          <Field label="Estado" muted={tone.muted}>
            <select value={f.status} onChange={set("status")} className={field}>{Object.entries(RESERVATION_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </Field>
          <Field label={chalet ? "Valor total de la estadía" : "Valor total (si ya se acordó)"} muted={tone.muted} wide>
            <input inputMode="numeric" required={chalet && num(f.deposit) > 0} value={f.total} onChange={(e) => patch({ total: dots(e.target.value) })} placeholder="560.000" className={`${field} tabular-nums`} />
            {nights > 0 && total > 0 && <span className={`block text-xs mt-1 ${tone.muted}`}>{nights === 1 ? "1 noche" : `${nights} noches`} · {formatCop(Math.round(total / nights))} por noche</span>}
          </Field>
        </div>
        {!r && (
          <div className={`rounded-xl border p-3 space-y-3 ${tone.surface}`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="¿Cuánto abonó? (vacío si nada)" muted={tone.muted}><input inputMode="numeric" value={f.deposit} onChange={(e) => patch({ deposit: dots(e.target.value) })} placeholder="200.000" className={`${field} tabular-nums`} /></Field>
              {num(f.deposit) > 0 && <>
                <Field label="¿Con qué pagó?" muted={tone.muted}><select value={f.method} onChange={set("method")} className={field}>{Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label="¿Cuándo pagó?" muted={tone.muted}><input type="date" required max={today} value={f.paidOn} onChange={set("paidOn")} className={field} /></Field>
                <Field label="Referencia (opcional)" muted={tone.muted}><input value={f.reference} onChange={set("reference")} maxLength={120} placeholder="Nequi, n.º de comprobante" className={field} /></Field>
              </>}
            </div>
          </div>
        )}
        {total > 0 && paid > 0 && (
          <p className="text-sm flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
            <span>Abonado <b>{formatCop(paid)}</b></span>
            {paid > total ? <span className="text-red-400">El abono es mayor que el valor</span> : <span>Saldo <b>{cop(total - paid)}</b></span>}
          </p>
        )}
        <Field label="Notas" muted={tone.muted}><textarea rows={2} value={f.notes} onChange={set("notes")} maxLength={1500} placeholder="Decoración, alergias, hora de llegada" className={field} /></Field>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={close} className={outline}>Cancelar</button>
          <button type="submit" disabled={busy || paid > total && total > 0} className={primary}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} {r ? "Guardar cambios" : "Guardar reserva"}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Abonos, saldo y devoluciones de una reserva. */
export function ReservationPaymentsModal({ reservation: r, tone, onClose, onChanged }: { reservation: ReservationItem; tone: Tone; onClose: () => void; onChanged: () => Promise<void> }) {
  const today = getTodayBogota();
  const cancelled = r.status === "cancelada";
  const paid = r.paid_cop || 0, held = r.held_cop || 0, web = r.web_paid_cop || 0, balance = balanceOf(r);
  const canPay = !cancelled && (r.total_cop > 0 ? balance > 0 : r.type === "restaurante");
  const kinds: Kind[] = [...(canPay ? ["abono" as const] : []), ...(held > 0 && r.type === "restaurante" ? ["aplicado" as const] : []), ...(held > 0 ? ["devolucion" as const] : [])];
  const empty = { amount: "", method: "transferencia", paidOn: today, reference: "" };
  const [picked, setKind] = useState<Kind>("abono");
  const kind = kinds.includes(picked) ? picked : kinds[0];
  const [f, setF] = useState(empty);
  const [voiding, setVoiding] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = inputClass(tone);
  useEscape(onClose);
  const send = async (path: string, body: unknown) => {
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(`/api/reservations/${encodeURIComponent(r.id)}/payments${path}`, { method: "POST", body: JSON.stringify(body) });
      setF(empty); setVoiding(null); setReason("");
      await onChanged();
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar el pago."); }
    setBusy(false);
  };
  const limit = kind === "abono" ? balance : held;
  const names: Record<Kind, string> = { abono: "Recibir pago", aplicado: "Aplicar a la cuenta", devolucion: "Devolver" };

  return (
    <Modal title={`Pagos · ${r.guest_name}`} tone={tone} onClose={onClose}>
      <p className={`text-xs ${tone.muted}`}>{r.space_name} · {fmt(r.check_in)}{r.check_out ? ` al ${fmt(r.check_out)}` : ""}</p>
      <div className="grid grid-cols-3 gap-2">
        {([["Total", r.total_cop ? formatCop(r.total_cop) : "Sin valor"], ["Abonado", cop(paid)], ["Saldo", r.total_cop ? cop(balance) : "—"]] as const).map(([label, value]) => (
          <div key={label} className={`rounded-xl border p-3 min-w-0 ${tone.surface}`}>
            <p className={`text-xs ${tone.muted}`}>{label}</p>
            <p className="text-sm sm:text-lg font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      {!cancelled && r.type === "chalet" && !r.total_cop && <p className="text-sm text-amber-500">Para registrar un abono, primero edita la reserva y ponle el valor total.</p>}
      {cancelled && held > 0 && <p className="text-sm text-amber-500">Está cancelada y todavía hay {formatCop(held)} abonados. Si los devuelves, regístralo aquí.</p>}
      {kind && (
        <form onSubmit={(e) => { e.preventDefault(); if (!busy) void send("", { kind, amount: num(f.amount), method: f.method, paidOn: f.paidOn, reference: f.reference }); }} className={`rounded-xl border p-3 space-y-3 ${tone.surface}`}>
          {kinds.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {kinds.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setError(null); }} className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${kind === k ? "bg-[#8D996E] border-[#8D996E] text-[#151D14]" : "border-[#8D996E]/30"}`}>{names[k]}</button>)}
            </div>
          )}
          {kind === "aplicado" && <p className={`text-xs ${tone.muted}`}>Úsalo cuando la mesa se cobró por el total en Control restaurante, pero el cliente solo pagó lo que faltaba. Así la caja cuadra.</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Valor" muted={tone.muted}>
              <input inputMode="numeric" required value={f.amount} onChange={(e) => setF({ ...f, amount: dots(e.target.value) })} className={`${field} tabular-nums`} />
              {limit > 0 && num(f.amount) !== limit && <button type="button" onClick={() => setF({ ...f, amount: dots(String(limit)) })} className="mt-1 text-xs underline cursor-pointer">{kind === "abono" ? "Todo el saldo" : "Todo lo abonado"}: {formatCop(limit)}</button>}
            </Field>
            <Field label={kind === "aplicado" ? "¿Con qué quedó cobrada la mesa?" : kind === "devolucion" ? "¿Cómo se devolvió?" : "¿Con qué pagó?"} muted={tone.muted}><select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} className={field}>{Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Fecha" muted={tone.muted}><input type="date" required max={today} value={f.paidOn} onChange={(e) => setF({ ...f, paidOn: e.target.value })} className={field} /></Field>
            <Field label="Referencia (opcional)" muted={tone.muted}><input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} maxLength={120} placeholder="Nequi, n.º de comprobante" className={field} /></Field>
          </div>
          <button type="submit" disabled={busy || !num(f.amount)} className={primary}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} {kind === "abono" ? "Registrar abono" : kind === "devolucion" ? "Registrar devolución" : "Aplicar a la cuenta"}</button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {(r.payments?.length || web > 0) && (
        <div className="divide-y divide-[#8D996E]/15">
          {web > 0 && <div className="py-2.5 flex justify-between gap-3 text-sm"><span>Pago en la página (Wompi)</span><b className="tabular-nums">{formatCop(web)}</b></div>}
          {r.payments?.map((p) => (
            <div key={p.id} className="py-2.5 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 text-sm">
                  <p className={p.voided_at ? "line-through opacity-60" : ""}>{KIND_LABELS[p.kind]} · {METHOD_SHORT[p.method] || p.method}{p.reference ? ` · ${p.reference}` : ""}</p>
                  <p className={`text-xs ${tone.muted}`}>{fmt(p.paid_on)} · {p.created_by_name}</p>
                  {p.voided_at && <p className={`text-xs ${tone.muted}`}>{`Anulado por ${p.voided_by_name}: ${p.void_reason}`}</p>}
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm font-semibold tabular-nums ${p.voided_at ? "line-through opacity-60" : ""}`}>{p.kind === "devolucion" ? "− " : ""}{formatCop(p.amount_cop)}</p>
                  {!p.voided_at && voiding !== p.id && <button type="button" onClick={() => { setVoiding(p.id); setReason(""); setError(null); }} className="text-xs text-red-400 underline cursor-pointer">Anular</button>}
                </div>
              </div>
              {voiding === p.id && (
                <div className="flex flex-wrap gap-2">
                  <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="¿Por qué se anula?" aria-label="¿Por qué se anula?" maxLength={300} className={`${field} flex-1 basis-48`} />
                  <button type="button" disabled={busy || reason.trim().length < 4} onClick={() => void send(`/${p.id}/void`, { reason })} className={outline}>Anular pago</button>
                  <button type="button" onClick={() => setVoiding(null)} className={outline}>No</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <p className={`text-xs ${tone.muted}`}>Cada pago entra solo al cierre de caja de ese día y a la contabilidad.</p>
    </Modal>
  );
}
