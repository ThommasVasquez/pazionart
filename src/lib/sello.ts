// Copias de seguridad cifradas (.pzcopia). Lo usan el servidor (para cerrarlas) y el navegador (para abrirlas).
//
// Cada archivo lleva una clave propia (AES-256-GCM). Esa clave queda envuelta con DOS secretos a la vez:
//   1. la llave del equipo de Seguridad informática (ECDH P-256; vive en ese navegador y no se puede exportar), y
//   2. la contraseña de las copias (PBKDF2-SHA256).
// Falta cualquiera de los dos y no abre. El servidor solo tiene las partes públicas: puede cerrar copias, no abrirlas.
// La cabecera lleva también la llave del equipo envuelta con el código de recuperación, por si ese equipo se daña.

type Bytes = Uint8Array<ArrayBuffer>;

export interface Cerradura {
  v: 1;
  devicePub: string;
  /** Llave del equipo, envuelta con el código de recuperación. */
  recovery: string;
  passPub: string;
  passSalt: string;
  passIter: number;
  /** Llave de la contraseña, envuelta con la contraseña. */
  passPriv: string;
}

export interface Entrada {
  /** datos: página de una tabla · archivo: un archivo subido · claves · estructura */
  k: "datos" | "archivo" | "claves" | "estructura";
  n: string;
  /** Tamaño del contenido, primer bloque, cantidad de bloques y posición en el archivo. */
  s: number;
  c: number;
  p: number;
  o: number;
  m?: Record<string, unknown>;
}

interface Envoltura {
  eph: string;
  salt: string;
  key: string;
}

export const BLOQUE = 4 * 1024 * 1024;
export const ITERACIONES = 600_000;
export const CLAVE_MINIMA = 12;
const MAGIA = "PZCOPIA1";
const CIERRE = "PZCOPIAF";
const COLA = 24;
const EC = { name: "ECDH", namedCurve: "P-256" } as const;
const ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const enc = new TextEncoder();
const dec = new TextDecoder();

export class ErrorCopia extends Error {
  motivo: "formato" | "incompleta" | "equipo" | "clave" | "alterada" | "codigo";
  constructor(motivo: ErrorCopia["motivo"], mensaje: string) {
    super(mensaje);
    this.motivo = motivo;
  }
}

export function aB64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}
export const deB64 = (s: string): Bytes => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const azar = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));
function unir(...partes: Uint8Array[]): Bytes {
  const out = new Uint8Array(partes.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of partes) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
const aes = (raw: Bytes) => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
async function cerrar(key: CryptoKey, data: Bytes, uso: string) {
  const iv = azar(12);
  return aB64(unir(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(uso) }, key, data))));
}
async function abrir(key: CryptoKey, caja: string, uso: string): Promise<Bytes> {
  const b = deB64(caja);
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12), additionalData: enc.encode(uso) }, key, b.slice(12)));
}
async function hkdf(ikm: Bytes, salt: Bytes, info: string) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return aes(new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info: enc.encode(info) }, k, 256)));
}
const publica = (b64: string) => crypto.subtle.importKey("raw", deB64(b64), EC, false, []);
const privada = (pkcs8: Bytes) => crypto.subtle.importKey("pkcs8", pkcs8, EC, false, ["deriveBits"]);
async function comun(priv: CryptoKey, pub: CryptoKey): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: pub }, priv, 256));
}

// ---------- Equipo, contraseña y código de recuperación ----------

async function llaveDeClave(clave: string, salt: Bytes, iter: number) {
  const k = await crypto.subtle.importKey("raw", enc.encode(clave.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  return aes(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, k, 256)));
}
const limpiarCodigo = (c: string) => c.toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "");
const llaveDeCodigo = (codigo: string) => hkdf(enc.encode(limpiarCodigo(codigo)), new Uint8Array(32), "pz-recuperacion");

