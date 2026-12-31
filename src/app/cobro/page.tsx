"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, BadgeCheck, Clock, CreditCard, Loader2, MessageCircle, Printer, X } from "lucide-react";
import { getApiBase } from "@/lib/intranet";
import { usePreferences } from "@/context/PreferencesContext";
import { WOMPI_PUBLIC_KEY } from "@/lib/wompiConfig";

interface Doc {
  kind: "cotizacion" | "cuenta"; number: string; customer: string; title: string; notes: string; items: Array<{ d: string; qty: number; price: number }>;
  discount: number; subtotal: number; tax: number; taxLabel: string; total: number; eventDate: string | null; createdOn: string; rev: number; validUntil: string | null; depositPct: number;
  status: "enviada" | "vencida" | "rechazada" | "anulada" | "por_pagar" | "pagada" | "aprobada";
  payments?: Array<{ on: string; amount: number }>; paid?: number; balance?: number; dueDate?: string; overdue?: boolean; depositDue?: number;
}
interface Loaded { doc: Doc; business: { name: string; nit: string; address: string }; online: boolean; minOnline: number }
interface WompiWidget { open: (cb: (r: { transaction?: { id?: string } }) => void) => void }
type WompiWindow = Window & { WidgetCheckout?: new (o: object) => WompiWidget };

const KEEP = "pazionart_cobro";
const WHATSAPP = "573505791093";
const money = (v: number) => "$ " + Math.round(v).toLocaleString("es-CO");
const card = "rounded-2xl border border-[#1A2219]/10 bg-white";
const input = "w-full rounded-xl border border-[#1A2219]/15 bg-white px-4 py-3 text-base focus:outline-none focus:border-[#A45D41]";
const main = "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#A45D41] text-[#F5F2ED] text-sm font-semibold cursor-pointer disabled:opacity-60";
const soft = "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#1A2219]/15 text-sm font-semibold cursor-pointer disabled:opacity-60";

