"use client";

import React, { useEffect, useId, useState } from "react";

interface LogoTextoProps {
  className?: string;
  fill?: string;
  viewBox?: string;
  preserveAspectRatio?: string;
  /** Activa el revelado caligráfico trazo por trazo preservando 100% el arte vectorial final */
  animated?: boolean;
  /** Duración total del trazo caligráfico en segundos (por defecto 2.1s) */
  duration?: number;
  /** Retraso inicial en segundos antes de empezar a escribir */
  delay?: number;
  /** Destello sutil de luz al finalizar la escritura (desaparece dejando el color original intacto) */
  shimmer?: boolean;
  /** Clave opcional para volver a reproducir la animación al cambiar de estado (ej. cambio de mundo) */
  replayKey?: string | number;
  /** Callback opcional al completar toda la escritura */
  onAnimationComplete?: () => void;
}

export interface LetteringPathDef {
  /** Trazo vectorial oficial exacto de Pazionart (intocable) */
  d: string;
  /** Ruta guía caligráfica de la máscara (en el ductus natural de escritura) */
  maskD: string;
  /** Ancho del pincel guía calibrado para cubrir el 100% del trazo sin invadir letras vecinas */
  maskWidth: number;
  /** Inicio normalizado (0..1) dentro de la duración total */
  start: number;
  /** Fin normalizado (0..1) dentro de la duración total */
  end: number;
  /** Curva de aceleración orgánica de pluma caligráfica */
  easing: string;
}

