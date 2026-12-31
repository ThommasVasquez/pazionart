import { useMemo } from "react";

/** Países en el idioma de la página: [código ISO, nombre], con Colombia de primera. */
export function useCountries(lang: string) {
  return useMemo(() => {
    const dn = new Intl.DisplayNames([lang], { type: "region", fallback: "none" });
    const out: Array<[string, string]> = [];
    const A = 65;
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 26; j++) {
        const code = String.fromCharCode(A + i, A + j);
        if (["AA", "QM", "QN", "QO", "QP", "QQ", "QR", "QS", "QT", "QU", "QV", "QW", "QX", "QY", "QZ", "XA", "XB", "XK", "ZZ", "EU", "UN", "EZ"].includes(code)) continue;
        const name = dn.of(code);
        if (name && name !== code) out.push([code, name]);
      }
    out.sort((a, b) => a[1].localeCompare(b[1], lang));
    const co = out.findIndex(([c]) => c === "CO");
    if (co > 0) out.unshift(out.splice(co, 1)[0]);
    return out;
  }, [lang]);
}
