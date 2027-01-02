"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Clock, LifeBuoy, Loader2, Printer } from "lucide-react";
import { deviceHint, formatDateTimeBogota, getApiBase, getDeviceId, setStoredToken } from "@/lib/intranet";
import { borrarSolicitud, guardarLlave, guardarSolicitud, imprimirCodigo, leerSolicitud, type SolicitudLocal } from "@/lib/copias";
import { CLAVE_MINIMA, nuevoPar, recibir, type Cerradura } from "@/lib/sello";

interface Estado {
  id: string;
  status: "pedida" | "aprobada" | "rechazada" | "cancelada" | "vencida" | "terminada";
  createdAt: string;
  readyAt: string | null;
  ready: boolean;
  closedBy: string;
  lock?: Cerradura;
  entrega?: string;
  reto?: Parameters<typeof recibir>[4];
}

async function api<T>(ruta: string, token = "", body?: unknown): Promise<T> {
  const r = await fetch(`${getApiBase()}/api/rescate/${ruta}`, {
    method: body ? "POST" : "GET",
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { "X-Rescate": token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = (await r.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!r.ok || !d.ok) throw Object.assign(new Error(d.error || "No se pudo completar. Inténtalo de nuevo."), { status: r.status });
  return d;
}

const campo = "w-full rounded-xl border border-[#1A2219]/15 bg-white px-4 py-3 text-base focus:outline-none focus:border-[#A45D41]";
const fuerte = "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-sm font-semibold cursor-pointer disabled:opacity-50";
const suave = "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#8D996E]/50 hover:bg-[#8D996E]/10 text-sm font-semibold cursor-pointer";
const gris = "text-[#1A2219]/65";
const CERRADAS: Record<string, string> = {
  rechazada: "Intranet® no pudo comprobar la solicitud y la rechazó.",
  cancelada: "La solicitud se canceló.",
  vencida: "La solicitud se venció.",
  terminada: "Este rescate ya terminó.",
};

function Campo({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-semibold space-y-1">
      <span>{label}</span>
      <input {...p} className={campo} />
    </label>
  );
}

export default function RescatePage() {
  const [local, setLocal] = useState<SolicitudLocal | null | undefined>(undefined);
  const [estado, setEstado] = useState<Estado | null>(null);
  const [error, setError] = useState("");
  const [espera, setEspera] = useState(false);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [motivo, setMotivo] = useState("");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [c1, setC1] = useState("");
  const [c2, setC2] = useState("");
  const [codigo, setCodigo] = useState("");

  const mirar = useCallback(async (s: SolicitudLocal) => {
    try {
      setEstado(await api<Estado>("estado", s.token));
    } catch (e) {
      // Ya no existe en el servidor: se empieza de nuevo.
      if ((e as { status?: number }).status === 404) {
        await borrarSolicitud();
        setLocal(null);
      } else setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    leerSolicitud().then((s) => {
      setLocal(s || null);
      if (s) void mirar(s);
    }, () => setLocal(null));
  }, [mirar]);
  const abierta = Boolean(local && estado && !estado.ready && (estado.status === "pedida" || estado.status === "aprobada"));
  useEffect(() => {
    if (!abierta || !local) return;
    const t = window.setInterval(() => void mirar(local), 60000);
    return () => window.clearInterval(t);
  }, [abierta, local, mirar]);

  const hacer = (f: () => Promise<void>) => async (e?: FormEvent) => {
    e?.preventDefault();
    setError("");
    setEspera(true);
    try {
      await f();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEspera(false);
    }
  };
  const pedir = hacer(async () => {
    const par = await nuevoPar();
    const d = await api<{ id: string; token: string }>("solicitar", "", { nombre, telefono, motivo, pub: par.pub, device: await deviceHint() });
    const s = { id: d.id, token: d.token, ...par };
    await guardarSolicitud(s);
    await navigator.storage?.persist?.().catch(() => false);
    setLocal(s);
    await mirar(s);
  });
  const empezar = hacer(async () => {
    await borrarSolicitud();
    setLocal(null);
    setEstado(null);
  });
  const retirar = hacer(async () => {
    await api("retirar", local!.token, {});
    await mirar(local!);
  });
  const terminar = hacer(async () => {
    // El reto se usa una sola vez: se pide uno fresco antes de responder.
    const e = await api<Estado>("estado", local!.token);
    if (!e.ready || !e.lock || !e.entrega || !e.reto) throw new Error("Todavía no se puede terminar.");
    const r = await recibir(e.lock, e.entrega, local!.priv, local!.pub, e.reto, c1);
    await guardarLlave(r.cerradura.devicePub, r.equipo);
    const d = await api<{ token: string }>("terminar", local!.token, { respuesta: r.respuesta, lock: r.cerradura, password: p1, deviceId: getDeviceId(), device: await deviceHint() });
    setStoredToken(d.token);
    await borrarSolicitud();
    setCodigo(r.codigo);
  });

  const mal = error && <p role="alert" className="p-4 rounded-xl border border-red-500/30 bg-red-50 text-sm text-red-700">{error}</p>;
  const caja = "rounded-2xl border border-[#1A2219]/10 bg-white p-6 sm:p-8 space-y-4";

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-pazionart.svg" alt="Pazionart" className="h-20 w-auto" />
      <div className="grid gap-8 lg:grid-cols-2 items-start">
        <div className="space-y-5">
          <h1 className="text-3xl font-semibold">Recuperar el acceso de Seguridad informática</h1>
          <p className={gris}>Para cuando se robaron, perdieron o dañaron sus equipos. Si solo olvidaste tu contraseña y eres parte del equipo, habla con Dirección.</p>
          <ol className="space-y-4 text-sm">
            {[
              ["Pide el rescate", "Desde el computador que vas a usar de ahora en adelante."],
              ["Habla con Intranet®", "Da tu número de solicitud. ENERGYSOFTmedia® llama a un teléfono que ya conoce y revisa los documentos de la empresa."],
              ["Espera 24 horas", "Dirección recibe el aviso y puede cancelarlo si no lo reconoce."],
              ["Vuelve a esta página", "Pones contraseñas nuevas y los equipos anteriores quedan bloqueados."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="w-7 h-7 shrink-0 rounded-full bg-[#8D996E]/25 grid place-items-center font-semibold">{i + 1}</span>
                <p><b>{t}.</b> <span className={gris}>{d}</span></p>
              </li>
            ))}
          </ol>
        </div>

        {local === undefined || (local && !estado && !error) ? (
          <Loader2 className="w-6 h-6 animate-spin text-[#8D996E]" />
        ) : codigo ? (
          <div className={caja}>
            <p className="text-lg font-semibold flex items-center gap-2"><Check className="w-5 h-5 text-[#8D996E]" /> Recuperaste el acceso</p>
            <p className={`text-sm ${gris}`}>Este es ahora el único equipo de Seguridad informática. Guarda en papel tu código de recuperación nuevo; no se vuelve a mostrar.</p>
            <p className="font-mono text-lg font-semibold p-4 rounded-xl border border-[#A45D41]/40 bg-[#A45D41]/8 break-words">{codigo}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => imprimirCodigo("Código de recuperación de las copias", codigo, "Intranet de Pazionart. Guárdalo en un lugar seguro, aparte de la contraseña.")} className={suave}><Printer className="w-4 h-4" /> Imprimir</button>
              <a href="/intranet?section=backups" className={fuerte}>Ya lo guardé, entrar</a>
            </div>
          </div>
        ) : !local ? (
          <form onSubmit={pedir} className={caja}>
            <Campo label="Tu nombre" autoComplete="name" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
            <Campo label="Teléfono donde te podemos llamar" type="tel" autoComplete="tel" required value={telefono} onChange={(e) => setTelefono(e.target.value)} />
            <Campo label="Qué pasó" placeholder="Me robaron el computador y el celular" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            {mal}
            <button disabled={espera} className={fuerte}>{espera ? <Loader2 className="w-4 h-4 animate-spin" /> : <LifeBuoy className="w-4 h-4" />} Pedir el rescate</button>
          </form>
        ) : !estado ? (
          <div className={caja}>{mal}</div>
        ) : CERRADAS[estado.status] ? (
          <div className={caja}>
            <p className="text-lg font-semibold">{CERRADAS[estado.status]}</p>
            <button type="button" onClick={() => void empezar()} className={suave}>Hacer otra solicitud</button>
          </div>
        ) : !estado.ready ? (
          <div className={caja}>
            <p className={`text-sm ${gris}`}>Tu número de solicitud</p>
            <p className="font-mono text-3xl font-semibold tracking-wider">{estado.id}</p>
            {estado.status === "pedida" ? (
              <p className="text-sm">Habla con Intranet® y dale este número: <a className="underline" href="mailto:info@energysoftmedia.com">info@energysoftmedia.com</a>. Todavía no se ha aprobado nada.</p>
            ) : (
              <p className="text-sm flex gap-2"><Clock className="w-5 h-5 shrink-0 text-[#8D996E]" /> <span>Intranet® aprobó la solicitud. Vuelve a esta página, en este mismo navegador, desde el <b>{formatDateTimeBogota(estado.readyAt || "")}</b>.</span></p>
            )}
            <p className={`text-xs ${gris}`}>No borres los datos de este navegador: la solicitud solo sirve aquí.</p>
            {mal}
            <button type="button" disabled={espera} onClick={() => void retirar()} className={suave}>Retirar la solicitud</button>
          </div>
        ) : (
          <form onSubmit={terminar} className={caja}>
            <p className="text-lg font-semibold">Ya puedes recuperar el acceso</p>
            <Campo label="Contraseña nueva para entrar a la intranet" type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} />
            <Campo label="Escríbela otra vez" type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} />
            <Campo label="Contraseña nueva para las copias de seguridad" type="password" autoComplete="new-password" value={c1} onChange={(e) => setC1(e.target.value)} />
            <Campo label="Escribe otra vez la de las copias" type="password" autoComplete="new-password" value={c2} onChange={(e) => setC2(e.target.value)} />
            <p className={`text-xs ${gris}`}>{(p2 && p1 !== p2) || (c2 && c1 !== c2) ? "No coinciden." : `La de la intranet, mínimo 10 caracteres; la de las copias, mínimo ${CLAVE_MINIMA}. Que sean distintas.`}</p>
            {mal}
            <button disabled={espera || p1.length < 10 || p1 !== p2 || c1.length < CLAVE_MINIMA || c1 !== c2 || c1 === p1} className={fuerte}>{espera && <Loader2 className="w-4 h-4 animate-spin" />} Recuperar el acceso</button>
          </form>
        )}
      </div>
    </div>
  );
}