export const LETTERING_PATHS: LetteringPathDef[] = [
  // 0: P — Entrada en curva + asta vertical
  {
    d: "M12.4,489.6c0,0-4.5-14.6,15.8-23.1c0,0,17.4-6.2,49.5-10.7c0,0,86.1-18,146.9-100.8c0,0,5.6-14.1,27-6.2c0,0,16.3,3.4,12.4,25.9c0,0-47.8,191.4-14.6,293.3c0,0,47.8,131.2-3.9,86.1c0,0-60.4-52-52.3-211.6c0,0,5.8-88.9,25.3-142.4c0,0-56.9,61.9-149.7,91.2C68.7,491.3,15.8,507.6,12.4,489.6z",
    maskD:
      "M 14,484 C 95,468 180,420 245,356 C 228,440 206,570 226,685 C 238,735 256,760 264,762",
    maskWidth: 74,
    start: 0.0,
    end: 0.145,
    easing: "cubic-bezier(0.32, 0.02, 0.25, 1)",
  },
  // 1: P — Bucle principal superior
  {
    d: "M244,483.9c14.6-25.5,30.1-50.6,49.7-72.5c12.9-14.3,27.5-27.2,44-37.1c17-10.3,34.9-16.3,55-15.8c9.1,0.2,18.2,2.1,26.2,6.4c9.9,5.3,17.8,14.1,23.2,24.1c12.8,23.5,12.3,52.3,5.3,78.2c-8.6,31.8-26.6,61-51.1,83c-24.5,22-55.5,36.7-88.1,41.8c-7.9,1.2-15.9,1.9-23.7,0.1c-1.1-0.2-2.2-0.6-3-1.4c-1.7-1.7-1-4.7,0.7-6.3c1.7-1.6,4.1-2.2,6.4-2.8c48.6-12.3,91-47.2,112.3-92.6c10-21.3,15.5-45.9,8.8-68.5s-28.1-41.7-51.5-40.1c-17.7,1.2-32.7,13.1-46,24.9C286,428.5,260.9,453.5,244,483.9z",
    maskD:
      "M 244,484 C 282,422 335,368 390,372 C 440,376 444,442 418,496 C 388,554 328,586 266,592",
    maskWidth: 66,
    start: 0.115,
    end: 0.245,
    easing: "cubic-bezier(0.37, 0, 0.28, 1)",
  },
  // 2: Ligadura continua a -> z -> cola -> o
  {
    d: "M1003.3,516.1C964.3,661.7,828.6,654,828.6,654c-57.6,9.1-117.5,24.6-166.5,57.6c-12.4,8.3-24.1,17.9-33.9,29.2c-17.6,20.5-20.7,52.1-11.9,77.3c5,14.3,15.3,25.5,28.6,32.5c25,13.2,53,11.5,80.1,9.3C884.9,847,878.2,675.9,878.2,675.9c-3.9-131.7-93.4-105.8-93.4-105.8c22.5-20.2,47.2-49.7,53.3-80.4c5.7-28.7-9.6-59.9-42.6-54.7c-57.4,9-74.3,120-74.3,120c-3.2,22.8-8.7,47.3-22.2,66.5c-8.3,11.8-22.9,24.7-38.5,22.3c-8.6-1.3-11.8-8.3-15-15.6c-10.2-23.4-13.6-49.2-14.6-74.6c-1-25.5,0.1-51-1.4-76.5c-0.6-10.2-1.8-20.8-7.2-29.5c-1.4-2.3-4.1-4.7-6.5-3.3c-0.8,0.5-1.4,1.3-1.8,2.2c-2.9,5.5-3.9,11.7-5,17.8c-7.6,41.8-25.9,83.4-59.1,109.9c-4.9,3.9-10.2,7.5-16.2,9.1c-6,1.6-13,0.8-17.7-3.3c-4-3.5-5.9-8.9-7.2-14.1c-4.4-17.8-4.2-37.2,3.6-53.8c8.2-17.5,24.1-30.6,42-37.9c10.9-4.5,22.8-7.1,32.2-14.2c1.4-1,2.8-2.4,2.8-4.1c0-2.7-3.3-4-5.9-4.5c-30.2-5.1-62.4,6.1-83.9,27.9s-32.2,53.4-29.9,84c1,13.7,4.7,27.4,12.6,38.5c8,11.1,20.7,19.3,34.4,19.6c10.1,0.2,19.9-3.7,28.4-9.1c26.8-17.1,41.4-47.6,54.5-76.6c-1.2,21,0,42.5,6.6,62.4s19.1,38.5,37,49.7c5.7,3.6,12,6.4,18.7,6.8c18.8,1,35.7-15.9,45.6-30.3c11.7-17.1,18.8-37.1,23.8-57.1c0,0,7.9-85.6,55.7-97.9c0,0,26.5-7.3,20.8,23.6c0,0-4.5,45-42.2,87.2c0,0,101.9,9.6,64.2,143.5c-0.5,1.6-1.1,3.2-1.6,4.8c-10.4,29.6-24.8,58.9-44.6,83.3c-25.8,31.7-63.5,42-101.5,28.2c-14.9-5.4-26.2-15.8-29-32.5c-2.4-14.2,1.6-28.7,8-41.3c31.5-62.5,99.8-88.5,164.2-103.1c0,0,126.3-2.8,188.6-141.6c0,0,10.5-15,9.8,1.5c0,0-7.1,107.3,29.1,115.4c1.2,0.3,2.3,0.7,3.5,0.9c35.3,4.5,67.7-56.3,64-107.3c-1.3-18.2-3.7-33.7-11.7-50.5c-5.9-12.4-15.1-23-27.1-29.8c-27.8-15.8-64.1-15-86.5,9.9c-13.6,15.2-22.5,35-22.9,55.4c-0.4,20.4,8,41.2,23.7,54.2c16.8,14,39.7,18.1,61.6,18.6c22.8,0.5,46.3-2.8,65.7-14.6c19.4-11.9,33.8-33.8,31.8-56.5c-0.2-2.6-1.1-5.7-3.6-6.5c-1.8-0.5-3.7,0.4-5.2,1.4c-5.8,4-9.6,10.1-13.9,15.6c-12.3,15.6-29.9,26.7-48.9,32.5c-19,5.8-39.4,6.3-59,2.6c-16.4-3.1-33.7-10.2-41.3-25.1c-5.5-10.8-4.8-23.8-1.8-35.6c3.3-13,9.3-25.5,18.5-35.3c8.9-9.5,26.4-14.1,40-12.7c12.8,1.2,22.1,5.4,31.5,14.3c19,17.9,18.2,43.5,19.2,67.6c1,25.7-1.5,50.4-12.7,73.9c-5.4,11.2-12,7.8-17.2,1.6c-8.8-10.5-7.5-29.2-6.9-41.8c0.8-18.2,8.9-78.2-24.7-76.5c0,0-13.7-1.3-24.3,19.4L1003.3,516.1z",
    maskD:
      "M 578,456 C 522,448 474,490 480,558 C 486,616 538,622 570,582 C 596,550 606,506 614,462 C 612,512 612,570 626,614 C 638,646 664,658 690,636 C 722,608 728,538 748,492 C 766,452 806,440 822,470 C 832,492 818,536 782,566 C 824,578 864,616 864,678 C 864,752 814,836 740,850 C 668,864 624,834 632,772 C 644,716 704,672 778,656 C 858,644 926,612 978,554 C 998,532 1012,504 1026,494 C 1044,486 1040,540 1038,576 C 1038,608 1054,624 1072,616 C 1102,600 1118,536 1110,484 C 1102,442 1062,424 1022,436 C 982,448 964,492 974,530 C 986,574 1042,586 1094,568 C 1126,556 1146,536 1152,516",
    maskWidth: 72,
    start: 0.22,
    end: 0.615,
    easing: "cubic-bezier(0.42, 0.04, 0.36, 0.98)",
  },
  // 3: Segunda a + cola envolvente bajo la r
  {
    d: "M1684.4,659.4c-12,25.5-36,36.8-36,36.8c-132.8,48.8-159.3-98-159.3-98c-6.7-20-7.9-41.4-6.6-62.4c-13,29-27.7,59.5-54.5,76.6c-8.5,5.4-18.3,9.4-28.4,9.1c-13.7-0.3-26.4-8.5-34.4-19.6c-8-11.1-11.6-24.9-12.6-38.5c-2.3-30.6,8.4-62.2,29.9-84c21.5-21.8,53.7-33.1,83.9-27.9c2.7,0.5,6,1.8,5.9,4.5c0,1.7-1.4,3.1-2.8,4.1c-9.4,7.1-21.3,9.7-32.2,14.2c-17.9,7.3-33.8,20.4-42,37.9c-7.8,16.6-8,36-3.6,53.8c1.3,5.2,3.1,10.6,7.2,14.1c4.7,4.1,11.6,4.9,17.7,3.3c6-1.6,11.3-5.2,16.2-9.1c33.2-26.5,51.6-68,59.1-109.9c1.1-6.1,2-12.4,5-17.8c0.5-0.8,1-1.7,1.8-2.2c2.3-1.3,5.1,1,6.5,3.3c5.4,8.7,6.6,19.3,7.2,29.5c1.6,25.5,0.4,51,1.4,76.5c1,25.5,4.4,51.3,14.6,74.6c0,0,52.4,104.7,137.2,34.2c0,0,24.2-23.6,19.4-4.8L1684.4,659.4z",
    maskD:
      "M 1456,456 C 1402,448 1358,490 1364,556 C 1370,616 1418,622 1450,582 C 1474,550 1484,504 1492,462 C 1492,512 1492,576 1510,624 C 1534,682 1592,712 1646,686 C 1666,676 1680,664 1685,654",
    maskWidth: 66,
    start: 0.69,
    end: 0.815,
    easing: "cubic-bezier(0.36, 0.02, 0.28, 1)",
  },
  // 4: i — Trazo descendente limpio
  {
    d: "M919.8,434.7c-12.6,7.5-20.4,23.6-24.9,36.9c-4.9,14.3-6.8,29.4-8,44.5c-1.4,18-1.6,36.3,1.1,54.2c1.2,7.9,3,15.7,6.6,22.9c3.5,7.1,9,13.5,16.1,17.1c1.7,0.9,3.6,1.6,5.5,1.3c4.5-0.6,6.4-6,7.1-10.5c4.1-28.2-4.6-56.7-3.3-85.2c1.1-23,8.7-45.3,19.3-65.7c1.6-3.1,3.4-6.4,3.7-9.9c0.4-3.5-1-7.5-4.2-9c-1.6-0.7-3.3-0.8-5.1-0.8C928.5,430.7,923.9,432.2,919.8,434.7z",
    maskD: "M 936,434 C 912,470 898,518 906,570 C 910,592 918,608 922,612",
    maskWidth: 64,
    start: 0.475,
    end: 0.545,
    easing: "cubic-bezier(0.25, 0.1, 0.25, 1)",
  },
  // 5: n — Doble arco fluido
  {
    d: "M1165.3,464.6c0.1,3.8,0.5,7.6,1,11.4c6.3,53.3,22.4,106.5,54.2,149.7c3.6,4.9,8.3,10.2,14.4,10.2c0.8,0,1.7-0.1,2.4-0.5c2.5-1.4,1.8-5.2,0.8-7.9c-11.5-31.5-11.4-67.1,0.2-98.5c5.7-15.5,15.8-31.3,31.7-35.6c5.8-1.6,13.1-0.9,16.4,4c3.1,4.6,1.7,10.8,0.3,16.2c-9.9,39.1-9.6,81.8,7,118.5c6.9,15.4,17.3,30.1,32.4,37.7c10.4,5.2,22.4,6.6,34,5.5c18.6-1.8,37.2-10.6,47.5-26.1c0.9-1.3,1.7-2.8,1.6-4.3c-0.3-2.8-3.7-4.4-6.5-3.8c-2.8,0.6-5,2.6-7.3,4.3c-11.2,8.5-26.1,11.9-39.8,9c-13.7-2.9-26-11.9-32.9-24.2c-4.1-7.4-6.3-15.8-7.8-24.2c-3.4-19.5-3.2-39.5-2.3-59.4c1.2-24.9,3.6-50.8-5.4-74c-2.4-6.2-5.9-12.4-11.5-16.1c-4-2.6-8.7-3.8-13.5-4.1c-17.7-1.1-34.6,9.7-45.1,24s-15.6,31.9-19.6,49.2c-2.3-24.3-4.6-48.7-9.9-72.5c-1.6-7.2-3.7-14.7-9-19.8c-13.9-13.3-30.1,5.3-32.7,18.9C1165.4,456.2,1165.2,460.4,1165.3,464.6z",
    maskD:
      "M 1182,442 C 1188,494 1204,568 1228,628 C 1224,568 1236,506 1266,476 C 1288,456 1304,474 1300,518 C 1294,570 1302,630 1334,658 C 1360,678 1392,664 1408,644",
    maskWidth: 68,
    start: 0.59,
    end: 0.715,
    easing: "cubic-bezier(0.36, 0.02, 0.28, 1)",
  },
  // 6: r — Trazo vertical + hombro curvo
  {
    d: "M1680.4,493.9c1.3-4.3,3.2-8.5,3.8-13c0.6-4.5-0.2-9.5-3.6-12.6c-2.7-2.4-6.6-3.1-10.3-2.9c-7.8,0.5-15.1,4.7-20.6,10.3c-5.5,5.6-9.4,12.6-13,19.5c-18.5,36.3-29.1,78.6-18.6,118c1.6,6,3.7,11.9,5.4,17.9c0.2,0.9,0.5,1.8,0.1,2.6c-0.4,0.8-1.2,1.3-2,1.5c-6.3,2.1-12.2-3.6-16.2-8.9c-32.2-43.3-48.3-96.9-54.8-150.5c-0.9-7.5-1.6-15.1-0.4-22.6c2.3-14,18.2-33.6,32.9-20c6.1,5.6,8.2,14.2,9.9,22.3c4.6,23.1,6.9,46.5,9.2,69.9c4.1-20.1,11.6-39.6,23.3-56.4c11.7-16.8,27.8-30.7,46.7-38.7c9.7-4.1,22-6.1,29.7,1.1c7.6,7.1,6.5,19.4,3.3,29.4c-3.9,12.2-10,23.8-17.9,33.9c-0.9,1.2-2,2.4-3.4,2.9c-1.4,0.5-3.4-0.1-3.8-1.6C1680,495.5,1680.2,494.7,1680.4,493.9C1680.4,494,1680.4,494,1680.4,493.9z",
    maskD:
      "M 1570,440 C 1576,496 1592,570 1618,628 C 1612,566 1626,504 1658,466 C 1680,440 1702,442 1698,466 C 1696,478 1688,490 1682,498",
    maskWidth: 64,
    start: 0.785,
    end: 0.865,
    easing: "cubic-bezier(0.3, 0.05, 0.25, 1)",
  },
  // 7: t — Asta alta + curva de salida
  {
    d: "M1772.8,239.7c-1.8,4.9-3,9.2-3.6,11.3c-6.4,19.7-10.2,40-13.8,60.3c-13.7,77-24.4,155.1-20.9,233.2c1.5,33.8,5.7,67.9,17.7,99.6c7.8,20.5,21.9,42.1,43.6,44.9c16.4,2.1,32.1-7.3,44.5-18.2c26.2-23.1,44.6-54.9,51.5-89.1c1.8-8.9,2.8-18.2,1.1-27.1c-0.5-2.6-2.1-5.7-4.7-5.4c-1.8,0.2-2.9,2-3.7,3.5c-16.6,31.2-29.1,66-55.6,89.4c-4.5,3.9-9.7,7.7-15.6,7.8c-10.9,0.3-18.4-10.8-22.5-21c-11.7-29-14.7-60.8-15.8-92.1c-3-83.3,6.2-166.7,19.6-249c2.8-17,5.7-34.1,5.4-51.3c-0.1-5.2-0.7-10.9-4.3-14.6C1785.2,211.4,1777.3,227.3,1772.8,239.7z",
    maskD:
      "M 1788,224 C 1768,308 1748,434 1752,554 C 1756,626 1774,678 1806,680 C 1844,680 1876,620 1892,554",
    maskWidth: 72,
    start: 0.835,
    end: 0.925,
    easing: "cubic-bezier(0.32, 0.04, 0.24, 1)",
  },
  // 8: t — Gran trazo horizontal envolvente (cierre magistral)
  {
    d: "M1908,327.1c0,0-8.4,94.6-161.5,40.5c0,0-228.2-126.8-264.9,21c0,0-6,25.5-17.3-14.3c0,0-12-64.5,54.8-86.3c0,0,59.6-25.5,163.4,21c0,0,118.4,60.9,171.3,42.8c0,0,24,0,39.8-25.5C1893.5,326.3,1905.9,305.3,1908,327.1z",
    maskD:
      "M 1474,386 C 1476,342 1506,302 1562,298 C 1632,294 1720,348 1796,368 C 1852,380 1892,356 1906,320",
    maskWidth: 76,
    start: 0.885,
    end: 1.0,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  // 9: Filigrana interna delicada del bucle de la z
  {
    d: "M691.3,725.3c0,0-35.8,98.6,52.3,115.6C743.7,840.9,636.3,845.2,691.3,725.3z",
    maskD: "M 692,724 C 668,778 688,828 744,841",
    maskWidth: 34,
    start: 0.445,
    end: 0.515,
    easing: "cubic-bezier(0.25, 0.1, 0.25, 1)",
  },
  // 10: Filigrana interna delicada del bucle de la P
  {
    d: "M343.8,383.8c0,0,91.5,41.5,9.6,165.3C353.4,549.1,412.6,446.6,343.8,383.8z",
    maskD: "M 344,384 C 384,414 396,482 353,550",
    maskWidth: 34,
    start: 0.205,
    end: 0.275,
    easing: "cubic-bezier(0.25, 0.1, 0.25, 1)",
  },
];

export default function LogoTexto({
  className = "w-auto h-auto",
  fill = "#F5F2ED",
  viewBox = "4 207 1912 661",
  preserveAspectRatio = "xMidYMid meet",
  animated = false,
  duration = 2.1,
  delay = 0,
  shimmer = true,
  replayKey,
  onAnimationComplete,
}: LogoTextoProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const runKey = `${replayKey ?? "default"}-${delay}-${duration}`;
  const [completedKey, setCompletedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!animated) return;

    const sheenDurationMs = shimmer ? 850 : 0;
    const totalMs = Math.ceil((delay + duration) * 1000) + sheenDurationMs + 80;

    const timer = window.setTimeout(() => {
      setCompletedKey(runKey);
      onAnimationComplete?.();
    }, totalMs);

    return () => window.clearTimeout(timer);
  }, [animated, duration, delay, shimmer, runKey, onAnimationComplete]);

  const isDone = !animated || completedKey === runKey;
  const useMasks = animated && !isDone;

  return (
    <svg
      key={animated ? `anim-${runKey}` : "static"}
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      className={className}
      preserveAspectRatio={preserveAspectRatio}
      aria-label="Pazionart"
    >
      {useMasks && (
        <defs>
          {LETTERING_PATHS.map((item, idx) => {
            const strokeDelay = delay + item.start * duration;
            const strokeDuration = Math.max(0.12, (item.end - item.start) * duration);
            return (
              <mask
                key={idx}
                id={`${uid}-m-${idx}`}
                maskUnits="userSpaceOnUse"
                x="0"
                y="180"
                width="1920"
                height="720"
              >
                <path
                  d={item.maskD}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={item.maskWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={100}
                  className="pazionart-stroke-reveal"
                  style={{
                    animationDuration: `${strokeDuration.toFixed(3)}s`,
                    animationDelay: `${strokeDelay.toFixed(3)}s`,
                    animationTimingFunction: item.easing,
                  }}
                />
              </mask>
            );
          })}

          {shimmer && (
            <>
              <mask
                id={`${uid}-logo-shape`}
                maskUnits="userSpaceOnUse"
                x="0"
                y="180"
                width="1920"
                height="720"
              >
                {LETTERING_PATHS.map((item, idx) => (
                  <path key={idx} fill="#FFFFFF" d={item.d} />
                ))}
              </mask>

              <linearGradient id={`${uid}-sheen-grad`} x1="0%" y1="0%" x2="100%" y2="18%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="40%" stopColor="#FFF7E8" stopOpacity="0.22" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.65" />
                <stop offset="60%" stopColor="#FFF7E8" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </>
          )}
        </defs>
      )}

      {/* Trazos vectoriales oficiales 100% intactos */}
      <g>
        {LETTERING_PATHS.map((item, idx) => (
          <path
            key={idx}
            fill={fill}
            d={item.d}
            mask={useMasks ? `url(#${uid}-m-${idx})` : undefined}
          />
        ))}
      </g>

      {/* Barrido de brillo efímero al cerrar el trazo final (se disuelve a 0% dejando el arte original intacto) */}
      {useMasks && shimmer && (
        <g mask={`url(#${uid}-logo-shape)`} pointerEvents="none">
          <rect
            x="0"
            y="180"
            width="1920"
            height="720"
            fill={`url(#${uid}-sheen-grad)`}
            className="pazionart-lettering-sheen-band"
            style={{
              animationDuration: "0.85s",
              animationDelay: `${(delay + duration * 0.92).toFixed(3)}s`,
              animationTimingFunction: "cubic-bezier(0.25, 0.1, 0.25, 1)",
            }}
          />
        </g>
      )}
    </svg>
  );
}
