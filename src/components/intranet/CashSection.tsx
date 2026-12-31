"use client";

import Bold from "./Bold";
import ImageViewer from "./ImageViewer";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, FileText, Loader2, LockOpen, Paperclip, Trash2 } from "lucide-react";
import { formatCop, getApiBase, getStoredToken, intranetFetch, type PazionartUser } from "@/lib/intranet";

/** formatCop muestra «—» en cero; aquí el cero también es un dato. */
const cop = (v: number) => (v ? formatCop(v) : "$ 0");
type Method = "efectivo" | "tarjeta" | "transferencia" | "mixto";

interface CashLive {
  restaurant: Record<Method, number>;
  tips: Record<Method, number>;
  shop: { efectivo: number; tarjeta: number; transferencia: number; otros: number };
  /** Ventas registradas sin mesa: se esperan en efectivo. */
  direct?: number;
  /** Abonos de reservas de ese día; negativo si se devolvió o se descontó de una mesa. */
  stays?: { efectivo: number; tarjeta: number; transferencia: number };
  tickets: number;
  shopSales: number;
  expected: Record<Method, number> & { total: number };
  openTables: number[];
}

interface Closing {
  day: string;
  expected: CashLive;
  openingCash: number;
  cashOut: number;
  cashOutNotes: string;
  countedCash: number;
  countedCard: number;
  countedTransfer: number;
  diffCash: number;
  diffCard: number;
  diffTransfer: number;
  diffTotal: number;
  notes: string;
  closedByName: string;
  closedAt: string;
  attachmentCount?: number;
}

interface Attachment {
  id: string;
  day: string;
  fileName: string;
  mime: string;
  size: number;
  note: string;
  uploadedByName: string;
  createdAt: string;
  canDelete: boolean;
}

interface DayData {
  today: string;
  day: string;
  live: CashLive;
  closing: Closing | null;
  canReopen: boolean;
  suggestedOpening: number;
  attachments: Attachment[];
}

// Las fotos se achican antes de subir (más rápido con datos móviles; también convierte HEIC del iPhone).
async function compressPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo leer la foto."))), "image/jpeg", 0.85));
  } catch {
    return file;
  }
}

