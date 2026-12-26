/**
 * Dibujos del splash de carga (hojas, helechos, mandalas, felino y semillas), en SVG.
 * Cada pieza se dibuja en un viewBox de 100 × 100 y conserva el color, el lugar y el tamaño de la que reemplaza.
 */
import { useId, type ReactNode } from "react";

type Pt = [number, number];
const f = (n: number) => Math.round(n * 100) / 100;

/** Mezcla un color con negro (amt < 0) o con blanco (amt > 0): para sombras y luces del mismo tono. */
function tone(hex: string, amt: number): string {
  const m = hex.replace("#", "");
  const full = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return hex;
  const target = amt < 0 ? 0 : 255;
  const k = Math.min(1, Math.abs(amt));
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (target - c) * k));
  return "#" + ch.map((c) => c.toString(16).padStart(2, "0")).join("");
}

/** Id único y válido dentro de url(#…). */
function useSvgId(prefix: string) {
  return prefix + useId().replace(/[^a-zA-Z0-9_-]/g, "");
}

/** Curva suave (Catmull-Rom) por los puntos, sin el «M» inicial: empieza en points[0]. */
function curveThrough(points: Pt[]): string {
  let d = "";
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  return d;
}

interface LeafShape {
  L: number;
  W: number;
  /** Curvatura de la nervadura central (en anchos de hoja). */
  bend?: number;
  /** Lóbulos del borde (roble) y su profundidad. */
  lobes?: number;
  lobeAmp?: number;
  veins?: number;
}

/** Hoja con base en (0,0) apuntando hacia +x: contorno, media hoja en luz, nervadura central y nervios. */
function leafGeom({ L, W, bend = 0, lobes = 0, lobeAmp = 0, veins = 6 }: LeafShape) {
  const N = 30;
  const w = (t: number) => {
    const base = W * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.9);
    return lobes ? base * (1 - lobeAmp + lobeAmp * Math.abs(Math.cos(Math.PI * lobes * t))) : base;
  };
  const c = (t: number) => bend * W * 4 * t * (1 - t);
  const ts = Array.from({ length: N + 1 }, (_, i) => i / N);
  const top: Pt[] = ts.map((t) => [t * L, c(t) - w(t) * 1.06]);
  const bottom: Pt[] = ts.map((t) => [t * L, c(t) + w(t) * 0.94]).reverse() as Pt[];
  const rib: Pt[] = ts.filter((t) => t <= 0.97).map((t) => [t * L, c(t)]);
  const outline = `M0,0${curveThrough(top)}${curveThrough(bottom)}Z`;
  const half = `M0,0${curveThrough(top)}L${f(rib[rib.length - 1][0])},${f(rib[rib.length - 1][1])}${curveThrough([...rib].reverse())}Z`;
  const midrib = `M0,0${curveThrough(rib)}`;
  const nerves: string[] = [];
  for (let k = 0; k < veins; k++) {
    const t = 0.12 + (k * 0.6) / Math.max(1, veins - 1);
    const t2 = t + 0.13;
    for (const side of [-1, 1]) {
      const sx = t * L;
      const sy = c(t);
      nerves.push(
        `M${f(sx)},${f(sy)}Q${f(sx + 0.05 * L)},${f(sy + side * 0.5 * w(t))} ${f(t2 * L)},${f(c(t2) + side * 0.8 * w(t2))}`
      );
    }
  }
  return { outline, half, midrib, nerves };
}

