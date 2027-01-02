"use client";

import { useState, type FormEvent } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { formatDateTimeBogota, getApiBase } from "@/lib/intranet";
import { abrirLlaveIntranet, entregar, firmar, numeroDe, type LlaveIntranet, type Rescate } from "@/lib/sello";

interface Solicitud {
  id: string;
  pub: string;
  status: string;
  name: string;
  phone: string;
  reason: string;
  device: string;
  ip: string;
  place: string;
  notes: string;
  createdAt: string;
  readyAt: string | null;
  closedAt: string | null;
  closedBy: string | null;
}
const ESTADOS: Record<string, string> = { pedida: "Por verificar", aprobada: "Aprobada, en espera", rechazada: "Rechazada", cancelada: "Cancelada", vencida: "Vencida", terminada: "Terminada" };
const PRUEBAS = [
  "Llamé a la empresa a un teléfono que ya tenía guardado, no al de esta solicitud.",
  "La persona me leyó el número de la solicitud y coincide.",
  "Vi en videollamada a la persona con su cédula.",
  "Recibí la Cámara de Comercio reciente y una carta firmada por la representante legal.",
];
const fuerte = "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-default";
const suave = "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#8D996E]/50 hover:bg-[#8D996E]/10 text-sm font-semibold cursor-pointer disabled:opacity-50";
const campo = "w-full rounded-xl border border-[#1A2219]/15 bg-white px-4 py-3 text-base focus:outline-none focus:border-[#A45D41]";

