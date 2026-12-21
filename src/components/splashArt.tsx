/**
 * Dibujos del splash de carga (hojas, helechos, mandalas, felino y semillas), en SVG.
 * Cada pieza se dibuja en un viewBox de 100 × 100 y conserva el color, el lugar y el tamaño de la que reemplaza.
 */
import type { ReactNode } from "react";

type Pt = [number, number];
const f = (n: number) => Math.round(n * 100) / 100;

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
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      {stem && <path d={`M${f(-shape.L * 0.08)},0L0,0`} stroke={fill} strokeWidth={Math.max(0.8, shape.W * 0.09)} strokeLinecap="round" />}
      <path d={g.outline} fill={fill} />
      {shade && <path d={g.half} fill={shade} opacity={shadeOpacity} />}
      {vein && (
        <g fill="none" stroke={vein} strokeLinecap="round" opacity={veinOpacity}>
          <path d={g.midrib} strokeWidth={veinWidth * 1.6} />
          {g.nerves.map((d, i) => (
            <path key={i} d={d} strokeWidth={veinWidth} />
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
  return (
    <g transform="translate(50 50)">
      {petals.map((ring, k) => {
        const d = petalPath(ring.r0, ring.r1, ring.w, Boolean(ring.round));
        return (
          <g key={k} fill={ring.fill} stroke={ring.stroke} strokeWidth={ring.stroke ? 0.8 : undefined}>
            {Array.from({ length: ring.n }, (_, i) => (
              <path key={i} d={d} transform={`rotate(${f((i * 360) / ring.n + (ring.offset || 0))})`} />
            ))}
          </g>
        );
      })}
      {dots.map((ring, k) => (
        <g key={k} fill={ring.fill}>
          {Array.from({ length: ring.n }, (_, i) => {
            const a = (((i * 360) / ring.n + (ring.offset || 0)) * Math.PI) / 180;
            return <circle key={i} cx={f(Math.sin(a) * ring.r)} cy={f(-Math.cos(a) * ring.r)} r={ring.size} />;
          })}
        </g>
      ))}
      <circle r={center.r} fill={center.fill} />
      {center.dot && <circle r={center.r * 0.38} fill={center.dot} />}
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
  return (
    <g>
      <circle cx="50" cy="54" r="42" fill={fill} />
      <circle cx="36" cy="38" r="11" fill="#FFFFFF" opacity="0.28" />
      <path d="M50,14 L44,4 M50,14 L58,6" stroke={fill} strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

/** Grano de café con su surco. */
export function Bean({ fill }: { fill: string }) {
  return (
    <g transform="rotate(-25 50 50)">
      <ellipse cx="50" cy="50" rx="30" ry="44" fill={fill} />
      <path d="M50,10 C38,30 62,68 50,90" fill="none" stroke="#291D19" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
      <ellipse cx="38" cy="32" rx="7" ry="12" fill="#FFFFFF" opacity="0.18" />
    </g>
  );
}

/** Jaguar andino de frente, estilo artesanal, con rayos de sol detrás. */
export function Feline({ face, dark, nose, eye }: { face: string; dark: string; nose: string; eye: string }) {
  // Melena de sol: lóbulos redondeados alrededor de la cabeza.
  const ray = petalPath(30, 47, 6.5, true);
  return (
    <g>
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
      {/* Cabeza */}
      <path d="M50,24 C63,24 72,30 75,39 C80,43 83,51 80,59 C77,69 66,79 50,80 C34,79 23,69 20,59 C17,51 20,43 25,39 C28,30 37,24 50,24 Z" fill={face} />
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
