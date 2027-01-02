// Lo que hace el equipo de Seguridad informática con las copias: guardar su llave, responder el reto,
// bajar y comprobar una copia, y restaurarla. El cifrado está en sello.ts.
import { getApiBase, getDeviceId, getStoredToken, intranetFetch } from "./intranet";
import { Copia, gunzip, responderReto, type Cerradura, type Entrada } from "./sello";

const BASE = "pz-seguridad";

function conBase<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((ok, mal) => {
    const abrir = indexedDB.open(BASE, 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore("llave");
    abrir.onerror = () => mal(abrir.error);
    abrir.onsuccess = () => {
      const tx = abrir.result.transaction("llave", modo);
      const r = f(tx.objectStore("llave"));
      tx.oncomplete = () => {
        abrir.result.close();
        ok(r.result as T);
      };
      tx.onerror = () => mal(tx.error);
    };
  });
}
/** La llave queda en este navegador y no se puede exportar. Se guarda con su parte pública para saber cuál es. */
export async function guardarLlave(pub: string, llave: CryptoKey) {
  await conBase("readwrite", (s) => s.put({ pub, llave }, "equipo"));
  await navigator.storage?.persist?.().catch(() => false);
}
export async function leerLlave(pub: string): Promise<CryptoKey | null> {
  const r = await conBase<{ pub: string; llave: CryptoKey } | undefined>("readonly", (s) => s.get("equipo")).catch(() => undefined);
  return r?.pub === pub ? r.llave : null;
}
/** Solicitud de rescate hecha desde este navegador: su llave tampoco se puede exportar. */
export interface SolicitudLocal {
  id: string;
  token: string;
  pub: string;
  priv: CryptoKey;
}
export const guardarSolicitud = (s: SolicitudLocal) => conBase("readwrite", (b) => b.put(s, "rescate"));
export const leerSolicitud = () => conBase<SolicitudLocal | undefined>("readonly", (b) => b.get("rescate"));
export const borrarSolicitud = () => conBase("readwrite", (b) => b.delete("rescate"));

export const borrarLlave = () => conBase("readwrite", (s) => s.delete("equipo"));

export async function responder(cerradura: Cerradura, llave: CryptoKey, clave: string): Promise<string> {
  const d = await intranetFetch<{ reto: Parameters<typeof responderReto>[1] }>("/api/seguridad/desafio", { method: "POST", body: "{}" });
  return responderReto(cerradura, d.reto, llave, clave);
}
const conPermiso = (permiso: string) => ({ "X-Seguridad": permiso });
export const pedir = <T,>(ruta: string, permiso: string, method = "POST", body: unknown = {}) =>
  intranetFetch<T>(`/api/seguridad/${ruta}`, { method, headers: conPermiso(permiso), body: JSON.stringify(body) });

// ---------- Bajar ----------

interface Destino {
  createWritable(): Promise<WritableStream<Uint8Array>>;
  getFile(): Promise<File>;
}
/** En Chrome y Edge se elige dónde guardar y se escribe directo al disco; en los demás va a Descargas. */
export async function elegirDestino(nombre: string): Promise<Destino | null> {
  const w = window as unknown as { showSaveFilePicker?: (o: unknown) => Promise<Destino> };
  if (!w.showSaveFilePicker) return null;
  return w.showSaveFilePicker({ suggestedName: nombre, types: [{ description: "Copia de Pazionart", accept: { "application/octet-stream": [".pzcopia"] } }] });
}

export async function bajar(ruta: string, permiso: string, nombre: string, destino: Destino | null, avance: (bytes: number) => void): Promise<Blob> {
  const res = await fetch(`${getApiBase()}/api/seguridad/${ruta}`, {
    headers: { Authorization: `Bearer ${getStoredToken() || ""}`, "X-Device-Id": getDeviceId(), ...conPermiso(permiso) },
  });
  if (!res.ok || !res.body) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || "No se pudo bajar la copia.");
  let n = 0;
  const contado = res.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(b, c) {
        n += b.length;
        avance(n);
        c.enqueue(b);
      },
    })
  );
  if (destino) {
    await contado.pipeTo(await destino.createWritable());
    return destino.getFile();
  }
  const blob = await new Response(contado).blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return blob;
}