async function api<T>(ruta: string, body?: unknown): Promise<T> {
  const r = await fetch(`${getApiBase()}/api/rescate/${ruta}`, { method: body ? "POST" : "GET", headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  const d = (await r.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!r.ok || !d.ok) throw new Error(d.error || "No se pudo completar.");
  return d;
}
/** Igual que `signed` en el servidor (rescate.js). */
const conFirma = async (k: LlaveIntranet, accion: string, b: { id?: string; pub?: string; robo?: boolean; entrega?: string; notas?: string }) => {
  const ts = Date.now();
  return { ...b, accion, ts, firma: await firmar(k, ["pz-rescate", accion, ts, b.id || "", b.pub || "", b.robo ? "robo" : "", b.entrega || "", b.notas || ""].join("|")) };
};

/** Consola de ENERGYSOFTmedia®: la clave maestra se usa aquí mismo y nunca sale de este navegador. */
export default function ConsolaIntranetPage() {
  const [maestra, setMaestra] = useState("");
  const [llave, setLlave] = useState<LlaveIntranet | null>(null);
  const [rescate, setRescate] = useState<Rescate | null>(null);
  const [items, setItems] = useState<Solicitud[]>([]);
  const [error, setError] = useState("");
  const [espera, setEspera] = useState(false);

  const hacer = async (f: () => Promise<void>) => {
    setError("");
    setEspera(true);
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEspera(false);
    }
  };
  const cargar = async (k: LlaveIntranet) => {
    const d = await api<{ items: Solicitud[]; rescate: Rescate }>("intranet/lista", await conFirma(k, "lista", {}));
    // El número sale de la llave de quien pide: si no cuadra, alguien la cambió.
    const ok = await Promise.all(d.items.map(async (i) => (await numeroDe(i.pub)) === i.id));
    setItems(d.items.filter((_, n) => ok[n]));
    setRescate(d.rescate);
  };
  const entrar = (e: FormEvent) => {
    e.preventDefault();
    void hacer(async () => {
      const k = await abrirLlaveIntranet((await api<{ caja: string }>("intranet")).caja, maestra);
      await cargar(k);
      setLlave(k);
      setMaestra("");
    });
  };
  const decidir = (s: Solicitud, accion: "aprobar" | "rechazar" | "cancelar", notas: string, robo: boolean) =>
    hacer(async () => {
      const entrega = accion === "aprobar" ? await entregar(llave!, rescate!, s.pub) : undefined;
      await api("intranet/decidir", await conFirma(llave!, accion, { id: s.id, pub: s.pub, robo: accion === "aprobar" && robo, entrega, notas }));
      await cargar(llave!);
    });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-semibold flex items-center gap-3"><ShieldCheck className="w-7 h-7 text-[#8D996E]" /> Intranet® · Rescates de Pazionart</h1>
        <p className="text-sm text-[#1A2219]/65 mt-1">Solo ENERGYSOFTmedia®. Aprobar entrega el control de toda la intranet: verifica primero.</p>
      </div>
      {error && <p role="alert" className="p-4 rounded-xl border border-red-500/30 bg-red-50 text-sm text-red-700">{error}</p>}
      {!llave ? (
        <form onSubmit={entrar} className="max-w-xl space-y-3">
          <label className="block text-sm font-semibold space-y-1">
            <span>Clave maestra</span>
            <input type="password" autoComplete="off" spellCheck={false} value={maestra} onChange={(e) => setMaestra(e.target.value)} className={`${campo} font-mono`} />
          </label>
          <button disabled={espera || !maestra} className={fuerte}>{espera && <Loader2 className="w-4 h-4 animate-spin" />} Ver solicitudes</button>
        </form>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 items-start">
          {items.length === 0 && <p className="text-sm">No hay solicitudes.</p>}
          {items.map((s) => <Ficha key={s.id + s.status} s={s} espera={espera} onDecidir={decidir} />)}
        </div>
      )}
    </div>
  );
}

function Ficha({ s, espera, onDecidir }: { s: Solicitud; espera: boolean; onDecidir: (s: Solicitud, a: "aprobar" | "rechazar" | "cancelar", notas: string, robo: boolean) => Promise<void> }) {
  const [hechas, setHechas] = useState<boolean[]>(PRUEBAS.map(() => false));
  const [robo, setRobo] = useState(true);
  const [notas, setNotas] = useState("");
  return (
    <div className="rounded-2xl border border-[#1A2219]/10 bg-white p-6 space-y-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-mono text-2xl font-semibold tracking-wider">{s.id}</p>
        <p className="font-semibold">{ESTADOS[s.status] || s.status}</p>
      </div>
      <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1">
        {[["Nombre", s.name], ["Teléfono", s.phone], ["Qué pasó", s.reason], ["Equipo", s.device], ["Lugar", [s.place, s.ip].filter(Boolean).join(" · ")], ["Pedida", formatDateTimeBogota(s.createdAt)], ["Se entrega", s.readyAt ? formatDateTimeBogota(s.readyAt) : ""], ["Cerrada", s.closedAt ? `${formatDateTimeBogota(s.closedAt)}${s.closedBy ? ` · ${s.closedBy}` : ""}` : ""], ["Verificación", s.notes]].filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="contents"><dt className="text-[#1A2219]/60">{k}</dt><dd className="break-words min-w-0">{v}</dd></div>
        ))}
      </dl>
      {s.status === "pedida" && (
        <>
          <div className="space-y-2">
            {PRUEBAS.map((t, i) => (
              <label key={t} className="flex gap-2 cursor-pointer"><input type="checkbox" checked={hechas[i]} onChange={() => setHechas((h) => h.map((x, n) => (n === i ? !x : x)))} className="mt-0.5 accent-[#A45D41]" /> <span>{t}</span></label>
            ))}
          </div>
          <label className="flex gap-2 cursor-pointer p-3 rounded-xl bg-[#A45D41]/8"><input type="checkbox" checked={robo} onChange={() => setRobo(!robo)} className="mt-0.5 accent-[#A45D41]" /> <span><b>Hubo robo o pérdida.</b> Bloquear ya los equipos anteriores, sin esperar las 24 horas.</span></label>
          <label className="block font-semibold space-y-1"><span>Cómo lo comprobaste (queda en la Bitácora)</span><textarea rows={3} value={notas} onChange={(e) => setNotas(e.target.value)} className={campo} /></label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={espera || !hechas.every(Boolean) || notas.trim().length < 10} onClick={() => void onDecidir(s, "aprobar", notas.trim(), robo)} className={fuerte}>Aprobar</button>
            <button type="button" disabled={espera} onClick={() => void onDecidir(s, "rechazar", notas.trim(), false)} className={suave}>Rechazar</button>
          </div>
        </>
      )}
      {s.status === "aprobada" && <button type="button" disabled={espera} onClick={() => void onDecidir(s, "cancelar", "", false)} className={suave}>Cancelar el rescate</button>}
    </div>
  );
}