/** Una hoja completa ubicada en (x, y) y girada `angle` grados. */
export function Leaf({
  x,
  y,
  angle,
  fill,
  shade,
  shadeOpacity = 0.22,
  vein,
  veinOpacity = 0.4,
  veinWidth = 0.6,
  stem = true,
  ...shape
}: LeafShape & {
  x: number;
  y: number;
  angle: number;
  fill: string;
  shade?: string;
  shadeOpacity?: number;
  vein?: string;
  veinOpacity?: number;
  veinWidth?: number;
  stem?: boolean;
}) {
  const g = leafGeom(shape);
  const id = useSvgId("lf");
  const { L, W } = shape;
  // Volumen: la base más oscura, la punta con algo de luz, un brillo suave sobre la media hoja iluminada
  // y el borde un poco más oscuro, como una hoja real vista con luz de lado.
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <defs>
        <linearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={L} y2="0">
          <stop offset="0" stopColor={tone(fill, -0.32)} />
          <stop offset="0.45" stopColor={fill} />
          <stop offset="1" stopColor={tone(fill, 0.14)} />
        </linearGradient>
        <linearGradient id={`${id}s`} gradientUnits="userSpaceOnUse" x1="0" y1={-W} x2="0" y2={W}>
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.16" />
          <stop offset="0.48" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.55" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.22" />
        </linearGradient>
        <radialGradient id={`${id}h`} gradientUnits="userSpaceOnUse" cx={L * 0.42} cy={-W * 0.35} r={Math.max(L * 0.38, W)}>
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.2" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      {stem && <path d={`M${f(-L * 0.08)},0L0,0`} stroke={tone(fill, -0.25)} strokeWidth={Math.max(0.8, W * 0.09)} strokeLinecap="round" />}
      <path d={g.outline} fill={`url(#${id}b)`} stroke={tone(fill, -0.38)} strokeWidth={Math.max(0.25, W * 0.025)} strokeOpacity="0.55" />
      {shade && <path d={g.half} fill={shade} opacity={shadeOpacity * 0.7} />}
      <path d={g.outline} fill={`url(#${id}s)`} />
      <path d={g.half} fill={`url(#${id}h)`} />
      {vein && (
        <g fill="none" strokeLinecap="round">
          {/* Nervadura en relieve: una línea de luz junto a una de sombra. */}
          <path d={g.midrib} stroke="#000000" strokeOpacity={veinOpacity * 0.35} strokeWidth={veinWidth * 2.2} transform={`translate(0 ${f(veinWidth * 0.6)})`} />
          <path d={g.midrib} stroke={vein} strokeOpacity={veinOpacity} strokeWidth={veinWidth * 1.5} />
          <path d={g.midrib} stroke="#FFFFFF" strokeOpacity={veinOpacity * 0.45} strokeWidth={veinWidth * 0.5} />
          {g.nerves.map((d, i) => (
            <g key={i}>
              <path d={d} stroke="#000000" strokeOpacity={veinOpacity * 0.25} strokeWidth={veinWidth * 1.4} transform={`translate(0 ${f(veinWidth * 0.4)})`} />
              <path d={d} stroke={vein} strokeOpacity={veinOpacity * 0.9} strokeWidth={veinWidth * 0.8} />
            </g>
          ))}
        </g>
      )}
    </g>
  );
}

/** Fronda de helecho: tallo curvo con foliolos alternos que se achican hacia la punta. */
export function Fern({ x, y, angle, length, curl = 0.18, fill, count = 13 }: { x: number; y: number; angle: number; length: number; curl?: number; fill: string; count?: number }) {
  const P1: Pt = [length * 0.5, -curl * length];
  const P2: Pt = [length, 0];
  const at = (t: number): Pt => [2 * (1 - t) * t * P1[0] + t * t * P2[0], 2 * (1 - t) * t * P1[1] + t * t * P2[1]];
  const tan = (t: number) => {
    const dx = 2 * (1 - t) * P1[0] + 2 * t * (P2[0] - P1[0]);
    const dy = 2 * (1 - t) * P1[1] + 2 * t * (P2[1] - P1[1]);
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  const leaflets: ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const t = 0.06 + (i * 0.9) / count;
    const [px, py] = at(t);
    const size = length * 0.24 * (1 - t * 0.72);
    for (const side of [-1, 1]) {
      leaflets.push(
        <Leaf key={`${i}${side}`} x={px} y={py} angle={tan(t) + side * 58} L={size} W={size * 0.26} bend={side * 0.35} fill={fill} stem={false} veins={0} />
      );
    }
  }
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d={`M0,0Q${f(P1[0])},${f(P1[1])} ${f(P2[0])},${f(P2[1])}`} fill="none" stroke={fill} strokeWidth={1.1} strokeLinecap="round" />
      {leaflets}
      <Leaf x={P2[0]} y={P2[1]} angle={tan(0.99)} L={length * 0.07} W={length * 0.018} fill={fill} stem={false} veins={0} />
    </g>
  );
}

/** Pétalo con base en el radio r0 y punta en r1, apuntando hacia arriba. */
function petalPath(r0: number, r1: number, w: number, round: boolean) {
  const h = r1 - r0;
  return round
    ? `M0,${f(-r0)}C${f(w * 0.9)},${f(-(r0 + h * 0.12))} ${f(w)},${f(-(r1 - h * 0.05))} 0,${f(-r1)}C${f(-w)},${f(-(r1 - h * 0.05))} ${f(-w * 0.9)},${f(-(r0 + h * 0.12))} 0,${f(-r0)}Z`
    : `M0,${f(-r0)}C${f(w)},${f(-(r0 + h * 0.2))} ${f(w * 0.75)},${f(-(r1 - h * 0.32))} 0,${f(-r1)}C${f(-w * 0.75)},${f(-(r1 - h * 0.32))} ${f(-w)},${f(-(r0 + h * 0.2))} 0,${f(-r0)}Z`;
}

