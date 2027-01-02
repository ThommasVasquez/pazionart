"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle, Check, Copy, DatabaseBackup, Download, FileLock2, KeyRound, Laptop, Loader2, LifeBuoy, LockKeyhole, Printer, RotateCcw, ShieldCheck } from "lucide-react";
import { formatDateTimeBogota, getTodayBogota, intranetFetch } from "@/lib/intranet";
import { CLAVE_MINIMA, Copia, ErrorCopia, cerraduraDeClave, crearCerradura, crearLlaveIntranet, leerCabecera, prepararRescate, recuperarEquipo, type Cerradura, type Rescate } from "@/lib/sello";
import { bajar, borrarLlave, elegirDestino, guardarLlave, leerLlave, imprimirCodigo, pedir, responder, restaurar, resumir, type Alcance, type Resultado } from "@/lib/copias";

interface Item {
  name: string;
  size: number;
  uploaded: string;
  sealed: boolean;
  rows: number;
}
interface Estado {
  items: Item[];
  lastFull: string | null;
  files: number;
  bytes: number;
  hasDeviceId: boolean;
  device: { label: string; since: string; here: boolean; lock: Cerradura } | null;
}
type Avance = { paso: string; pct: number | null };

const peso = (n: number) => (n >= 1e9 ? `${(n / 1e9).toLocaleString("es-CO", { maximumFractionDigits: 1 })} GB` : `${(n / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })} MB`);
const num = (n: number) => n.toLocaleString("es-CO");
const BTN = "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-default";
const FUERTE = `${BTN} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`;
const SUAVE = `${BTN} border border-[#8D996E]/40 hover:bg-[#8D996E]/10`;
const TIPOS: Record<string, string> = { diaria: "Diaria", mensual: "Mensual", antes: "Antes de restaurar" };

