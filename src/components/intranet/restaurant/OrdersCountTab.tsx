"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ClipboardList,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  MessageCircle,
  PackageCheck,
  Scale,
  ShoppingCart,
  X,
} from "lucide-react";
import {
  REST_CATEGORY_LABELS,
  formatCop,
  formatDateTimeBogota,
  getTodayBogota,
  intranetFetch,
  type PazionartUser,
  type RestIngredient,
  type RestaurantOverviewData,
} from "@/lib/intranet";
import { fmtQty, waNumber, type RestCount, type RestOrder, type RestStyles } from "@/lib/restaurantChef";

interface Props {
  user: PazionartUser;
  styles: RestStyles;
  data: RestaurantOverviewData;
  onInventoryChanged: () => Promise<void>;
}

type View = "pedidos" | "conteo";
const DRAFT_KEY = "pazionart_rest_count_draft";

export default function OrdersCountTab({ user, styles, data, onInventoryChanged }: Props) {
  const { surface, subSurface, muted, inputCls } = styles;
  const [view, setView] = useState<View>("pedidos");
  const [orders, setOrders] = useState<RestOrder[]>([]);
  const [counts, setCounts] = useState<RestCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await intranetFetch<{ ok: boolean; orders: RestOrder[]; counts: RestCount[] }>("/api/restaurant/orders");
      setOrders(res.orders);
      setCounts(res.counts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los pedidos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((c) => (c === msg ? null : c)), 4500);
  };

  const run = async (fn: () => Promise<unknown>, ok: string, inventory = false) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await Promise.all([load(), inventory ? onInventoryChanged() : Promise.resolve()]);
      flash(ok);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const field = `w-full px-3 py-2 rounded-lg border text-sm ${inputCls}`;
  const btn = "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50";
  const primary = `${btn} bg-[#8D996E] text-[#151D14] hover:bg-[#9fab80]`;
  const ghost = `${btn} border ${subSurface}`;
  const card = `rounded-2xl border p-4 sm:p-5 ${surface}`;
  const pendingCounts = counts.filter((c) => c.status === "pendiente").length;

  return (
    <div className="space-y-5">
      <div className="flex gap-1.5">
        {(
          [
            { id: "pedidos", label: "Pedidos a proveedores", icon: ShoppingCart },
            { id: "conteo", label: `Toma física${pendingCounts ? ` (${pendingCounts} por aprobar)` : ""}`, icon: Scale },
          ] as const
        ).map((v) => {
          const Icon = v.icon;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setView(v.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer ${
                view === v.id ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : `${subSurface} ${muted}`
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {v.label}
            </button>
          );
        })}
      </div>

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}
      {notice && <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500">{notice}</div>}

      {loading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Cargando...</span>
        </div>
      ) : view === "pedidos" ? (
        <OrdersView
          user={user}
          data={data}
          orders={orders}
          busy={busy}
          styles={styles}
          field={field}
          primary={primary}
          ghost={ghost}
          card={card}
          run={run}
        />
      ) : (
        <CountView
          user={user}
          ingredients={data.ingredients}
          counts={counts}
          busy={busy}
          styles={styles}
          field={field}
          primary={primary}
          ghost={ghost}
          card={card}
          run={run}
        />
      )}
    </div>
  );
}

type RunFn = (fn: () => Promise<unknown>, ok: string, inventory?: boolean) => Promise<boolean>;

// ===================================================================== pedidos
function suggestedQty(ing: RestIngredient, days: number) {
  const target = ing.effective_daily_usage > 0 ? ing.effective_daily_usage * days : ing.min_stock * 1.5;
  return Math.max(0, Number((target - ing.current_stock).toFixed(2)));
}

