"use client";

import Bold from "../Bold";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Ban,
  BellRing,
  Check,
  ChevronDown,
  Loader2,
  Minus,
  Plus,
  Receipt,
  Search,
  Send,
  Sparkles,
  Trash2,
  Users,
  UtensilsCrossed,
  WifiOff,
  X,
} from "lucide-react";
import { REST_RECIPE_CATEGORIES, formatCop, formatDateTimeBogota, type PazionartUser } from "@/lib/intranet";
import type { RestStyles } from "@/lib/restaurantChef";
import { QrCodesButton, TableRequestsBar } from "./TableRequestsBar";
import {
  PAYMENT_LABELS,
  SPLIT_METHODS,
  ding,
  formatTimeBogota,
  liveItems,
  minutesSince,
  serviceRequest,
  ticketSubtotal,
  unlockAudio,
  useNow,
  useServiceState,
  type PaymentMethod,
  type SplitMethod,
  type ServiceItem,
  type ServiceTicket,
  CHALET_TABLE_NOS,
  isChaletTable,
  tableLabel,
} from "@/lib/restaurantService";

interface Props {
  user: PazionartUser;
  styles: RestStyles;
  /** Modo tablet: botones más grandes. */
  kiosk?: boolean;
}

interface DraftLine {
  key: string;
  recipeId: string;
  name: string;
  price: number;
  qty: number;
  notes: string;
}

const QUICK_NOTES = ["Sin cebolla", "Sin sal", "Término medio", "Bien asado", "Para compartir", "Alergia"];

const ITEM_STATUS: Record<ServiceItem["status"], { label: string; cls: string }> = {
  en_cocina: { label: "En cocina", cls: "bg-sky-500/15 text-sky-400" },
  preparando: { label: "Preparando", cls: "bg-amber-500/15 text-amber-500" },
  listo: { label: "¡Listo!", cls: "bg-emerald-500/20 text-emerald-500" },
  entregado: { label: "Entregado", cls: "bg-[#8D996E]/15 text-[#8D996E]" },
  anulado: { label: "Anulado", cls: "bg-red-500/15 text-red-400 line-through" },
};

function tableStatus(t: ServiceTicket | undefined) {
  if (!t) return { label: "Libre", cls: "border-dashed", dot: "bg-[#8D996E]/40" };
  const items = liveItems(t);
  if (items.some((i) => i.status === "listo")) return { label: "Lista para servir", cls: "border-emerald-500/60 ring-2 ring-emerald-500/40", dot: "bg-emerald-500 animate-pulse" };
  if (items.some((i) => i.status === "en_cocina" || i.status === "preparando")) return { label: "En cocina", cls: "border-amber-500/50", dot: "bg-amber-500" };
  return { label: items.length ? "Servida" : "Abierta", cls: "border-[#8D996E]/50", dot: "bg-[#8D996E]" };
}