async function openAttachment(id: string) {
  const win = window.open("", "_blank");
  const res = await fetch(`${getApiBase()}/api/cash/attachments/${id}/file`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) {
    win?.close();
    window.alert("No se pudo abrir la evidencia.");
    return;
  }
  const url = URL.createObjectURL(await res.blob());
  if (win) win.location.href = url;
  else window.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function Evidence({
  day,
  attachments,
  isLight,
  surface,
  muted,
  field,
  onChange,
}: {
  day: string;
  attachments: Attachment[];
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
  onChange: () => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = (ref: React.RefObject<HTMLInputElement | null>) => {
    if (!note.trim()) {
      setErr("Primero escribe qué es (ej.: factura del hielo $12.000).");
      return;
    }
    setErr(null);
    ref.current?.click();
  };

  const [photo, setPhoto] = useState<{ src: string; name: string } | null>(null);
  const closePhoto = useCallback(() => setPhoto(null), []);
  const openPhoto = async (a: Attachment) => {
    setErr(null);
    try {
      const res = await fetch(`${getApiBase()}/api/cash/attachments/${a.id}/file`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
      if (!res.ok) throw new Error("No se pudo abrir la evidencia.");
      setPhoto({ src: URL.createObjectURL(await res.blob()), name: a.note });
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      const body = await compressPhoto(file);
      if (body.size > 10 * 1024 * 1024) throw new Error("El archivo debe pesar menos de 10 MB.");
      const name = body === file ? file.name : file.name.replace(/\.[^.]+$/, "") + ".jpg";
      const q = new URLSearchParams({ day, note: note.trim(), name });
      const res = await fetch(`${getApiBase()}/api/cash/attachments?${q.toString()}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getStoredToken() || ""}` },
        body,
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo subir la evidencia.");
      setNote("");
      onChange();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (photoRef.current) photoRef.current.value = "";
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const remove = async (a: Attachment) => {
    if (!window.confirm(`¿Quitar la evidencia «${a.note}»?`)) return;
    try {
      await intranetFetch(`/api/cash/attachments/${a.id}`, { method: "DELETE" });
      onChange();
    } catch (e) {
      window.alert((e as Error).message);
    }
  };

  const btn = `inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50 ${
    isLight ? "border-[#1A2219]/15" : "border-[#8D996E]/25"
  }`;

  return (
    <div className={`rounded-2xl border p-5 space-y-3 ${surface}`}>
      {photo && <ImageViewer src={photo.src} title={photo.name} onClose={closePhoto} />}
      <div>
        <p className="text-sm font-semibold flex items-center gap-1.5">
          <Paperclip className="w-4 h-4" /> Evidencias
        </p>
        <p className={`text-xs ${muted}`}>Foto o documento de una compra, factura o novedad del día (algo roto, un faltante, un recibo).</p>
      </div>

      {attachments.length > 0 && (
        <div className="divide-y divide-[#8D996E]/12">
          {attachments.map((a) => (
            <div key={a.id} className="py-2 flex items-center justify-between gap-3">
              <button type="button" onClick={() => void (a.mime.startsWith("image/") ? openPhoto(a) : openAttachment(a.id))} className="min-w-0 flex items-center gap-2 text-left cursor-pointer">
                {a.mime === "application/pdf" ? <FileText className="w-4 h-4 shrink-0 text-[#A45D41]" /> : <Camera className="w-4 h-4 shrink-0 text-[#8D996E]" />}
                <span className="min-w-0">
                  <span className="block text-sm truncate underline decoration-[#8D996E]/40"><Bold text={a.note} /></span>
                  <span className={`block text-[11px] ${muted}`}>
                    {a.uploadedByName} ·{" "}
                    {new Date(a.createdAt).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" })}
                  </span>
                </span>
              </button>
              {a.canDelete && (
                <button type="button" onClick={() => void remove(a)} title="Quitar evidencia" className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer shrink-0">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <input value={note} onChange={(ev) => setNote(ev.target.value)} maxLength={200} placeholder="¿Qué es? Ej.: factura del hielo $12.000" className={field} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={() => pick(photoRef)} className={btn}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />} Tomar foto
          </button>
          <button type="button" disabled={busy} onClick={() => pick(fileRef)} className={btn}>
            <FileText className="w-3.5 h-3.5" /> Adjuntar archivo
          </button>
        </div>
        <input ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(ev) => void upload(ev.target.files?.[0])} />
        <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(ev) => void upload(ev.target.files?.[0])} />
        {err && <p className="text-xs text-red-400">{err}</p>}
      </div>
    </div>
  );
}

// En qué se fue el efectivo (igual que CASH_OUT_KINDS en workers/pazionart-auth/accounting.js).
const CASH_OUT_KINDS: Array<[string, string, string]> = [
  ["mercado", "Mercado", "Regístralo también en Restaurante → Mercado, con pago en efectivo."],
  ["cuenta", "Pago de una cuenta por pagar", "Marca el pago también en Cuentas por pagar."],
  ["propinas", "Propinas entregadas al equipo", "El reparto se registra en Nómina → Propinas."],
  ["banco", "Consignación al banco", ""],
  ["gasto", "Gasto menor", "Escribe qué se compró."],
  ["retiro", "Retiro de Dirección", ""],
];
interface CashOut {
  key: number;
  kind: string;
  amount: string;
  note: string;
}

const toNum = (v: string) => Number(v.replace(/\D/g, "")) || 0;

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function dayLabel(iso: string, today: string) {
  if (today && iso === today) return "Hoy";
  if (today && iso === addDays(today, -1)) return "Ayer";
  return new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

function signed(n: number) {
  if (n === 0) return "Cuadra";
  return `${n > 0 ? "Sobran" : "Faltan"} ${formatCop(Math.abs(n))}`;
}

function DiffBadge({ value }: { value: number }) {
  const ok = Math.abs(value) < 1000;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${ok ? "text-emerald-500" : Math.abs(value) < 5000 ? "text-amber-500" : "text-red-400"}`}>
      {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
      {ok ? "Cuadra" : signed(value)}
    </span>
  );
}

export default function CashSection({ user, isLight }: { user: PazionartUser; isLight: boolean }) {
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none tabular-nums ${
    isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]"
  }`;
  const admin = Boolean(user.canManageOperations);

  const [day, setDay] = useState<string | null>(null);
  const [data, setData] = useState<DayData | null>(null);
  const [history, setHistory] = useState<Closing[] | null>(null);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [opening, setOpening] = useState("");
  const [outs, setOuts] = useState<CashOut[]>([]);
  const outKey = useRef(0);
  const [cash, setCash] = useState("");
  const [card, setCard] = useState("");
  const [transfer, setTransfer] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    intranetFetch<DayData>(`/api/cash/day${day ? `?day=${day}` : ""}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
        setOpening((prev) => prev || (d.suggestedOpening ? String(d.suggestedOpening) : ""));
      })
      .catch((e: Error) => active && setError(e.message));
    if (admin)
      intranetFetch<{ closings: Closing[] }>("/api/cash/history")
        .then((d) => active && setHistory(d.closings))
        .catch(() => active && setHistory([]));
    return () => {
      active = false;
    };
  }, [day, tick, admin]);

  const changeDay = (d: string) => {
    setData(null);
    setCash("");
    setCard("");
    setTransfer("");
    setNotes("");
    setOuts([]);
    setDay(d);
  };

  const live = data?.live;
  const e = live?.expected;
  const cashOut = outs.reduce((a, o) => a + toNum(o.amount), 0);
  const setOut = (key: number, patch: Partial<CashOut>) => setOuts((list) => list.map((o) => (o.key === key ? { ...o, ...patch } : o)));
  const expectedCash = e ? toNum(opening) + e.efectivo - cashOut : 0;
  const filled = cash !== "" && card !== "" && transfer !== "";
  const diffCash = toNum(cash) - expectedCash;
  const diffTotal = e ? toNum(cash) - toNum(opening) + cashOut + toNum(card) + toNum(transfer) - e.total : 0;

  const close = async () => {
    if (!data) return;
    setBusy(true);
    setError(null);
    try {
      await intranetFetch("/api/cash/close", {
        method: "POST",
        body: JSON.stringify({
          day: data.day,
          openingCash: toNum(opening),
          cashOut,
          cashOuts: outs.map((o) => ({ kind: o.kind, amount: toNum(o.amount), note: o.note })).filter((o) => o.amount > 0),
          countedCash: toNum(cash),
          countedCard: toNum(card),
          countedTransfer: toNum(transfer),
          notes,
        }),
      });
      setTick((t) => t + 1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const reopen = async (d: string) => {
    if (!window.confirm(`¿Reabrir la caja del ${d}? Se borra el arqueo y hay que volver a contar.`)) return;
    await intranetFetch(`/api/cash/close/${d}`, { method: "DELETE" }).catch((err: Error) => window.alert(err.message));
    changeDay(d);
    setTick((t) => t + 1);
  };

  const label = (t: string, hint?: string) => (
    <span className={`block text-[11px] mb-1 ${muted}`}>
      {t}
      {hint && <span className="opacity-70"> · {hint}</span>}
    </span>
  );

  const row = (name: string, value: number, strong = false) => (
    <div className={`flex justify-between text-sm py-1 ${strong ? "font-semibold border-t border-[#8D996E]/15 mt-1 pt-2" : ""}`}>
      <span className={strong ? "" : muted}>{name}</span>
      <span className="tabular-nums">{formatCop(value)}</span>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl">Cierre de caja</h1>
        <p className={`text-sm mt-1 ${muted}`}>Al final del día cuenta el efectivo y revisa el datáfono y las transferencias. La intranet lo compara con lo vendido en mesas y tienda.</p>
      </div>

      {data && (
        <div className="flex flex-wrap items-center gap-2">
          {[data.today, addDays(data.today, -1)].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => changeDay(d)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${data.day === d ? "bg-[#8D996E] border-[#8D996E] text-[#151D14]" : `border-[#8D996E]/25 ${muted}`}`}
            >
              {dayLabel(d, data.today)}
            </button>
          ))}
          {admin && (
            <input
              type="date"
              aria-label="Otro día"
              value={data.day}
              max={data.today}
              onChange={(ev) => ev.target.value && changeDay(ev.target.value)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs ${field.replace("w-full ", "")} ${isLight ? "" : "[color-scheme:dark]"} !w-auto`}
            />
          )}
        </div>
      )}

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}

      {!data || !live || !e ? (
        !error && <Loader2 className="w-4 h-4 animate-spin" />
      ) : data.closing ? (
        <div className={`rounded-2xl border p-5 space-y-4 ${surface}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-lg font-semibold">Caja cerrada · {dayLabel(data.day, data.today)}</p>
              <p className={`text-xs ${muted}`}>
                Por {data.closing.closedByName} a las{" "}
                {new Date(data.closing.closedAt).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" })}
              </p>
            </div>
            <div className="text-right">
              <DiffBadge value={data.closing.diffTotal} />
              {data.canReopen && (
                <button type="button" onClick={() => void reopen(data.day)} className={`mt-1 flex items-center gap-1 text-[11px] underline cursor-pointer ${muted}`}>
                  <LockOpen className="w-3 h-3" /> Reabrir
                </button>
              )}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { name: "Efectivo", counted: data.closing.countedCash, diff: data.closing.diffCash, expected: data.closing.openingCash + data.closing.expected.expected.efectivo - data.closing.cashOut },
              { name: "Tarjeta (datáfono)", counted: data.closing.countedCard, diff: data.closing.diffCard, expected: data.closing.expected.expected.tarjeta },
              { name: "Transferencias", counted: data.closing.countedTransfer, diff: data.closing.diffTransfer, expected: data.closing.expected.expected.transferencia },
            ].map((x) => (
              <div key={x.name} className={`rounded-xl border p-3 ${isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15"}`}>
                <p className={`text-[11px] uppercase tracking-wider ${muted}`}>{x.name}</p>
                <p className="text-lg font-semibold tabular-nums">{formatCop(x.counted)}</p>
                <p className={`text-[11px] ${muted}`}>Esperado {formatCop(x.expected)}</p>
                <DiffBadge value={x.diff} />
              </div>
            ))}
          </div>
          {data.closing.expected.expected.mixto > 0 && (
            <p className={`text-xs ${muted}`}>Incluye {formatCop(data.closing.expected.expected.mixto)} cobrados como pago mixto: por eso se mira la diferencia total.</p>
          )}
          {(data.closing.cashOut > 0 || data.closing.notes) && (
            <div className={`text-xs space-y-1 ${muted}`}>
              {data.closing.cashOut > 0 && (
                <p>
                  Salidas de efectivo: {formatCop(data.closing.cashOut)} · {data.closing.cashOutNotes}
                </p>
              )}
              {data.closing.notes && <p>Nota: <Bold text={data.closing.notes} /></p>}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
          <div className={`rounded-2xl border p-5 ${surface}`}>
            <p className="text-sm font-semibold mb-2">Lo vendido {dayLabel(data.day, data.today).toLowerCase()}</p>
            <p className={`text-xs mb-3 ${muted}`}>
              {live.tickets} {live.tickets === 1 ? "mesa cobrada" : "mesas cobradas"} · {live.shopSales} {live.shopSales === 1 ? "venta" : "ventas"} de tienda
            </p>
            {row("Efectivo (con propinas)", e.efectivo)}
            {row("Tarjeta (con propinas)", e.tarjeta)}
            {row("Transferencia (con propinas)", e.transferencia)}
            {e.mixto > 0 && row("Pago mixto", e.mixto)}
            {row("Total que debe haber", e.total, true)}
            {live.stays && Object.values(live.stays).some(Boolean) && (
              <p className={`text-xs mt-2 ${muted}`}>
                Incluye los pagos de reservas: efectivo {cop(live.stays.efectivo)}, tarjeta {cop(live.stays.tarjeta)}, transferencia {cop(live.stays.transferencia)}.
              </p>
            )}
            {(live.direct || 0) > 0 && (
              <p className={`text-[11px] mt-2 ${muted}`}>El efectivo incluye {formatCop(live.direct || 0)} de ventas registradas sin mesa. Si las pagaron con tarjeta o transferencia, el total igual cuadra.</p>
            )}
            <p className={`text-[11px] mt-2 ${muted}`}>
              Propinas incluidas: {formatCop(live.tips.efectivo + live.tips.tarjeta + live.tips.transferencia + live.tips.mixto)}.
              {live.shop.otros > 0 && ` La tienda además vendió ${formatCop(live.shop.otros)} por Wompi o cargo a chalet, que no pasan por caja.`}
            </p>
            {live.openTables.length > 0 && (
              <p className="mt-3 text-xs text-amber-500 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                Hay mesas abiertas ({live.openTables.join(", ")}). Cóbralas o anúlalas antes de cerrar{data.day === data.today ? "" : " (para días pasados se cierra igual)"}.
              </p>
            )}
          </div>

          <div className={`rounded-2xl border p-5 space-y-4 ${surface}`}>
            <p className="text-sm font-semibold">Arqueo</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="block col-span-2">
                {label("Base con la que abrió la caja")}
                <input inputMode="numeric" value={opening} onChange={(ev) => setOpening(ev.target.value)} placeholder="Ej: 200000" className={field} />
              </label>
              <div className="col-span-2 space-y-2">
                {label("Salidas de efectivo", cashOut ? formatCop(cashOut) : "lo que se sacó de la caja hoy")}
                {outs.map((o) => (
                  <div key={o.key} className={`rounded-xl border p-2.5 space-y-2 ${isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15"}`}>
                    <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_7rem_auto] gap-2 items-center">
                      <select aria-label="En qué se usó" value={o.kind} onChange={(ev) => setOut(o.key, { kind: ev.target.value })} className={`${field} col-span-2 sm:col-span-1`}>
                        {CASH_OUT_KINDS.map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <input aria-label="Valor" inputMode="numeric" value={o.amount} onChange={(ev) => setOut(o.key, { amount: ev.target.value })} placeholder="Valor" className={field} />
                      <button type="button" aria-label="Quitar salida" onClick={() => setOuts((list) => list.filter((x) => x.key !== o.key))} className={`p-2 cursor-pointer ${muted}`}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <input aria-label="Detalle" value={o.note} onChange={(ev) => setOut(o.key, { note: ev.target.value })} placeholder={o.kind === "gasto" ? "¿Qué se compró? Ej: hielo" : "Detalle (opcional)"} className={field} />
                    {CASH_OUT_KINDS.find(([k]) => k === o.kind)?.[2] && <p className={`text-[11px] ${muted}`}>{CASH_OUT_KINDS.find(([k]) => k === o.kind)?.[2]}</p>}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    outKey.current += 1;
                    const key = outKey.current;
                    setOuts((list) => [...list, { key, kind: "mercado", amount: "", note: "" }]);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#8D996E]/30 text-xs font-semibold cursor-pointer"
                >
                  + Agregar salida
                </button>
              </div>
              <label className="block col-span-2">
                {label("Efectivo contado en caja", `debería haber ${formatCop(expectedCash)}`)}
                <input inputMode="numeric" value={cash} onChange={(ev) => setCash(ev.target.value)} className={field} />
              </label>
              <label className="block">
                {label("Cierre del datáfono", `esperado ${formatCop(e.tarjeta)}`)}
                <input inputMode="numeric" value={card} onChange={(ev) => setCard(ev.target.value)} className={field} />
              </label>
              <label className="block">
                {label("Transferencias recibidas", `esperado ${formatCop(e.transferencia)}`)}
                <input inputMode="numeric" value={transfer} onChange={(ev) => setTransfer(ev.target.value)} className={field} />
              </label>
            </div>
            {filled && (
              <div className={`rounded-xl p-3 text-sm flex flex-wrap items-center justify-between gap-2 ${isLight ? "bg-[#F7F5EE]" : "bg-[#151D14]"}`}>
                <span>Efectivo: <DiffBadge value={diffCash} /></span>
                <span>Total: <DiffBadge value={diffTotal} /></span>
              </div>
            )}
            <label className="block">
              {label(filled && Math.abs(diffTotal) >= 1000 ? "Explica la diferencia (obligatorio)" : "Notas")}
              <textarea value={notes} onChange={(ev) => setNotes(ev.target.value)} rows={2} className={field} />
            </label>
            <button
              type="button"
              disabled={busy || !filled}
              onClick={() => void close()}
              className="w-full inline-flex justify-center items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Cerrar caja
            </button>
          </div>
        </div>
      )}

      {data && (
        <Evidence
          day={data.day}
          attachments={data.attachments || []}
          isLight={isLight}
          surface={surface}
          muted={muted}
          field={field}
          onChange={() => setTick((t) => t + 1)}
        />
      )}

      {admin && history && history.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Cierres anteriores</p>
          <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${surface}`}>
            {history.map((c) => (
              <button key={c.day} type="button" onClick={() => changeDay(c.day)} className="w-full text-left px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-[#8D996E]/8">
                <span className="text-sm">
                  <span className="font-semibold">{dayLabel(c.day, data?.today || "")}</span>
                  <span className={`text-xs ${muted}`}>
                    {" "}
                    · {formatCop(c.expected.expected?.total || 0)} vendido · {c.closedByName}
                    {c.attachmentCount ? ` · ${c.attachmentCount} evidencia${c.attachmentCount === 1 ? "" : "s"}` : ""}
                  </span>
                </span>
                <DiffBadge value={c.diffTotal} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
