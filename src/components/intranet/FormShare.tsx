"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { formLink } from "@/lib/intranet";
import { Check, Copy, Download, MessageCircle, X } from "lucide-react";

/** Ventana para compartir el link de un formulario: copiar, WhatsApp y código QR. */
export default function FormShare({ title, token, slug, isLight, onClose }: { title: string; token: string; slug: string | null; isLight: boolean; onClose: () => void }) {
  const link = formLink({ token, slug });
  const plain = title.replace(/\*/g, "");
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(link, { margin: 2, width: 900, color: { dark: "#1A2219", light: "#FFFFFF" } }).then((url) => active && setQr(url)).catch(() => {});
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKey);
    };
  }, [link, onClose]);

  const btn = `inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer ${isLight ? "border-[#1A2219]/15 hover:bg-black/5" : "border-[#8D996E]/25 hover:bg-white/5"}`;
  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Compartir formulario"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={`w-full max-w-sm max-h-full overflow-y-auto rounded-2xl border p-5 space-y-4 ${isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <p className="font-semibold">Compartir formulario</p>
            <p className="text-xs opacity-70 truncate">{plain}</p>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {qr ? <img src={qr} alt="Código QR del formulario" className="w-52 h-52 mx-auto rounded-xl bg-white" /> : <div className="w-52 h-52 mx-auto rounded-xl bg-white" />}
        <p className="text-xs text-center font-mono break-all opacity-80">{link}</p>
        <div className="grid gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${plain}\n${link}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#1a7e3f] hover:bg-[#22964d] text-white text-sm font-semibold"
          >
            <MessageCircle className="w-4 h-4" /> Enviar por WhatsApp
          </a>
          <button
            type="button"
            className={btn}
            onClick={() => void navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); })}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copiado" : "Copiar link"}
          </button>
          <a href={qr || undefined} download={`QR ${plain.replace(/[\\/:*?"<>|]/g, " ").trim()}.png`} className={btn}>
            <Download className="w-4 h-4" /> Descargar QR
          </a>
        </div>
        <p className="text-[11px] text-center opacity-70">Cualquiera con el link puede responder, sin tener cuenta.</p>
      </div>
    </div>
  );
}