/** 32 letras y números (160 bits), en grupos de cuatro. */
function nuevoCodigo() {
  return [...azar(32)].map((n) => ABC[n & 31]).join("").replace(/(.{4})(?=.)/g, "$1-");
}

export async function cerraduraDeClave(clave: string, iter = ITERACIONES): Promise<Pick<Cerradura, "passPub" | "passSalt" | "passIter" | "passPriv">> {
  const par = await crypto.subtle.generateKey(EC, true, ["deriveBits"]);
  const salt = azar(16);
  const priv = new Uint8Array(await crypto.subtle.exportKey("pkcs8", par.privateKey));
  return {
    passPub: aB64(new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey))),
    passSalt: aB64(salt),
    passIter: iter,
    passPriv: await cerrar(await llaveDeClave(clave, salt, iter), priv, "pz-clave"),
  };
}

/** Llave nueva para este equipo. La que se devuelve ya no se puede exportar. */
export async function crearCerradura(clave: string, iter = ITERACIONES): Promise<{ cerradura: Cerradura; equipo: CryptoKey; codigo: string }> {
  const par = await crypto.subtle.generateKey(EC, true, ["deriveBits"]);
  const priv = new Uint8Array(await crypto.subtle.exportKey("pkcs8", par.privateKey));
  const codigo = nuevoCodigo();
  const cerradura: Cerradura = {
    v: 1,
    devicePub: aB64(new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey))),
    recovery: await cerrar(await llaveDeCodigo(codigo), priv, "pz-recuperacion"),
    ...(await cerraduraDeClave(clave, iter)),
  };
  const equipo = await privada(priv);
  priv.fill(0);
  return { cerradura, equipo, codigo };
}

export async function recuperarEquipo(cerradura: Cerradura, codigo: string): Promise<CryptoKey> {
  try {
    return await privada(await abrir(await llaveDeCodigo(codigo), cerradura.recovery, "pz-recuperacion"));
  } catch {
    throw new ErrorCopia("codigo", "El código de recuperación no es correcto.");
  }
}

async function abrirClave(cerradura: Cerradura, clave: string): Promise<CryptoKey> {
  try {
    return await privada(await abrir(await llaveDeClave(clave, deB64(cerradura.passSalt), cerradura.passIter), cerradura.passPriv, "pz-clave"));
  } catch {
    throw new ErrorCopia("clave", "La contraseña de las copias no es correcta.");
  }
}

// ---------- Envolver con los dos secretos ----------

async function envolver(c: Cerradura, data: Bytes): Promise<Envoltura> {
  const par = (await crypto.subtle.generateKey(EC, true, ["deriveBits"])) as CryptoKeyPair;
  const eph = aB64(new Uint8Array((await crypto.subtle.exportKey("raw", par.publicKey)) as ArrayBuffer));
  const salt = azar(32);
  const ikm = unir(await comun(par.privateKey, await publica(c.devicePub)), await comun(par.privateKey, await publica(c.passPub)));
  const key = await hkdf(ikm, salt, ["pz-copia-v1", eph, c.devicePub, c.passPub].join("|"));
  return { eph, salt: aB64(salt), key: await cerrar(key, data, "pz-sobre") };
}
async function desenvolver(c: Cerradura, e: Envoltura, equipo: CryptoKey, clave: CryptoKey): Promise<Bytes> {
  const pub = await publica(e.eph);
  const ikm = unir(await comun(equipo, pub), await comun(clave, pub));
  const key = await hkdf(ikm, deB64(e.salt), ["pz-copia-v1", e.eph, c.devicePub, c.passPub].join("|"));
  try {
    return await abrir(key, e.key, "pz-sobre");
  } catch {
    throw new ErrorCopia("equipo", "Esta copia es de otro equipo de Seguridad informática.");
  }
}