export interface PetalRing {
  n: number;
  r0: number;
  r1: number;
  w: number;
  fill: string;
  round?: boolean;
  offset?: number;
  stroke?: string;
}
export interface DotRing {
  n: number;
  r: number;
  size: number;
  fill: string;
  offset?: number;
}

/** Mandala floral artesanal: coronas de pétalos, anillos de puntos y botón central. */
export function Mandala({ petals, dots = [], center }: { petals: PetalRing[]; dots?: DotRing[]; center: { r: number; fill: string; dot?: string } }) {
  const id = useSvgId("md");
  // Cada corona: el pétalo nace oscuro en el centro y se aclara hacia la punta; una línea de luz marca su pliegue
  // y una sombra suave lo separa de la corona de abajo.
  return (
    <g transform="translate(50 50)">
      <defs>
        {petals.map((ring, k) => (
          <radialGradient key={k} id={`${id}p${k}`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={ring.r1}>
            <stop offset={f(ring.r0 / ring.r1)} stopColor={tone(ring.fill, -0.35)} />
            <stop offset={f((ring.r0 / ring.r1 + 1) / 2)} stopColor={ring.fill} />
            <stop offset="1" stopColor={tone(ring.fill, 0.18)} />
          </radialGradient>
        ))}
        <radialGradient id={`${id}c`} cx="0.38" cy="0.35" r="0.75">
          <stop offset="0" stopColor={tone(center.fill, 0.3)} />
          <stop offset="1" stopColor={tone(center.fill, -0.3)} />
        </radialGradient>
        <filter id={`${id}sh`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0.8" stdDeviation="0.9" floodColor="#000000" floodOpacity="0.35" />
        </filter>
      </defs>
      {petals.map((ring, k) => {
        const d = petalPath(ring.r0, ring.r1, ring.w, Boolean(ring.round));
        return (
          <g key={k} fill={`url(#${id}p${k})`} stroke={ring.stroke || tone(ring.fill, -0.3)} strokeWidth={ring.stroke ? 0.8 : 0.3} strokeOpacity={ring.stroke ? 1 : 0.6} filter={`url(#${id}sh)`}>
            {Array.from({ length: ring.n }, (_, i) => {
              const rot = f((i * 360) / ring.n + (ring.offset || 0));
              return (
                <g key={i} transform={`rotate(${rot})`}>
                  <path d={d} />
                  <path d={`M0,${f(-ring.r0 - (ring.r1 - ring.r0) * 0.12)}L0,${f(-ring.r1 + (ring.r1 - ring.r0) * 0.16)}`} stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth={f(Math.max(0.3, ring.w * 0.07))} strokeLinecap="round" fill="none" />
                </g>
              );
            })}
          </g>
        );
      })}
      {dots.map((ring, k) => (
        <g key={k}>
          {Array.from({ length: ring.n }, (_, i) => {
            const a = (((i * 360) / ring.n + (ring.offset || 0)) * Math.PI) / 180;
            const cx = f(Math.sin(a) * ring.r);
            const cy = f(-Math.cos(a) * ring.r);
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={ring.size} fill={tone(ring.fill, -0.15)} />
                <circle cx={f(cx - ring.size * 0.3)} cy={f(cy - ring.size * 0.3)} r={f(ring.size * 0.4)} fill="#FFFFFF" opacity="0.45" />
              </g>
            );
          })}
        </g>
      ))}
      <circle r={center.r} fill={`url(#${id}c)`} filter={`url(#${id}sh)`} />
      {center.dot && <circle r={center.r * 0.38} fill={center.dot} opacity="0.9" />}
      <circle cx={f(-center.r * 0.35)} cy={f(-center.r * 0.38)} r={f(center.r * 0.22)} fill="#FFFFFF" opacity="0.3" />
    </g>
  );
}

/** Flor pequeña de cinco pétalos redondos. */
export function Blossom({ fill, center }: { fill: string; center: string }) {
  return (
    <Mandala petals={[{ n: 5, r0: 6, r1: 46, w: 22, fill, round: true }]} dots={[{ n: 5, r: 14, size: 2.4, fill: center, offset: 36 }]} center={{ r: 10, fill: center }} />
  );
}

/** Baya con brillo. */
export function Berry({ fill }: { fill: string }) {
  const id = useSvgId("br");
  // Esfera con luz arriba a la izquierda, reflejo del suelo abajo, brillo puntual y el cáliz seco arriba.
  return (
    <g>
      <defs>
        <radialGradient id={`${id}g`} cx="0.36" cy="0.32" r="0.78">
          <stop offset="0" stopColor={tone(fill, 0.35)} />
          <stop offset="0.45" stopColor={fill} />
          <stop offset="0.9" stopColor={tone(fill, -0.45)} />
          <stop offset="1" stopColor={tone(fill, -0.55)} />
        </radialGradient>
      </defs>
      <ellipse cx="52" cy="95" rx="30" ry="4" fill="#000000" opacity="0.25" />
      <circle cx="50" cy="54" r="42" fill={`url(#${id}g)`} />
      <ellipse cx="36" cy="36" rx="12" ry="8" fill="#FFFFFF" opacity="0.32" transform="rotate(-30 36 36)" />
      <circle cx="32" cy="32" r="3.5" fill="#FFFFFF" opacity="0.85" />
      <g transform="translate(50 15)" fill={tone(fill, -0.55)}>
        {[0, 72, 144, 216, 288].map((a) => (
          <path key={a} d="M0,0 L-2.4,-7 L0,-9 L2.4,-7 Z" transform={`rotate(${a})`} />
        ))}
      </g>
      <path d="M50,14 C49,9 46,5 43,3" fill="none" stroke="#5B4A2F" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}

/** Grano de café con su surco. */
export function Bean({ fill }: { fill: string }) {
  const id = useSvgId("bn");
  // Grano tostado: superficie aceitosa con brillo, borde oscuro y el surco hundido (sombra + filo de luz).
  return (
    <g transform="rotate(-25 50 50)">
      <defs>
        <radialGradient id={`${id}g`} cx="0.35" cy="0.3" r="0.85">
          <stop offset="0" stopColor={tone(fill, 0.25)} />
          <stop offset="0.5" stopColor={fill} />
          <stop offset="1" stopColor={tone(fill, -0.55)} />
        </radialGradient>
      </defs>
      <ellipse cx="54" cy="56" rx="30" ry="44" fill="#000000" opacity="0.3" />
      <ellipse cx="50" cy="50" rx="30" ry="44" fill={`url(#${id}g)`} />
      <path d="M50,10 C38,30 62,68 50,90" fill="none" stroke={tone(fill, -0.7)} strokeWidth="6" strokeLinecap="round" opacity="0.8" />
      <path d="M52,12 C41,31 64,68 53,88" fill="none" stroke={tone(fill, 0.4)} strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
      <ellipse cx="37" cy="30" rx="6" ry="13" fill="#FFFFFF" opacity="0.3" transform="rotate(12 37 30)" />
      <ellipse cx="35" cy="27" rx="2" ry="4" fill="#FFFFFF" opacity="0.6" transform="rotate(12 35 27)" />
    </g>
  );
}

/** Jaguar andino de frente, estilo artesanal, con rayos de sol detrás. */
export function Feline({ face, dark, nose, eye }: { face: string; dark: string; nose: string; eye: string }) {
  // Melena de sol: lóbulos redondeados alrededor de la cabeza.
  const ray = petalPath(30, 47, 6.5, true);
  const fid = useSvgId("fl");
  return (
    <g>
      <defs>
        <radialGradient id={`${fid}v`} cx="0.45" cy="0.25" r="0.85">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.3" />
        </radialGradient>
      </defs>
      <g fill={face} opacity="0.22" transform="translate(50 52)">
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d={ray} transform={`rotate(${f((i * 360) / 14)})`} />
        ))}
      </g>
      <circle cx="50" cy="52" r="31" fill={face} opacity="0.12" />
      {/* Orejas */}
      <path d="M27,40 C22,31 23,21 30,16 C37,17 43,23 45,30 Z" fill={face} />
      <path d="M73,40 C78,31 77,21 70,16 C63,17 57,23 55,30 Z" fill={face} />
      <path d="M30,34 C28,28 29,23 32,20 C36,22 39,26 40,30 Z" fill={dark} opacity="0.85" />
      <path d="M70,34 C72,28 71,23 68,20 C64,22 61,26 60,30 Z" fill={dark} opacity="0.85" />
      {/* Cabeza, con luz arriba y sombra en la quijada */}
      <path d="M50,24 C63,24 72,30 75,39 C80,43 83,51 80,59 C77,69 66,79 50,80 C34,79 23,69 20,59 C17,51 20,43 25,39 C28,30 37,24 50,24 Z" fill={face} />
      <path d="M50,24 C63,24 72,30 75,39 C80,43 83,51 80,59 C77,69 66,79 50,80 C34,79 23,69 20,59 C17,51 20,43 25,39 C28,30 37,24 50,24 Z" fill={`url(#${fid}v)`} />
      {/* Marcas de la frente y rosetas */}
      <g fill={dark} opacity="0.82">
        <path d="M50,27 C52.4,31 52.4,36 50,40 C47.6,36 47.6,31 50,27 Z" />
        <path d="M42.5,29 C44.6,32 44.6,35.5 43.2,38 C41,35.8 40.6,32 42.5,29 Z" />
        <path d="M57.5,29 C55.4,32 55.4,35.5 56.8,38 C59,35.8 59.4,32 57.5,29 Z" />
        <path d="M36,34 C37.4,35.6 37.6,37.6 36.6,39.4 C35,38.4 34.6,36 36,34 Z" />
        <path d="M64,34 C62.6,35.6 62.4,37.6 63.4,39.4 C65,38.4 65.4,36 64,34 Z" />
      </g>
      <g fill="none" stroke={dark} strokeWidth="1.1" opacity="0.75">
        <circle cx="28.5" cy="53" r="2.4" />
        <circle cx="31.5" cy="61" r="2" />
        <circle cx="71.5" cy="53" r="2.4" />
        <circle cx="68.5" cy="61" r="2" />
      </g>
      <g fill={dark} opacity="0.75">
        <circle cx="25.5" cy="58" r="1" />
        <circle cx="74.5" cy="58" r="1" />
        <circle cx="35.5" cy="67" r="0.9" />
        <circle cx="64.5" cy="67" r="0.9" />
      </g>
      {/* Ojos */}
      <path d="M33.5,48 C36.5,43.6 43,43.6 46,48 C43,51.6 36.5,51.6 33.5,48 Z" fill={eye} stroke={dark} strokeWidth="1.2" />
      <path d="M66.5,48 C63.5,43.6 57,43.6 54,48 C57,51.6 63.5,51.6 66.5,48 Z" fill={eye} stroke={dark} strokeWidth="1.2" />
      <ellipse cx="39.8" cy="47.8" rx="1.2" ry="2.8" fill={dark} />
      <ellipse cx="60.2" cy="47.8" rx="1.2" ry="2.8" fill={dark} />
      <circle cx="38.6" cy="46.6" r="0.75" fill="#FFFFFF" opacity="0.9" />
      <circle cx="59" cy="46.6" r="0.75" fill="#FFFFFF" opacity="0.9" />
      <path d="M46,49.5 C47.2,52.5 47.2,55 46.4,57" fill="none" stroke={dark} strokeWidth="1" strokeLinecap="round" opacity="0.8" />
      <path d="M54,49.5 C52.8,52.5 52.8,55 53.6,57" fill="none" stroke={dark} strokeWidth="1" strokeLinecap="round" opacity="0.8" />
      {/* Hocico, nariz y boca */}
      <ellipse cx="45" cy="64.5" rx="6.2" ry="4.6" fill="#F5F2ED" />
      <ellipse cx="55" cy="64.5" rx="6.2" ry="4.6" fill="#F5F2ED" />
      <path d="M45,57.4 C47.2,56.2 52.8,56.2 55,57.4 C55,59.6 52.2,62.2 50,63 C47.8,62.2 45,59.6 45,57.4 Z" fill={nose} />
      <path d="M50,63 L50,66 M50,66 C48.4,69 45.2,69.2 43.2,67.4 M50,66 C51.6,69 54.8,69.2 56.8,67.4" fill="none" stroke={dark} strokeWidth="1" strokeLinecap="round" />
      <g fill={dark} opacity="0.7">
        <circle cx="42.4" cy="63.2" r="0.7" />
        <circle cx="40.6" cy="65.4" r="0.7" />
        <circle cx="57.6" cy="63.2" r="0.7" />
        <circle cx="59.4" cy="65.4" r="0.7" />
      </g>
      {/* Bigotes */}
      <g fill="none" stroke={face} strokeWidth="0.6" strokeLinecap="round" opacity="0.75">
        <path d="M38,64 C31,62.5 25,62.5 19,64" />
        <path d="M38,66 C31,66 25,67.5 20,70" />
        <path d="M62,64 C69,62.5 75,62.5 81,64" />
        <path d="M62,66 C69,66 75,67.5 80,70" />
      </g>
    </g>
  );
}