export default function BackupsSection({ isLight }: { isLight: boolean }) {
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const field = `w-full rounded-xl border px-3 py-2.5 text-sm ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#151D14] border-[#8D996E]/25"}`;

  const [estado, setEstado] = useState<Estado | null>(null);
  const [llave, setLlave] = useState<CryptoKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [avance, setAvance] = useState<Avance | null>(null);
  const [vista, setVista] = useState<"copia" | "clave" | "reset" | null>(null);

  const cargar = useCallback(async () => {
    const d = await intranetFetch<Estado>("/api/seguridad/estado");
    const k = d.device ? await leerLlave(d.device.lock.devicePub) : null;
    // Si la llave se pasó a otro equipo, aquí ya no debe quedar.
    if (k && d.device && !d.device.here) await borrarLlave();
    setLlave(d.device?.here ? k : null);
    setEstado(d);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial
    cargar().catch((e: Error) => setError(e.message));
  }, [cargar]);

  const ocupado = Boolean(avance);
  useEffect(() => {
    if (!ocupado) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [ocupado]);

  /** Corre una tarea larga mostrando avance, y deja el error a la vista. */
  const correr = async (paso: string, f: () => Promise<string | void>) => {
    setError(null);
    setAviso(null);
    setAvance({ paso, pct: null });
    try {
      const listo = await f();
      if (listo) setAviso(listo);
      await cargar();
      return true;
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
      return false;
    } finally {
      setAvance(null);
    }
  };

  const card = `rounded-2xl border p-5 sm:p-6 ${surface}`;
  const dev = estado?.device;
  const listo = Boolean(dev?.here && llave);
  const sinCifrar = estado?.items.filter((i) => !i.sealed) || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl flex items-center gap-3">
          <DatabaseBackup className="w-7 h-7 text-[#8D996E]" /> Copias de seguridad
        </h1>
        <p className={`text-sm mt-1 ${muted}`}>
          Toda la intranet en un solo archivo cifrado. Solo se abre con la contraseña de las copias y en el equipo de Seguridad informática.
        </p>
      </div>

      {error && <p role="alert" className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-sm text-red-500">{error}</p>}
      {aviso && <p role="status" className="p-3 rounded-xl bg-[#8D996E]/15 border border-[#8D996E]/40 text-sm flex items-center gap-2"><Check className="w-4 h-4 shrink-0" /> {aviso}</p>}
      {avance && (
        <div className={card} role="status">
          <p className="text-sm font-semibold flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" /> <span>{avance.paso}</span>{avance.pct !== null && <span className={muted}>{avance.pct} %</span>}</p>
          <div className="h-1.5 rounded-full bg-[#8D996E]/20 mt-3 overflow-hidden">
            <div className={`h-full bg-[#A45D41] transition-all ${avance.pct === null ? "w-1/4 animate-pulse" : ""}`} style={avance.pct === null ? undefined : { width: `${avance.pct}%` }} />
          </div>
          <p className={`text-xs mt-2 ${muted}`}>No cierres esta página.</p>
        </div>
      )}
      {!estado && !error && <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />}

      {estado && !dev && <Reconocer {...{ card, muted, field, estado, ocupado }} onListo={(t) => { setAviso(t); void cargar(); }} />}

      {estado && dev && !listo && (
        <div className="grid gap-4 xl:grid-cols-2 items-start">
          <div className={card}>
            <p className="text-base font-semibold flex items-center gap-2"><Laptop className="w-4 h-4 text-[#8D996E]" /> {dev.here ? "Este navegador perdió su llave" : "Este no es el equipo de Seguridad informática"}</p>
            <p className={`text-sm mt-2 ${muted}`}>
              {dev.here
                ? "Es el equipo reconocido, pero se borraron los datos del navegador y con ellos la llave. Vuelve a ponerla con el código de recuperación."
                : `Las copias se hacen y se abren en «${dev.label || "otro equipo"}» (${formatDateTimeBogota(dev.since)}). Si ese equipo se dañó o lo cambiaste, pasa la llave a este con el código de recuperación; el anterior deja de servir.`}
            </p>
            <Mover {...{ field, ocupado }} boton={dev.here ? "Recuperar la llave" : "Pasar la llave a este equipo"} onMover={(codigo, clave) => correr("Comprobando el código", async () => {
              const k = await recuperarEquipo(dev.lock, codigo);
              const permiso = await responder(dev.lock, k, clave);
              await guardarLlave(dev.lock.devicePub, k);
              await pedir("equipo/mover", permiso);
              return "Listo: este es ahora el único equipo de Seguridad informática.";
            })} />
          </div>
          <div className={card}>
            <p className="text-base font-semibold">¿Perdiste también el código?</p>
            <p className={`text-sm mt-2 ${muted}`}>{dev.lock.rescate ? "Pide el rescate: Intranet® comprueba que la solicitud sea legítima y, 24 horas después, este equipo recibe la llave. Las copias que ya existen se siguen abriendo." : "Puedes reconocer este equipo con una llave nueva. Las copias que ya existen no se podrán volver a abrir; las nuevas, sí."}</p>
            {dev.lock.rescate && <a href="/rescate" className={`${FUERTE} mt-4 mr-2`}><LifeBuoy className="w-4 h-4" /> Pedir el rescate a Intranet®</a>}
            {vista === "reset" ? (
              <div className="mt-4"><Reconocer {...{ card: "", muted, field, estado, ocupado }} reset onListo={(t) => { setVista(null); setAviso(t); void cargar(); }} /></div>
            ) : (
              <button type="button" onClick={() => setVista("reset")} className={`${SUAVE} mt-4`}>Empezar con una llave nueva</button>
            )}
          </div>
        </div>
      )}

      {estado && dev && listo && llave && (
        <>
          <div className="grid gap-4 xl:grid-cols-2 items-start">
            <div className={card}>
              <p className="text-base font-semibold flex items-center gap-2"><FileLock2 className="w-4 h-4 text-[#8D996E]" /> Copia completa</p>
              <p className={`text-sm mt-2 ${muted}`}>
                <span>{`Lleva todos los datos, ${num(estado.files)} archivos (${peso(estado.bytes)}), las Pantallas TV y las claves del servidor.`}</span>{" "}
                <span>Al terminar se lee entera para comprobar que quedó bien. Guárdala en un disco o una nube distinta.</span>
              </p>
              <p className={`text-sm mt-3 ${estado.lastFull ? "" : "text-amber-600"}`}>
                {estado.lastFull ? `Última: ${formatDateTimeBogota(estado.lastFull)}` : "Todavía no has hecho ninguna."}
              </p>
              {vista === "copia" ? (
                <PedirClave {...{ field, ocupado }} boton="Hacer la copia" onCancelar={() => setVista(null)} onClave={async (clave) => {
                  const nombre = `pazionart-copia-${getTodayBogota()}.pzcopia`;
                  const ok = await correr("Comprobando la contraseña", async () => {
                    const destino = await elegirDestino(nombre);
                    const permiso = await responder(dev.lock, llave, clave);
                    const total = estado.bytes + 3e6;
                    const archivo = await bajar("completa", permiso, nombre, destino, (n) => setAvance({ paso: "Guardando la copia", pct: Math.min(99, Math.round((n / total) * 100)) }));
                    const c = await Copia.abrir(archivo, llave, clave, dev.lock);
                    await c.comprobar((h, t) => setAvance({ paso: "Comprobando la copia", pct: Math.round((h / t) * 100) }));
                    const r = resumir(c);
                    await pedir("completa/lista", permiso, "POST", { rows: r.filas, files: r.archivos });
                    return `Copia guardada y comprobada: ${num(r.filas)} registros y ${num(r.archivos)} archivos.`;
                  });
                  if (ok) setVista(null);
                }} />
              ) : (
                <button type="button" disabled={ocupado} onClick={() => setVista("copia")} className={`${FUERTE} mt-4`}><Download className="w-4 h-4" /> Hacer copia completa</button>
              )}
            </div>

            <Restaurar {...{ card, muted, field, dev, llave, ocupado, setAvance, setError }} onListo={() => void cargar()} />
          </div>

          <RescateIntranet {...{ card, muted, field, ocupado }} lock={dev.lock} permisoCon={(clave) => responder(dev.lock, llave, clave)} correr={correr} />

          <div className="grid gap-4 xl:grid-cols-[1fr_380px] items-start">
            <Guardadas {...{ card, muted, field, estado, sinCifrar, ocupado }} permisoCon={(clave) => responder(dev.lock, llave, clave)} correr={correr} avanzar={setAvance} />
            <div className={card}>
              <p className="text-base font-semibold flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#8D996E]" /> Equipo reconocido</p>
              <p className="text-sm mt-2">{dev.label || "Este equipo"}</p>
              <p className={`text-xs ${muted}`}>{`Desde el ${formatDateTimeBogota(dev.since)}`}</p>
              <p className={`text-xs mt-1 ${muted}`}>Usa siempre este navegador: si borras sus datos, se pierde la llave y hará falta el código de recuperación.</p>
              {vista === "clave" ? (
                <CambiarClave {...{ field, muted, ocupado }} onCancelar={() => setVista(null)} onCambiar={async (actual, nueva) => {
                  const ok = await correr("Cambiando la contraseña", async () => {
                    const permiso = await responder(dev.lock, llave, actual);
                    await pedir("clave", permiso, "PUT", await cerraduraDeClave(nueva, undefined, dev.lock.rescate?.pub));
                    return "Contraseña cambiada. Las copias anteriores siguen abriendo con la de antes.";
                  });
                  if (ok) setVista(null);
                }} />
              ) : (
                <button type="button" disabled={ocupado} onClick={() => setVista("clave")} className={`${SUAVE} mt-4`}><KeyRound className="w-4 h-4" /> Cambiar la contraseña</button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Campo({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-xs font-semibold space-y-1">
      <span>{label}</span>
      <input {...p} />
    </label>
  );
}

function PedirClave({ field, ocupado, boton, onClave, onCancelar }: { field: string; ocupado: boolean; boton: string; onClave: (c: string) => Promise<unknown>; onCancelar: () => void }) {
  const [clave, setClave] = useState("");
  return (
    <form className="mt-4 space-y-3 max-w-md" onSubmit={(e) => { e.preventDefault(); void onClave(clave); }}>
      <Campo label="Contraseña de las copias" type="password" autoFocus autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} className={field} />
      <div className="flex flex-wrap gap-2">
        <button disabled={ocupado || !clave} className={FUERTE}>{boton}</button>
        <button type="button" disabled={ocupado} onClick={onCancelar} className={SUAVE}>Cancelar</button>
      </div>
    </form>
  );
}

function ClaveNueva({ field, muted, a, b, setA, setB }: { field: string; muted: string; a: string; b: string; setA: (v: string) => void; setB: (v: string) => void }) {
  return (
    <>
      <Campo label="Contraseña para las copias" type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} className={field} />
      <Campo label="Escríbela otra vez" type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} className={field} />
      <p className={`text-xs ${b && a !== b ? "text-red-500" : muted}`}>
        {b && a !== b ? "No coinciden." : `Mínimo ${CLAVE_MINIMA} caracteres. Nadie la puede recuperar: guárdala donde guardas las claves importantes.`}
      </p>
    </>
  );
}

function CambiarClave({ field, muted, ocupado, onCambiar, onCancelar }: { field: string; muted: string; ocupado: boolean; onCambiar: (a: string, n: string) => Promise<void>; onCancelar: () => void }) {
  const [actual, setActual] = useState("");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  return (
    <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); void onCambiar(actual, a); }}>
      <Campo label="Contraseña actual" type="password" autoComplete="off" value={actual} onChange={(e) => setActual(e.target.value)} className={field} />
      <ClaveNueva {...{ field, muted, a, b, setA, setB }} />
      <div className="flex flex-wrap gap-2">
        <button disabled={ocupado || !actual || a.length < CLAVE_MINIMA || a !== b} className={FUERTE}>Cambiar</button>
        <button type="button" onClick={onCancelar} className={SUAVE}>Cancelar</button>
      </div>
    </form>
  );
}

function Mover({ field, ocupado, boton, onMover }: { field: string; ocupado: boolean; boton: string; onMover: (codigo: string, clave: string) => Promise<unknown> }) {
  const [codigo, setCodigo] = useState("");
  const [clave, setClave] = useState("");
  return (
    <form className="mt-4 space-y-3 max-w-md" onSubmit={(e) => { e.preventDefault(); void onMover(codigo, clave); }}>
      <Campo label="Código de recuperación" autoComplete="off" spellCheck={false} value={codigo} onChange={(e) => setCodigo(e.target.value)} className={`${field} font-mono`} />
      <Campo label="Contraseña de las copias" type="password" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} className={field} />
      <button disabled={ocupado || !codigo || !clave} className={FUERTE}>{boton}</button>
    </form>
  );
}

