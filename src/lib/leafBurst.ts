import gsap from "gsap";

const LEAF_COLORS = [
  "#5B7E43", // verde bosque intenso
  "#7A9652", // verde salvia vivo
  "#8D996E", // oliva clásico Pazionart
  "#B95A34", // terracota rojizo
  "#C2825D", // canela tostada
  "#D4A346", // ocre dorado otoñal
  "#8A4B2A", // marrón hoja seca
  "#E2DACB", // hoja marfil
];

const LEAF_SVGS = [
  // 1. Hoja de Roble / Encino
  (c: string) => `
    <svg viewBox="0 0 32 32" class="w-full h-full" style="color: ${c}; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4));">
      <path d="M16 2 C13 5 10 7 11 10 C8 11 7 14 9 17 C6 18 6 22 10 24 C9 26 12 27 15 27 L15 31 C15 31.5 17 31.5 17 31 L17 27 C20 27 23 26 22 24 C26 22 26 18 23 17 C25 14 24 11 21 10 C22 7 19 5 16 2 Z" fill="currentColor"/>
      <path d="M16 4 L16 30" stroke="rgba(0,0,0,0.35)" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M16 11 L12 9 M16 15 L20 13 M16 19 L11 17 M16 23 L21 21" stroke="rgba(0,0,0,0.3)" stroke-width="1" stroke-linecap="round"/>
    </svg>
  `,
  // 2. Hoja de Café / Laurel
  (c: string) => `
    <svg viewBox="0 0 32 32" class="w-full h-full" style="color: ${c}; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4));">
      <path d="M16 2 C9 7 5 15 7 23 C9 26 14 27 15 27 L15 31 C15 31.5 17 31.5 17 31 L17 27 C18 27 23 26 25 23 C27 15 23 7 16 2 Z" fill="currentColor"/>
      <path d="M16 3 L16 30" stroke="rgba(0,0,0,0.35)" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M16 8 L10 6 M16 13 L22 11 M16 18 L10 16 M16 23 L22 21" stroke="rgba(0,0,0,0.3)" stroke-width="1" stroke-linecap="round"/>
    </svg>
  `,
  // 3. Hoja de Arce / Otoño
  (c: string) => `
    <svg viewBox="0 0 32 32" class="w-full h-full" style="color: ${c}; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4));">
      <path d="M16 2 L18 8 L24 7 L21 12 L27 15 L21 18 L22 24 L17 22 L17 31 C17 31.5 15 31.5 15 31 L15 22 L10 24 L11 18 L5 15 L11 12 L8 7 L14 8 Z" fill="currentColor"/>
      <path d="M16 4 L16 30" stroke="rgba(0,0,0,0.35)" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M16 14 L23 10 M16 14 L9 10 M16 19 L23 22 M16 19 L9 22" stroke="rgba(0,0,0,0.3)" stroke-width="1" stroke-linecap="round"/>
    </svg>
  `,
  // 4. Hoja silvestre curvada de brisa
  (c: string) => `
    <svg viewBox="0 0 32 32" class="w-full h-full" style="color: ${c}; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4));">
      <path d="M6 26 C7 28 8 29 10 30 C10.5 30 11 29 11 28 C11 26 12 25 14 24 C22 22 26 14 26 4 C16 4 8 8 6 16 C5 20 5 23 6 26 Z" fill="currentColor"/>
      <path d="M10 29 C12 26 14 23 18 16 C22 9 24 6 25 5" stroke="rgba(0,0,0,0.35)" stroke-width="1.4" stroke-linecap="round" fill="none"/>
      <path d="M16 19 L12 17 M19 14 L15 11 M22 10 L18 8" stroke="rgba(0,0,0,0.3)" stroke-width="1" stroke-linecap="round"/>
    </svg>
  `,
];

export function triggerLeafBurst(
  el: HTMLElement,
  options?: { direction?: "up" | "down"; count?: number }
) {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;

  const originX = rect.left + rect.width / 2;
  const originY = rect.top + rect.height / 2;
  const direction = options?.direction ?? "up";
  const leafCount = options?.count ?? 32;

  for (let i = 0; i < leafCount; i++) {
    const leaf = document.createElement("div");
    leaf.className = "fixed pointer-events-none select-none z-[9999]";

    const size = Math.floor(Math.random() * 11) + 15;
    leaf.style.width = `${size}px`;
    leaf.style.height = `${size}px`;
    leaf.style.left = `${originX}px`;
    leaf.style.top = `${originY}px`;
    leaf.style.willChange = "transform, opacity, filter";

    const color = LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)];
    const svgBuilder = LEAF_SVGS[Math.floor(Math.random() * LEAF_SVGS.length)];
    leaf.innerHTML = svgBuilder(color);

    document.body.appendChild(leaf);

    const angle = (Math.PI * 2 * i) / leafCount + (Math.random() - 0.5) * 0.6;
    const distance = Math.random() * 105 + 65;

    const verticalBias =
      direction === "down"
        ? Math.random() * 55 + 20
        : -(Math.random() * 80 + 50);

    const burstX = Math.cos(angle) * distance;
    const burstY = Math.sin(angle) * (distance * 0.75) + verticalBias;

    const gravityFallY = Math.random() * 75 + 45;
    const windDriftX = (Math.random() - 0.35) * 55;

    const initialRot = Math.random() * 360;
    const spinAmount = (Math.random() - 0.5) * 720;

    const tl = gsap.timeline({
      onComplete: () => {
        leaf.remove();
      },
    });

    gsap.set(leaf, {
      xPercent: -50,
      yPercent: -50,
      scale: 0.25,
      opacity: 1,
      rotation: initialRot,
    });

    tl.to(leaf, {
      x: burstX,
      y: burstY,
      scale: Math.random() * 0.4 + 0.85,
      rotation: initialRot + spinAmount * 0.45,
      duration: 0.65,
      ease: "power3.out",
    }).to(leaf, {
      x: burstX + windDriftX,
      y: burstY + gravityFallY,
      rotation: initialRot + spinAmount,
      opacity: 0,
      filter: "blur(5px)",
      duration: 1.35,
      ease: "power2.in",
    });
  }

  gsap.fromTo(
    el,
    { scale: 0.9 },
    { scale: 1, duration: 0.45, ease: "back.out(2.2)" }
  );
}