function orderText(supplierName: string, lines: { ing: RestIngredient; qty: number }[], expected: string) {
  return [
    `Hola${supplierName ? " " + supplierName : ""}, les escribimos de Pazionart (Restaurante a la Leña, Santa Elena).`,
    "Queremos hacer este pedido:",
    "",
    ...lines.map((l) => `• ${l.ing.name}: ${fmtQty(l.qty)} ${l.ing.unit}`),
    "",
    expected ? `Lo necesitamos para el ${expected}.` : "",
    "¿Nos confirman disponibilidad y valor? ¡Gracias!",
  ]
    .filter((x, i, a) => x !== "" || a[i - 1] !== "")
    .join("\n");
}

function OrdersView({
  user,
  data,
  orders,
  busy,
  styles,
  field,
  primary,
  ghost,
  card,
  run,
}: {
  user: PazionartUser;
  data: RestaurantOverviewData;
  orders: RestOrder[];
  busy: boolean;
  styles: RestStyles;
  field: string;
  primary: string;
  ghost: string;
  card: string;
  run: RunFn;
}) {
  const { muted, subSurface } = styles;
  const [days, setDays] = useState(7);
  const [expected, setExpected] = useState("");
  // Cantidades editadas a mano (por insumo); si no hay, se usa la sugerida.
  const [qtyOverride, setQtyOverride] = useState<Record<string, string>>({});
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);

  const groups = useMemo(() => {
    const bySup = new Map<string, { key: string; supplierId: string | null; name: string; phone: string; days: string; items: RestIngredient[] }>();
    for (const ing of data.ingredients) {
      if (suggestedQty(ing, days) <= 0 && qtyOverride[ing.id] === undefined) continue;
      const sup = data.suppliers.find((s) => s.id === ing.supplier_id);
      const key = sup ? sup.id : "_sin";
      if (!bySup.has(key))
        bySup.set(key, { key, supplierId: sup?.id || null, name: sup?.name || "Sin proveedor asignado", phone: sup?.phone || "", days: sup?.delivery_days || "", items: [] });
      bySup.get(key)!.items.push(ing);
    }
    return [...bySup.values()].sort((a, b) => (a.key === "_sin" ? 1 : b.key === "_sin" ? -1 : a.name.localeCompare(b.name)));
  }, [data, days, qtyOverride]);

  const linesOf = (items: RestIngredient[]) =>
    items
      .filter((ing) => !excluded[ing.id])
      .map((ing) => ({ ing, qty: qtyOverride[ing.id] !== undefined ? Number(qtyOverride[ing.id].replace(",", ".")) || 0 : suggestedQty(ing, days) }))
      .filter((l) => l.qty > 0);

  const send = async (g: (typeof groups)[number]) => {
    const lines = linesOf(g.items);
    if (lines.length === 0) return;
    const text = orderText(g.supplierId ? g.name : "", lines, expected);
    const wa = waNumber(g.phone);
    // Se abre la ventana antes de guardar para que el navegador no la bloquee.
    const win = wa ? window.open("about:blank", "_blank") : null;
    const ok = await run(
      () =>
        intranetFetch("/api/restaurant/orders", {
          method: "POST",
          body: JSON.stringify({
            supplierId: g.supplierId,
            supplierName: g.supplierId ? g.name : "",
            expectedDate: expected,
            items: lines.map((l) => ({ ingredientId: l.ing.id, qty: l.qty })),
          }),
        }),
      wa ? `Pedido a ${g.name} guardado. Se abrió WhatsApp para enviarlo.` : `Pedido guardado. Texto copiado: pégalo donde se lo envías a ${g.name}.`
    );
    if (!ok) {
      win?.close();
      return;
    }
    if (win && wa) {
      win.location.href = `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
    } else {
      try {
        await navigator.clipboard.writeText(text);
      } catch {}
    }
    setQtyOverride((p) => {
      const n = { ...p };
      g.items.forEach((i) => delete n[i.id]);
      return n;
    });
  };

  const copy = async (g: (typeof groups)[number]) => {
    try {
      await navigator.clipboard.writeText(orderText(g.supplierId ? g.name : "", linesOf(g.items), expected));
      setCopied(g.key);
      setTimeout(() => setCopied(null), 2000);
    } catch {}
  };

  const open = orders.filter((o) => o.status === "enviado");
  const closed = orders.filter((o) => o.status !== "enviado");

  return (
    <div className="space-y-4">
      <section className={card}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-[#8D996E]" />
              Pedido sugerido por proveedor
            </p>
            <p className={`text-xs mt-0.5 ${muted}`}>
              Calculado con el consumo diario y el stock actual para cubrir {days} días. Ajusta cantidades, quita lo que no necesites y envíalo por WhatsApp.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[3, 7, 10, 14].map((d) => (
              <button key={d} type="button" onClick={() => setDays(d)} className={days === d ? primary : ghost}>
                {d} días
              </button>
            ))}
            <label className={`text-xs ${muted} inline-flex items-center gap-1.5`}>
              Para el
              <input type="date" value={expected} min={getTodayBogota()} onChange={(e) => setExpected(e.target.value)} className={`${field} !w-auto !py-1.5`} />
            </label>
          </div>
        </div>
      </section>

      {groups.length === 0 ? (
        <section className={card}>
          <p className="text-xs text-emerald-500 flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" /> Con el stock actual alcanza para {days} días. No hay nada que pedir.
          </p>
        </section>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          {groups.map((g) => {
            const lines = linesOf(g.items);
            const est = lines.reduce((a, l) => a + l.qty * l.ing.avg_cost_cop, 0);
            const wa = waNumber(g.phone);
            return (
              <section key={g.key} className={`${card} min-w-0`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{g.name}</p>
                    <p className={`text-[11px] ${muted}`}>
                      {g.phone || "Sin celular"}
                      {g.days ? ` · entrega: ${g.days}` : ""}
                    </p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums shrink-0">~{formatCop(Math.round(est))}</p>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {g.items.map((ing) => {
                    const sug = suggestedQty(ing, days);
                    const off = excluded[ing.id];
                    return (
                      <li key={ing.id} className={`flex items-center gap-2 p-2 rounded-lg border ${subSurface} ${off ? "opacity-50" : ""}`}>
                        <input
                          type="checkbox"
                          checked={!off}
                          onChange={(e) => setExcluded((p) => ({ ...p, [ing.id]: !e.target.checked }))}
                          className="w-4 h-4 accent-[#8D996E] shrink-0"
                          aria-label={`Incluir ${ing.name}`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">{ing.name}</p>
                          <p className={`text-[10px] ${muted}`}>
                            Hay {fmtQty(ing.current_stock)} {ing.unit} · sugerido {fmtQty(sug)}
                          </p>
                        </div>
                        <input
                          inputMode="decimal"
                          value={qtyOverride[ing.id] ?? String(sug)}
                          onChange={(e) => setQtyOverride((p) => ({ ...p, [ing.id]: e.target.value }))}
                          disabled={off}
                          className={`${field} !w-16 sm:!w-20 !py-1 text-right shrink-0`}
                          aria-label={`Cantidad de ${ing.name}`}
                        />
                        <span className={`text-[11px] w-9 shrink-0 ${muted}`}>{ing.unit}</span>
                      </li>
                    );
                  })}
                </ul>
                <div className="flex flex-wrap justify-end gap-2 mt-3">
                  <button type="button" onClick={() => copy(g)} className={ghost}>
                    {copied === g.key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied === g.key ? "Copiado" : "Copiar texto"}
                  </button>
                  <button type="button" disabled={busy || lines.length === 0} onClick={() => send(g)} className={wa ? `${primary} !bg-[#25D366] !text-[#0b2a16]` : primary}>
                    <MessageCircle className="w-3.5 h-3.5" />
                    {wa ? "Guardar y enviar por WhatsApp" : "Guardar pedido"}
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <section className={card}>
        <p className="text-sm font-semibold flex items-center gap-2">
          <PackageCheck className="w-4 h-4 text-[#8D996E]" />
          Pedidos por recibir ({open.length})
        </p>
        <p className={`text-xs mt-0.5 ${muted}`}>
          Al recibir, escribe lo que llegó y lo que costó: entra al inventario como un mercado y actualiza el costo promedio.
          {!user.canManageOperations && " Recibir pedidos lo hacen Sandra o Sergio."}
        </p>
        {open.length === 0 ? (
          <p className={`text-xs mt-3 ${muted}`}>No hay pedidos pendientes.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {open.map((o) => (
              <OpenOrder key={o.id} order={o} user={user} busy={busy} styles={styles} field={field} primary={primary} ghost={ghost} run={run} />
            ))}
          </ul>
        )}
      </section>

      {closed.length > 0 && (
        <section className={card}>
          <p className="text-sm font-semibold flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#8D996E]" />
            Historial de pedidos
          </p>
          <ul className="mt-3 divide-y divide-current/5 text-xs">
            {closed.map((o) => (
              <li key={o.id} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <strong>{o.supplier_name}</strong> · {o.items.length} insumo(s) · {formatDateTimeBogota(o.created_at)} · {o.created_by_name}
                </span>
                <span className={o.status === "cancelado" ? "text-red-400" : "text-emerald-500"}>
                  {o.status === "cancelado" ? "Cancelado" : `Recibido por ${o.received_by_name}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function OpenOrder({
  order,
  user,
  busy,
  styles,
  field,
  primary,
  ghost,
  run,
}: {
  order: RestOrder;
  user: PazionartUser;
  busy: boolean;
  styles: RestStyles;
  field: string;
  primary: string;
  ghost: string;
  run: RunFn;
}) {
  const { muted, subSurface } = styles;
  const [receiving, setReceiving] = useState(false);
  const [lines, setLines] = useState(() => order.items.map((it) => ({ ...it, rQty: String(it.qty), rTotal: String(it.estCop || "") })));
  const [invoiceRef, setInvoiceRef] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("transferencia");
  const total = lines.reduce((a, l) => a + (Number(l.rTotal) || 0), 0);

  return (
    <li className={`p-3 rounded-xl border ${subSurface} space-y-2`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{order.supplier_name}</p>
          <p className={`text-[11px] ${muted}`}>
            {formatDateTimeBogota(order.created_at)} · {order.created_by_name}
            {order.expected_date ? ` · para el ${order.expected_date}` : ""} · estimado {formatCop(order.est_total_cop)}
          </p>
        </div>
        {!receiving && (
          <div className="flex gap-1.5">
            {user.canManageOperations && (
              <button type="button" onClick={() => setReceiving(true)} className={primary}>
                <PackageCheck className="w-3.5 h-3.5" /> Recibir
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (confirm(`¿Cancelar el pedido a ${order.supplier_name}?`))
                  void run(
                    () => intranetFetch(`/api/restaurant/orders/${encodeURIComponent(order.id)}`, { method: "PATCH", body: JSON.stringify({ status: "cancelado" }) }),
                    "Pedido cancelado."
                  );
              }}
              className={`${ghost} !text-red-400`}
            >
              <X className="w-3.5 h-3.5" /> Cancelar
            </button>
          </div>
        )}
      </div>
      {!receiving ? (
        <p className="text-xs">{order.items.map((i) => `${i.ingredientName} ${fmtQty(i.qty)} ${i.unit}`).join(" · ")}</p>
      ) : (
        <form
          className="space-y-2"
          onSubmit={async (ev) => {
            ev.preventDefault();
            const ok = await run(
              () =>
                intranetFetch(`/api/restaurant/orders/${encodeURIComponent(order.id)}/receive`, {
                  method: "POST",
                  body: JSON.stringify({
                    invoiceRef,
                    paymentMethod,
                    items: lines.map((l) => ({ ingredientId: l.ingredientId, qty: Number(l.rQty.replace(",", ".")) || 0, totalCop: Number(l.rTotal) || 0 })),
                  }),
                }),
              `Pedido de ${order.supplier_name} recibido e ingresado al inventario.`,
              true
            );
            if (ok) setReceiving(false);
          }}
        >
          <div className={`grid grid-cols-[1fr_5rem_7rem] gap-2 text-[10px] uppercase tracking-wide font-semibold ${muted}`}>
            <span>Insumo</span>
            <span className="text-right">Llegó</span>
            <span className="text-right">Valor total $</span>
          </div>
          {lines.map((l, i) => (
            <div key={l.ingredientId} className="grid grid-cols-[1fr_5rem_7rem] gap-2 items-center">
              <span className="text-xs truncate">
                {l.ingredientName} <span className={muted}>({l.unit}, pedido {fmtQty(l.qty)})</span>
              </span>
              <input
                inputMode="decimal"
                value={l.rQty}
                onChange={(e) => setLines((p) => p.map((x, j) => (j === i ? { ...x, rQty: e.target.value } : x)))}
                className={`${field} !py-1 text-right`}
                aria-label={`Cantidad recibida de ${l.ingredientName}`}
              />
              <input
                inputMode="numeric"
                value={l.rTotal}
                onChange={(e) => setLines((p) => p.map((x, j) => (j === i ? { ...x, rTotal: e.target.value.replace(/\D/g, "") } : x)))}
                className={`${field} !py-1 text-right`}
                aria-label={`Valor pagado por ${l.ingredientName}`}
              />
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} placeholder="N.º de factura" className={`${field} !w-36`} />
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={`${field} !w-auto`}>
              <option value="transferencia">Transferencia</option>
              <option value="efectivo">Efectivo</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="credito">Crédito</option>
            </select>
            <span className="text-sm font-semibold ml-auto tabular-nums">{formatCop(total)}</span>
            <button type="button" onClick={() => setReceiving(false)} className={ghost}>
              Volver
            </button>
            <button type="submit" disabled={busy} className={primary}>
              <Check className="w-3.5 h-3.5" /> Confirmar recepción
            </button>
          </div>
          <p className={`text-[11px] ${muted}`}>
            Recuerda registrar también la recepción sanitaria (temperatura y estado) en Sanidad BPM → Recepción.
          </p>
        </form>
      )}
    </li>
  );
}

// ================================================================= toma física
function CountView({
  user,
  ingredients,
  counts,
  busy,
  styles,
  field,
  primary,
  ghost,
  card,
  run,
}: {
  user: PazionartUser;
  ingredients: RestIngredient[];
  counts: RestCount[];
  busy: boolean;
  styles: RestStyles;
  field: string;
  primary: string;
  ghost: string;
  card: string;
  run: RunFn;
}) {
  const { muted, subSurface } = styles;
  const [category, setCategory] = useState("all");
  const [blind, setBlind] = useState(true);
  const [values, setValues] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      return JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
    } catch {
      return {};
    }
  });
  const [notes, setNotes] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(values));
    } catch {}
  }, [values]);

  const list = ingredients.filter((i) => category === "all" || i.category === category);
  const filled = list.filter((i) => (values[i.id] ?? "").trim() !== "");
  const preview = filled.map((i) => {
    const counted = Number(values[i.id].replace(",", "."));
    const diff = counted - i.current_stock;
    return { i, counted, diff, diffCop: Math.round(diff * i.avg_cost_cop) };
  });
  const previewValue = preview.reduce((a, p) => a + p.diffCop, 0);
  const pending = counts.filter((c) => c.status === "pendiente");
  const done = counts.filter((c) => c.status !== "pendiente");
  const categories = [...new Set(ingredients.map((i) => i.category))];

  return (
    <div className="space-y-4">
      {pending.length > 0 && (
        <section className={card}>
          <p className="text-sm font-semibold flex items-center gap-2">
            <Scale className="w-4 h-4 text-amber-500" />
            Tomas físicas por aprobar
          </p>
          <ul className="mt-3 space-y-3">
            {pending.map((c) => (
              <li key={c.id} className={`p-3 rounded-xl border ${subSurface} space-y-2`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs">
                    <strong>{c.scope_label}</strong> · contó {c.created_by_name} · {formatDateTimeBogota(c.created_at)}
                    {c.notes ? ` · ${c.notes}` : ""}
                  </p>
                  <span className={`text-sm font-semibold tabular-nums ${c.diff_value_cop < 0 ? "text-red-400" : "text-emerald-500"}`}>
                    {c.diff_value_cop < 0 ? "−" : "+"}
                    {formatCop(Math.abs(c.diff_value_cop)) || "$0"}
                  </span>
                </div>
                <DiffTable rows={c.items} muted={muted} />
                {user.canManageOperations ? (
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      className={`${ghost} !text-red-400`}
                      onClick={() =>
                        confirm("¿Descartar esta toma física? No cambia el inventario.") &&
                        void run(() => intranetFetch(`/api/restaurant/counts/${encodeURIComponent(c.id)}/discard`, { method: "POST" }), "Toma física descartada.")
                      }
                    >
                      Descartar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className={primary}
                      onClick={() =>
                        confirm("¿Aplicar? El stock de cada insumo quedará igual a lo contado y se registran ajustes en el Kardex.") &&
                        void run(() => intranetFetch(`/api/restaurant/counts/${encodeURIComponent(c.id)}/apply`, { method: "POST" }), "Inventario ajustado con la toma física.", true)
                      }
                    >
                      <Check className="w-3.5 h-3.5" /> Aprobar y ajustar inventario
                    </button>
                  </div>
                ) : (
                  <p className={`text-[11px] ${muted}`}>Esperando aprobación de Sandra o Sergio.</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={card}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#8D996E]" />
              Nueva toma física
            </p>
            <p className={`text-xs mt-0.5 ${muted}`}>
              Cuenta lo que hay de verdad en bodega y neveras. Lo que escribas se guarda en este dispositivo mientras terminas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${field} !w-auto !py-1.5`}>
              <option value="all">Todo el inventario</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {REST_CATEGORY_LABELS[c] || c}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setBlind((b) => !b)} className={ghost} title="Contar sin ver lo que dice el sistema evita sesgos">
              {blind ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {blind ? "Conteo a ciegas" : "Viendo el sistema"}
            </button>
          </div>
        </div>
        <ul className="mt-4 grid sm:grid-cols-2 gap-2">
          {list.map((i) => {
            const v = values[i.id] ?? "";
            const diff = v.trim() === "" ? null : Number(v.replace(",", ".")) - i.current_stock;
            return (
              <li key={i.id} className={`flex items-center gap-2 p-2 rounded-lg border ${subSurface}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">{i.name}</p>
                  <p className={`text-[10px] ${muted}`}>
                    {REST_CATEGORY_LABELS[i.category] || i.category}
                    {!blind && ` · sistema ${fmtQty(i.current_stock)} ${i.unit}`}
                    {!blind && diff !== null && Number.isFinite(diff) && Math.abs(diff) > 0.0005 && (
                      <span className={diff < 0 ? "text-red-400" : "text-emerald-500"}>
                        {" "}
                        ({diff > 0 ? "+" : ""}
                        {fmtQty(diff)})
                      </span>
                    )}
                  </p>
                </div>
                <input
                  inputMode="decimal"
                  value={v}
                  placeholder="—"
                  onChange={(e) => setValues((p) => ({ ...p, [i.id]: e.target.value }))}
                  className={`${field} !w-20 !py-1 text-right`}
                  aria-label={`Conteo de ${i.name}`}
                />
                <span className={`text-[11px] w-10 ${muted}`}>{i.unit}</span>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notas (opcional)" className={`${field} flex-1 min-w-[12rem]`} />
          <span className={`text-xs ${muted}`}>
            {filled.length} de {list.length} contados
            {!blind && filled.length > 0 && ` · diferencia ${previewValue < 0 ? "−" : "+"}${formatCop(Math.abs(previewValue)) || "$0"}`}
          </span>
          <button type="button" onClick={() => confirm("¿Borrar lo que llevas contado?") && setValues({})} className={ghost}>
            Limpiar
          </button>
          <button
            type="button"
            disabled={busy || filled.length === 0}
            className={primary}
            onClick={async () => {
              const ok = await run(
                () =>
                  intranetFetch("/api/restaurant/counts", {
                    method: "POST",
                    body: JSON.stringify({
                      scopeLabel: category === "all" ? "Todo el inventario" : REST_CATEGORY_LABELS[category] || category,
                      notes,
                      items: preview.map((p) => ({ ingredientId: p.i.id, counted: p.counted })),
                    }),
                  }),
                user.canManageOperations ? "Toma física guardada. Revísala arriba y apruébala." : "Toma física enviada a Sandra y Sergio para aprobación."
              );
              if (ok) {
                setValues({});
                setNotes("");
              }
            }}
          >
            <Check className="w-3.5 h-3.5" /> Enviar conteo
          </button>
        </div>
      </section>

      {done.length > 0 && (
        <section className={card}>
          <p className="text-sm font-semibold">Historial de tomas físicas</p>
          <ul className="mt-3 divide-y divide-current/5 text-xs">
            {done.map((c) => (
              <li key={c.id} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  {formatDateTimeBogota(c.created_at)} · {c.scope_label} · contó {c.created_by_name}
                </span>
                <span className={c.status === "descartado" ? muted : c.diff_value_cop < 0 ? "text-red-400" : "text-emerald-500"}>
                  {c.status === "descartado"
                    ? `Descartada por ${c.reviewed_by_name}`
                    : `Aplicada por ${c.reviewed_by_name} · ${c.diff_value_cop < 0 ? "−" : "+"}${formatCop(Math.abs(c.diff_value_cop)) || "$0"}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function DiffTable({ rows, muted }: { rows: RestCount["items"]; muted: string }) {
  const changed = rows.filter((r) => Math.abs(r.diff) > 0.0005);
  if (changed.length === 0) return <p className="text-xs text-emerald-500">Todo coincide con el sistema.</p>;
  return (
    <div className="overflow-x-auto" data-lenis-prevent>
      <table className="w-full text-xs">
        <thead className={muted}>
          <tr>
            <th className="text-left font-semibold py-1">Insumo</th>
            <th className="text-right font-semibold py-1">Sistema</th>
            <th className="text-right font-semibold py-1">Contado</th>
            <th className="text-right font-semibold py-1">Diferencia</th>
            <th className="text-right font-semibold py-1">Valor</th>
          </tr>
        </thead>
        <tbody>
          {changed.map((r) => (
            <tr key={r.ingredientId} className="border-t border-current/5">
              <td className="py-1">{r.ingredientName}</td>
              <td className="py-1 text-right tabular-nums">
                {fmtQty(r.system)} {r.unit}
              </td>
              <td className="py-1 text-right tabular-nums">{fmtQty(r.counted)}</td>
              <td className={`py-1 text-right tabular-nums ${r.diff < 0 ? "text-red-400" : "text-emerald-500"}`}>
                {r.diff > 0 ? "+" : ""}
                {fmtQty(r.diff)}
              </td>
              <td className={`py-1 text-right tabular-nums ${r.diffCop < 0 ? "text-red-400" : "text-emerald-500"}`}>
                {r.diffCop < 0 ? "−" : "+"}
                {formatCop(Math.abs(r.diffCop)) || "$0"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