export default function TakeOrderTab({ user, styles, kiosk = false }: Props) {
  const { surface, subSurface, muted, inputCls } = styles;
  const { state, error, refresh, offsetMs } = useServiceState(3000);
  const now = useNow(offsetMs);

  const [selected, setSelected] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, DraftLine[]>>({});
  const [guests, setGuests] = useState(2);
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");
  const [soupChoice, setSoupChoice] = useState<string>("");
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [tipMode, setTipMode] = useState<"none" | "10" | "custom">("none");
  const [tipCustom, setTipCustom] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod | null>(null);
  const [split, setSplit] = useState<Partial<Record<SplitMethod, string>>>({});
  const [confirmVoid, setConfirmVoid] = useState<string | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  const keySeq = useRef(0);

  const ticketsByTable = useMemo(() => {
    const m = new Map<number, ServiceTicket>();
    for (const t of state?.tickets || []) m.set(t.table_no, t);
    return m;
  }, [state]);
  const ticket = selected !== null ? ticketsByTable.get(selected) : undefined;
  const draft = selected !== null ? drafts[selected] || [] : [];

  // Aviso sonoro cuando cocina marca algo como listo.
  const seenReady = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!state) return;
    const ready = new Set<string>();
    for (const t of state.tickets) for (const i of t.items) if (i.status === "listo") ready.add(i.id);
    if (seenReady.current && [...ready].some((id) => !seenReady.current!.has(id))) ding("listo");
    seenReady.current = ready;
  }, [state]);

  const readyTables = (state?.tickets || []).filter((t) => t.items.some((i) => i.status === "listo"));
  const renderTableCard = (n: number) => {
    const t = ticketsByTable.get(n);
    const st = tableStatus(t);
    const isSel = selected === n;
    const pending = (drafts[n] || []).length;
    return (
      <button
        key={n}
        type="button"
        onClick={() => {
          setSelected(isSel ? null : n);
          setCheckout(false);
          setConfirmVoid(null);
        }}
        className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${surface} ${st.cls} ${isSel ? "outline outline-2 outline-[#8D996E]" : ""}`}
      >
        <div className="flex items-center justify-between">
          <span className={`${kiosk ? "text-2xl" : "text-xl"} font-semibold`}>{isChaletTable(n) ? tableLabel(n).replace("Chalet ", "") : `Mesa ${n}`}</span>
          <span className={`w-2.5 h-2.5 rounded-full ${st.dot}`} />
        </div>
        <p className={`text-xs mt-1 ${muted}`}>{st.label}</p>
        {t && (
          <p className="text-xs mt-2">
            {formatCop(ticketSubtotal(t))} · {minutesSince(t.opened_at, now)} min
            {t.guests > 0 && <> · {t.guests} pers.</>}
          </p>
        )}
        {pending > 0 && <p className="text-[11px] mt-1 text-amber-500 font-semibold">{pending} sin enviar</p>}
      </button>
    );
  };

  const menuCats = useMemo(() => {
    const present = new Set((state?.menu || []).map((m) => m.category));
    return Object.keys(REST_RECIPE_CATEGORIES).filter((c) => present.has(c));
  }, [state]);
  const qNorm = query.trim().toLowerCase();
  const dailyMenu = state?.dailyMenu || null;
  const soupOptions = useMemo(
    () => (dailyMenu ? [...dailyMenu.soups, "Sin sopa"] : []),
    [dailyMenu]
  );
  const activeSoup =
    soupChoice && soupOptions.includes(soupChoice)
      ? soupChoice
      : soupOptions[0] || "Sin sopa";
  const dailyMenuItems = (state?.menu || []).filter(
    (m) =>
      m.category === "menu_dia" &&
      (!qNorm || m.name.toLowerCase().includes(qNorm) || "menu del dia menú del día almuerzo".includes(qNorm))
  );
  const showDailyMenuBox = Boolean(
    dailyMenu && dailyMenuItems.length > 0 && (cat === "all" || cat === "menu_dia")
  );
  const menu = (state?.menu || []).filter(
    (m) =>
      (cat === "all" || m.category === cat) &&
      (!qNorm || m.name.toLowerCase().includes(qNorm)) &&
      !(showDailyMenuBox && m.category === "menu_dia")
  );

  const flash = (kind: "ok" | "err", text: string) => {
    setMsg({ kind, text });
    setTimeout(() => setMsg((m) => (m?.text === text ? null : m)), 5000);
  };

  const run = async (fn: () => Promise<unknown>, okText?: string) => {
    setBusy(true);
    try {
      await fn();
      if (okText) flash("ok", okText);
      await refresh();
      return true;
    } catch (err) {
      flash("err", err instanceof Error ? err.message : "No se pudo completar.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const setDraft = (table: number, next: DraftLine[]) => setDrafts((d) => ({ ...d, [table]: next }));

  const addToDraft = (m: { id: string; name: string; price_cop: number }, initialNotes = "") => {
    if (selected === null) return;
    const cleanNote = initialNotes.trim();
    const existing = draft.find((l) => l.recipeId === m.id && l.notes === cleanNote);
    if (existing) {
      setDraft(selected, draft.map((l) => (l === existing ? { ...l, qty: l.qty + 1 } : l)));
    } else {
      setDraft(selected, [...draft, { key: `${m.id}-${(keySeq.current += 1)}`, recipeId: m.id, name: m.name, price: m.price_cop, qty: 1, notes: cleanNote }]);
    }
  };

  const openTable = (tableNo: number) =>
    run(() => serviceRequest("/tickets", "POST", { tableNo, guests }), `${tableLabel(tableNo)}: cuenta abierta`);

  const sendDraft = async () => {
    if (!ticket || selected === null || !draft.length) return;
    const table = selected;
    const ok = await run(
      () =>
        serviceRequest(`/tickets/${ticket.id}/items`, "POST", {
          items: draft.map((l) => ({ recipeId: l.recipeId, qty: l.qty, notes: l.notes })),
        }),
      `Pedido de la mesa ${table} enviado a cocina`
    );
    if (ok) setDraft(table, []);
  };

  const setItemStatus = (item: ServiceItem, status: ServiceItem["status"]) =>
    run(() => serviceRequest(`/items/${item.id}`, "PATCH", { status }));

  const subtotal = ticket ? ticketSubtotal(ticket) : 0;
  const tipCop =
    tipMode === "10" ? Math.round(subtotal * 0.1 / 100) * 100 : tipMode === "custom" ? Math.max(0, Number(tipCustom.replace(/\D/g, "")) || 0) : 0;

  const total = subtotal + tipCop;
  const splitOf = (k: SplitMethod) => Number((split[k] || "").replace(/\D/g, "")) || 0;
  const splitLeft = total - SPLIT_METHODS.reduce((a, k) => a + splitOf(k), 0);
  const splitReady = payMethod !== "mixto" || (splitLeft === 0 && SPLIT_METHODS.filter((k) => splitOf(k) > 0).length > 1);

  const closeTicket = async () => {
    if (!ticket || !payMethod || !splitReady) return;
    const table = ticket.table_no;
    const ok = await run(
      () => serviceRequest(`/tickets/${ticket.id}/close`, "POST", {
          paymentMethod: payMethod,
          tipCop,
          ...(payMethod === "mixto" ? { split: Object.fromEntries(SPLIT_METHODS.map((k) => [k, splitOf(k)])) } : {}),
        }),
      `${tableLabel(table)} cobrada: ${formatCop(total)} (${PAYMENT_LABELS[payMethod]}). Venta registrada.`
    );
    if (ok) {
      setCheckout(false);
      setPayMethod(null);
      setSplit({});
      setTipMode("none");
      setTipCustom("");
      setSelected(null);
    }
  };

  const voidTicket = async () => {
    if (!ticket) return;
    const table = ticket.table_no;
    const ok = await run(() => serviceRequest(`/tickets/${ticket.id}/void`, "POST"), `${tableLabel(table)} anulada`);
    if (ok) {
      setConfirmVoid(null);
      setSelected(null);
    }
  };

  const big = kiosk ? "text-base" : "text-sm";
  const btnPad = kiosk ? "px-4 py-3" : "px-3 py-2";

  if (!state) {
    return (
      <div className={`py-14 flex items-center justify-center gap-2 text-xs ${muted}`}>
        {error ? <><WifiOff className="w-4 h-4 text-red-400" /> {error}</> : <><Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" /> Cargando mesas...</>}
      </div>
    );
  }

  const batches = ticket
    ? Object.entries(
        ticket.items.reduce<Record<number, ServiceItem[]>>((acc, i) => {
          (acc[i.batch_no] ||= []).push(i);
          return acc;
        }, {})
      ).sort(([a], [b]) => Number(a) - Number(b))
    : [];

  return (
    <div
      className={`space-y-4 ${ticket && draft.length ? (kiosk ? "pb-24 lg:pb-0" : "pb-24 xl:pb-0") : ""}`}
      onPointerDown={() => unlockAudio()}
    >
      {/* Barra superior: ventas del día y conexión */}
      <div className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${surface}`}>
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <p className={`text-[11px] uppercase tracking-wide ${muted}`}>Ventas de hoy</p>
            <p className="text-lg font-semibold">{formatCop(state.today.revenueCop) === "—" ? "$0" : formatCop(state.today.revenueCop)}</p>
          </div>
          <div className={`text-xs ${muted}`}>
            {state.today.closedCount} {state.today.closedCount === 1 ? "mesa cobrada" : "mesas cobradas"}
            {state.today.tipsCop > 0 && <> · Propinas {formatCop(state.today.tipsCop)}</>}
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {error ? (
            <span className="inline-flex items-center gap-1 text-red-400"><WifiOff className="w-3.5 h-3.5" /> Sin conexión, reintentando…</span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-emerald-500"><span className="w-2 h-2 rounded-full bg-emerald-500" /> En vivo</span>
          )}
          {!kiosk && user.canManageOperations && <QrCodesButton className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#8D996E]/25 font-semibold cursor-pointer ${muted}`} />}
        </div>
      </div>

      {msg && (
        <div className={`p-3 rounded-xl border text-sm ${msg.kind === "ok" ? "bg-emerald-500/12 border-emerald-500/25 text-emerald-500" : "bg-red-500/12 border-red-500/25 text-red-400"}`}>
          {msg.text}
        </div>
      )}

      <TableRequestsBar requests={state.tableRequests || []} onChanged={() => void refresh()} onOpenTable={(n) => setSelected(n)} />

      {readyTables.length > 0 && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/12 flex flex-wrap items-center gap-2">
          <BellRing className="w-5 h-5 text-emerald-500 animate-bounce" />
          <span className="text-sm font-semibold text-emerald-500">Listo para servir:</span>
          {readyTables.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelected(t.table_no)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold cursor-pointer ${isChaletTable(t.table_no) ? "bg-[#A45D41] text-[#F5F2ED]" : "bg-emerald-500 text-[#151D14]"}`}
            >
              {isChaletTable(t.table_no) ? `🏡 Llevar a ${tableLabel(t.table_no)}` : tableLabel(t.table_no)} · {t.items.filter((i) => i.status === "listo").reduce((s, i) => s + i.qty, 0)} platos
            </button>
          ))}
        </div>
      )}

      {/* Mesas */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {state.tables.map((n) => renderTableCard(n))}
      </div>

      {/* Chalets: pedidos desde las tablets (o por teléfono). Se cobran al entregar. */}
      <div className="space-y-2">
        <p className={`text-xs font-semibold uppercase tracking-wider ${muted}`}>🏡 Chalets · se cobra al entregar</p>
        <div className="grid grid-cols-3 gap-3">{CHALET_TABLE_NOS.map((n) => renderTableCard(n))}</div>
      </div>

      {selected !== null && !ticket && (
        <section className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center gap-4 justify-between ${surface}`}>
          <div>
            <p className={`${big} font-semibold`}>{isChaletTable(selected) ? `${tableLabel(selected)} no tiene cuenta abierta` : `Mesa ${selected} está libre`}</p>
            <p className={`text-xs ${muted}`}>¿Cuántas personas se sientan?</p>
          </div>
          <div className="flex items-center gap-3">
            <div className={`flex items-center rounded-xl border ${subSurface}`}>
              <button type="button" onClick={() => setGuests((g) => Math.max(1, g - 1))} className={`${btnPad} cursor-pointer`} aria-label="Menos personas"><Minus className="w-4 h-4" /></button>
              <span className="w-10 text-center font-semibold inline-flex items-center justify-center gap-1"><Users className="w-3.5 h-3.5" />{guests}</span>
              <button type="button" onClick={() => setGuests((g) => Math.min(30, g + 1))} className={`${btnPad} cursor-pointer`} aria-label="Más personas"><Plus className="w-4 h-4" /></button>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => openTable(selected)}
              className={`${btnPad} rounded-xl bg-[#8D996E] text-[#151D14] ${big} font-semibold cursor-pointer disabled:opacity-50`}
            >
              Abrir mesa
            </button>
          </div>
        </section>
      )}

      {selected !== null && ticket && (
        <div className={`grid grid-cols-1 gap-4 items-start ${kiosk ? "lg:grid-cols-[1fr_360px]" : "xl:grid-cols-[1fr_400px]"}`}>
          {/* Menú */}
          <section className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
            <div className="flex flex-wrap items-center gap-2">
              <div className={`flex items-center gap-2 flex-1 min-w-[180px] rounded-xl border px-3 ${inputCls}`}>
                <Search className={`w-4 h-4 ${muted}`} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar plato o bebida"
                  className={`flex-1 bg-transparent py-2 ${big} outline-none`}
                />
                {query && <button type="button" onClick={() => setQuery("")} aria-label="Limpiar"><X className="w-4 h-4" /></button>}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["all", ...menuCats].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${cat === c ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : `${subSurface} ${muted}`}`}
                >
                  {c === "all" ? "Todo" : REST_RECIPE_CATEGORIES[c] || c}
                </button>
              ))}
            </div>
            {state.menu.length === 0 ? (
              <p className={`text-sm ${muted}`}>
                El menú sale de <strong>Recetas y Costos</strong>. Crea las recetas con su precio de venta y aparecerán aquí.
              </p>
            ) : (
              <div className="space-y-4">
                {/* Selector rápido del Menú del Día (sopa + proteína del día) */}
                {showDailyMenuBox && dailyMenu && (
                  <div className={`rounded-2xl border border-[#A45D41]/40 p-3.5 sm:p-4 space-y-3 ${subSurface}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#A45D41] text-[#F5F2ED] text-[10px] font-bold uppercase tracking-wide">
                            <Sparkles className="w-3 h-3" />
                            {dailyMenu.isWeekend ? `Próximo: ${dailyMenu.day_name}` : `Hoy · ${dailyMenu.day_name}`}
                          </span>
                          <span className="text-[11px] font-semibold text-[#8D996E]">
                            Semana {dailyMenu.week_no}
                          </span>
                        </div>
                        <p className={`${big} font-semibold mt-1 flex items-center gap-1.5`}>
                          <UtensilsCrossed className="w-4 h-4 text-[#A45D41]" />
                          <span>Menú del Día</span>
                        </p>
                        <p className={`text-xs mt-0.5 ${muted}`}>
                          Incluye: {dailyMenu.sides.join(" · ")}
                        </p>
                        {dailyMenu.special_note && (
                          <p className="text-xs font-semibold text-[#A45D41] mt-1">
                            ✨ {dailyMenu.special_note}
                          </p>
                        )}
                      </div>
                      <span className="text-sm font-bold text-[#8D996E] shrink-0">
                        {formatCop(dailyMenuItems[0]?.price_cop || dailyMenu.price_cop || 20000)}
                      </span>
                    </div>

                    {/* Paso 1: Elegir sopa */}
                    <div className="space-y-1.5">
                      <p className={`text-[11px] font-semibold uppercase tracking-wider ${muted}`}>
                        1. Elige la sopa
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {soupOptions.map((soup) => {
                          const on = activeSoup === soup;
                          return (
                            <button
                              key={soup}
                              type="button"
                              onClick={() => setSoupChoice(soup)}
                              className={`px-3 ${kiosk ? "py-2 text-sm" : "py-1.5 text-xs"} rounded-xl border font-semibold transition-colors cursor-pointer ${
                                on
                                  ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]"
                                  : `${surface} ${muted} hover:border-[#8D996E]/60`
                              }`}
                            >
                              {soup}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Paso 2: Tocar proteína para agregar a la mesa */}
                    <div className="space-y-1.5">
                      <p className={`text-[11px] font-semibold uppercase tracking-wider ${muted}`}>
                        2. Toca la proteína (se agrega con: <strong className="text-current">{activeSoup}</strong>)
                      </p>
                      <div className={`grid grid-cols-2 md:grid-cols-3 gap-2 ${kiosk ? "lg:grid-cols-2 xl:grid-cols-3" : "2xl:grid-cols-5"}`}>
                        {dailyMenuItems.map((m) => {
                          const inDraft = draft.filter((l) => l.recipeId === m.id).reduce((s, l) => s + l.qty, 0);
                          const shortLabel = m.name.replace(/^Menú del Día\s*·\s*/i, "");
                          const soupNote = activeSoup === "Sin sopa" ? "Sin sopa" : `Sopa: ${activeSoup}`;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              disabled={!m.available}
                              onClick={() => addToDraft(m, soupNote)}
                              className={`relative text-left rounded-xl border ${kiosk ? "p-3.5 min-h-[82px]" : "p-3 min-h-[68px]"} cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${surface} hover:border-[#A45D41]/70`}
                            >
                              <p className={`${big} font-semibold leading-tight`}>{shortLabel}</p>
                              <p className={`text-xs mt-1 ${muted}`}>
                                {m.available ? formatCop(m.price_cop) : "Agotado"}
                              </p>
                              {inDraft > 0 && (
                                <span className="absolute top-2 right-2 min-w-6 h-6 px-1.5 rounded-full bg-[#A45D41] text-[#F5F2ED] text-xs font-bold inline-flex items-center justify-center">
                                  {inDraft}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {menu.length > 0 && (
                  <div className={`grid grid-cols-2 md:grid-cols-3 gap-2 ${kiosk ? "lg:grid-cols-2 xl:grid-cols-3" : "2xl:grid-cols-4"}`}>
                    {menu.map((m) => {
                      const inDraft = draft.filter((l) => l.recipeId === m.id).reduce((s, l) => s + l.qty, 0);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={!m.available}
                          onClick={() => addToDraft(m)}
                          className={`relative text-left rounded-xl border ${kiosk ? "p-4 min-h-[92px]" : "p-3 min-h-[76px]"} cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${subSurface} hover:border-[#8D996E]/60`}
                        >
                          <p className={`${big} font-semibold leading-tight`}>{m.name}</p>
                          <p className={`text-xs mt-1 ${muted}`}>{m.available ? formatCop(m.price_cop) : "Agotado"}</p>
                          {m.station === "bar" && <span className="absolute bottom-2 right-2 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400">Bar</span>}
                          {inDraft > 0 && (
                            <span className="absolute top-2 right-2 min-w-6 h-6 px-1.5 rounded-full bg-[#A45D41] text-[#F5F2ED] text-xs font-bold inline-flex items-center justify-center">
                              {inDraft}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Cuenta de la mesa */}
          <section className={`rounded-2xl border p-4 space-y-4 ${kiosk ? "lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto" : "xl:sticky xl:top-4"} ${surface}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-lg font-semibold">{isChaletTable(ticket.table_no) ? `🏡 ${tableLabel(ticket.table_no)}` : `Mesa ${ticket.table_no}`}</p>
                {isChaletTable(ticket.table_no) && <p className="text-xs font-semibold text-[#D48B6A]">Pedido del chalet · se cobra al entregar</p>}
                <p className={`text-xs ${muted}`}>
                  {ticket.guests > 0 && <>{ticket.guests} pers. · </>}Abrió {ticket.waiter_name} · {minutesSince(ticket.opened_at, now)} min
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className={`p-2 rounded-lg border cursor-pointer ${subSurface}`} aria-label="Cerrar panel">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Por enviar */}
            {draft.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-500">Por enviar a cocina</p>
                {draft.map((l) => (
                  <div key={l.key} className={`rounded-xl border p-2.5 space-y-2 ${subSurface}`}>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center rounded-lg border border-current/10">
                        <button
                          type="button"
                          onClick={() => setDraft(selected, l.qty <= 1 ? draft.filter((x) => x !== l) : draft.map((x) => (x === l ? { ...x, qty: x.qty - 1 } : x)))}
                          className="p-2 cursor-pointer"
                          aria-label="Menos"
                        >
                          {l.qty <= 1 ? <Trash2 className="w-4 h-4 text-red-400" /> : <Minus className="w-4 h-4" />}
                        </button>
                        <span className="w-7 text-center font-semibold">{l.qty}</span>
                        <button type="button" onClick={() => setDraft(selected, draft.map((x) => (x === l ? { ...x, qty: x.qty + 1 } : x)))} className="p-2 cursor-pointer" aria-label="Más">
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`${big} font-medium truncate`}>{l.name}</p>
                        <p className={`text-[11px] ${muted}`}>{formatCop(l.price * l.qty)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNoteFor(noteFor === l.key ? null : l.key)}
                        className={`text-xs px-2 py-1 rounded-lg border cursor-pointer ${l.notes ? "border-amber-500/40 text-amber-500" : muted}`}
                      >
                        Nota
                      </button>
                    </div>
                    {l.notes && noteFor !== l.key && <p className="text-xs text-amber-500">“<Bold text={l.notes} />”</p>}
                    {noteFor === l.key && (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap gap-1">
                          {QUICK_NOTES.map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => setDraft(selected, draft.map((x) => (x === l ? { ...x, notes: x.notes ? `${x.notes}, ${q.toLowerCase()}` : q } : x)))}
                              className={`text-[11px] px-2 py-1 rounded-md border cursor-pointer ${q === "Alergia" ? "border-red-500/40 text-red-400" : muted}`}
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                        <input
                          value={l.notes}
                          maxLength={160}
                          onChange={(e) => setDraft(selected, draft.map((x) => (x === l ? { ...x, notes: e.target.value } : x)))}
                          placeholder="Ej: sin cebolla, alergia al maní"
                          className={`w-full px-3 py-2 rounded-lg border text-sm ${inputCls}`}
                        />
                      </div>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  disabled={busy}
                  onClick={sendDraft}
                  className={`w-full ${btnPad} rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] ${big} font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2`}
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Enviar a cocina ({draft.reduce((s, l) => s + l.qty, 0)})
                </button>
              </div>
            )}

            {/* Pedido enviado */}
            {batches.length === 0 && draft.length === 0 && (
              <p className={`text-sm ${muted}`}>Toca los platos del menú para armar el pedido.</p>
            )}
            {batches.map(([batchNo, items]) => (
              <div key={batchNo} className="space-y-1.5">
                <p className={`text-[11px] uppercase tracking-wide ${muted}`}>
                  Comanda {batchNo} · {formatTimeBogota(items[0].sent_at)}
                </p>
                {items.map((i) => (
                  <div key={i.id} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${i.status === "listo" ? "bg-emerald-500/10" : ""}`}>
                    <span className={`flex-1 min-w-0 text-sm ${i.status === "anulado" ? "line-through opacity-60" : ""}`}>
                      <strong>{i.qty}×</strong> {i.name}
                      {i.notes && <span className="block text-[11px] text-amber-500">“<Bold text={i.notes} />”</span>}
                    </span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${ITEM_STATUS[i.status].cls}`}>{ITEM_STATUS[i.status].label}</span>
                    {i.status === "listo" && (
                      <button type="button" disabled={busy} onClick={() => setItemStatus(i, "entregado")} className="px-2 py-1 rounded-lg bg-emerald-500 text-[#151D14] text-xs font-semibold cursor-pointer">
                        <Check className="w-3.5 h-3.5 inline" /> Servido
                      </button>
                    )}
                    {(i.status === "en_cocina" || i.status === "preparando" || (user.canManageOperations && i.status !== "anulado")) && (
                      confirmVoid === i.id ? (
                        <button type="button" disabled={busy} onClick={() => setItemStatus(i, "anulado").then(() => setConfirmVoid(null))} className="px-2 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer">
                          ¿Anular?
                        </button>
                      ) : (
                        <button type="button" onClick={() => setConfirmVoid(i.id)} className="p-1 text-red-400 cursor-pointer" aria-label={`Anular ${i.name}`}>
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                ))}
              </div>
            ))}

            <div className={`flex items-center justify-between border-t pt-3 ${muted} border-current/10`}>
              <span className="text-sm">Subtotal</span>
              <span className="text-lg font-semibold text-current">{formatCop(subtotal) === "—" ? "$0" : formatCop(subtotal)}</span>
            </div>

            {!checkout ? (
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button
                  type="button"
                  disabled={busy || subtotal === 0 || draft.length > 0}
                  onClick={() => setCheckout(true)}
                  className={`${btnPad} rounded-xl bg-[#8D996E] text-[#151D14] ${big} font-semibold cursor-pointer disabled:opacity-40 inline-flex items-center justify-center gap-2`}
                >
                  <Receipt className="w-4 h-4" /> Cobrar
                </button>
                {confirmVoid === ticket.id ? (
                  <button type="button" disabled={busy} onClick={voidTicket} className={`${btnPad} rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer`}>
                    Confirmar anular
                  </button>
                ) : (
                  <button type="button" onClick={() => setConfirmVoid(ticket.id)} className={`${btnPad} rounded-xl border text-xs cursor-pointer text-red-400 border-red-500/30`}>
                    Anular mesa
                  </button>
                )}
                {draft.length > 0 && <p className="col-span-2 text-[11px] text-amber-500">Envía o quita lo pendiente antes de cobrar.</p>}
              </div>
            ) : (
              <div className={`rounded-xl border p-3 space-y-3 ${subSurface}`}>
                <div>
                  <p className={`text-xs mb-1.5 ${muted}`}>Propina (voluntaria)</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([["none", "Sin propina"], ["10", "10% sugerido"], ["custom", "Otro valor"]] as const).map(([k, label]) => (
                      <button key={k} type="button" onClick={() => setTipMode(k)} className={`px-2 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${tipMode === k ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : ""}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                  {tipMode === "custom" && (
                    <input inputMode="numeric" value={tipCustom} onChange={(e) => setTipCustom(e.target.value)} placeholder="Valor en pesos" className={`mt-2 w-full px-3 py-2 rounded-lg border text-sm ${inputCls}`} />
                  )}
                </div>
                <div>
                  <p className={`text-xs mb-1.5 ${muted}`}>Medio de pago</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((k) => (
                      <button key={k} type="button" onClick={() => setPayMethod(k)} className={`px-2 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${payMethod === k ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : ""}`}>
                        {PAYMENT_LABELS[k]}
                      </button>
                    ))}
                  </div>
                  {payMethod === "mixto" && (
                    <div className="mt-2 space-y-1.5">
                      <p className={`text-xs ${muted}`}>¿Cuánto entró por cada medio?</p>
                      {SPLIT_METHODS.map((k) => (
                        <div key={k} className="flex items-center gap-2">
                          <label htmlFor={`split-${k}`} className="text-xs w-28 shrink-0">{PAYMENT_LABELS[k]}</label>
                          <input id={`split-${k}`} inputMode="numeric" value={split[k] || ""} onChange={(e) => setSplit((s) => ({ ...s, [k]: e.target.value }))} placeholder="0" className={`min-w-0 flex-1 px-3 py-2 rounded-lg border text-sm ${inputCls}`} />
                          <button type="button" disabled={splitLeft <= 0} onClick={() => setSplit((s) => ({ ...s, [k]: String(splitOf(k) + splitLeft) }))} className="px-2 py-2 rounded-lg border text-[11px] cursor-pointer disabled:opacity-30">
                            El resto
                          </button>
                        </div>
                      ))}
                      <p className={`text-xs ${splitReady ? "text-emerald-500" : "text-amber-500"}`}>
                        {splitReady ? "Completo." : splitLeft > 0 ? `Faltan ${formatCop(splitLeft)}` : splitLeft < 0 ? `Sobran ${formatCop(-splitLeft)}` : "Reparte entre al menos dos medios."}
                      </p>
                    </div>
                  )}
                </div>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between"><span className={muted}>Subtotal</span><span>{formatCop(subtotal)}</span></div>
                  {tipCop > 0 && <div className="flex justify-between"><span className={muted}>Propina</span><span>{formatCop(tipCop)}</span></div>}
                  <div className="flex justify-between text-lg font-semibold"><span>Total</span><span>{formatCop(total)}</span></div>
                </div>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <button
                    type="button"
                    disabled={busy || !payMethod || !splitReady}
                    onClick={closeTicket}
                    className={`${btnPad} rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] ${big} font-semibold cursor-pointer disabled:opacity-40`}
                  >
                    {busy ? "Registrando..." : "Confirmar cobro"}
                  </button>
                  <button type="button" onClick={() => setCheckout(false)} className={`${btnPad} rounded-xl border text-xs cursor-pointer`}>
                    Volver
                  </button>
                </div>
                {liveItems(ticket).some((i) => i.status === "en_cocina" || i.status === "preparando") && (
                  <p className="text-[11px] text-amber-500">Ojo: todavía hay platos en cocina.</p>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {ticket && draft.length > 0 && (
        <div className={`fixed inset-x-0 bottom-0 z-30 p-3 ${kiosk ? "lg:hidden" : "xl:hidden"}`}>
          <button
            type="button"
            disabled={busy}
            onClick={sendDraft}
            className="w-full py-4 rounded-2xl shadow-2xl bg-[#A45D41] text-[#F5F2ED] text-base font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <Send className="w-5 h-5" /> Enviar a cocina · {tableLabel(ticket.table_no)} ({draft.reduce((n, l) => n + l.qty, 0)})
          </button>
        </div>
      )}

      {/* Cobradas hoy */}
      {state.today.closed.length > 0 && (
        <section className={`rounded-2xl border ${surface}`}>
          <button type="button" onClick={() => setShowClosed((v) => !v)} className="w-full px-4 py-3 flex items-center justify-between cursor-pointer">
            <span className="text-sm font-semibold">Cobradas hoy ({state.today.closed.length})</span>
            <span className={`flex items-center gap-3 text-xs ${muted}`}>
              {(Object.entries(state.today.byMethod) as [PaymentMethod, number][]).map(([k, v]) => (
                <span key={k}>{PAYMENT_LABELS[k] || k}: {formatCop(v)}</span>
              ))}
              <ChevronDown className={`w-4 h-4 transition-transform ${showClosed ? "rotate-180" : ""}`} />
            </span>
          </button>
          {showClosed && (
            <div className="px-4 pb-4 space-y-1.5">
              {state.today.closed.map((c) => (
                <div key={c.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${subSurface}`}>
                  <span className="font-semibold">{tableLabel(c.table_no)}</span>
                  <span className={muted}>{formatDateTimeBogota(c.closed_at)} · {c.closed_by_name}</span>
                  <span>{PAYMENT_LABELS[c.payment_method] || c.payment_method}</span>
                  <span className="font-semibold">{formatCop(c.total_cop)}{c.tip_cop > 0 && <span className={`font-normal ${muted}`}> (propina {formatCop(c.tip_cop)})</span>}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