/** Reto del servidor: solo lo responde quien tiene la llave del equipo y sabe la contraseña. */
export const cerrarReto = (c: Cerradura, texto: string) => envolver(c, enc.encode(texto));
export async function responderReto(c: Cerradura, reto: Envoltura, equipo: CryptoKey, clave: string) {
  return dec.decode(await desenvolver(c, reto, equipo, await abrirClave(c, clave)));
}

// ---------- Archivo ----------

const ivDe = (n: number) => {
  const iv = new Uint8Array(12);
  new DataView(iv.buffer).setUint32(8, n);
  return iv;
};
const aadDe = (huella: Bytes, n: number, tipo: number) => {
  const a = new Uint8Array(37);
  a.set(huella);
  const v = new DataView(a.buffer);
  v.setUint32(32, n);
  v.setUint8(36, tipo);
  return a;
};
const DATO = 0;
const INDICE = 1;

export async function gzip(b: Bytes): Promise<Bytes> {
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
}
export async function gunzip(b: Bytes): Promise<Bytes> {
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

export interface Contenido {
  k: Entrada["k"];
  n: string;
  m?: Record<string, unknown>;
  data: Bytes | ReadableStream<Uint8Array>;
}

/** Junta lo que llegue en bloques de 4 MB, sin cargar el archivo entero en memoria. */
async function* enBloques(data: Contenido["data"]): AsyncGenerator<Bytes> {
  if (data instanceof Uint8Array) {
    for (let i = 0; i < data.length; i += BLOQUE) yield data.slice(i, i + BLOQUE);
    return;
  }
  const r = data.getReader();
  let buf = new Uint8Array(BLOQUE);
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    for (let i = 0; i < value.length; ) {
      const t = Math.min(BLOQUE - n, value.length - i);
      buf.set(value.subarray(i, i + t), n);
      n += t;
      i += t;
      if (n === BLOQUE) {
        yield buf;
        buf = new Uint8Array(BLOQUE);
        n = 0;
      }
    }
  }
  if (n) yield buf.slice(0, n);
}

/** Cierra una copia y va entregando sus bytes en orden. `info` queda a la vista; el resto, cifrado. */
export async function* sellar(c: Cerradura, info: Record<string, unknown>, contenidos: AsyncIterable<Contenido>): AsyncGenerator<Bytes> {
  const dek = azar(32);
  const key = await aes(dek);
  const cab = enc.encode(JSON.stringify({ v: 1, info, cerradura: c, sobre: await envolver(c, dek) }));
  dek.fill(0);
  const largo = new Uint8Array(4);
  new DataView(largo.buffer).setUint32(0, cab.length);
  const inicio = unir(enc.encode(MAGIA), largo, cab);
  const huella = new Uint8Array(await crypto.subtle.digest("SHA-256", inicio));
  yield inicio;
  let pos = inicio.length;
  let n = 0;
  const bloque = async (b: Bytes, tipo: number) => {
    const out = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: ivDe(n), additionalData: aadDe(huella, n, tipo) }, key, b));
    n += 1;
    pos += out.length;
    return out;
  };
  const indice: Entrada[] = [];
  for await (const x of contenidos) {
    const e: Entrada = { k: x.k, n: x.n, s: 0, c: n, p: 0, o: pos, m: x.m };
    for await (const b of enBloques(x.data)) {
      e.s += b.length;
      e.p += 1;
      yield await bloque(b, DATO);
    }
    indice.push(e);
  }
  const oIdx = pos;
  const cIdx = n;
  for await (const b of enBloques(await gzip(enc.encode(JSON.stringify(indice))))) yield await bloque(b, INDICE);
  const cola = new Uint8Array(COLA);
  const v = new DataView(cola.buffer);
  v.setBigUint64(0, BigInt(oIdx));
  v.setUint32(8, cIdx);
  v.setUint32(12, pos - oIdx);
  cola.set(enc.encode(CIERRE), 16);
  yield cola;
}

const leer = async (f: Blob, a: number, b: number): Promise<Bytes> => new Uint8Array(await f.slice(a, b).arrayBuffer());

