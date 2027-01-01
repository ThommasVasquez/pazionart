"use client";

import { useState, type ComponentProps, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { TeamMember } from "@/lib/intranet";
import { mentionTag } from "./MentionHoverCard";
import { UserAvatar } from "./ProfileModal";
import s from "./mencion.module.css";

const llano = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Cuadro de texto que, al escribir @, sugiere a quién etiquetar. */
export default function TextoConMenciones({ campo, team, claro = false, value, onValor, onPersona, onKeyDown, onBlur, ...resto }: Omit<ComponentProps<"textarea">, "value" | "onChange" | "ref"> & {
  campo: RefObject<HTMLTextAreaElement | null>; team: TeamMember[]; claro?: boolean; value: string; onValor: (v: string) => void;
  /** Se eligió a esta persona (dos pueden llamarse igual). */
  onPersona: (id: string) => void;
}) {
  const [busca, setBusca] = useState<{ q: string; left: number; ancho: number; top?: number; bottom?: number } | null>(null);
  const [activa, setActiva] = useState(0);
  const salen = busca ? team.filter((m) => !busca.q || llano(m.name).split(/\s+/).some((w) => w.startsWith(llano(busca.q)))).slice(0, 6) : [];

  /** Mira si justo antes del cursor hay un «@algo» a medio escribir. */
  const mirar = (el: HTMLTextAreaElement) => {
    const m = el.value.slice(0, el.selectionStart ?? el.value.length).match(/(?:^|[\s(])@([\p{L}\p{N}_]*)$/u);
    setActiva(0);
    if (!m) return setBusca(null);
    const r = el.getBoundingClientRect(), ancho = Math.min(290, window.innerWidth - 16);
    // Arriba del cuadro si cabe: abajo la taparía el teclado del celular.
    setBusca({ q: m[1], ancho, left: Math.max(8, Math.min(r.left, window.innerWidth - ancho - 8)), ...(r.top > 330 ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
  };
  const elegir = (m: TeamMember) => {
    const el = campo.current, pos = el?.selectionStart ?? value.length;
    const antes = value.slice(0, pos).replace(/@[\p{L}\p{N}_]*$/u, `@${mentionTag(m.name)} `);
    onPersona(m.id);
    onValor(antes + value.slice(pos).replace(/^ /, ""));
    setBusca(null);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(antes.length, antes.length); });
  };
  const quieto = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <>
      <textarea {...resto} ref={campo} value={value} data-sugiere={salen.length ? "" : undefined} aria-autocomplete="list"
        onChange={(e) => { onValor(e.target.value); mirar(e.target); }}
        onClick={(e) => { mirar(e.currentTarget); resto.onClick?.(e); }}
        onBlur={(e) => { setBusca(null); onBlur?.(e); }}
        onKeyDown={(e) => {
          if (salen.length && !e.nativeEvent.isComposing) {
            const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
            if (d || e.key === "Enter" || e.key === "Tab" || e.key === "Escape") {
              e.preventDefault(); e.stopPropagation();
              if (d) setActiva((a) => (a + d + salen.length) % salen.length);
              else if (e.key === "Escape") setBusca(null);
              else elegir(salen[activa]);
              return;
            }
          }
          onKeyDown?.(e);
        }} />
      {busca && salen.length > 0 && createPortal(
        <ul role="listbox" aria-label="Mencionar a" data-menu className={s.lista} data-modo={claro ? "claro" : "oscuro"} style={{ left: busca.left, top: busca.top, bottom: busca.bottom, width: busca.ancho }} onPointerDown={quieto} onPointerUp={quieto} onClick={quieto}>
          {salen.map((m, i) => (
            <li key={m.id} role="option" aria-selected={i === activa}>
              {/* Sin quitarle el cursor al texto: al perderlo se guardaría a medio escribir. */}
              <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(m)} onMouseEnter={() => setActiva(i)}>
                <UserAvatar name={m.name} url={m.avatarUrl} userId={m.id} className="w-8 h-8 text-xs" />
                <span><b translate="no">{m.name}</b>{m.jobTitle && <small>{m.jobTitle}</small>}</span>
              </button>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </>
  );
}
