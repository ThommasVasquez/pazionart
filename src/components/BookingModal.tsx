"use client";

import { useState, useEffect } from "react";
import {
  X,
  Calendar,
  Users,
  Home,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
} from "lucide-react";
import { startSafeViewTransition } from "@/lib/viewTransition";
import { usePreferences } from "@/context/PreferencesContext";
import WhatsAppIcon from "./WhatsAppIcon";
import Link from "next/link";
import { PRIVACY_POLICY_PATH } from "@/lib/legal";
import {
  WOMPI_PUBLIC_KEY,
  CHALET_PRICES,
  RESTAURANT_DEPOSIT,
  createWompiCheckout,
  fetchChaletAvailability,
  fetchStayQuote,
  type StayQuote,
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
  const { theme, lang, t } = usePreferences();
  const isLight = theme === "light";
  const isEn = lang === "en";

  const isRestaurant =
    activeWorld === "restaurante" ||
    selectedChalet.toLowerCase().includes("fogón") ||
    selectedChalet.toLowerCase().includes("restaurante") ||
    selectedChalet.toLowerCase().includes("restaurant") ||
    selectedChalet.toLowerCase().includes("mesa") ||
    selectedChalet.toLowerCase().includes("table");

  const [chalet, setChalet] = useState(
    isRestaurant ? "Mesa Íntima en el Restaurante" : selectedChalet
  );
  const [guests, setGuests] = useState(
    isRestaurant ? "1 a 2 Comensales" : "2 Huéspedes (Pareja)"
  );
  const [dates, setDates] = useState("");
  // Chalets: fechas reales de llegada y salida, validadas contra el calendario.
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [busyRanges, setBusyRanges] = useState<{ start: string; end: string }[]>([]);
  const [todayIso] = useState(() => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Sincronizar cuando cambia el chalet o el mundo activo
  useEffect(() => {
    if (isRestaurant) {
      setChalet("Mesa Íntima en el Restaurante");
      setGuests("1 a 2 Comensales");
    } else {
      if (selectedChalet.toLowerCase().includes("aroma")) setChalet("Chalet Aroma");
      else if (selectedChalet.toLowerCase().includes("bruma")) setChalet("Chalet Bruma");
      else setChalet("Chalet Susurros");
      setGuests("2 Huéspedes (Pareja)");
    }
  }, [selectedChalet, isRestaurant]);

  const chaletKey: "susurros" | "aroma" | "bruma" = chalet.toLowerCase().includes("aroma")
    ? "aroma"
    : chalet.toLowerCase().includes("bruma")
    ? "bruma"
    : "susurros";

  // Disponibilidad del chalet (reservas web, manuales, Airbnb y Booking).
  useEffect(() => {
    if (!isOpen || isRestaurant) return;
    let active = true;
    fetchChaletAvailability(chaletKey)
      .then((busy) => {
        if (active) setBusyRanges(busy);
      })
      .catch(() => {
        if (active) setBusyRanges([]);
      });
    return () => {
      active = false;
    };
  }, [isOpen, isRestaurant, chaletKey]);

  // Precio según temporada (puentes, Semana Santa, fin de año…): lo calcula el servidor.
  const [quote, setQuote] = useState<StayQuote | null>(null);
  useEffect(() => {
    if (!isOpen || isRestaurant || !checkIn || !checkOut || checkOut <= checkIn) return;
    let active = true;
    fetchStayQuote(chaletKey, checkIn, checkOut).then((q) => active && setQuote(q));
    return () => {
      active = false;
      setQuote(null);
    };
  }, [isOpen, isRestaurant, chaletKey, checkIn, checkOut]);

  // Modo de pago: "deposit" (50% anticipo) o "full" (100% noche completa)
  const [paymentMode, setPaymentMode] = useState<"deposit" | "full">("deposit");
  const [isPayingWithWompi, setIsPayingWithWompi] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Autorización de tratamiento de datos (Ley 1581 de 2012): casilla propia, sin marcar.
  const [privacyConsent, setPrivacyConsent] = useState(false);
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

  const stayDates = !isRestaurant && checkIn && checkOut ? `${checkIn} → ${checkOut}` : dates;
  const nights =
    !isRestaurant && checkIn && checkOut && checkOut > checkIn
      ? Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86400000)
      : 1;
  const datesClash =
    !isRestaurant && checkIn && checkOut && checkOut > checkIn
      ? busyRanges.some((b) => b.start < checkOut && b.end > checkIn)
      : false;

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

    if (quote) return paymentMode === "deposit" ? quote.deposit : quote.total;
    const prices = CHALET_PRICES[chaletKey] || CHALET_PRICES["Chalet Susurros"];
    return (paymentMode === "deposit" ? prices.deposit : prices.full) * nights;
  };

  const currentAmount = getAmountToPay();
  const chaletPrices =
    CHALET_PRICES[chalet.toLowerCase().includes("aroma") ? "Chalet Aroma" : chalet.toLowerCase().includes("bruma") ? "Chalet Bruma" : "Chalet Susurros"];
  const nightsLabel = nights > 1 ? (isEn ? `${nights} nights` : `${nights} noches`) : null;
  const depositShown = quote ? quote.deposit : chaletPrices.deposit * nights;
  const fullShown = quote ? quote.total : chaletPrices.full * nights;
  const seasonNames = quote ? Array.from(new Set(quote.perNight.filter((n) => n.season).map((n) => n.season))) : [];
  const tooShort = Boolean(quote && quote.nights < quote.minNights);
  const currentAmountInCents = currentAmount * 100;

  // Manejo del pago seguro con Wompi
  const handleWompiPayment = async () => {
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage(t.modal.errName);
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage(t.modal.errEmail);
      return;
    }
    if (!phone.trim()) {
      setErrorMessage(t.modal.errPhone);
      return;
    }
    if (!privacyConsent) {
      setErrorMessage(t.modal.errPrivacy);
      return;
    }

    if (!isRestaurant) {
      if (!checkIn || !checkOut || checkOut <= checkIn) {
        setErrorMessage(isEn ? "Choose your check-in and check-out dates." : "Elige la fecha de llegada y de salida.");
        return;
      }
      if (tooShort && quote) {
        setErrorMessage(isEn ? `The minimum stay for those dates is ${quote.minNights} nights.` : `En esas fechas la estadía mínima es de ${quote.minNights} noches.`);
        return;
      }
      if (datesClash) {
        setErrorMessage(isEn ? "Those dates are already booked." : "Esas fechas ya están reservadas. Elige otras.");
        return;
      }
    }

    setIsPayingWithWompi(true);

    try {
      const WidgetClass = (window as any).WidgetCheckout;
      if (!WidgetClass) {
        throw new Error(t.modal.errWompiLoading);
      }

      // El servidor fija el monto y firma el pago (el secreto nunca llega al navegador).
      const product = isRestaurant ? "restaurante" : chaletKey;
      const checkoutData = await createWompiCheckout({
        product,
        mode: paymentMode,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        guests,
        dates: stayDates,
        checkIn: isRestaurant ? undefined : checkIn,
        checkOut: isRestaurant ? undefined : checkOut,
      });
      if (checkoutData.amountInCents !== currentAmountInCents) {
        throw new Error(
          isEn
            ? "The price changed. Please reload the page."
            : "El precio cambió. Recarga la página e intenta de nuevo."
        );
      }

      const redirectUrl = `${window.location.origin}/reserva-confirmada`;

      const checkout = new WidgetClass({
        currency: "COP",
        amountInCents: checkoutData.amountInCents,
        reference: checkoutData.reference,
        publicKey: WOMPI_PUBLIC_KEY,
        signature: {
          integrity: checkoutData.signature,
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
      setErrorMessage(err.message || t.modal.errWompiGeneric);
    } finally {
      setIsPayingWithWompi(false);
    }
  };

  // Alternativa WhatsApp
  const handleWhatsAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!privacyConsent) {
      setErrorMessage(t.modal.errPrivacy);
      return;
    }
    setErrorMessage(null);
    startSafeViewTransition(() => {
      setSubmitted(true);
    });

    const paymentDetail = isRestaurant
      ? isEn
        ? `Suggested deposit: ${formatCOP(RESTAURANT_DEPOSIT)}`
        : `Abono sugerido: ${formatCOP(RESTAURANT_DEPOSIT)}`
      : paymentMode === "deposit"
      ? isEn
        ? `50% Deposit: ${formatCOP(currentAmount)}`
        : `Anticipo 50%: ${formatCOP(currentAmount)}`
      : isEn
      ? `Full Payment: ${formatCOP(currentAmount)}`
      : `Pago Total: ${formatCOP(currentAmount)}`;

    const message = encodeURIComponent(
      isEn
        ? `Hello Pazionart, my name is ${name || "Guest"}. I would like to book ${chalet} for ${guests}, on dates: ${stayDates || "To be confirmed"}. Plan: ${paymentDetail}. My contact is ${phone || email || "WhatsApp"}. Thank you!`
        : `Hola Pazionart, mi nombre es ${name || "Cliente"}. Deseo reservar ${chalet} para ${guests}, en las fechas: ${stayDates || "Por definir"}. Plan: ${paymentDetail}. Mi contacto es ${phone || email || "WhatsApp"}. ¡Gracias!`
    );
    const hostPhone = "573505791093";
    setTimeout(() => {
      window.open(`https://wa.me/${hostPhone}?text=${message}`, "_blank");
    }, 1000);
  };

  return (
    <div data-lenis-prevent className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 md:p-10 overflow-y-auto">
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
        className={`relative w-full max-w-xl rounded-3xl p-5 sm:p-8 md:p-10 shadow-2xl z-10 max-h-[92dvh] overflow-y-auto overscroll-contain backdrop-blur-xl transition-colors duration-500 my-auto ${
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
              {t.modal.successRedirectDesc}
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
                {isRestaurant ? t.modal.badgeRest : t.modal.badgeChalets}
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
                {isRestaurant ? t.modal.titleRest : t.modal.titleChalets}
              </h2>
              <p
                className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${
                  isLight ? "text-[#1A2219]/75" : "text-[#F5F2ED]/70"
                }`}
              >
                {t.modal.subtitleWompi}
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
                  {isRestaurant ? t.modal.unitLabelRest : t.modal.unitLabelChalets}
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
                          {t.modal.restOptIntimate}
                        </option>
                        <option value="Mesa Terraza Panorámica" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                          {t.modal.restOptTerrace}
                        </option>
                        <option value="Menú Degustación Completo" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                          {t.modal.restOptTasting}
                        </option>
                      </>
                    ) : (
                      <>
                        <option value="Chalet Susurros" className={isLight ? "bg-white" : "bg-[#212B20]"}>
                          {t.modal.chaletOptSusurros}
                        </option>
                        <option value="Chalet Aroma" className={isLight ? "bg-white" : "bg-[#212B20]"}>
                          {t.modal.chaletOptAroma}
                        </option>
                        <option value="Chalet Bruma" className={isLight ? "bg-white" : "bg-[#212B20]"}>
                          {t.modal.chaletOptBruma}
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
                      {t.modal.wompiModeTitle}
                    </span>
                    <span className="text-[10px] font-mono text-[#25D366] font-semibold">
                      {t.modal.instantGuarantee}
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
                        {t.modal.deposit50}
                      </span>
                      <span className="text-sm sm:text-base font-bold block mt-0.5">
                        {formatCOP(depositShown)}
                      </span>
                      <span className="text-[9px] opacity-80 block">
                        {nightsLabel ? `${nightsLabel} · ` : ""}
                        {t.modal.balanceAtCheckin}
                      </span>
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
                        {t.modal.fullNight100}
                      </span>
                      <span className="text-sm sm:text-base font-bold block mt-0.5">
                        {formatCOP(fullShown)}
                      </span>
                      <span className="text-[9px] opacity-80 block">
                        {nightsLabel ? `${nightsLabel} · ` : ""}
                        {t.modal.fullyPaid}
                      </span>
                    </button>
                  </div>
                  {seasonNames.length > 0 && (
                    <p className="mt-2 text-[10px] text-[#D48B6A]">
                      {isEn ? "Season rate: " : "Tarifa de temporada: "}
                      {seasonNames.join(" · ")}
                    </p>
                  )}
                  {tooShort && quote && (
                    <p className="mt-1 text-[10px] text-red-300">
                      {isEn ? `Minimum stay for these dates: ${quote.minNights} nights.` : `Estadía mínima en estas fechas: ${quote.minNights} noches.`}
                    </p>
                  )}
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
                    {isRestaurant ? t.modal.guestsRest : t.modal.guestsChalets}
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
                          <option value="1 a 2 Comensales" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                            {t.modal.diners12}
                          </option>
                          <option value="3 a 4 Comensales" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                            {t.modal.diners34}
                          </option>
                          <option value="5 a 8 Comensales" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                            {t.modal.diners58}
                          </option>
                          <option value="Grupo empresarial (+8)" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                            {t.modal.dinersGroup}
                          </option>
                        </>
                      ) : (
                        <>
                          <option value="2 Huéspedes (Pareja)" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                            {t.modal.guests2Couple}
                          </option>
                          <option value="3 a 4 Huéspedes" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                            {t.modal.guests34}
                          </option>
                          <option value="5 a 6 Huéspedes (Familiar)" className={isLight ? "bg-white" : "bg-[#1C1512]"}>
                            {t.modal.guests56Family}
                          </option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                <div className={isRestaurant ? "" : "sm:col-span-2"}>
                  <label
                    className={`block text-[11px] uppercase tracking-wider mb-1 font-mono ${
                      isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                    }`}
                  >
                    {isRestaurant ? t.modal.datesLabel : isEn ? "Check-in and check-out" : "Llegada y salida"}
                  </label>
                  <div className="relative">
                    <Calendar
                      className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${
                        isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                      }`}
                    />
{isRestaurant ? (
                    <input
                      type="text"
                      placeholder={t.modal.datesPlaceholder}
                      value={dates}
                      onChange={(e) => setDates(e.target.value)}
                      className={`w-full rounded-xl pl-10 pr-4 py-2.5 sm:py-3 text-xs sm:text-sm focus:outline-none transition-colors ${
                        isLight
                          ? "bg-white text-[#2A1B14] border border-[#A45D41]/30"
                          : "bg-[#140D0B]/85 text-[#F5F2ED] border border-[#A45D41]/30"
                      }`}
                    />
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          aria-label={isEn ? "Check-in" : "Llegada"}
                          title={isEn ? "Check-in" : "Llegada"}
                          min={todayIso}
                          value={checkIn}
                          onChange={(e) => {
                            setCheckIn(e.target.value);
                            if (checkOut && checkOut <= e.target.value) setCheckOut("");
                          }}
                          className={`w-full rounded-xl pl-10 pr-3 py-2.5 sm:py-3 text-xs sm:text-sm focus:outline-none transition-colors ${
                        isLight
                          ? "bg-white text-[#2A1B14] border border-[#A45D41]/30"
                          : "bg-[#140D0B]/85 text-[#F5F2ED] border border-[#A45D41]/30 [color-scheme:dark]"
                      }`}
                        />
                        <input
                          type="date"
                          aria-label={isEn ? "Check-out" : "Salida"}
                          title={isEn ? "Check-out" : "Salida"}
                          min={checkIn || todayIso}
                          value={checkOut}
                          onChange={(e) => setCheckOut(e.target.value)}
                          className={`w-full rounded-xl px-3 py-2.5 sm:py-3 text-xs sm:text-sm focus:outline-none transition-colors ${
                            isLight
                              ? "bg-white text-[#2A1B14] border border-[#A45D41]/30"
                              : "bg-[#140D0B]/85 text-[#F5F2ED] border border-[#A45D41]/30 [color-scheme:dark]"
                          }`}
                        />
                      </div>
                    )}
                  </div>
                  {datesClash && (
                    <p className="mt-1.5 text-[11px] text-red-400">
                      {isEn ? "Those dates are already booked. Please choose others." : "Esas fechas ya están reservadas. Elige otras."}
                    </p>
                  )}
                </div>
              </div>

              {/* Nombre Completo */}
              <div>
                <label
                  className={`block text-[11px] uppercase tracking-wider mb-1 font-mono ${
                    isRestaurant ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                  }`}
                >
                  {t.modal.fullName}
                </label>
                <input
                  type="text"
                  required
                  placeholder={t.modal.fullNamePlaceholder}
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
                    {t.modal.emailLabel}
                  </label>
                  <input
                    type="email"
                    required
                    placeholder={t.modal.emailPlaceholder}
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
                    {t.modal.phoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder={t.modal.phonePlaceholder}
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

              {/* Autorización de tratamiento de datos (Ley 1581 de 2012) */}
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyConsent}
                  onChange={(e) => {
                    setPrivacyConsent(e.target.checked);
                    setErrorMessage(null);
                  }}
                  className="mt-0.5 w-4 h-4 shrink-0 accent-[#A45D41] cursor-pointer"
                />
                <span className="text-[11px] sm:text-xs leading-relaxed opacity-90">
                  {t.modal.privacyConsentPrefix}{" "}
                  <Link
                    href={PRIVACY_POLICY_PATH}
                    target="_blank"
                    className="underline underline-offset-2 text-[#D48B6A]"
                  >
                    {t.modal.privacyConsentLink}
                  </Link>{" "}
                  {t.modal.privacyConsentSuffix}
                </span>
              </label>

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
                      ? t.modal.connectingWompi
                      : `${t.modal.payWithWompiPrefix} ${formatCOP(currentAmount)} ${t.modal.payWithWompiSuffix}`}
                  </span>
                </button>

                {/* Sellos de Confianza Wompi */}
                <div className="flex items-center justify-center gap-3 text-[10px] font-mono text-[#D48B6A] opacity-90 text-center">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>{t.modal.trustMethods}</span>
                </div>

                {/* Opción Alternativa: Consultar por WhatsApp */}
                <div className="pt-1 flex items-center justify-between border-t border-[#A45D41]/20">
                  <span className="text-[11px] opacity-70 font-mono">
                    {t.modal.preferHost}
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-[#25D366] hover:underline cursor-pointer"
                  >
                    <WhatsAppIcon className="w-4 h-4 shrink-0" />
                    <span>{t.modal.directWhatsapp}</span>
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
