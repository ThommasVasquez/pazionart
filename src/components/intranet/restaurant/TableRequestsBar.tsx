"use client";

import Bold from "../Bold";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Hand, Home, Loader2, Printer, QrCode, Receipt, RefreshCw, Smartphone, Tablet, X } from "lucide-react";
import { formatCop, intranetFetch } from "@/lib/intranet";
import { ding, tableLabel, type TableRequest } from "@/lib/restaurantService";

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
              <span className="px-2.5 py-1 rounded-lg bg-[#A45D41] text-[#F5F2ED] text-sm font-bold shrink-0">{tableLabel(r.tableNo)}</span>
              <div className="flex-1 min-w-[12rem] text-sm">
                <p className="font-semibold flex items-center gap-1.5"><Icon className="w-4 h-4" /> {KIND[r.kind].label}{r.guestName && ` · ${r.guestName}`} <span className="text-xs font-normal opacity-60">{minutesAgo(r.createdAt)}</span></p>
                {r.items.length > 0 && (
                  <p className="text-xs mt-0.5">
                    {r.items.map((i) => `${i.qty}× ${i.name}${i.notes ? ` (${i.notes})` : ""}`).join(" · ")} · <b>{formatCop(total)}</b>
                  </p>
                )}
                {r.notes && <p className="text-xs mt-0.5 italic">“<Bold text={r.notes} />”</p>}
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

interface ChaletTablet {
  tableNo: number;
  label: string;
  url: string;
  occupied: boolean;
  img: string;
}
interface ChaletSettings {
  enabled: boolean;
  open: string;
  close: string;
  requireStay: boolean;
}