export interface Cabecera {
  info: Record<string, unknown>;
  cerradura: Cerradura;
  sobre: Envoltura;
}

async function leerInicio(f: Blob) {
  const p = await leer(f, 0, 12);
  if (p.length < 12 || dec.decode(p.slice(0, 8)) !== MAGIA) throw new ErrorCopia("formato", "Ese archivo no es una copia de seguridad de la intranet.");
  const largo = new DataView(p.buffer).getUint32(8);
  if (largo > 65536 || f.size < 12 + largo + COLA) throw new ErrorCopia("incompleta", "La copia está incompleta: descárgala de nuevo.");
  const todo = await leer(f, 0, 12 + largo);
  return { todo, cab: JSON.parse(dec.decode(todo.slice(12))) as Cabecera };
}
export const leerCabecera = async (f: Blob) => (await leerInicio(f)).cab;

export class Copia {
  private f: Blob;
  private key: CryptoKey;
  private huella: Bytes;
  info: Record<string, unknown>;
  indice: Entrada[] = [];
  private constructor(f: Blob, key: CryptoKey, huella: Bytes, info: Record<string, unknown>) {
    this.f = f;
    this.key = key;
    this.huella = huella;
    this.info = info;
  }

  /** Necesita la llave del equipo y la contraseña con la que se hizo esa copia. */
  static async abrir(f: Blob, equipo: CryptoKey, clave: string): Promise<Copia> {
    const { todo, cab } = await leerInicio(f);
    const dek = await desenvolver(cab.cerradura, cab.sobre, equipo, await abrirClave(cab.cerradura, clave));
    const c = new Copia(f, await aes(dek), new Uint8Array(await crypto.subtle.digest("SHA-256", todo)), cab.info);
    dek.fill(0);
    const cola = await leer(f, f.size - COLA, f.size);
    if (dec.decode(cola.slice(16)) !== CIERRE) throw new ErrorCopia("incompleta", "La copia está incompleta: descárgala de nuevo.");
    const v = new DataView(cola.buffer);
    const o = Number(v.getBigUint64(0));
    const largo = v.getUint32(12);
    if (o + largo + COLA !== f.size) throw new ErrorCopia("incompleta", "La copia está incompleta: descárgala de nuevo.");
    const partes: Bytes[] = [];
    for (let i = 0, n = v.getUint32(8); i < largo; i += BLOQUE + 16, n++) partes.push(await c.bloque(o + i, Math.min(BLOQUE + 16, largo - i), n, INDICE));
    c.indice = JSON.parse(dec.decode(await gunzip(unir(...partes)))) as Entrada[];
    return c;
  }

  private async bloque(o: number, largo: number, n: number, tipo: number): Promise<Bytes> {
    try {
      return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: ivDe(n), additionalData: aadDe(this.huella, n, tipo) }, this.key, await leer(this.f, o, o + largo)));
    } catch {
      throw new ErrorCopia("alterada", "La copia está dañada o alguien la cambió. No se usó.");
    }
  }

  async *bloques(e: Entrada): AsyncGenerator<Bytes> {
    for (let i = 0; i < e.p; i++) yield await this.bloque(e.o + i * (BLOQUE + 16), Math.min(BLOQUE, e.s - i * BLOQUE) + 16, e.c + i, DATO);
  }
  async contenido(e: Entrada): Promise<Bytes> {
    const partes: Bytes[] = [];
    for await (const b of this.bloques(e)) partes.push(b);
    return unir(...partes);
  }
  async texto(e: Entrada) {
    return dec.decode(await this.contenido(e));
  }

  /** Lee y comprueba hasta el último bloque. */
  async comprobar(avance?: (hecho: number, total: number) => void) {
    const total = this.indice.reduce((a, e) => a + e.s, 0);
    let hecho = 0;
    for (const e of this.indice)
      for await (const b of this.bloques(e)) {
        hecho += b.length;
        avance?.(hecho, total);
      }
  }
}