/** Primera vez (o llave nueva): contraseña, código de recuperación y registro del equipo. */
function Reconocer({ card, muted, field, estado, ocupado, reset = false, onListo }: { card: string; muted: string; field: string; estado: Estado; ocupado: boolean; reset?: boolean; onListo: (aviso: string) => void }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [cuenta, setCuenta] = useState("");
  const [nueva, setNueva] = useState<Awaited<ReturnType<typeof crearCerradura>> | null>(null);
  const [final, setFinal] = useState("");
  const [espera, setEspera] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const paso = async (e: FormEvent, f: () => Promise<void>) => {
    e.preventDefault();
    setEspera(true);
    setError(null);
    try {
      await f();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEspera(false);
    }
  };
  const imprimir = () => {
    if (nueva) imprimirCodigo("Código de recuperación de las copias", nueva.codigo, "Intranet de Pazionart. Sirve para pasar la llave de las copias a otro equipo, junto con la contraseña. Guárdalo en un lugar seguro, aparte de la contraseña.");
  };

  const puntos: [ReactNode, string, string][] = [
    [<Laptop key="1" className="w-4 h-4" />, "Un solo equipo", "La llave se crea en este navegador y no se puede copiar. Ningún otro equipo abre las copias."],
    [<LockKeyhole key="2" className="w-4 h-4" />, "Una contraseña", "El equipo solo no basta: también hay que saber la contraseña. El servidor no la conoce."],
    [<DatabaseBackup key="3" className="w-4 h-4" />, "Todo adentro", `Los datos, ${num(estado.files)} archivos, las Pantallas TV y las claves del servidor. Las copias de cada noche también quedan cifradas.`],
  ];

  return (
    <div className={`grid gap-6 items-start ${reset ? "" : "xl:grid-cols-2"} ${card}`}>
      {!reset && (
        <div className="space-y-4">
          <p className="text-base font-semibold">Reconoce el equipo de Seguridad informática</p>
          <p className={`text-sm ${muted}`}>Hazlo en el computador que uses siempre, no en uno prestado.</p>
          {puntos.map(([icono, t, d]) => (
            <div key={t} className="flex gap-3">
              <span className="mt-0.5 text-[#8D996E]">{icono}</span>
              <p className="text-sm"><b>{t}.</b> <span className={muted}>{d}</span></p>
            </div>
          ))}
        </div>
      )}
      {!nueva ? (
        <form className="space-y-3 max-w-md w-full" onSubmit={(e) => void paso(e, async () => setNueva(await crearCerradura(a)))}>
          <ClaveNueva {...{ field, muted, a, b, setA, setB }} />
          {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
          {!estado.hasDeviceId && <p className="text-sm text-amber-600">No se pudo identificar este equipo. Cierra sesión y vuelve a entrar.</p>}
          <button disabled={ocupado || espera || !estado.hasDeviceId || a.length < CLAVE_MINIMA || a !== b} className={FUERTE}>{espera && <Loader2 className="w-4 h-4 animate-spin" />} Continuar</button>
        </form>
      ) : (
        <form className="space-y-3 max-w-md w-full" onSubmit={(e) => void paso(e, async () => {
          await guardarLlave(nueva.cerradura.devicePub, nueva.equipo);
          await intranetFetch("/api/seguridad/equipo", { method: "POST", body: JSON.stringify({ lock: nueva.cerradura, password: cuenta, reset }) });
          onListo("Este es ahora el único equipo de Seguridad informática. Haz la primera copia completa.");
        })}>
          <p className="text-sm font-semibold">Guarda este código de recuperación</p>
          <p className={`text-sm ${muted}`}>Es la única forma de pasar la llave a otro equipo si este se daña. No se vuelve a mostrar. Guárdalo en papel, aparte de la contraseña.</p>
          <p className="font-mono text-base sm:text-lg font-semibold tracking-wide p-4 rounded-xl border border-[#A45D41]/40 bg-[#A45D41]/8 break-words" data-no-i18n>{nueva.codigo}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={imprimir} className={SUAVE}><Printer className="w-4 h-4" /> Imprimir</button>
            <button type="button" onClick={() => void navigator.clipboard.writeText(nueva.codigo).then(() => setCopiado(true))} className={SUAVE}><Copy className="w-4 h-4" /> {copiado ? "Copiado" : "Copiar"}</button>
          </div>
          <Campo label="Escribe los últimos cuatro caracteres del código" autoComplete="off" spellCheck={false} maxLength={4} value={final} onChange={(e) => setFinal(e.target.value.toUpperCase())} className={`${field} font-mono`} />
          <Campo label="Tu contraseña de la intranet" type="password" autoComplete="current-password" value={cuenta} onChange={(e) => setCuenta(e.target.value)} className={field} />
          {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
          <button disabled={espera || final !== nueva.codigo.slice(-4) || !cuenta} className={FUERTE}>{espera && <Loader2 className="w-4 h-4 animate-spin" />} Reconocer este equipo</button>
        </form>
      )}
    </div>
  );
}

/** Si se pierden los equipos: Intranet® (ENERGYSOFTmedia®) guarda una clave maestra con la que aprueba el rescate. */
function RescateIntranet({ card, muted, field, ocupado, lock, permisoCon, correr }: {
  card: string; muted: string; field: string; ocupado: boolean; lock: Cerradura;
  permisoCon: (clave: string) => Promise<string>;
  correr: (paso: string, f: () => Promise<string | void>) => Promise<boolean>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [clave, setClave] = useState("");
  const [lista, setLista] = useState<{ maestra: string; rescate: Rescate; permiso: string } | null>(null);
  const [final, setFinal] = useState("");
  const activo = Boolean(lock.rescate);
  const cerrar = () => {
    setAbierto(false);
    setLista(null);
    setCodigo("");
    setClave("");
    setFinal("");
  };
  return (
    <div className={`${card} ${activo ? "" : "border-amber-500/50"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-3xl">
          <p className="text-base font-semibold flex items-center gap-2"><LifeBuoy className="w-4 h-4 text-[#8D996E]" /> Rescate con Intranet®</p>
          <p className={`text-sm mt-2 ${muted}`}>
            {activo
              ? "Activo. Si te roban o pierdes los equipos, pide el rescate en pazionart.com/rescate desde cualquier otro. Intranet® comprueba que la solicitud sea legítima y, 24 horas después, recuperas la intranet y las copias."
              : "Sin activar: si te roban los equipos, no podrías entrar a la intranet ni abrir las copias. Actívalo para que Intranet® pueda devolverte el acceso después de comprobar que la solicitud es legítima."}
          </p>
        </div>
        {!abierto && <button type="button" disabled={ocupado} onClick={() => setAbierto(true)} className={activo ? SUAVE : FUERTE}>{activo ? "Cambiar la clave maestra" : "Activar el rescate"}</button>}
      </div>
      {abierto && !lista && (
        <form className="mt-4 space-y-3 max-w-md" onSubmit={(e) => {
          e.preventDefault();
          void correr("Preparando el rescate", async () => {
            const permiso = await permisoCon(clave);
            const k = await crearLlaveIntranet();
            setLista({ maestra: k.maestra, permiso, rescate: await prepararRescate(lock, codigo, clave, k) });
          });
        }}>
          <Campo label="Código de recuperación" autoComplete="off" spellCheck={false} value={codigo} onChange={(e) => setCodigo(e.target.value)} className={`${field} font-mono`} />
          <Campo label="Contraseña de las copias" type="password" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} className={field} />
          <div className="flex flex-wrap gap-2">
            <button disabled={ocupado || !codigo || !clave} className={FUERTE}>Continuar</button>
            <button type="button" disabled={ocupado} onClick={cerrar} className={SUAVE}>Cancelar</button>
          </div>
        </form>
      )}
      {lista && (
        <form className="mt-4 space-y-3 max-w-xl" onSubmit={(e) => {
          e.preventDefault();
          void correr("Activando el rescate", async () => {
            await pedir("rescate", lista.permiso, "POST", { rescate: lista.rescate });
            return "Rescate con Intranet® activado.";
          }).then((ok) => ok && cerrar());
        }}>
          <p className="text-sm font-semibold">Clave maestra de Intranet®</p>
          <p className={`text-sm ${muted}`}>La guarda ENERGYSOFTmedia®, nunca en tu laptop ni en tu celular: si se va con el robo, no hay rescate. Se muestra una sola vez. Quien la tenga puede aprobar solicitudes.</p>
          <p className="font-mono text-base sm:text-lg font-semibold tracking-wide p-4 rounded-xl border border-[#A45D41]/40 bg-[#A45D41]/8 break-words" data-no-i18n>{lista.maestra}</p>
          <button type="button" onClick={() => imprimirCodigo("Clave maestra de Intranet®", lista.maestra, "Solo para ENERGYSOFTmedia®. Aprueba el rescate de Seguridad informática de Pazionart en pazionart.com/rescate/intranet. Guárdala bajo llave, lejos de los equipos de Pazionart.")} className={SUAVE}><Printer className="w-4 h-4" /> Imprimir</button>
          <Campo label="Escribe los últimos cuatro caracteres de la clave" autoComplete="off" spellCheck={false} maxLength={4} value={final} onChange={(e) => setFinal(e.target.value.toUpperCase())} className={`${field} font-mono`} />
          <div className="flex flex-wrap gap-2">
            <button disabled={ocupado || final !== lista.maestra.slice(-4)} className={FUERTE}>Activar</button>
            <button type="button" disabled={ocupado} onClick={cerrar} className={SUAVE}>Cancelar</button>
          </div>
        </form>
      )}
    </div>
  );
}

function Guardadas({ card, muted, field, estado, sinCifrar, ocupado, permisoCon, correr, avanzar }: {
  card: string; muted: string; field: string; estado: Estado; sinCifrar: Item[]; ocupado: boolean;
  permisoCon: (clave: string) => Promise<string>;
  correr: (paso: string, f: () => Promise<string | void>) => Promise<boolean>;
  avanzar: (a: Avance) => void;
}) {
  // El permiso dura una hora: no hay que escribir la contraseña en cada descarga.
  const permiso = useRef<{ t: string; hasta: number } | null>(null);
  const [pendiente, setPendiente] = useState<{ boton: string; f: (p: string) => Promise<string | void> } | null>(null);
  const lanzar = (boton: string, f: (p: string) => Promise<string | void>) => {
    if (permiso.current && permiso.current.hasta > Date.now()) void correr(boton, () => f(permiso.current!.t));
    else setPendiente({ boton, f });
  };
  return (
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <p className="text-base font-semibold">Copias de datos de cada noche</p>
          <p className={`text-sm mt-1 ${muted}`}>A las 2 a. m. Quedan 14 diarias y 24 mensuales, cifradas igual que la completa. Llevan los datos, no los archivos.</p>
        </div>
        <button type="button" disabled={ocupado} onClick={() => lanzar("Guardar copia de datos ahora", async (p) => { await pedir("ahora", p); return "Copia de datos guardada."; })} className={SUAVE}>Guardar copia de datos ahora</button>
      </div>
      {sinCifrar.length > 0 && (
        <div className="mt-4 p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" /> <span>{sinCifrar.length === 1 ? "Hay 1 copia anterior sin cifrar." : `Hay ${sinCifrar.length} copias anteriores sin cifrar.`}</span></p>
          <button type="button" disabled={ocupado} onClick={() => lanzar("Cifrar las anteriores", async (p) => {
            let i = 0;
            for (const c of sinCifrar) {
              avanzar({ paso: "Cifrando las copias anteriores", pct: Math.round((i++ / sinCifrar.length) * 100) });
              await pedir("cifrar-anterior", p, "POST", { name: c.name });
            }
            return "Todas las copias quedaron cifradas.";
          })} className={SUAVE}>Cifrar las anteriores</button>
        </div>
      )}
      {pendiente && (
        <PedirClave {...{ field, ocupado }} boton={pendiente.boton} onCancelar={() => setPendiente(null)} onClave={async (clave) => {
          const ok = await correr(pendiente.boton, async () => {
            const t = await permisoCon(clave);
            permiso.current = { t, hasta: Date.now() + 55 * 60000 };
            return pendiente.f(t);
          });
          if (ok || permiso.current) setPendiente(null);
        }} />
      )}
      {estado.items.length === 0 && <p className={`text-sm mt-4 ${muted}`}>La primera se hace esta noche.</p>}
      <div className="mt-4 divide-y divide-[#8D996E]/15 max-h-[420px] overflow-y-auto">
        {estado.items.map((i) => {
          const [tipo, archivo] = i.name.split("/");
          return (
            <div key={i.name} className="flex items-center gap-3 py-2.5 text-sm">
              {i.sealed ? <LockKeyhole className="w-4 h-4 text-[#8D996E] shrink-0" aria-label="Cifrada" /> : <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-label="Sin cifrar" />}
              <span className="flex-1 min-w-0"><span>{TIPOS[tipo] || tipo}</span> <span className={muted}>{formatDateTimeBogota(i.uploaded)}</span></span>
              <span className={`${muted} hidden sm:inline`}>{peso(i.size)}</span>
              <button type="button" disabled={ocupado || !i.sealed} onClick={() => lanzar("Descargar", async (p) => { await bajar(`copia/${i.name}`, p, `pazionart-${tipo}-${archivo}`, null, () => {}); })} className="underline cursor-pointer disabled:opacity-40 disabled:no-underline">Descargar</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Restaurar({ card, muted, field, dev, llave, ocupado, setAvance, setError, onListo }: {
  card: string; muted: string; field: string; dev: NonNullable<Estado["device"]>; llave: CryptoKey; ocupado: boolean;
  setAvance: (a: Avance | null) => void; setError: (e: string | null) => void; onListo: () => void;
}) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [clave, setClave] = useState("");
  const [codigo, setCodigo] = useState("");
  const [otroEquipo, setOtroEquipo] = useState(false);
  const [copia, setCopia] = useState<Copia | null>(null);
  const [actual, setActual] = useState<string | null>(null);
  const [alcance, setAlcance] = useState<Alcance>("todo");
  const [palabra, setPalabra] = useState("");
  const [fin, setFin] = useState<Resultado | null>(null);
  const r = copia && resumir(copia);

  const cerrar = () => {
    setArchivo(null); setClave(""); setCodigo(""); setOtroEquipo(false); setCopia(null); setActual(null); setPalabra(""); setFin(null);
  };
  const tarea = async (paso: string, f: () => Promise<void>) => {
    setError(null);
    setAvance({ paso, pct: null });
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ErrorCopia && e.motivo === "equipo") setOtroEquipo(true);
    } finally {
      setAvance(null);
    }
  };
  const abrir = () => tarea("Abriendo la copia", async () => {
    const k = otroEquipo && codigo ? await recuperarEquipo((await leerCabecera(archivo!)).cerradura, codigo) : llave;
    const c = await Copia.abrir(archivo!, k, clave, dev.lock);
    await c.comprobar((h, t) => setAvance({ paso: "Comprobando la copia", pct: t ? Math.round((h / t) * 100) : 100 }));
    setAlcance(c.info.tipo === "completa" ? "todo" : "datos");
    setCopia(c);
  });
  const aplicar = () => tarea("Comprobando la contraseña", async () => {
    let permiso: string;
    try {
      permiso = await responder(dev.lock, llave, actual ?? clave);
    } catch (e) {
      // La copia puede ser de cuando había otra contraseña: para restaurar hace falta la de hoy.
      if (e instanceof ErrorCopia && e.motivo === "clave") setActual("");
      throw e;
    }
    setFin(await restaurar(copia!, archivo!.name, permiso, alcance, (paso, h, t) => setAvance({ paso, pct: Math.round((h / t) * 100) })));
    onListo();
  });
  const claves = async () => {
    const e = copia!.indice.find((x) => x.k === "claves");
    if (e) await navigator.clipboard.writeText(JSON.stringify(JSON.parse(await copia!.texto(e)), null, 2));
  };
  const [clavesListas, setClavesListas] = useState(false);

  const opciones: [Alcance, string, string][] = [
    ...(r?.completa ? [["todo", "Todo", "Los datos vuelven a como estaban ese día y se devuelven los archivos."] as [Alcance, string, string]] : []),
    ["datos", "Solo los datos", "Sin tocar los archivos."],
    ...(r?.completa ? [["faltantes", "Solo los archivos que faltan", "No cambia los datos ni los archivos que ya están."] as [Alcance, string, string]] : []),
  ];

  return (
    <div className={card}>
      <p className="text-base font-semibold flex items-center gap-2"><RotateCcw className="w-4 h-4 text-[#8D996E]" /> Abrir o restaurar una copia</p>
      {fin ? (
        <div className="mt-3 space-y-3 text-sm">
          <p className="flex items-center gap-2 font-semibold"><Check className="w-4 h-4 text-[#8D996E]" /> La intranet quedó restaurada.</p>
          <p className={muted}><span>{`${num(fin.filas)} registros y ${num(fin.archivos)} archivos devueltos.`}</span> <span>Revisa Permisos: volvieron a como estaban en la copia. Si algo no quedó bien, abre la copia «Antes de restaurar».</span></p>
          {fin.omitidas.length > 0 && <p className={muted}>{`No se restauraron, porque ya no existen: ${fin.omitidas.join(", ")}.`}</p>}
          <button type="button" onClick={() => window.location.reload()} className={FUERTE}>Recargar la intranet</button>
        </div>
      ) : !copia || !r ? (
        <form className="mt-2 space-y-3 max-w-md" onSubmit={(e) => { e.preventDefault(); void abrir(); }}>
          <p className={`text-sm ${muted}`}>Sube el archivo. Se descifra aquí mismo, en este equipo; primero ves qué trae y después decides.</p>
          <label className={`${field} flex items-center gap-3 cursor-pointer focus-within:ring-2 focus-within:ring-[#8D996E]`}>
            <input type="file" accept=".pzcopia" disabled={ocupado} onChange={(e) => { setArchivo(e.target.files?.[0] || null); setOtroEquipo(false); }} className="sr-only" />
            <span className="font-semibold text-[#A45D41] shrink-0">Elegir archivo</span>
            {archivo ? <span className="truncate" data-no-i18n>{archivo.name}</span> : <span className={`truncate ${muted}`}>Termina en .pzcopia</span>}
          </label>
          {archivo && <Campo label="Contraseña con la que se hizo" type="password" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} className={field} />}
          {otroEquipo && <Campo label="Código de recuperación del equipo que la hizo" autoComplete="off" spellCheck={false} value={codigo} onChange={(e) => setCodigo(e.target.value)} className={`${field} font-mono`} />}
          <button disabled={ocupado || !archivo || !clave} className={SUAVE}><FileLock2 className="w-4 h-4" /> Abrir la copia</button>
        </form>
      ) : (
        <div className="mt-3 space-y-4">
          <div className="text-sm">
            <p className="font-semibold"><span>{r.completa ? "Copia completa" : "Copia de datos"}</span>, <span>{formatDateTimeBogota(r.fecha)}</span></p>
            <p className={muted}>
              <span>{`${num(r.filas)} registros en ${num(r.tablas)} tablas`}</span>
              {r.completa && <span>{` · ${num(r.archivos)} archivos (${peso(r.bytes)})`}</span>} · <span>Está íntegra</span>
            </p>
          </div>
          <fieldset className="space-y-2" disabled={ocupado}>
            <legend className="text-sm font-semibold mb-2">Qué restaurar</legend>
            {opciones.map(([id, t, d]) => (
              <label key={id} className={`flex gap-3 p-3 rounded-xl border cursor-pointer text-sm ${alcance === id ? "border-[#A45D41]/60 bg-[#A45D41]/8" : "border-[#8D996E]/25"}`}>
                <input type="radio" name="alcance" checked={alcance === id} onChange={() => setAlcance(id)} className="mt-1 accent-[#A45D41]" />
                <span><b>{t}.</b> <span className={muted}>{d}</span></span>
              </label>
            ))}
          </fieldset>
          {alcance !== "faltantes" && (
            <p className="text-sm p-3 rounded-xl bg-amber-500/10 border border-amber-500/40">
              Se pierde lo que el equipo haya registrado después de esa copia. Antes de cambiar nada se guarda una copia de los datos de ahora. Las contraseñas de las cuentas, los dispositivos autorizados y la Bitácora se conservan.
            </p>
          )}
          {actual !== null && <Campo label="Contraseña actual de las copias" type="password" autoComplete="off" value={actual} onChange={(e) => setActual(e.target.value)} className={field} />}
          <Campo label="Para confirmar, escribe RESTAURAR" autoComplete="off" value={palabra} onChange={(e) => setPalabra(e.target.value)} className={field} />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={ocupado || palabra.trim().toUpperCase() !== "RESTAURAR"} onClick={() => void aplicar()} className={FUERTE}><RotateCcw className="w-4 h-4" /> Restaurar</button>
            <button type="button" disabled={ocupado} onClick={cerrar} className={SUAVE}>Cerrar sin restaurar</button>
            {r.claves && <button type="button" disabled={ocupado} title="Solo hacen falta si hay que montar el servidor de nuevo" onClick={() => void claves().then(() => setClavesListas(true))} className={SUAVE}><KeyRound className="w-4 h-4" /> {clavesListas ? "Claves copiadas" : "Copiar las claves del servidor"}</button>}
          </div>
        </div>
      )}
    </div>
  );
}
