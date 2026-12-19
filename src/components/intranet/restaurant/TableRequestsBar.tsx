"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, Hand, Loader2, Printer, QrCode, Receipt, RefreshCw, Smartphone, X } from "lucide-react";
import { formatCop, intranetFetch } from "@/lib/intranet";
import { ding, type TableRequest } from "@/lib/restaurantService";

const KIND: Record<TableRequest["kind"], { label: string; icon: typeof Hand }> = {
  pedido: { label: "Pedido", icon: Smartphone },
  mesero: { label: "Llama al mesero", icon: Hand },
  cuenta: { label: "Pide la cuenta", icon: Receipt },
};

function minutesAgo(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return m < 1 ? "ahora" : `hace ${m} min`;
}

/** Solicitudes que llegan desde la carta QR de cada mesa. */
export function TableRequestsBar({ requests, onChanged, onOpenTable }: { requests: TableRequest[]; onChanged: () => void; onOpenTable: (n: number) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    const ids = new Set(requests.map((r) => r.id));
    if (seen.current && [...ids].some((id) => !seen.current!.has(id))) ding("nuevo");
    seen.current = ids;
  }, [requests]);

  const act = async (r: TableRequest, action: "aceptar" | "rechazar" | "atendido") => {
    let reason = "";
    if (action === "rechazar") {
      const v = window.prompt("¿Por qué? (lo verá el cliente; opcional)", "");
      if (v === null) return;
      reason = v;
    }
    setBusy(r.id);
    setError(null);
    try {
      await intranetFetch(`/api/restaurant/service/requests/${r.id}`, { method: "POST", body: JSON.stringify({ action, reason }) });
      if (action === "aceptar") onOpenTable(r.tableNo);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!requests.length) return null;
  return (
    <div className="p-3 rounded-xl border border-[#A45D41]/45 bg-[#A45D41]/12 space-y-2">
      <p className="text-sm font-semibold text-[#A45D41] flex items-center gap-2"><Smartphone className="w-4 h-4 animate-pulse" /> Desde la carta QR</p>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <ul className="space-y-2">
        {requests.map((r) => {
          const Icon = KIND[r.kind].icon;
          const total = r.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
          return (
            <li key={r.id} className="flex flex-wrap items-start gap-3 p-2.5 rounded-lg bg-black/10">
              <span className="px-2.5 py-1 rounded-lg bg-[#A45D41] text-[#F5F2ED] text-sm font-bold shrink-0">Mesa {r.tableNo}</span>
              <div className="flex-1 min-w-[12rem] text-sm">
                <p className="font-semibold flex items-center gap-1.5"><Icon className="w-4 h-4" /> {KIND[r.kind].label}{r.guestName && ` · ${r.guestName}`} <span className="text-xs font-normal opacity-60">{minutesAgo(r.createdAt)}</span></p>
                {r.items.length > 0 && (
                  <p className="text-xs mt-0.5">
                    {r.items.map((i) => `${i.qty}× ${i.name}${i.notes ? ` (${i.notes})` : ""}`).join(" · ")} · <b>{formatCop(total)}</b>
                  </p>
                )}
                {r.notes && <p className="text-xs mt-0.5 italic">“{r.notes}”</p>}
              </div>
              <div className="flex gap-1.5 shrink-0">
                {r.kind === "pedido" ? (
                  <>
                    <button type="button" disabled={busy === r.id} onClick={() => act(r, "aceptar")} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50">
                      {busy === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Enviar a cocina
                    </button>
                    <button type="button" disabled={busy === r.id} onClick={() => act(r, "rechazar")} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-500/40 text-red-400 text-xs font-semibold cursor-pointer">
                      <X className="w-3.5 h-3.5" /> Rechazar
                    </button>
                  </>
                ) : (
                  <button type="button" disabled={busy === r.id} onClick={() => { void act(r, "atendido"); if (r.kind === "cuenta") onOpenTable(r.tableNo); }} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-[#151D14] text-xs font-semibold cursor-pointer">
                    <Check className="w-3.5 h-3.5" /> Atendido
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Códigos QR para imprimir y poner en cada mesa. */
export function QrCodesButton({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const [tables, setTables] = useState<{ tableNo: number; url: string; img: string }[] | null>(null);
  const [publicUrl, setPublicUrl] = useState("");
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    intranetFetch<{ tables: { tableNo: number; url: string }[]; publicUrl: string }>("/api/restaurant/service/qr")
      .then(async (d) => {
        const withImg = await Promise.all(d.tables.map(async (t) => ({ ...t, img: await QRCode.toDataURL(t.url, { margin: 1, width: 360, color: { dark: "#1A2219", light: "#FFFFFF" } }) })));
        if (active) {
          setTables(withImg);
          setPublicUrl(d.publicUrl);
        }
      })
      .catch((e) => active && setError((e as Error).message));
    return () => {
      active = false;
    };
  }, [open, tick]);

  const rotate = async (n: number) => {
    if (!window.confirm(`¿Cambiar el código de la mesa ${n}? El QR impreso que hay ahora dejará de servir para pedir.`)) return;
    await intranetFetch(`/api/restaurant/service/qr/${n}/rotate`, { method: "POST" }).catch((e) => setError((e as Error).message));
    setTick((t) => t + 1);
  };

  const print = () => {
    if (!tables) return;
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) return;
    const cards = tables
      .map((t) => `<div class="c"><p class="m">Mesa ${t.tableNo}</p><img src="${t.img}" alt=""><p class="t">Escanea para ver la carta y pedir</p><p class="e">Scan to see the menu and order</p></div>`)
      .join("");
    w.document.write(`<!doctype html><html><head><title>Códigos QR · Pazionart</title><style>body{font-family:Arial,sans-serif;margin:0;padding:16px;color:#1A2219}.g{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}.c{border:2px solid #A45D41;border-radius:16px;padding:16px;text-align:center;break-inside:avoid}.m{font-size:26px;font-weight:bold;margin:0 0 8px}img{width:220px;height:220px}.t{margin:8px 0 0;font-size:15px}.e{margin:2px 0 0;font-size:12px;color:#666}</style></head><body><div class="g">${cards}</div><script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <QrCode className="w-4 h-4" /> Códigos QR
      </button>
      {open && (
        <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Códigos QR de las mesas">
          <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold font-sans">Carta QR de las mesas</p>
                <p className="text-xs text-[#F5F2ED]/55">Cada código abre la carta con el número de su mesa y deja pedir. La carta sola, sin pedir, está en {publicUrl.replace("https://", "")}.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
            {!tables ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {tables.map((t) => (
                    <div key={t.tableNo} className="rounded-xl bg-white text-[#1A2219] p-3 text-center space-y-1">
                      <p className="font-bold">Mesa {t.tableNo}</p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={t.img} alt={`Código QR de la mesa ${t.tableNo}`} className="w-full max-w-[180px] mx-auto" />
                      <button type="button" onClick={() => rotate(t.tableNo)} className="inline-flex items-center gap-1 text-[11px] text-[#1A2219]/60 hover:text-[#A45D41] cursor-pointer"><RefreshCw className="w-3 h-3" /> Cambiar código</button>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={print} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] text-white text-sm font-medium cursor-pointer"><Printer className="w-4 h-4" /> Imprimir</button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