// ---------- Mirar y restaurar ----------

export interface ResumenCopia {
  completa: boolean;
  fecha: string;
  por: string;
  tablas: number;
  filas: number;
  archivos: number;
  bytes: number;
  claves: boolean;
}
export function resumir(c: Copia): ResumenCopia {
  const datos = c.indice.filter((e) => e.k === "datos");
  const archivos = c.indice.filter((e) => e.k === "archivo");
  return {
    completa: c.info.tipo === "completa",
    fecha: String(c.info.fecha || ""),
    por: String(c.info.por || ""),
    tablas: new Set(datos.map((e) => `${e.m?.db}/${e.m?.t}`)).size,
    filas: datos.reduce((a, e) => a + Number(e.m?.r || 0), 0),
    archivos: archivos.length,
    bytes: archivos.reduce((a, e) => a + e.s, 0),
    claves: c.indice.some((e) => e.k === "claves"),
  };
}

async function enParalelo<T>(lista: T[], cuantos: number, f: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(cuantos, lista.length) }, async () => {
      while (i < lista.length) await f(lista[i++]);
    })
  );
}

const PARTE = 8; // bloques de 4 MB por envío

async function subirArchivo(c: Copia, e: Entrada, permiso: string) {
  const base = `restaurar/archivo?b=${encodeURIComponent(String(e.m?.b))}&k=${encodeURIComponent(e.n)}`;
  const meta = `&meta=${encodeURIComponent(JSON.stringify({ h: e.m?.h, x: e.m?.x }))}`;
  const enviar = <T,>(q: string, method: string, body?: BodyInit) =>
    intranetFetch<T>(`/api/seguridad/${base}${q}`, { method, headers: { ...conPermiso(permiso), "Content-Type": "application/octet-stream" }, body });
  if (e.p <= PARTE) {
    await enviar(meta, "PUT", new Blob([await c.contenido(e)]));
    return;
  }
  const { id } = await enviar<{ id: string }>(`${meta}&paso=empezar`, "POST");
  const q = `&id=${encodeURIComponent(id)}`;
  const partes: unknown[] = [];
  let buf: Uint8Array<ArrayBuffer>[] = [];
  const cortar = async () => {
    const r = await enviar<{ parte: unknown }>(`${q}&paso=parte&n=${partes.length + 1}`, "PUT", new Blob(buf));
    partes.push(r.parte);
    buf = [];
  };
  for await (const b of c.bloques(e)) {
    buf.push(b);
    if (buf.length === PARTE) await cortar();
  }
  if (buf.length) await cortar();
  await enviar(`${q}&paso=terminar`, "POST", JSON.stringify({ partes }));
}

export type Alcance = "todo" | "datos" | "faltantes";
export interface Resultado {
  filas: number;
  archivos: number;
  omitidas: string[];
}

