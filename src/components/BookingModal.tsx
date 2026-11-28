"use client";

import { useState, useEffect } from "react";
import {
  X,
  Calendar,
  Users,
  Home,
  CheckCircle2,
  MessageSquare,
  CreditCard,
  ShieldCheck,
  Sparkles,
  Lock,
} from "lucide-react";
import { startSafeViewTransition } from "@/lib/viewTransition";
import { usePreferences } from "@/context/PreferencesContext";
import WhatsAppIcon from "./WhatsAppIcon";
import {
  WOMPI_PUBLIC_KEY,
  CHALET_PRICES,
  RESTAURANT_DEPOSIT,
  generateBookingReference,
  generateWompiSignatureBrowser,
  formatCOP,
} from "@/lib/wompiConfig";

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedChalet?: string;
  activeWorld?: "chalets" | "restaurante";
}

export default function BookingModal({
  isOpen,
  onClose,
  selectedChalet = "Chalet Susurros",
  activeWorld = "chalets",
}: BookingModalProps) {
  const { theme, t } = usePreferences();
  const isLight = theme === "light";

  const isRestaurant =
    activeWorld === "restaurante" ||
    selectedChalet.toLowerCase().includes("fogón") ||
    selectedChalet.toLowerCase().includes("restaurante") ||
    selectedChalet.toLowerCase().includes("mesa");

  const [chalet, setChalet] = useState(
    isRestaurant &&
      !selectedChalet.toLowerCase().includes("mesa") &&
      !selectedChalet.toLowerCase().includes("restaurante")
      ? "Mesa Íntima en el Restaurante"
      : selectedChalet
  );
  const [guests, setGuests] = useState(isRestaurant ? "2 Comensales" : "2 Huéspedes");
  const [dates, setDates] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Modo de pago: "deposit" (50% anticipo) o "full" (100% noche completa)
  const [paymentMode, setPaymentMode] = useState<"deposit" | "full">("deposit");
  const [isPayingWithWompi, setIsPayingWithWompi] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Cargar el script de Wompi Widget de manera asíncrona
  useEffect(() => {
    if (typeof window !== "undefined") {
      const existingScript = document.getElementById("wompi-widget-script");
      if (!existingScript) {
        const script = document.createElement("script");
        script.id = "wompi-widget-script";
        script.src = "https://checkout.wompi.co/widget.js";
        script.async = true;
        document.body.appendChild(script);
      }
    }
  }, []);

  if (!isOpen) return null;

  const handleSafeClose = () => {
    startSafeViewTransition(() => {
      onClose();
    });
  };

  // Calcular precio del producto seleccionado
  const getAmountToPay = (): number => {
    if (isRestaurant) {
      return RESTAURANT_DEPOSIT; // $50.000 de abono para mesa
    }

    let chaletKey = "Chalet Susurros";
    if (chalet.toLowerCase().includes("aroma")) chaletKey = "Chalet Aroma";
    if (chalet.toLowerCase().includes("bruma")) chaletKey = "Chalet Bruma";

    const prices = CHALET_PRICES[chaletKey] || CHALET_PRICES["Chalet Susurros"];
    return paymentMode === "deposit" ? prices.deposit : prices.full;
  };

  const currentAmount = getAmountToPay();
  const currentAmountInCents = currentAmount * 100;

  // Manejo del pago seguro con Wompi
  const handleWompiPayment = async () => {
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage("Por favor ingresa tu nombre completo.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Por favor ingresa un correo electrónico válido para tu recibo.");
      return;
    }
    if (!phone.trim()) {
      setErrorMessage("Por favor ingresa tu número de WhatsApp / celular.");
      return;
    }

    setIsPayingWithWompi(true);

    try {
      // 1. Generar referencia única
      const cleanChalet = chalet.replace(/[^A-Za-z0-9]/g, "").slice(0, 6);
      const reference = generateBookingReference(`PAZ-${cleanChalet}`);

      // 2. Generar firma de integridad SHA-256 en navegador
      const signature = await generateWompiSignatureBrowser(
        reference,
        currentAmountInCents,
        "COP"
      );

      // 3. Abrir Widget Oficial de Wompi
      const WidgetClass = (window as any).WidgetCheckout;

      if (!WidgetClass) {
        throw new Error(
          "El módulo de Wompi aún está cargando. Intenta de nuevo en unos segundos."
        );
      }

      const redirectUrl = `${window.location.origin}/reserva-confirmada`;

      const checkout = new WidgetClass({
        currency: "COP",
        amountInCents: currentAmountInCents,
        reference: reference,
        publicKey: WOMPI_PUBLIC_KEY,
        signature: {
          integrity: signature,
        },
        redirectUrl: redirectUrl,
        customerData: {
          email: email.trim(),
          fullName: name.trim(),
          phoneNumber: phone.trim().replace(/\D/g, ""),
          phoneNumberPrefix: "+57",
        },
      });

      checkout.open((result: any) => {
        const transaction = result?.transaction;
        if (transaction?.id) {
          window.location.href = `${redirectUrl}?id=${transaction.id}`;
        }
      });
    } catch (err: any) {
      console.error("Error al iniciar checkout Wompi:", err);
      setErrorMessage(
        err.message || "Ocurrió un error al conectar con Wompi. Puedes pagar vía WhatsApp."
      );
    } finally {
      setIsPayingWithWompi(false);
    }
  };

  // Alternativa WhatsApp
  const handleWhatsAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startSafeViewTransition(() => {
      setSubmitted(true);
    });

    const paymentDetail = isRestaurant
      ? `Abono sugerido: ${formatCOP(RESTAURANT_DEPOSIT)}`
      : paymentMode === "deposit"
      ? `Anticipo 50%: ${formatCOP(currentAmount)}`
      : `Pago Total: ${formatCOP(currentAmount)}`;

    const message = encodeURIComponent(
      `Hola Pazionart, mi nombre es ${name || "Cliente"}. Deseo reservar ${chalet} para ${guests}, en las fechas: ${dates || "Por definir"}. Plan: ${paymentDetail}. Mi contacto es ${phone || email || "WhatsApp"}. ¡Gracias!`
    );
    const hostPhone = "573505791093";
    setTimeout(() => {
      window.open(`https://wa.me/${hostPhone}?text=${message}`, "_blank");
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 md:p-10 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={handleSafeClose}
        className={`fixed inset-0 backdrop-blur-md transition-opacity duration-300 ${
          isLight
            ? "bg-[#140D0B]/50"
            : isRestaurant
            ? "bg-[#140D0B]/85"
            : "bg-[#151D14]/85"
        }`}
      />

      {/* Modal Dialog */}
      <div
        style={{ viewTransitionName: "booking-modal-card" }}
        className={`relative w-full max-w-xl rounded-3xl p-5 sm:p-8 md:p-10 shadow-2xl z-10 max-h-[92vh] overflow-y-auto backdrop-blur-xl transition-colors duration-500 my-auto ${
          isLight
            ? isRestaurant
              ? "bg-[#FAF6F0] text-[#2A1B14] border border-[#A45D41]/30 shadow-2xl"
              : "bg-[#F7F5EE] text-[#1A2219] border border-[#8D996E]/30 shadow-2xl"
            : isRestaurant
            ? "bg-[#1C1512]/98 text-[#F5F2ED] border border-[#A45D41]/35"
            : "bg-[#212B20]/95 text-[#F5F2ED] border border-[#8D996E]/30 glass-panel-dark"
        }`}
      >
        <button
          onClick={handleSafeClose}
          className={`absolute top-5 right-5 sm:top-6 sm:right-6 p-2 rounded-full transition-all cursor-pointer ${
            isLight
              ? isRestaurant
                ? "text-[#2A1B14]/60 hover:text-[#2A1B14] hover:bg-[#A45D41]/10"
                : "text-[#1A2219]/60 hover:text-[#1A2219] hover:bg-[#8D996E]/15"
              : isRestaurant
              ? "text-[#F5F2ED]/60 hover:text-[#F5F2ED] hover:bg-[#A45D41]/20"
              : "text-[#F5F2ED]/60 hover:text-[#F5F2ED] hover:bg-[#8D996E]/20"
          }`}
          aria-label={t.modal.closeBtn}
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          <div className="py-10 flex flex-col items-center text-center">
            <div
              className={`w-16 h-16 rounded-full flex items-center justify-center mb-5 ${
                isRestaurant
                  ? "bg-[#A45D41]/20 text-[#D48B6A]"
                  : isLight
                  ? "bg-[#5B6D49]/20 text-[#5B6D49]"
                  : "bg-[#8D996E]/20 text-[#8D996E]"
              }`}
            >
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3
              className={`text-2xl font-light tracking-wide mb-2 ${
                isLight
                  ? isRestaurant
                    ? "text-[#2A1B14]"
                    : "text-[#1A2219]"
                  : "text-[#F5F2ED]"
              }`}
            >
              {t.modal.successTitle}
            </h3>
            <p
              className={`text-sm max-w-md mb-6 leading-relaxed ${
                isLight ? "text-[#1A2219]/70" : "text-[#F5F2ED]/70"
              }`}
            >
              Te hemos redirigido a WhatsApp para confirmar los detalles de tu reserva con el anfitrión de Pazionart.
            </p>
            <button
              onClick={() => {
                setSubmitted(false);
                onClose();
              }}
              className="px-8 py-3 rounded-full text-xs font-semibold tracking-[0.2em] uppercase bg-[#A45D41] text-[#F5F2ED] hover:bg-[#bd7356] transition-colors cursor-pointer"
            >
              {t.modal.closeBtn}
            </button>
          </div>
        ) : (
          <div>
            {/* Cabecera */}
            <div className="mb-5">
              <span
                className={`text-[11px] sm:text-xs uppercase tracking-[0.25em] font-semibold ${
                  isRestaurant
                    ? "text-[#D48B6A]"
                    : isLight
                    ? "text-[#5B6D49]"
                    : "text-[#8D996E]"
                }`}
              >
                {isRestaurant ? "Reserva de Mesa · Restaurante" : "Reserva Oficial · Pazionart Chalets"}
              </span>
              <h2
                className={`text-xl sm:text-2xl md:text-3xl font-light tracking-wide mt-1 font-sans ${
                  isLight
                    ? isRestaurant
                      ? "text-[#2A1B14]"
                      : "text-[#1A2219]"
                    : "text-[#F5F2ED]"
                }`}
              >
                {isRestaurant ? "Garantizar tu Mesa" : "Asegura tu Estadía en el Bosque"}
              </h2>
              <p
                className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${
                  isLight ? "text-[#1A2219]/75" : "text-[#F5F2ED]/70"
                }`}
              >
                Paga de forma 100% segura con Nequi, PSE, Tarjetas o Bancolombia a través de Wompi.
              </p>
            </div>

            <form onSubmit={handleWhatsAppSubmit} className="space-y-3.5">
              {/* Selector de Unidad */}
              <div>
                <label
                  className={`block text-[11px] uppercase tracking-wider mb-1 font-mono ${
                    isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                  }`}
                >
                  {isRestaurant ? "Espacio en Restaurante" : "Selecciona tu Chalet"}
                </label>
                <div className="relative">
                  <Home
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${
                      isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                    }`}
                  />
                  <select
                    value={chalet}
                    onChange={(e) => setChalet(e.target.value)}
                    className={`w-full rounded-xl pl-10 pr-4 py-2.5 sm:py-3 text-xs sm:text-sm focus:outline-none transition-colors ${
                      isLight
                        ? isRestaurant
                          ? "bg-white text-[#2A1B14] border border-[#A45D41]/30 focus:border-[#D48B6A]"
                          : "bg-white text-[#1A2219] border border-[#8D996E]/35 focus:border-[#5B6D49]"
                        : isRestaurant
                        ? "bg-[#140D0B]/85 text-[#F5F2ED] border border-[#A45D41]/30 focus:border-[#D48B6A]"
                        : "bg-[#151D14]/80 text-[#F5F2ED] border border-[#8D996E]/30 focus:border-[#A45D41]"
                    }`}
                  >
                    {isRestaurant ? (
                      <>
                        <option value="Mesa Íntima en el Restaurante" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                          Mesa Íntima en el Restaurante
                        </option>
                        <option value="Mesa Terraza Panorámica" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                          Mesa Terraza Panorámica (Pérgola)
                        </option>
                        <option value="Menú Degustación Completo" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                          Menú Degustación Completo (4 Tiempos)
                        </option>
                      </>
                    ) : (
                      <>
                        <option value="Chalet Susurros" className={isLight ? "bg-white" : "bg-[#212B20]"}>
                          Chalet Susurros ($280.000 / noche · Jacuzzi Privado)
                        </option>
                        <option value="Chalet Aroma" className={isLight ? "bg-white" : "bg-[#212B20]"}>
                          Chalet Aroma ($200.000 / noche · A-Frame Alpino)
                        </option>
                        <option value="Chalet Bruma" className={isLight ? "bg-white" : "bg-[#212B20]"}>
                          Chalet Bruma ($200.000 / noche · Cabaña Familiar)
                        </option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {/* Selector de Modo de Pago para Chalets (Anticipo 50% vs Pago Total 100%) */}
              {!isRestaurant && (
                <div className="p-3 rounded-2xl bg-[#140D0B]/60 border border-[#A45D41]/30">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-mono text-[#D48B6A] uppercase tracking-wider">
                      Modalidad de Reserva Wompi
                    </span>
                    <span className="text-[10px] font-mono text-[#25D366] font-semibold">
                      Garantía Inmediata
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMode("deposit")}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        paymentMode === "deposit"
                          ? "bg-[#A45D41] text-[#F5F2ED] border-[#A45D41] shadow-md"
                          : "bg-black/30 border-white/10 text-[#F5F2ED]/70 hover:border-white/30"
                      }`}
                    >
                      <span className="text-[10px] font-mono uppercase block font-semibold">
                        Anticipo 50%
                      </span>
                      <span className="text-sm sm:text-base font-bold block mt-0.5">
                        {chalet.toLowerCase().includes("susurros") ? "$140.000" : "$100.000"}
                      </span>
                      <span className="text-[9px] opacity-80 block">Saldo al check-in</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMode("full")}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        paymentMode === "full"
                          ? "bg-[#A45D41] text-[#F5F2ED] border-[#A45D41] shadow-md"
                          : "bg-black/30 border-white/10 text-[#F5F2ED]/70 hover:border-white/30"
                      }`}
                    >
                      <span className="text-[10px] font-mono uppercase block font-semibold">
                        Noche Total 100%
                      </span>
                      <span className="text-sm sm:text-base font-bold block mt-0.5">
                        {chalet.toLowerCase().includes("susurros") ? "$280.000" : "$200.000"}
                      </span>
                      <span className="text-[9px] opacity-80 block">Totalmente paga</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Huéspedes y Fechas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-[11px] uppercase tracking-wider mb-1 font-mono ${
                      isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                    }`}
                  >
                    {isRestaurant ? "Comensales" : "Huéspedes"}
                  </label>
                  <div className="relative">
                    <Users
                      className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${
                        isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                      }`}
                    />
                    <select
                      value={guests}
                      onChange={(e) => setGuests(e.target.value)}
                      className={`w-full rounded-xl pl-10 pr-4 py-2.5 sm:py-3 text-xs sm:text-sm focus:outline-none transition-colors ${
                        isLight
                          ? "bg-white text-[#2A1B14] border border-[#A45D41]/30"
                          : "bg-[#140D0B]/85 text-[#F5F2ED] border border-[#A45D41]/30"
                      }`}
                    >
                      {isRestaurant ? (
                        <>
                          <option value="1 a 2 Comensales" className="bg-[#1C1512]">1 a 2 Comensales</option>
                          <option value="3 a 4 Comensales" className="bg-[#1C1512]">3 a 4 Comensales</option>
                          <option value="5 a 8 Comensales" className="bg-[#1C1512]">5 a 8 Comensales</option>
                          <option value="Grupo empresarial (+8)" className="bg-[#1C1512]">Grupo (+8)</option>
                        </>
                      ) : (
                        <>
                          <option value="2 Huéspedes (Pareja)" className="bg-[#1C1512]">2 Huéspedes (Pareja)</option>
                          <option value="3 a 4 Huéspedes" className="bg-[#1C1512]">3 a 4 Huéspedes</option>
                          <option value="5 a 6 Huéspedes (Familiar)" className="bg-[#1C1512]">5 a 6 Huéspedes (Familiar)</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    className={`block text-[11px] uppercase tracking-wider mb-1 font-mono ${
                      isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                    }`}
                  >
                    Fechas Tentativas
                  </label>
                  <div className="relative">
                    <Calendar
                      className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${
                        isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                      }`}
                    />
                    <input
                      type="text"
                      placeholder="Ej: 14 al 16 de Diciembre"
                      value={dates}
                      onChange={(e) => setDates(e.target.value)}
                      className={`w-full rounded-xl pl-10 pr-4 py-2.5 sm:py-3 text-xs sm:text-sm focus:outline-none transition-colors ${
                        isLight
                          ? "bg-white text-[#2A1B14] border border-[#A45D41]/30"
                          : "bg-[#140D0B]/85 text-[#F5F2ED] border border-[#A45D41]/30"
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Nombre Completo */}
              <div>
                <label
                  className={`block text-[11px] uppercase tracking-wider mb-1 font-mono ${
                    isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                  }`}
                >
                  Nombre Completo
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Valentina Morales"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`w-full rounded-xl px-4 py-2.5 sm:py-3 text-xs sm:text-sm focus:outline-none transition-colors ${
                    isLight
                      ? "bg-white text-[#2A1B14] border border-[#A45D41]/30"
                      : "bg-[#140D0B]/85 text-[#F5F2ED] border border-[#A45D41]/30"
                  }`}
                />
              </div>

              {/* Email & Celular para Recibo Wompi */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-[11px] uppercase tracking-wider mb-1 font-mono ${
                      isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                    }`}
                  >
                    Correo Electrónico (Recibo)
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="tucorreo@ejemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full rounded-xl px-4 py-2.5 sm:py-3 text-xs sm:text-sm focus:outline-none transition-colors ${
                      isLight
                        ? "bg-white text-[#2A1B14] border border-[#A45D41]/30"
                        : "bg-[#140D0B]/85 text-[#F5F2ED] border border-[#A45D41]/30"
                    }`}
                  />
                </div>

                <div>
                  <label
                    className={`block text-[11px] uppercase tracking-wider mb-1 font-mono ${
                      isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                    }`}
                  >
                    WhatsApp / Celular
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="Ej: 300 123 4567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`w-full rounded-xl px-4 py-2.5 sm:py-3 text-xs sm:text-sm focus:outline-none transition-colors ${
                      isLight
                        ? "bg-white text-[#2A1B14] border border-[#A45D41]/30"
                        : "bg-[#140D0B]/85 text-[#F5F2ED] border border-[#A45D41]/30"
                    }`}
                  />
                </div>
              </div>

              {/* Mensaje de error si falta algún campo al pagar */}
              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-mono">
                  {errorMessage}
                </div>
              )}

              {/* Botón Principal Wompi */}
              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  onClick={handleWompiPayment}
                  disabled={isPayingWithWompi}
                  className="w-full py-4 px-6 rounded-2xl text-xs sm:text-sm font-semibold tracking-[0.16em] uppercase bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] transition-all duration-300 shadow-xl flex items-center justify-center gap-3 cursor-pointer hover:scale-[1.02] disabled:opacity-50"
                >
                  <CreditCard className="w-5 h-5 text-[#F5F2ED]" />
                  <span>
                    {isPayingWithWompi
                      ? "Conectando con Wompi..."
                      : `Pagar ${formatCOP(currentAmount)} con Wompi`}
                  </span>
                </button>

                {/* Sellos de Confianza Wompi */}
                <div className="flex items-center justify-center gap-3 text-[10px] font-mono text-[#D48B6A] opacity-90 text-center">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>Nequi · PSE · Tarjetas · Botón Bancolombia · Daviplata</span>
                </div>

                {/* Opción Alternativa: Consultar por WhatsApp */}
                <div className="pt-1 flex items-center justify-between border-t border-[#A45D41]/20">
                  <span className="text-[11px] opacity-70 font-mono">
                    ¿Prefieres hablar con un anfitrión?
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-[#25D366] hover:underline cursor-pointer"
                  >
                    <WhatsAppIcon className="w-4 h-4 shrink-0" />
                    <span>WhatsApp directo</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
