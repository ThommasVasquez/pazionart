"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { CheckCircle2, ChefHat, Clock, Hand, Home, Loader2, Minus, Plus, Receipt, ShoppingBag, X } from "lucide-react";
import LogoTexto from "@/components/LogoTexto";
import { usePreferences } from "@/context/PreferencesContext";
import { getApiBase } from "@/lib/intranet";

interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  available: boolean;
}
interface ChaletOrder {
  id: string;
  createdAt: string;
  status: "en_cocina" | "preparando" | "en_camino" | "entregado" | "anulado";
  items: { name: string; qty: number }[];
  total: number;
}
interface ChaletInfo {
  label: string;
  open: boolean;
  reason: "" | "closed" | "paused" | "no_stay";
  hours: string;
  orders: ChaletOrder[];
}
interface Carta {
  tableNo: number | null;
  canOrder: boolean;
  chalet?: ChaletInfo | null;
  menu: MenuItem[];
  whatsapp: string;
  hours: string;
}
interface Line {
  qty: number;
  notes: string;
}

const CATS: Record<string, { es: string; en: string }> = {
  menu_dia: { es: "Menú del día", en: "Lunch of the day" },
  desayunos: { es: "Desayunos", en: "Breakfast" },
  entradas: { es: "Entradas", en: "Starters" },
  fuertes: { es: "Platos fuertes", en: "Main courses" },
  postres: { es: "Postres", en: "Desserts" },
  bebidas: { es: "Bebidas y vinos", en: "Drinks & wine" },
  eventos: { es: "Grupos y eventos", en: "Groups & events" },
};
/** La tablet de cada chalet recuerda su enlace, por si se abre /carta sin él. */
const CHALET_TOKEN_KEY = "pz_chalet_token";
const STEPS = ["en_cocina", "preparando", "en_camino", "entregado"] as const;
const ORDER = ["menu_dia", "desayunos", "entradas", "fuertes", "postres", "bebidas", "eventos"];

const T = {
  es: {
    table: (n: number) => `Mesa ${n}`,
    browse: "Carta",
    browseNote: "Para pedir desde aquí, escanea el código QR de tu mesa.",
    soldOut: "Agotado",
    add: "Agregar",
    cart: "Tu pedido",
    items: (n: number) => `${n} ${n === 1 ? "plato" : "platos"}`,
    notes: "Indicaciones (término, sin cebolla…)",
    name: "Tu nombre (opcional)",
    orderNotes: "Algo más para el mesero (opcional)",
    send: "Enviar pedido",
    callWaiter: "Llamar al mesero",
    bill: "Pedir la cuenta",
    sent: "¡Pedido enviado!",
    sentNote: "El mesero lo confirma en un momento y pasa a cocina.",
    accepted: (by: string) => `${by ? by + " confirmó" : "Confirmado"}: tu pedido ya está en cocina.`,
    rejected: "El mesero no pudo confirmar tu pedido",
    waiterOk: "Listo, el mesero ya viene.",
    billOk: "Listo, ya te llevan la cuenta.",
    total: "Total",
    tipNote: "La propina es voluntaria y es para el equipo.",
    close: "Cerrar",
    empty: "La carta se está actualizando. Pregúntale al mesero, por favor.",
    error: "No se pudo enviar. Llama al mesero, por favor.",
    chaletTag: "Servicio al chalet",
    payOnDelivery: "Te lo llevamos al chalet. Pagas al recibir: efectivo, tarjeta o transferencia.",
    sendChalet: "Enviar a cocina",
    chaletSent: "¡Listo! Tu pedido ya está en cocina.",
    chaletHours: (h: string) => `Pedidos al chalet: ${h}`,
    closedReason: { closed: (h: string) => `La cocina recibe pedidos al chalet de ${h}. Puedes ver la carta mientras tanto.`, paused: () => "En este momento no estamos recibiendo pedidos al chalet. Puedes ver la carta mientras tanto.", no_stay: () => "Los pedidos se activan durante tu estadía." },
    yourOrders: "Tus pedidos",
    steps: { en_cocina: "En cocina", preparando: "Preparando", en_camino: "En camino", entregado: "Entregado", anulado: "Anulado" },
    ago: (m: number) => (m < 1 ? "ahora" : `hace ${m} min`),
    toPay: "Por pagar al recibir",
  },
  en: {
    table: (n: number) => `Table ${n}`,
    browse: "Menu",
    browseNote: "To order from here, scan the QR code on your table.",
    soldOut: "Sold out",
    add: "Add",
    cart: "Your order",
    items: (n: number) => `${n} ${n === 1 ? "item" : "items"}`,
    notes: "Notes (doneness, no onion…)",
    name: "Your name (optional)",
    orderNotes: "Anything else for the waiter (optional)",
    send: "Send order",
    callWaiter: "Call the waiter",
    bill: "Ask for the bill",
    sent: "Order sent!",
    sentNote: "The waiter will confirm it in a moment and send it to the kitchen.",
    accepted: (by: string) => `${by ? by + " confirmed it" : "Confirmed"}: your order is in the kitchen.`,
    rejected: "The waiter couldn't confirm your order",
    waiterOk: "Done, the waiter is on the way.",
    billOk: "Done, your bill is on the way.",
    total: "Total",
    tipNote: "Tips are voluntary and go to the team.",
    close: "Close",
    empty: "The menu is being updated. Please ask the waiter.",
    error: "Could not send. Please call the waiter.",
    chaletTag: "Chalet room service",
    payOnDelivery: "We bring it to your chalet. Pay on delivery: cash, card or bank transfer.",
    sendChalet: "Send to the kitchen",
    chaletSent: "Done! Your order is in the kitchen.",
    chaletHours: (h: string) => `Chalet orders: ${h}`,
    closedReason: { closed: (h: string) => `The kitchen takes chalet orders from ${h}. Feel free to browse the menu.`, paused: () => "We're not taking chalet orders right now. Feel free to browse the menu.", no_stay: () => "Ordering opens during your stay." },
    yourOrders: "Your orders",
    steps: { en_cocina: "In the kitchen", preparando: "Preparing", en_camino: "On the way", entregado: "Delivered", anulado: "Cancelled" },
    ago: (m: number) => (m < 1 ? "just now" : `${m} min ago`),
    toPay: "To pay on delivery",
  },
};