async function api<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(`${getApiBase()}/api/public/cobro${path}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  const d = await res.json().catch(() => ({}));
  if (!res.ok || !d.ok) throw Object.assign(new Error(d.error || "No se pudo conectar. Intenta de nuevo."), { changed: Boolean(d.changed) });
  return d as T;
}

function Billing() {
  const params = useSearchParams();
  const { lang } = usePreferences();
  const en = lang === "en";
  const L = useCallback((es: string, english: string) => (en ? english : es), [en]);
  const day = (iso?: string | null) => (iso ? new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString(en ? "en-US" : "es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");
  const urlToken = params.get("t") || "", txId = params.get("id") || "", preview = params.get("p") === "1";
  const [token, setToken] = useState(urlToken);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<"si" | "no" | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState<string | null>(null);

  const load = useCallback(async (t: string) => {
    try {
      setData(await api<Loaded>(`?t=${encodeURIComponent(t)}${preview ? "&p=1" : ""}`));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [preview]);

  // Al volver de Wompi solo llega el número de la transacción: el link se recuerda en este navegador.
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      let t = urlToken;
      try { t = t || localStorage.getItem(KEEP) || ""; } catch { /* sin almacenamiento */ }
      if (!active) return;
      if (!t) return setError("Abre de nuevo el link que te enviamos.");
      setToken(t);
      await load(t);
      if (!txId) return;
      setPayment("PENDING");
      for (let i = 0; i < 12 && active; i++) {
        const r = await api<{ payment: string; doc: Doc }>("/confirmar", { t, id: txId }).catch(() => null);
        if (!active) return;
        if (r) {
          setData((d) => (d ? { ...d, doc: r.doc } : d));
          setPayment(r.payment || "PENDING");
          if (r.payment && r.payment !== "PENDING") return;
        }
        await new Promise((ok) => setTimeout(ok, 5000));
      }
      if (active) setPayment("SLOW");
    });
    return () => { active = false; };
  }, [urlToken, txId, load]);

  const payable = data?.doc.status === "por_pagar" && data.online;
  useEffect(() => {
    if (!payable || document.getElementById("wompi-widget-script")) return;
    const s = document.createElement("script");
    s.id = "wompi-widget-script";
    s.src = "https://checkout.wompi.co/widget.js";
    s.async = true;
    document.body.appendChild(s);
  }, [payable]);

  const respond = async (approve: boolean) => {
    if (!data) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ doc: Doc }>("/respuesta", { t: token, rev: data.doc.rev, approve, name, note });
      setData({ ...data, doc: r.doc });
      setAnswer(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setMsg((e as Error).message);
      if ((e as { changed?: boolean }).changed) await load(token);
    } finally {
      setBusy(false);
    }
  };
  const pay = async (part: "anticipo" | "saldo") => {
    setBusy(true);
    setMsg(null);
    try {
      const Widget = (window as WompiWindow).WidgetCheckout;
      if (!Widget) throw new Error(L("La ventana de pago todavía está cargando. Intenta en unos segundos.", "The payment window is still loading. Try again in a few seconds."));
      const c = await api<{ reference: string; amountInCents: number; signature: string }>("/pago", { t: token, part, name, email });
      try { localStorage.setItem(KEEP, token); } catch { /* sin almacenamiento */ }
      const back = `${window.location.origin}/cobro`;
      new Widget({ currency: "COP", amountInCents: c.amountInCents, reference: c.reference, publicKey: WOMPI_PUBLIC_KEY, signature: { integrity: c.signature }, redirectUrl: back, customerData: { email: email.trim(), fullName: name.trim() } })
        .open((r) => { if (r?.transaction?.id) window.location.href = `${back}?id=${encodeURIComponent(r.transaction.id)}`; });
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const doc = data?.doc;
  const wa = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(L("Hola, tengo una pregunta sobre", "Hi, I have a question about") + ` ${doc ? [doc.number, doc.title].filter(Boolean).join(" · ") : ""}`)}`;
  const banner = !doc ? null
    : doc.status === "pagada" ? { c: "bg-emerald-50 text-emerald-800", i: BadgeCheck, t: L("¡Todo pagado, gracias!", "All paid, thank you!"), s: L("Recibimos el valor completo.", "We received the full amount.") }
    : doc.status === "por_pagar" ? { c: doc.overdue ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800", i: doc.overdue ? Clock : BadgeCheck, t: doc.kind === "cotizacion" ? L("Cotización aprobada", "Quote approved") : L("Cuenta por pagar", "Amount due"), s: `${doc.overdue ? L("Venció el", "Was due on") : L("Saldo para pagar hasta el", "Balance due by")} ${day(doc.dueDate)}.` }
    : doc.status === "enviada" ? { c: "bg-[#8D996E]/15 text-[#3d4a2c]", i: Clock, t: L("Esperamos tu respuesta", "Awaiting your reply"), s: `${L("Esta cotización vale hasta el", "This quote is valid until")} ${day(doc.validUntil)}.` }
    : doc.status === "vencida" ? { c: "bg-amber-50 text-amber-800", i: Clock, t: L("Esta cotización venció", "This quote has expired"), s: L("Escríbenos y te la actualizamos.", "Message us and we will update it.") }
    : doc.status === "rechazada" ? { c: "bg-amber-50 text-amber-800", i: X, t: L("No aprobaste esta cotización", "You declined this quote"), s: L("Si quieres ajustar algo, escríbenos y la cambiamos.", "If you would like changes, message us and we will adjust it.") }
    : { c: "bg-red-50 text-red-700", i: AlertCircle, t: L("Documento anulado", "Document voided"), s: L("Ya no tiene validez.", "It is no longer valid.") };
  const taxName = doc?.taxLabel === "iva" ? "IVA 19 %" : doc?.taxLabel === "inc" ? L("Impuesto al consumo 8 %", "Consumption tax 8%") : "";
  const canPay = Boolean(payable && doc?.balance && doc.balance >= (data?.minOnline || 0) && payment !== "PENDING" && payment !== "SLOW");

  return (
    <main className="min-h-screen bg-[#F5F2ED] text-[#1A2219] px-4 py-8 sm:py-12 print:bg-white print:py-0">
      <div className="max-w-3xl mx-auto space-y-5">
        <Link href="/" className="block w-fit mx-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-pazionart.svg" alt="Pazionart" className="h-24 w-auto" />
        </Link>
        {error && !doc && <div className="flex gap-3 p-4 rounded-2xl border border-red-500/30 bg-red-50 text-sm text-red-700"><AlertCircle className="w-5 h-5 shrink-0" /> {error}</div>}
        {!doc && !error && <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#A45D41]" />}
        {payment && (
          <div role="status" className={`flex gap-3 p-4 rounded-2xl text-sm ${payment === "APPROVED" ? "bg-emerald-50 text-emerald-800" : payment === "PENDING" || payment === "SLOW" ? "bg-[#8D996E]/15 text-[#3d4a2c]" : "bg-red-50 text-red-700"}`}>
            {payment === "APPROVED" ? <BadgeCheck className="w-5 h-5 shrink-0" /> : payment === "PENDING" ? <Loader2 className="w-5 h-5 shrink-0 animate-spin" /> : payment === "SLOW" ? <Clock className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
            {payment === "APPROVED" ? L("Recibimos tu pago. ¡Gracias!", "We received your payment. Thank you!") : payment === "PENDING" ? L("Estamos confirmando tu pago con el banco. No pagues de nuevo.", "We are confirming your payment with the bank. Please do not pay again.") : payment === "SLOW" ? L("Tu banco todavía no confirma. Apenas lo haga, el pago aparece aquí: vuelve a abrir el link en unos minutos y no pagues de nuevo.", "Your bank has not confirmed yet. The payment will appear here once it does: open the link again in a few minutes and do not pay again.") : L("El pago no pasó y no quedó registrado. Puedes intentarlo de nuevo.", "The payment did not go through and was not recorded. You can try again.")}
          </div>
        )}
        {doc && banner && data && (
          <>
            <div className={`${card} overflow-hidden`}>
              <div className={`flex gap-3 p-4 ${banner.c}`}><banner.i className="w-6 h-6 shrink-0" /><div><p className="font-semibold">{banner.t}</p><p className="text-sm">{banner.s}</p></div></div>
              <div className="p-5 sm:p-7 space-y-6">
                <div className="flex flex-wrap justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-[#1A2219]/55">{doc.kind === "cotizacion" ? L("Cotización", "Quote") : L("Cuenta", "Statement")} {doc.number} · {day(doc.createdOn)}</p>
                    {/* No es <h1>: los títulos del sitio usan la letra manuscrita, que no trae tildes. */}
                    <div role="heading" aria-level={1} className="text-2xl font-semibold break-words">{doc.title}</div>
                    <p className="text-sm text-[#1A2219]/65">{L("Para", "For")} {doc.customer}{doc.eventDate ? ` · ${day(doc.eventDate)}` : ""}</p>
                  </div>
                  <div className="text-xs text-[#1A2219]/55 sm:text-right"><p className="font-semibold text-[#1A2219]">{data.business.name}</p>{data.business.nit && <p>NIT {data.business.nit}</p>}{data.business.address && <p>{data.business.address}</p>}</div>
                </div>
                {doc.items.length > 0 && (
                  <ul className="divide-y divide-[#1A2219]/8 text-sm">
                    {doc.items.map((i, k) => (
                      <li key={k} className="flex justify-between gap-4 py-2.5"><span className="min-w-0"><span className="block break-words">{i.d}</span><span className="text-xs text-[#1A2219]/55">{i.qty.toLocaleString("es-CO")} × {money(i.price)}</span></span><span className="font-medium whitespace-nowrap">{money(i.qty * i.price)}</span></li>
                    ))}
                  </ul>
                )}
                <dl className="ml-auto max-w-xs space-y-1.5 text-sm">
                  {doc.discount > 0 && <div className="flex justify-between"><dt>{L("Descuento", "Discount")}</dt><dd>− {money(doc.discount)}</dd></div>}
                  {doc.tax > 0 && <><div className="flex justify-between"><dt>Subtotal</dt><dd>{money(doc.subtotal)}</dd></div><div className="flex justify-between"><dt>{taxName}</dt><dd>{money(doc.tax)}</dd></div></>}
                  <div className="flex justify-between text-xl font-semibold pt-1.5 border-t border-[#1A2219]/15"><dt>Total</dt><dd>{money(doc.total)}</dd></div>
                  {doc.payments?.map((x, k) => <div key={k} className="flex justify-between text-emerald-700"><dt>{L("Pago del", "Paid on")} {day(x.on)}</dt><dd>− {money(x.amount)}</dd></div>)}
                  {Boolean(doc.paid) && Boolean(doc.balance) && <div className="flex justify-between font-semibold"><dt>{L("Falta", "Balance")}</dt><dd>{money(doc.balance || 0)}</dd></div>}
                  {doc.status === "enviada" && doc.depositPct > 0 && <div className="flex justify-between text-[#1A2219]/65"><dt>{L("Anticipo", "Deposit")} ({doc.depositPct} %)</dt><dd>{money((doc.total * doc.depositPct) / 100)}</dd></div>}
                </dl>
                {doc.notes && <p className="text-sm whitespace-pre-wrap break-words text-[#1A2219]/75 border-t border-[#1A2219]/10 pt-4">{doc.notes}</p>}
              </div>
            </div>

            {doc.status === "enviada" && (
              <div className={`${card} p-5 sm:p-7 space-y-3 print:hidden`}>
                {!answer ? (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button type="button" onClick={() => setAnswer("si")} className={`${main} flex-1`}><BadgeCheck className="w-5 h-5" /> {L("Aprobar cotización", "Approve quote")}</button>
                    <button type="button" onClick={() => setAnswer("no")} className={soft}>{L("No la apruebo", "Decline")}</button>
                  </div>
                ) : (
                  <form onSubmit={(e) => { e.preventDefault(); void respond(answer === "si"); }} className="space-y-3">
                    <p className="font-semibold">{answer === "si" ? `${L("Apruebas", "You approve")} ${money(doc.total)}` : L("¿Qué cambiarías?", "What would you change?")}</p>
                    {answer === "si" && <label className="block text-sm">{L("Tu nombre completo", "Your full name")}<input required minLength={3} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={`${input} mt-1`} /></label>}
                    <label className="block text-sm">{L("Comentario (opcional)", "Comment (optional)")}<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={`${input} mt-1`} /></label>
                    <div className="flex gap-2"><button type="submit" disabled={busy || preview} className={main}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{answer === "si" ? L("Sí, aprobar", "Yes, approve") : L("Enviar respuesta", "Send reply")}</button><button type="button" onClick={() => setAnswer(null)} className={soft}>{L("Volver", "Back")}</button></div>
                    {preview && <p className="text-xs text-[#1A2219]/55">Es la vista previa del equipo: solo el cliente puede responder.</p>}
                  </form>
                )}
              </div>
            )}

            {canPay && (
              <div className={`${card} p-5 sm:p-7 space-y-3 print:hidden`}>
                <p className="font-semibold">{L("Pagar en línea", "Pay online")}</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block text-sm">{L("Tu nombre", "Your name")}<input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={`${input} mt-1`} /></label>
                  <label className="block text-sm">{L("Tu correo", "Your email")}<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} mt-1`} /></label>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  {Boolean(doc.depositDue) && doc.depositDue !== doc.balance && (doc.depositDue || 0) >= data.minOnline && <button type="button" disabled={busy || preview} onClick={() => void pay("anticipo")} className={`${main} flex-1`}><CreditCard className="w-5 h-5" /> {L("Pagar anticipo", "Pay deposit")} {money(doc.depositDue || 0)}</button>}
                  <button type="button" disabled={busy || preview} onClick={() => void pay("saldo")} className={`${Boolean(doc.depositDue) && doc.depositDue !== doc.balance ? soft : main} flex-1`}><CreditCard className="w-5 h-5" /> {L("Pagar", "Pay")} {money(doc.balance || 0)}</button>
                </div>
                <p className="text-xs text-[#1A2219]/55">{L("Pago seguro con Wompi: tarjeta, PSE, Nequi y Bancolombia.", "Secure payment with Wompi: card, PSE, Nequi and Bancolombia.")}</p>
              </div>
            )}
            {msg && <p role="alert" className="text-sm text-red-700">{msg}</p>}
            <div className="flex flex-wrap justify-center gap-2 print:hidden">
              <a href={wa} target="_blank" rel="noreferrer" className={soft}><MessageCircle className="w-4 h-4" /> {L("Preguntar por WhatsApp", "Ask on WhatsApp")}</a>
              <button type="button" onClick={() => window.print()} className={soft}><Printer className="w-4 h-4" /> {L("Imprimir o guardar PDF", "Print or save PDF")}</button>
            </div>
            <p className="text-center text-[11px] text-[#1A2219]/55">{L("Este documento no es una factura electrónica.", "This document is not an electronic invoice.")}</p>
          </>
        )}
      </div>
    </main>
  );
}

export default function CobroPage() {
  return (
    <Suspense fallback={null}>
      <Billing />
    </Suspense>
  );
}