export async function restaurar(c: Copia, nombre: string, permiso: string, alcance: Alcance, avance: (paso: string, hecho: number, total: number) => void): Promise<Resultado> {
  let cambio = false;
  try {
    const estructura: Record<string, unknown> = {};
    if (alcance !== "faltantes")
      for (const e of c.indice.filter((x) => x.k === "estructura")) estructura[e.n] = JSON.parse(new TextDecoder().decode(await gunzip(await c.contenido(e))));
    avance("Preparando", 0, 1);
    const ya = await pedir<{ tablas: Record<string, string[]>; files: Record<string, Record<string, [number, string]>> }>("restaurar/empezar", permiso, "POST", { nombre, estructura });

    const archivos = alcance === "datos" ? [] : c.indice.filter((e) => e.k === "archivo");
    const hoy = (e: Entrada) => ya.files[String(e.m?.b)]?.[e.n];
    const faltan = archivos.filter((e) => !hoy(e));
    const distintos = alcance === "todo" ? archivos.filter((e) => hoy(e) && (hoy(e)[0] !== e.s || hoy(e)[1] !== e.m?.e)) : [];
    const subir = async (lista: Entrada[], paso: string) => {
      const total = lista.reduce((a, e) => a + e.s, 0) || 1;
      let hecho = 0;
      avance(paso, 0, total);
      await enParalelo(lista, 3, async (e) => {
        await subirArchivo(c, e, permiso);
        cambio = true;
        hecho += e.s;
        avance(paso, hecho, total);
      });
    };
    if (faltan.length) await subir(faltan, "Devolviendo los archivos que faltan");

    let filas = 0;
    const omitidas: string[] = [];
    if (alcance !== "faltantes") {
      const datos = c.indice.filter((e) => e.k === "datos");
      const sirven = datos.filter((e) => ya.tablas[String(e.m?.db)]?.includes(String(e.m?.t)));
      for (const e of datos) if (!sirven.includes(e) && String(e.n).endsWith("/0") && e.m?.t !== "devices") omitidas.push(String(e.m?.t));
      const cuenta: Record<string, Record<string, number>> = {};
      const columnas: Record<string, Record<string, string[]>> = {};
      let hecho = 0;
      // La primera página de cada tabla va antes: crea el espacio donde caen las demás.
      const enviar = async (e: Entrada) => {
        const db = String(e.m?.db);
        const t = String(e.m?.t);
        const bytes = await c.contenido(e);
        if (!columnas[db]?.[t]) {
          const { c: cols } = JSON.parse(new TextDecoder().decode(await gunzip(bytes))) as { c: string[] };
          (columnas[db] ||= {})[t] = cols;
        }
        const r = await intranetFetch<{ filas: number }>(`/api/seguridad/restaurar/pagina?db=${db}&t=${encodeURIComponent(t)}`, {
          method: "POST",
          headers: { ...conPermiso(permiso), "Content-Type": "application/octet-stream" },
          body: new Blob([bytes]),
        });
        (cuenta[db] ||= {})[t] = (cuenta[db][t] || 0) + r.filas;
        filas += r.filas;
        avance("Preparando los datos", ++hecho, sirven.length);
      };
      await enParalelo(sirven.filter((e) => e.n.endsWith("/0")), 4, enviar);
      await enParalelo(sirven.filter((e) => !e.n.endsWith("/0")), 4, enviar);
      let i = 0;
      const bases = Object.keys(cuenta).sort((a, b) => Number(b === "intranet") - Number(a === "intranet"));
      for (const db of bases) {
        avance("Cambiando los datos", i++, bases.length);
        await pedir("restaurar/aplicar", permiso, "POST", { db, tablas: cuenta[db], columnas: columnas[db] });
        cambio = true;
      }
    }
    if (distintos.length) await subir(distintos, "Devolviendo los archivos que cambiaron");
    const n = faltan.length + distintos.length;
    await pedir("restaurar/terminar", permiso, "POST", { filas, archivos: n });
    return { filas, archivos: n, omitidas };
  } catch (e) {
    await pedir("restaurar/terminar", permiso, "POST", { cancelada: true }).catch(() => {});
    throw new Error(`${(e as Error).message} ${cambio ? "La restauración quedó a medias: vuelve a empezarla con la misma copia." : "No se cambió nada en la intranet."}`);
  }
}

/** Abre una hoja con un código para imprimirlo. */
export function imprimirCodigo(titulo: string, codigo: string, nota: string) {
  const w = window.open("", "_blank", "width=720,height=520");
  if (!w) return;
  w.document.title = titulo;
  w.document.body.style.cssText = "font:16px/1.5 system-ui;padding:48px;color:#1A2219";
  for (const [tag, t, css] of [["h1", titulo, "font-size:22px"], ["p", codigo, "font:600 22px ui-monospace,monospace;letter-spacing:.04em"], ["p", nota, ""]]) {
    const el = w.document.createElement(tag);
    el.textContent = t;
    el.style.cssText = css;
    w.document.body.append(el);
  }
  w.print();
}