const cop = (n: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);

function CartaContent() {
  const params = useSearchParams();
  const urlToken = params.get("m") || "";
  // Sin ?m=, la tablet de un chalet usa el enlace que guardó la primera vez.
  const [token] = useState(() => urlToken || (typeof window !== "undefined" ? localStorage.getItem(CHALET_TOKEN_KEY) || "" : ""));
  const { lang, setLang } = usePreferences();
  const L = lang === "en" ? "en" : "es";
  const t = T[L];
  const [data, setData] = useState<Carta | null>(null);
  const [failed, setFailed] = useState(false);
  const [cart, setCart] = useState<Record<string, Line>>({});
  const [showCart, setShowCart] = useState(false);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ id: string; status: string; reason: string; by: string } | null>(null);

  const [tick, setTick] = useState(0);
  const loaded = useRef(false);
  useEffect(() => {
    fetch(`${getApiBase()}/api/public/carta${token ? `?m=${encodeURIComponent(token)}` : ""}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Carta) => {
        loaded.current = true;
        setData(d);
        if (d.chalet && token) localStorage.setItem(CHALET_TOKEN_KEY, token);
      })
      .catch(() => {
        // Si ya cargó, un refresco fallido (señal débil) no borra la carta.
        if (!loaded.current) setFailed(true);
      });
  }, [token, tick]);
  const isChalet = Boolean(data?.chalet);

  // En el chalet, la carta se refresca sola: estado de los pedidos, agotados y horario.
  useEffect(() => {
    if (!isChalet) return;
    const iv = window.setInterval(() => {
      if (document.visibilityState === "visible") setTick((n) => n + 1);
    }, 15000);
    return () => window.clearInterval(iv);
  }, [isChalet]);

  // Sigue el estado del último pedido hasta que el mesero lo confirme o lo rechace.
  useEffect(() => {
    if (!pending || pending.status !== "pendiente") return;
    const iv = window.setInterval(async () => {
      const r = await fetch(`${getApiBase()}/api/public/carta/requests/${pending.id}?m=${encodeURIComponent(token)}`)
        .then((x) => x.json())
        .catch(() => null);
      if (r?.ok && r.status !== "pendiente") setPending({ ...pending, status: r.status, reason: r.reason || "", by: r.by || "" });
    }, 5000);
    return () => window.clearInterval(iv);
  }, [pending, token]);

  useEffect(() => {
    if (!toast) return;
    const tm = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(tm);
  }, [toast]);

  const groups = useMemo(() => {
    const by: Record<string, MenuItem[]> = {};
    for (const m of data?.menu || []) (by[m.category] ||= []).push(m);
    const rank = (c: string) => (ORDER.includes(c) ? ORDER.indexOf(c) : 99);
    return Object.keys(by)
      .sort((a, b) => rank(a) - rank(b))
      .map((c) => ({ cat: c, items: by[c] }));
  }, [data]);
  const byId = useMemo(() => Object.fromEntries((data?.menu || []).map((m) => [m.id, m])), [data]);
  const count = Object.values(cart).reduce((s, l) => s + l.qty, 0);
  const total = Object.entries(cart).reduce((s, [id, l]) => s + (byId[id]?.price || 0) * l.qty, 0);
  const setQty = (id: string, d: number) =>
    setCart((c) => {
      const q = Math.max(0, Math.min(20, (c[id]?.qty || 0) + d));
      const next = { ...c };
      if (q === 0) delete next[id];
      else next[id] = { qty: q, notes: c[id]?.notes || "" };
      return next;
    });

  const send = async (kind: "pedido" | "mesero" | "cuenta") => {
    setBusy(kind);
    setError(null);
    try {
      const res = await fetch(`${getApiBase()}/api/public/carta/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          m: token,
          kind,
          name,
          notes: kind === "pedido" ? notes : "",
          items: kind === "pedido" ? Object.entries(cart).map(([recipeId, l]) => ({ recipeId, qty: l.qty, notes: l.notes })) : [],
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ok) throw new Error(d.error || t.error);
      if (kind === "pedido" && d.direct) {
        setCart({});
        setNotes("");
        setShowCart(false);
        setToast(t.chaletSent);
        setTick((n) => n + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (kind === "pedido") {
        setCart({});
        setNotes("");
        setShowCart(false);
        setPending({ id: d.id, status: "pendiente", reason: "", by: "" });
      } else setToast(kind === "mesero" ? t.waiterOk : t.billOk);
    } catch (e) {
      const m = e instanceof Error ? e.message : t.error;
      setError(m);
      if (kind !== "pedido") setToast(m);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto text-[#F5F2ED] pb-36">
      <header className="flex flex-col items-center text-center pt-8 pb-6">
        <div className="w-11 h-11 relative mb-2">
          <Image src="/brand/simbolo-pazionart.svg" alt="Pazionart" fill className="object-contain" />
        </div>
        <div className="h-6 flex items-center">
          <LogoTexto className="h-full w-auto" fill="#F5F2ED" />
        </div>
        {data?.chalet ? (
          <>
            <p className="mt-3 text-2xl font-light flex items-center gap-2"><Home className="w-5 h-5 text-[#D48B6A]" /> {data.chalet.label}</p>
            <p className="text-[10px] font-mono tracking-[0.25em] text-[#D48B6A] uppercase mt-1">{t.chaletTag}</p>
          </>
        ) : (
          <p className="text-[10px] font-mono tracking-[0.25em] text-[#D48B6A] uppercase mt-1">{data?.tableNo ? t.table(data.tableNo) : t.browse}</p>
        )}
        <div className="mt-3 inline-flex rounded-full border border-[#F5F2ED]/15 p-0.5 text-[11px] font-mono">
          {(["es", "en"] as const).map((l) => (
            <button key={l} type="button" onClick={() => setLang(l)} className={`px-3 py-1 rounded-full cursor-pointer ${lang === l ? "bg-[#A45D41]" : "text-[#F5F2ED]/60"}`}>
              {l === "es" ? "Español" : "English"}
            </button>
          ))}
        </div>
        {data && !data.canOrder && !data.chalet && <p className="mt-3 text-xs text-[#F5F2ED]/60 px-6">{t.browseNote}</p>}
        {data?.chalet ? (
          <>
            {data.chalet.open ? (
              <p className="mt-4 mx-4 px-4 py-2.5 rounded-2xl bg-[#A45D41]/15 border border-[#A45D41]/35 text-sm text-[#F5F2ED]/85">{t.payOnDelivery}</p>
            ) : (
              <p className="mt-4 mx-4 px-4 py-2.5 rounded-2xl bg-[#F5F2ED]/5 border border-[#F5F2ED]/15 text-sm text-[#F5F2ED]/80 flex items-center gap-2 justify-center">
                <Clock className="w-4 h-4 shrink-0 text-[#D48B6A]" /> {data.chalet.reason ? t.closedReason[data.chalet.reason](data.chalet.hours) : ""}
              </p>
            )}
            <p className="mt-2 text-xs text-[#F5F2ED]/50">{t.chaletHours(data.chalet.hours)}</p>
          </>
        ) : (
          data?.hours && <p className="mt-1 text-xs text-[#F5F2ED]/50">{data.hours}</p>
        )}
      </header>

      {data?.chalet && data.chalet.orders.length > 0 && <ChaletOrders orders={data.chalet.orders} t={t} />}

      {!data && !failed && (
        <div className="flex justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-[#D48B6A]" />
        </div>
      )}
      {(failed || (data && !data.menu.length)) && <p className="text-center text-sm text-[#F5F2ED]/70 px-6">{t.empty}</p>}

      {pending && (
        <div className={`mx-4 mb-4 p-4 rounded-2xl border flex gap-3 ${pending.status === "rechazado" ? "bg-red-500/10 border-red-400/30" : "bg-[#25D366]/10 border-[#25D366]/30"}`} role="status">
          {pending.status === "pendiente" ? (
            <Loader2 className="w-5 h-5 animate-spin text-[#25D366] shrink-0" />
          ) : pending.status === "rechazado" ? (
            <X className="w-5 h-5 text-red-300 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-[#25D366] shrink-0" />
          )}
          <div className="text-sm flex-1">
            {pending.status === "pendiente" ? (
              <>
                <p className="font-medium">{t.sent}</p>
                <p className="text-xs text-[#F5F2ED]/70">{t.sentNote}</p>
              </>
            ) : pending.status === "rechazado" ? (
              <>
                <p className="font-medium">{t.rejected}</p>
                {pending.reason && <p className="text-xs text-[#F5F2ED]/70">{pending.reason}</p>}
              </>
            ) : (
              <p>{t.accepted(pending.by)}</p>
            )}
          </div>
          {pending.status !== "pendiente" && (
            <button type="button" aria-label={t.close} onClick={() => setPending(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {groups.length > 0 && (
        <nav className="sticky top-0 z-10 bg-[#151D14]/95 backdrop-blur border-y border-[#F5F2ED]/10 overflow-x-auto">
          <div className="flex gap-1 px-3 py-2 w-max">
            {groups.map((g) => (
              <a key={g.cat} href={`#c-${g.cat}`} className="px-3 py-1.5 rounded-full text-xs whitespace-nowrap bg-[#F5F2ED]/5 hover:bg-[#A45D41]/30">
                {CATS[g.cat]?.[L] || g.cat}
              </a>
            ))}
          </div>
        </nav>
      )}

      <main className="px-4 space-y-8 mt-6">
        {groups.map((g) => (
          <section key={g.cat} id={`c-${g.cat}`} className="scroll-mt-16">
            <p role="heading" aria-level={2} className="text-xs font-mono uppercase tracking-[0.2em] text-[#D48B6A] mb-3">
              {CATS[g.cat]?.[L] || g.cat}
            </p>
            <ul className="divide-y divide-[#F5F2ED]/10">
              {g.items.map((m) => {
                const line = cart[m.id];
                return (
                  <li key={m.id} className={`py-3 ${m.available ? "" : "opacity-50"}`}>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-[15px]">{m.name}</p>
                        <p className="text-sm text-[#D48B6A]">{m.available ? cop(m.price) : t.soldOut}</p>
                      </div>
                      {data?.canOrder &&
                        m.available &&
                        (line ? (
                          <div className="flex items-center gap-2">
                            <button type="button" aria-label={`− ${m.name}`} onClick={() => setQty(m.id, -1)} className="w-8 h-8 rounded-full border border-[#F5F2ED]/20 flex items-center justify-center cursor-pointer">
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-5 text-center font-semibold" aria-live="polite">
                              {line.qty}
                            </span>
                            <button type="button" aria-label={`+ ${m.name}`} onClick={() => setQty(m.id, 1)} className="w-8 h-8 rounded-full bg-[#A45D41] flex items-center justify-center cursor-pointer">
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setQty(m.id, 1)} aria-label={`${t.add} ${m.name}`} className="px-4 py-1.5 rounded-full border border-[#D48B6A]/50 text-[#D48B6A] text-xs font-mono uppercase tracking-wider cursor-pointer">
                            {t.add}
                          </button>
                        ))}
                    </div>
                    {line && (
                      <input
                        value={line.notes}
                        onChange={(e) => setCart({ ...cart, [m.id]: { ...line, notes: e.target.value } })}
                        placeholder={t.notes}
                        aria-label={`${t.notes}: ${m.name}`}
                        maxLength={120}
                        className="mt-2 w-full rounded-lg border border-[#F5F2ED]/15 bg-black/20 px-3 py-1.5 text-xs placeholder:text-[#F5F2ED]/35 focus:outline-none focus:border-[#D48B6A]"
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {groups.length > 0 && <p className="text-[11px] text-center text-[#F5F2ED]/45 pt-4">{t.tipNote}</p>}
      </main>

      {data?.canOrder && (
        <div className="fixed bottom-0 inset-x-0 z-20 p-3 bg-gradient-to-t from-[#140D0B] via-[#140D0B]/95 to-transparent">
          <div className="max-w-2xl mx-auto space-y-2">
            {count > 0 && (
              <button type="button" onClick={() => setShowCart(true)} className="w-full flex items-center justify-between px-5 py-3.5 rounded-full bg-[#A45D41] font-medium cursor-pointer shadow-lg">
                <span className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5" /> {t.cart} · {t.items(count)}
                </span>
                <span>{cop(total)}</span>
              </button>
            )}
            {!isChalet && <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={busy !== null} onClick={() => send("mesero")} className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-full border border-[#F5F2ED]/20 bg-[#1C1512] text-xs cursor-pointer disabled:opacity-50">
                {busy === "mesero" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Hand className="w-4 h-4" />} {t.callWaiter}
              </button>
              <button type="button" disabled={busy !== null} onClick={() => send("cuenta")} className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-full border border-[#F5F2ED]/20 bg-[#1C1512] text-xs cursor-pointer disabled:opacity-50">
                {busy === "cuenta" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Receipt className="w-4 h-4" />} {t.bill}
              </button>
            </div>}
          </div>
        </div>
      )}

      {showCart && (
        <div className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={t.cart}>
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#1C1512] border border-[#A45D41]/35 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-lg">{t.cart}</p>
              <button type="button" onClick={() => setShowCart(false)} aria-label={t.close} className="p-1.5 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="divide-y divide-[#F5F2ED]/10">
              {Object.entries(cart).map(([id, l]) => (
                <li key={id} className="py-2.5 flex items-center gap-3 text-sm">
                  <span className="flex-1">
                    {l.qty}× {byId[id]?.name}
                    {l.notes && <span className="block text-xs text-[#F5F2ED]/55">{l.notes}</span>}
                  </span>
                  <span>{cop((byId[id]?.price || 0) * l.qty)}</span>
                </li>
              ))}
            </ul>
            <p className="flex justify-between font-semibold">
              <span>{t.total}</span>
              <span>{cop(total)}</span>
            </p>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t.name} aria-label={t.name} maxLength={40} className="w-full rounded-xl border border-[#F5F2ED]/15 bg-black/20 px-3.5 py-2.5 text-sm placeholder:text-[#F5F2ED]/35 focus:outline-none focus:border-[#D48B6A]" />
            {isChalet && <p className="text-xs text-[#F5F2ED]/70 rounded-xl bg-[#A45D41]/12 border border-[#A45D41]/30 px-3.5 py-2.5">{t.payOnDelivery}</p>}
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t.orderNotes} aria-label={t.orderNotes} rows={2} maxLength={300} className="w-full rounded-xl border border-[#F5F2ED]/15 bg-black/20 px-3.5 py-2.5 text-sm placeholder:text-[#F5F2ED]/35 focus:outline-none focus:border-[#D48B6A]" />
            {error && <p className="text-sm text-red-300">{error}</p>}
            <button type="button" disabled={busy !== null || !count} onClick={() => send("pedido")} className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#A45D41] text-xs font-mono uppercase tracking-wider cursor-pointer disabled:opacity-50">
              {busy === "pedido" && <Loader2 className="w-4 h-4 animate-spin" />} {isChalet ? t.sendChalet : t.send}
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className="fixed top-4 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-xl bg-[#F5F2ED] text-[#1A2219] text-sm shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

/** Seguimiento de los pedidos del chalet durante la estadía. */
function ChaletOrders({ orders, t }: { orders: ChaletOrder[]; t: (typeof T)["es"] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(iv);
  }, []);
  const toPay = orders.filter((o) => o.status !== "anulado" && o.status !== "entregado").reduce((s, o) => s + o.total, 0);
  return (
    <section className="mx-4 mb-6 space-y-2" aria-live="polite">
      <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#D48B6A]">{t.yourOrders}</p>
      {orders.map((o) => {
        const idx = STEPS.indexOf(o.status as (typeof STEPS)[number]);
        // Lo ya entregado o anulado queda en una línea, para que lo activo se vea primero.
        if (o.status === "entregado" || o.status === "anulado")
          return (
            <div key={o.id} className="flex items-center gap-3 px-4 py-2 rounded-xl bg-[#F5F2ED]/[0.03] text-xs text-[#F5F2ED]/55">
              {o.status === "entregado" ? <CheckCircle2 className="w-3.5 h-3.5 text-[#25D366] shrink-0" /> : <X className="w-3.5 h-3.5 text-red-300 shrink-0" />}
              <span className="flex-1 truncate">{o.items.map((i) => `${i.qty}× ${i.name}`).join(" · ")}</span>
              <span className="shrink-0">{t.steps[o.status]}</span>
            </div>
          );
        return (
          <div key={o.id} className={`rounded-2xl border p-4 space-y-3 ${o.status === "en_camino" ? "border-[#25D366]/40 bg-[#25D366]/10" : "border-[#F5F2ED]/12 bg-[#F5F2ED]/[0.04]"}`}>
            <div className="flex items-start justify-between gap-3 text-sm">
              <p className="flex-1">{o.items.map((i) => `${i.qty}× ${i.name}`).join(" · ")}</p>
              <p className="text-right shrink-0">
                <span className="block font-semibold">{cop(o.total)}</span>
                <span className="text-[11px] text-[#F5F2ED]/50">{t.ago(Math.max(0, Math.round((now - Date.parse(o.createdAt)) / 60000)))}</span>
              </p>
            </div>
            <ol className="grid grid-cols-4 gap-1.5">
              {STEPS.map((st, i) => (
                <li key={st} className="space-y-1">
                  <span className={`block h-1.5 rounded-full ${i <= idx ? (st === "en_camino" || st === "entregado" ? "bg-[#25D366]" : "bg-[#D48B6A]") : "bg-[#F5F2ED]/12"} ${i === idx && idx < 3 ? "animate-pulse" : ""}`} />
                  <span className={`flex items-center gap-1 text-[11px] ${i === idx ? "text-[#F5F2ED] font-semibold" : "text-[#F5F2ED]/45"}`}>
                    {i === idx && st === "preparando" && <ChefHat className="w-3 h-3" />}
                    {i === idx && st === "entregado" && <CheckCircle2 className="w-3 h-3 text-[#25D366]" />}
                    {t.steps[st]}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        );
      })}
      {toPay > 0 && (
        <p className="flex justify-between text-sm px-1 pt-1">
          <span className="text-[#F5F2ED]/60">{t.toPay}</span>
          <span className="font-semibold">{cop(toPay)}</span>
        </p>
      )}
    </section>
  );
}

export default function CartaPage() {
  return (
    <div className="min-h-screen w-full bg-[#151D14] relative">
      <Suspense fallback={null}>
        <CartaContent />
      </Suspense>
    </div>
  );
}