/** Tablets de los chalets: enlace de cada una, horario de pedidos y pausa. */
function ChaletTablets({ chalets, settings, onSaved, onRotate }: { chalets: ChaletTablet[]; settings: ChaletSettings; onSaved: (s: ChaletSettings) => void; onRotate: (n: number, label: string) => void }) {
  const [draft, setDraft] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const dirty = draft.open !== settings.open || draft.close !== settings.close || draft.requireStay !== settings.requireStay || draft.enabled !== settings.enabled;

  const save = async (next: ChaletSettings) => {
    setBusy(true);
    setMsg(null);
    try {
      const d = await intranetFetch<{ chaletSettings: ChaletSettings }>("/api/restaurant/service/chalet-settings", { method: "POST", body: JSON.stringify(next) });
      setDraft(d.chaletSettings);
      onSaved(d.chaletSettings);
      setMsg("Guardado");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const copy = async (c: ChaletTablet) => {
    await navigator.clipboard?.writeText(c.url).catch(() => {});
    setCopied(c.tableNo);
    window.setTimeout(() => setCopied(null), 1800);
  };

  return (
    <section className="rounded-xl border border-[#A45D41]/40 bg-[#A45D41]/10 p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold flex items-center gap-2"><Tablet className="w-4 h-4 text-[#D48B6A]" /> Tablets de los chalets</p>
          <p className="text-xs text-[#F5F2ED]/60 max-w-md">Los pedidos llegan directo a Comandas marcados con 🏡. El mesero de turno recibe aviso cuando están listos, los lleva y cobra al entregar.</p>
          <p className="text-xs text-[#F5F2ED]/60 max-w-md mt-1">De lunes a viernes ven el Menú del día; fines de semana y festivos, la carta de fin de semana. Cada pedido suma el «Domicilio al chalet» (su valor se cambia en Recetas y costos).</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => save({ ...draft, enabled: !settings.enabled })}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50 ${settings.enabled ? "bg-emerald-500 text-[#151D14]" : "bg-[#F5F2ED]/10 text-[#F5F2ED]/70 border border-[#F5F2ED]/20"}`}
          aria-pressed={settings.enabled}
        >
          {settings.enabled ? "Recibiendo pedidos" : "Pedidos en pausa"}
        </button>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        {chalets.map((c) => (
          <div key={c.tableNo} className="rounded-xl bg-white text-[#1A2219] p-3 text-center space-y-1.5">
            <p className="font-bold flex items-center justify-center gap-1.5"><Home className="w-4 h-4 text-[#A45D41]" /> {c.label.replace("Chalet ", "")}</p>
            <p className={`text-[11px] font-semibold ${c.occupied ? "text-emerald-700" : "text-[#1A2219]/45"}`}>{c.occupied ? "Con huéspedes hoy" : "Sin huéspedes hoy"}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.img} alt={`Código para configurar la tablet de ${c.label}`} className="w-full max-w-[150px] mx-auto" />
            <div className="flex justify-center gap-3 text-[11px]">
              <button type="button" onClick={() => copy(c)} className="inline-flex items-center gap-1 text-[#1A2219]/70 hover:text-[#A45D41] cursor-pointer">
                {copied === c.tableNo ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copied === c.tableNo ? "Copiado" : "Copiar enlace"}
              </button>
              <button type="button" onClick={() => onRotate(c.tableNo, c.label)} className="inline-flex items-center gap-1 text-[#1A2219]/50 hover:text-[#A45D41] cursor-pointer">
                <RefreshCw className="w-3 h-3" /> Cambiar
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="space-y-1">
          <span className="block text-xs text-[#F5F2ED]/60">Reciben pedidos desde</span>
          <input type="time" value={draft.open} onChange={(e) => setDraft({ ...draft, open: e.target.value })} className="rounded-lg border border-[#F5F2ED]/20 bg-black/20 px-2.5 py-1.5" />
        </label>
        <label className="space-y-1">
          <span className="block text-xs text-[#F5F2ED]/60">hasta</span>
          <input type="time" value={draft.close} onChange={(e) => setDraft({ ...draft, close: e.target.value })} className="rounded-lg border border-[#F5F2ED]/20 bg-black/20 px-2.5 py-1.5" />
        </label>
        <label className="flex items-center gap-2 pb-2 cursor-pointer">
          <input type="checkbox" checked={draft.requireStay} onChange={(e) => setDraft({ ...draft, requireStay: e.target.checked })} className="accent-[#A45D41] w-4 h-4" />
          <span className="text-xs">Solo con reserva activa ese día</span>
        </label>
        {dirty && (
          <button type="button" disabled={busy} onClick={() => save(draft)} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#A45D41] text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
          </button>
        )}
        {msg && <span className="text-xs text-[#F5F2ED]/60 pb-2">{msg}</span>}
      </div>

      <details className="text-xs text-[#F5F2ED]/70">
        <summary className="cursor-pointer font-semibold text-[#F5F2ED]/85">Cómo dejar la tablet lista</summary>
        <ol className="list-decimal pl-5 mt-2 space-y-1">
          <li>En la tablet, escanea el código del chalet con la cámara (o abre el enlace copiado).</li>
          <li>Instálala como app: en iPad, Compartir → «Agregar a inicio»; en Android, menú ⋮ → «Instalar app». La tablet recuerda su chalet.</li>
          <li>Déjala fija en la carta: en iPad activa Ajustes → Accesibilidad → «Acceso guiado» y tres toques al botón lateral; en Android, «Fijar pantalla» en Ajustes → Seguridad.</li>
          <li>Déjala cargando en su base. Si una tablet se pierde, toca «Cambiar» y el enlace viejo deja de servir.</li>
        </ol>
      </details>
    </section>
  );
}

/** Códigos QR para imprimir y poner en cada mesa. */
export function QrCodesButton({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const [tables, setTables] = useState<{ tableNo: number; url: string; img: string }[] | null>(null);
  const [chalets, setChalets] = useState<ChaletTablet[]>([]);
  const [chaletSettings, setChaletSettings] = useState<ChaletSettings | null>(null);
  const [publicUrl, setPublicUrl] = useState("");
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const qr = (url: string) => QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#1A2219", light: "#FFFFFF" } });
    intranetFetch<{ tables: { tableNo: number; url: string }[]; chalets?: Omit<ChaletTablet, "img">[]; chaletSettings?: ChaletSettings; publicUrl: string }>("/api/restaurant/service/qr")
      .then(async (d) => {
        const withImg = await Promise.all(d.tables.map(async (t) => ({ ...t, img: await qr(t.url) })));
        const chaletImgs = await Promise.all((d.chalets || []).map(async (c) => ({ ...c, img: await qr(c.url) })));
        if (active) {
          setTables(withImg);
          setChalets(chaletImgs);
          setChaletSettings(d.chaletSettings || null);
          setPublicUrl(d.publicUrl);
        }
      })
      .catch((e) => active && setError((e as Error).message));
    return () => {
      active = false;
    };
  }, [open, tick]);

  const rotate = async (n: number, label?: string) => {
    if (!window.confirm(label ? `¿Cambiar el enlace de ${label}? La tablet tendrá que volver a escanear el código nuevo.` : `¿Cambiar el código de la mesa ${n}? El QR impreso que hay ahora dejará de servir para pedir.`)) return;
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
                {chalets.length > 0 && chaletSettings && <ChaletTablets chalets={chalets} settings={chaletSettings} onSaved={setChaletSettings} onRotate={rotate} />}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
