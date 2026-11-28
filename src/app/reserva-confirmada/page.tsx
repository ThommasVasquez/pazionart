"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowLeft,
  Copy,
  Check,
} from "lucide-react";
import LogoTexto from "@/components/LogoTexto";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { formatCOP } from "@/lib/wompiConfig";
import { usePreferences } from "@/context/PreferencesContext";

interface TransactionData {
  id: string;
  status: "APPROVED" | "PENDING" | "DECLINED" | "VOIDED" | "ERROR";
  amount_in_cents: number;
  reference: string;
  payment_method_type: string;
  customer_email?: string;
  created_at: string;
  status_message?: string;
}

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const transactionId = searchParams.get("id");
  const { lang } = usePreferences();
  const isEn = lang === "en";

  const [loading, setLoading] = useState(true);
  const [transaction, setTransaction] = useState<TransactionData | null>(null);
  const [, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!transactionId) {
      setLoading(false);
      return;
    }

    async function fetchTransaction() {
      try {
        const res = await fetch(`https://production.wompi.co/v1/transactions/${transactionId}`, {
          headers: {
            "Content-Type": "application/json",
          },
        });
        if (!res.ok) {
          throw new Error("Could not verify transaction");
        }
        const json = await res.json();
        setTransaction(json.data);
      } catch (err: any) {
        setError(err.message || "Wompi error");
      } finally {
        setLoading(false);
      }
    }

    fetchTransaction();
  }, [transactionId]);

  const handleCopyReference = () => {
    if (!transaction?.reference) return;
    navigator.clipboard.writeText(transaction.reference);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsAppContact = () => {
    const ref = transaction?.reference || transactionId || "Wompi Booking";
    const amount = transaction?.amount_in_cents
      ? formatCOP(transaction.amount_in_cents / 100)
      : "";
    const msg = encodeURIComponent(
      isEn
        ? `Hello Pazionart, I just completed my reservation payment via Wompi:\n\n` +
            `• Reference: ${ref}\n` +
            `• Transaction ID: ${transaction?.id || transactionId}\n` +
            `• Amount: ${amount}\n` +
            `• Status: ${transaction?.status === "APPROVED" ? "Approved" : "Processing"}\n\n` +
            `I look forward to your confirmation and check-in instructions. Thank you!`
        : `Hola Pazionart, acabo de pagar mi reserva a través de Wompi:\n\n` +
            `• Referencia: ${ref}\n` +
            `• ID Transacción: ${transaction?.id || transactionId}\n` +
            `• Monto: ${amount}\n` +
            `• Estado: ${transaction?.status === "APPROVED" ? "Aprobada" : "En proceso"}\n\n` +
            `Quedo atento a la confirmación de mis datos y las indicaciones para el ingreso. ¡Gracias!`
    );
    window.open(`https://wa.me/573505791093?text=${msg}`, "_blank");
  };

  return (
    <div className="w-full max-w-xl mx-auto my-auto p-6 sm:p-8 md:p-10 rounded-3xl bg-[#1C1512]/95 border border-[#A45D41]/35 shadow-2xl backdrop-blur-xl text-[#F5F2ED]">
      {/* Logotipo de Cabecera */}
      <div className="flex flex-col items-center text-center mb-6">
        <div className="w-14 h-14 relative mb-3">
          <Image
            src="/brand/simbolo-pazionart.svg"
            alt="Pazionart"
            fill
            className="object-contain"
          />
        </div>
        <div className="h-6 flex items-center mb-1">
          <LogoTexto className="h-full w-auto" fill="#F5F2ED" />
        </div>
        <span className="text-[10px] font-mono tracking-[0.25em] text-[#D48B6A] uppercase">
          Santa Elena · Medellín · Antioquia
        </span>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 gap-4">
          <div className="w-12 h-12 rounded-full border-2 border-[#A45D41] border-t-transparent animate-spin" />
          <p className="text-sm font-mono text-[#D48B6A]">
            {isEn ? "Verifying transaction with Wompi..." : "Verificando transacción con Wompi..."}
          </p>
        </div>
      ) : !transactionId ? (
        <div className="text-center py-8">
          <AlertCircle className="w-12 h-12 text-[#D48B6A] mx-auto mb-3" />
          <h2 className="text-xl font-light mb-2">
            {isEn ? "No active transaction found" : "No se encontró una transacción activa"}
          </h2>
          <p className="text-xs text-[#F5F2ED]/75 leading-relaxed mb-6">
            {isEn
              ? "If you just completed a payment and cannot see your receipt, please contact us directly on WhatsApp with your phone number."
              : "Si acabas de realizar un pago y no ves el comprobante, por favor comunícate directamente con nosotros por WhatsApp indicando tu número de contacto."}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-mono uppercase tracking-wider bg-[#A45D41] text-[#F5F2ED] hover:bg-[#bd7356] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isEn ? "Return Home" : "Volver al Inicio"}</span>
          </Link>
        </div>
      ) : transaction?.status === "APPROVED" ? (
        <div className="space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 rounded-full bg-[#25D366]/20 border border-[#25D366]/40 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-9 h-9 text-[#25D366]" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-light text-[#F5F2ED] tracking-wide mb-1">
              {isEn ? "Payment Successful & Booking Confirmed!" : "¡Pago Exitoso & Reserva Confirmada!"}
            </h1>
            <p className="text-xs sm:text-sm text-[#F5F2ED]/80 font-light">
              {isEn
                ? "Your payment has been securely processed through Wompi."
                : "Tu pago ha sido procesado correctamente a través de la pasarela segura de Wompi."}
            </p>
          </div>

          {/* Recibo de pago */}
          <div className="p-5 rounded-2xl bg-[#140D0B]/80 border border-[#A45D41]/30 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between py-1 border-b border-[#A45D41]/20">
              <span className="text-[#F5F2ED]/70 uppercase tracking-wider">
                {isEn ? "Reference" : "Referencia"}
              </span>
              <button
                onClick={handleCopyReference}
                className="flex items-center gap-1.5 text-[#D48B6A] hover:text-white transition-colors cursor-pointer"
                title={isEn ? "Copy reference" : "Copiar referencia"}
              >
                <span className="font-semibold">{transaction.reference}</span>
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex items-center justify-between py-1 border-b border-[#A45D41]/20">
              <span className="text-[#F5F2ED]/70 uppercase tracking-wider">
                {isEn ? "Amount Paid" : "Monto Pagado"}
              </span>
              <span className="text-base font-semibold text-[#25D366]">
                {formatCOP(transaction.amount_in_cents / 100)}
              </span>
            </div>

            <div className="flex items-center justify-between py-1 border-b border-[#A45D41]/20">
              <span className="text-[#F5F2ED]/70 uppercase tracking-wider">
                {isEn ? "Payment Method" : "Método de Pago"}
              </span>
              <span className="text-[#F5F2ED] uppercase">
                {transaction.payment_method_type}
              </span>
            </div>

            <div className="flex items-center justify-between py-1 border-b border-[#A45D41]/20">
              <span className="text-[#F5F2ED]/70 uppercase tracking-wider">
                {isEn ? "Transaction ID" : "ID de Transacción"}
              </span>
              <span className="text-[#F5F2ED]/85 text-[11px] truncate max-w-[200px]">
                {transaction.id}
              </span>
            </div>

            {transaction.customer_email && (
              <div className="flex items-center justify-between py-1">
                <span className="text-[#F5F2ED]/70 uppercase tracking-wider">Email</span>
                <span className="text-[#F5F2ED]/90 truncate max-w-[200px]">
                  {transaction.customer_email}
                </span>
              </div>
            )}
          </div>

          {/* Acciones */}
          <div className="space-y-3 pt-2">
            <button
              onClick={handleWhatsAppContact}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] text-[#121B12] text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] transition-all duration-300 shadow-xl flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02]"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              <span>
                {isEn ? "Notify Your Host via WhatsApp" : "Notificar al Anfitrión por WhatsApp"}
              </span>
            </button>

            <Link
              href="/"
              className="w-full py-3 px-6 rounded-2xl border border-[#A45D41]/40 text-[#F5F2ED] hover:bg-[#A45D41]/20 text-xs font-mono uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isEn ? "Back to Pazionart" : "Volver a Pazionart"}</span>
            </Link>
          </div>
        </div>
      ) : transaction?.status === "PENDING" ? (
        <div className="space-y-6 text-center">
          <div className="w-16 h-16 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center mx-auto mb-3">
            <Clock className="w-9 h-9 text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-light text-[#F5F2ED] mb-1">
              {isEn ? "Transaction Processing" : "Transacción en Proceso"}
            </h1>
            <p className="text-xs sm:text-sm text-[#F5F2ED]/80 font-light">
              {isEn
                ? "Your bank is validating the transfer (PSE / Nequi). This may take a few minutes."
                : "Tu banco está validando la transferencia (PSE / Nequi). Esto puede tomar unos minutos."}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#140D0B]/80 border border-[#A45D41]/30 font-mono text-xs text-left space-y-2">
            <div className="flex justify-between">
              <span className="text-[#F5F2ED]/70">{isEn ? "Reference:" : "Referencia:"}</span>
              <span className="text-[#D48B6A] font-semibold">{transaction.reference}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F5F2ED]/70">{isEn ? "Amount:" : "Monto:"}</span>
              <span className="text-white">{formatCOP(transaction.amount_in_cents / 100)}</span>
            </div>
          </div>

          <button
            onClick={handleWhatsAppContact}
            className="w-full py-3.5 px-6 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] text-[#121B12] text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center gap-2"
          >
            <WhatsAppIcon className="w-4 h-4 shrink-0" />
            <span>{isEn ? "Check Status via WhatsApp" : "Consultar Estado por WhatsApp"}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6 text-center">
          <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-500/40 flex items-center justify-center mx-auto mb-3">
            <AlertCircle className="w-9 h-9 text-red-400" />
          </div>
          <div>
            <h1 className="text-2xl font-light text-[#F5F2ED] mb-1">
              {isEn ? "Payment Not Completed" : "Pago No Completado"}
            </h1>
            <p className="text-xs sm:text-sm text-[#F5F2ED]/80 font-light">
              {isEn
                ? "The transaction was declined by the bank or canceled. No charge was made."
                : "La transacción fue declinada por el banco o cancelada. Ningún cargo fue efectuado."}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <button
              onClick={handleWhatsAppContact}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] text-[#121B12] text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center gap-2"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? "Pay via Direct Transfer (WhatsApp)"
                  : "Pagar por Transferencia Manual (WhatsApp)"}
              </span>
            </button>
            <Link
              href="/"
              className="w-full py-3 px-6 rounded-2xl border border-[#A45D41]/40 text-[#F5F2ED] text-xs font-mono uppercase tracking-wider"
            >
              {isEn ? "Retry on Website" : "Reintentar en el Sitio"}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ReservaConfirmadaPage() {
  return (
    <div className="min-h-screen w-full bg-[#151D14] flex flex-col justify-center items-center py-16 px-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-[#1C1512] via-[#151D14] to-[#140D0B] opacity-90" />
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-radial from-[#A45D41]/20 to-transparent blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-radial from-[#8D996E]/20 to-transparent blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full flex flex-col items-center">
        <Suspense
          fallback={
            <div className="p-8 rounded-3xl bg-[#1C1512] text-white font-mono text-xs flex items-center gap-3">
              <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
              <span>Loading...</span>
            </div>
          }
        >
          <ConfirmationContent />
        </Suspense>
      </div>
    </div>
  );
}
