"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ExternalLink,
  HeartHandshake,
  Loader2,
  Send,
  Sparkles,
  UploadCloud,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import WhatsAppIcon from "@/components/WhatsAppIcon";

interface CenaRegistroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Portal público conectado directamente a Powermail Drive
 * (carpeta "Cena bajo las estrellas — Fotos" en powermail.energysoftmedia.com).
 */
const PHOTOS_DRIVE_URL =
  process.env.NEXT_PUBLIC_CENA_DRIVE_PHOTOS_URL ||
  "https://cena-estrellas-drive.energysoftmedia.workers.dev";

const PHOTOS_API_BASE = PHOTOS_DRIVE_URL.replace(/\/$/, "");

/**
 * Cada registro se guarda en D1 a través del mismo Worker que usa
 * elarcadelaalianza.org (así quedan todos los inscritos en un solo lugar).
 */
const FORM_SUBMIT_ENDPOINT =
  process.env.NEXT_PUBLIC_CENA_FORM_ENDPOINT || `${PHOTOS_API_BASE}/api/registro`;

/** Fotos ≤ 15 MB en una sola petición; videos más grandes por fragmentos de 8 MB (R2 multipart). */
const SINGLE_UPLOAD_MAX_BYTES = 15 * 1024 * 1024;
const UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024;

type ApiResult = { ok?: boolean; error?: string; [key: string]: unknown };

async function readJson(res: Response): Promise<ApiResult> {
  return (await res.json().catch(() => ({}))) as ApiResult;
}

/** Sube un archivo al Worker de la Cena (mismo protocolo que el portal y la Fundación). */
async function uploadFileToDrive(
  file: File,
  uploaderName: string,
  onProgress: (label: string) => void
) {
  if (file.size <= SINGLE_UPLOAD_MAX_BYTES) {
    onProgress("Subiendo...");
    const res = await fetch(`${PHOTOS_API_BASE}/api/upload-raw`, {
      method: "PUT",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        "X-File-Name": encodeURIComponent(file.name),
        "X-File-Type": file.type || "",
        "X-Uploader-Name": encodeURIComponent(uploaderName),
      },
      body: file,
    });
    const data = await readJson(res);
    if (!res.ok || !data.ok) throw new Error(data.error || `Error HTTP ${res.status}`);
    return;
  }

  onProgress("Preparando...");
  const startRes = await fetch(`${PHOTOS_API_BASE}/api/multipart/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: file.name,
      fileType: file.type || "",
      fileSize: file.size,
      uploaderName,
    }),
  });
  const start = await readJson(startRes);
  if (!startRes.ok || !start.ok) throw new Error(start.error || "No se pudo iniciar la subida");

  const uploadId = String(start.uploadId);
  const itemId = String(start.itemId);
  const totalParts = Math.ceil(file.size / UPLOAD_CHUNK_BYTES);
  const parts: { partNumber: number; etag: unknown }[] = [];

  for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
    const chunkStart = (partNumber - 1) * UPLOAD_CHUNK_BYTES;
    const chunk = file.slice(chunkStart, Math.min(chunkStart + UPLOAD_CHUNK_BYTES, file.size));
    onProgress(`Subiendo ${Math.round(((partNumber - 1) / totalParts) * 100)}%...`);
    const partRes = await fetch(
      `${PHOTOS_API_BASE}/api/multipart/part?uploadId=${encodeURIComponent(uploadId)}&itemId=${encodeURIComponent(itemId)}&partNumber=${partNumber}`,
      { method: "PUT", body: chunk }
    );
    const part = await readJson(partRes);
    if (!partRes.ok || !part.ok) throw new Error(part.error || `Error en parte ${partNumber}`);
    parts.push({ partNumber, etag: part.etag });
  }

  onProgress("Finalizando...");
  const completeRes = await fetch(`${PHOTOS_API_BASE}/api/multipart/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      uploadId,
      itemId,
      finalName: start.finalName,
      contentType: start.contentType,
      size: file.size,
      parts,
    }),
  });
  const complete = await readJson(completeRes);
  if (!completeRes.ok || !complete.ok) throw new Error(complete.error || "No se pudo completar la subida");
}

const WHATSAPP_NUMBER = "19547071750";

type ParticipationType =
  | ""
  | "empresa"
  | "voluntario"
  | "invitado"
  | "otro";

type CompanySupportType =
  | ""
  | "Patrocinio"
  | "Donación en especie"
  | "Logística"
  | "Otro";

type FutureInterest = "" | "Sí" | "Tal vez" | "No";
type ContactPref = "" | "WhatsApp" | "Llamada" | "Correo";

type SectionId = 1 | 2 | 3 | 4 | 5 | 6;

interface FormState {
  // Sección 1: Tus datos
  fullName: string;
  phone: string;
  email: string;
  city: string;
  // Sección 2: Tu participación
  participationType: ParticipationType;
  participationOther: string;
  // Sección 3: Si vino por una empresa
  companyName: string;
  companyRole: string;
  companySupport: CompanySupportType;
  companySupportOther: string;
  // Sección 4: Si fue voluntario(a)
  volunteerAreas: string[];
  volunteerAreaOther: string;
  // Sección 5: Próximas ediciones
  participateAgain: FutureInterest;
  contactPreference: ContactPref;
  comments: string;
  dataConsent: boolean;
  // Sección 6: ¡Comparte tus fotos!
  photoConsent: boolean;
}

const INITIAL_FORM: FormState = {
  fullName: "",
  phone: "",
  email: "",
  city: "",
  participationType: "",
  participationOther: "",
  companyName: "",
  companyRole: "",
  companySupport: "",
  companySupportOther: "",
  volunteerAreas: [],
  volunteerAreaOther: "",
  participateAgain: "",
  contactPreference: "WhatsApp",
  comments: "",
  dataConsent: false,
  photoConsent: false,
};

const PARTICIPATION_OPTIONS: {
  id: Exclude<ParticipationType, "">;
  label: string;
  sub: string;
  icon: typeof Building2;
}[] = [
  {
    id: "empresa",
    label: "En representación de una empresa u organización",
    sub: "Patrocinio, donación en especie o apoyo corporativo",
    icon: Building2,
  },
  {
    id: "voluntario",
    label: "Como voluntario(a) individual",
    sub: "Apoyaste con tu tiempo y manos en el evento",
    icon: HeartHandshake,
  },
  {
    id: "invitado",
    label: "Como invitado(a) o asistente",
    sub: "Nos acompañaste durante la noche",
    icon: Users,
  },
  {
    id: "otro",
    label: "Otro",
    sub: "Otra forma de vinculación o apoyo",
    icon: UserCheck,
  },
];

const COMPANY_SUPPORT_OPTIONS: Exclude<CompanySupportType, "">[] = [
  "Patrocinio",
  "Donación en especie",
  "Logística",
  "Otro",
];

const VOLUNTEER_AREA_OPTIONS = [
  "Montaje",
  "Cocina y servicio",
  "Logística",
  "Registro",
  "Fotografía",
  "Otro",
];

const SECTION_TITLES: Record<SectionId, string> = {
  1: "Tus datos",
  2: "Tu participación",
  3: "Datos de tu empresa",
  4: "Tu labor como voluntario(a)",
  5: "Próximas ediciones",
  6: "¡Comparte tus fotos!",
};

function getFlowSections(participationType: ParticipationType): SectionId[] {
  if (participationType === "empresa") return [1, 2, 3, 5, 6];
  if (participationType === "voluntario") return [1, 2, 4, 5, 6];
  return [1, 2, 5, 6];
}

function getParticipationLabel(form: FormState): string {
  switch (form.participationType) {
    case "empresa":
      return "En representación de una empresa u organización";
    case "voluntario":
      return "Como voluntario(a) individual";
    case "invitado":
      return "Como invitado(a) o asistente";
    case "otro":
      return form.participationOther.trim()
        ? `Otro (${form.participationOther.trim()})`
        : "Otro";
    default:
      return "";
  }
}

interface UploadedMediaItem {
  id: string;
  name: string;
  status: "uploading" | "done" | "error";
  progressLabel?: string;
  error?: string;
}

export default function CenaRegistroModal({
  isOpen,
  onClose,
}: CenaRegistroModalProps) {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [currentSection, setCurrentSection] = useState<SectionId>(1);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [uploads, setUploads] = useState<UploadedMediaItem[]>([]);

  const flowSections = getFlowSections(form.participationType);
  const currentStepIdx = Math.max(0, flowSections.indexOf(currentSection));
  const totalSteps = flowSections.length;

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    // Detiene el scroll suave de la página de fondo mientras el modal está abierto.
    window.__lenis?.stop();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.documentElement.style.overflow = prevOverflow;
      window.__lenis?.start();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  // Cada sección nueva (o el mensaje final) empieza arriba.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [currentSection, submitted]);

  if (!isOpen) return null;

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const handleResetAndClose = () => {
    setForm(INITIAL_FORM);
    setCurrentSection(1);
    setError(null);
    setSubmitted(false);
    setUploads([]);
    onClose();
  };

  const handleDirectUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    for (const file of files) {
      const tempId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setUploads((prev) => [
        { id: tempId, name: file.name, status: "uploading", progressLabel: "Subiendo..." },
        ...prev,
      ]);

      try {
        await uploadFileToDrive(file, form.fullName.trim(), (label) => {
          setUploads((prev) =>
            prev.map((item) => (item.id === tempId ? { ...item, progressLabel: label } : item))
          );
        });
        setUploads((prev) =>
          prev.map((item) =>
            item.id === tempId ? { ...item, status: "done" } : item
          )
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Error al subir el archivo";
        setUploads((prev) =>
          prev.map((item) =>
            item.id === tempId
              ? { ...item, status: "error", error: msg }
              : item
          )
        );
      }
    }
  };

  const toggleVolunteerArea = (area: string) => {
    setForm((prev) => {
      const exists = prev.volunteerAreas.includes(area);
      return {
        ...prev,
        volunteerAreas: exists
          ? prev.volunteerAreas.filter((a) => a !== area)
          : [...prev.volunteerAreas, area],
      };
    });
  };

  const validateCurrentSection = (): string | null => {
    if (currentSection === 1) {
      if (!form.fullName.trim()) {
        return "Por favor ingresa tu nombre completo.";
      }
      const digitsOnly = form.phone.trim();
      if (!digitsOnly) {
        return "Por favor ingresa tu número de celular / WhatsApp.";
      }
      if (!/^\d{7,15}$/.test(digitsOnly)) {
        return "El celular / WhatsApp debe ser un número válido (solo dígitos, entre 7 y 15 números).";
      }
      if (!form.email.trim()) {
        return "Por favor ingresa tu correo electrónico.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        return "Por favor ingresa un correo electrónico válido.";
      }
      return null;
    }

    if (currentSection === 2) {
      if (!form.participationType) {
        return "Por favor selecciona cómo participaste en la Cena bajo las estrellas.";
      }
      return null;
    }

    if (currentSection === 3) {
      if (!form.companyName.trim()) {
        return "Por favor ingresa el nombre de la empresa u organización.";
      }
      return null;
    }

    if (currentSection === 5) {
      if (!form.participateAgain) {
        return "Por favor indícanos si te gustaría participar de nuevo.";
      }
      if (!form.dataConsent) {
        return "Debes autorizar el tratamiento de datos personales según la Ley 1581 de 2012 para continuar.";
      }
      return null;
    }

    return null;
  };

  const handleNext = () => {
    const validationError = validateCurrentSection();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);

    const nextFlow = getFlowSections(form.participationType);
    const idx = nextFlow.indexOf(currentSection);
    if (idx >= 0 && idx < nextFlow.length - 1) {
      setCurrentSection(nextFlow[idx + 1]);
    }
  };

  const handleBack = () => {
    setError(null);
    const idx = flowSections.indexOf(currentSection);
    if (idx > 0) {
      setCurrentSection(flowSections[idx - 1]);
    }
  };

  const buildWhatsAppSummaryUrl = () => {
    const lines = [
      "*Cena bajo las estrellas — Registro de participantes*",
      `• Nombre: ${form.fullName.trim()}`,
      `• Celular / WhatsApp: ${form.phone.trim()}`,
      `• Correo: ${form.email.trim()}`,
    ];
    if (form.city.trim()) lines.push(`• Ciudad: ${form.city.trim()}`);
    lines.push(`• Participación: ${getParticipationLabel(form)}`);

    if (form.participationType === "empresa") {
      lines.push(`• Empresa: ${form.companyName.trim()}`);
      if (form.companyRole.trim())
        lines.push(`• Cargo: ${form.companyRole.trim()}`);
      if (form.companySupport) {
        const supportDetail =
          form.companySupport === "Otro" && form.companySupportOther.trim()
            ? `Otro (${form.companySupportOther.trim()})`
            : form.companySupport;
        lines.push(`• Tipo de apoyo: ${supportDetail}`);
      }
    }

    if (form.participationType === "voluntario") {
      const areas = form.volunteerAreas
        .map((a) =>
          a === "Otro" && form.volunteerAreaOther.trim()
            ? `Otro (${form.volunteerAreaOther.trim()})`
            : a
        )
        .join(", ");
      if (areas) lines.push(`• Área de apoyo: ${areas}`);
    }

    lines.push(`• ¿Participaría de nuevo?: ${form.participateAgain}`);
    if (form.contactPreference) {
      lines.push(`• Contacto preferido: ${form.contactPreference}`);
    }
    if (form.comments.trim()) {
      lines.push(`• Comentarios: ${form.comments.trim()}`);
    }
    lines.push("• Autorización datos (Ley 1581 de 2012): Sí");
    lines.push(
      `• Autorización uso de fotos: ${form.photoConsent ? "Sí" : "No"}`
    );

    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      lines.join("\n")
    )}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateCurrentSection();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);

    // Mismo formato que el formulario de elarcadelaalianza.org (listas en vez de selección única).
    const payload = {
      ...form,
      participationTypes: form.participationType ? [form.participationType] : [],
      companySupports: form.companySupport ? [form.companySupport] : [],
      participationLabel: getParticipationLabel(form),
      submittedAt: new Date().toISOString(),
      source: "pazionart.com",
    };

    try {
      const res = await fetch(FORM_SUBMIT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await readJson(res);
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "No se pudo guardar tu registro. Intenta nuevamente.");
      }
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error && err.message !== "Failed to fetch"
          ? err.message
          : "No se pudo guardar tu registro. Verifica tu conexión e intenta nuevamente."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-stretch sm:items-center justify-center sm:p-6"
      data-lenis-prevent
      role="dialog"
      aria-modal="true"
      aria-labelledby="cena-registro-title"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="fixed inset-0 bg-[#080D1C]/80 backdrop-blur-md transition-opacity"
      />

      {/* Modal Container */}
      <div
        className="relative w-full max-w-2xl sm:rounded-3xl bg-[#14213D] text-[#FBF6EC] sm:border border-[#F2B544]/30 shadow-2xl z-10 flex flex-col h-[100dvh] sm:h-auto sm:max-h-[92dvh] overflow-hidden"
        style={{
          backgroundImage: [
            "radial-gradient(circle at 92% 8%, rgba(242, 181, 68, 0.14), transparent 36%)",
            "radial-gradient(1.2px 1.2px at 12% 14%, rgba(242, 181, 68, 0.65) 50%, transparent 100%)",
            "radial-gradient(1px 1px at 84% 20%, rgba(251, 246, 236, 0.45) 50%, transparent 100%)",
          ].join(", "),
        }}
      >
        {/* Top Header */}
        <div className="relative shrink-0 z-20 bg-[#14213D] border-b border-[#FBF6EC]/10 px-5 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-5 pb-3 sm:pb-4">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar registro"
            className="absolute top-4 right-4 sm:top-5 sm:right-5 w-10 h-10 rounded-full flex items-center justify-center text-[#C9D0DE] hover:text-[#FBF6EC] hover:bg-[#FBF6EC]/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 pr-10">
            <div className="w-10 h-10 rounded-xl bg-[#0E1830] border border-[#F2B544]/30 p-1.5 flex items-center justify-center shrink-0">
              <Image
                src="/cena-modal/emblem.png"
                alt="Cena bajo las estrellas"
                width={32}
                height={32}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#F2B544]">
                <Sparkles className="w-3 h-3" />
                <span>Pazionart × Fundación Arca de la Alianza</span>
              </span>
              <h3
                id="cena-registro-title"
                className="font-body text-base sm:text-xl font-bold text-[#FBF6EC] leading-snug mt-0.5"
              >
                Cena bajo las estrellas: Registro de participantes
              </h3>
            </div>
          </div>

          {!submitted && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-[#C9D0DE] mb-1.5">
                <span className="font-semibold text-[#F2B544]">
                  Sección {currentStepIdx + 1} de {totalSteps} ·{" "}
                  {SECTION_TITLES[currentSection]}
                </span>
                <span className="font-mono text-[11px] text-[#9BA7BF]">
                  {Math.round(((currentStepIdx + 1) / totalSteps) * 100)}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#FBF6EC]/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#F2B544] transition-all duration-300"
                  style={{
                    width: `${((currentStepIdx + 1) / totalSteps) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Body: única zona con scroll (data-lenis-prevent deja el scroll nativo) */}
        <div
          ref={bodyRef}
          data-lenis-prevent
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-8 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          {submitted ? (
            <div className="py-4 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-[#F2B544]/15 border border-[#F2B544]/40 text-[#F2B544] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div className="space-y-2">
                <h4 className="font-body text-2xl font-bold text-[#FBF6EC]">
                  ¡Gracias, {form.fullName.trim().split(" ")[0]}!
                </h4>
                <p className="text-sm text-[#C9D0DE] max-w-md mx-auto leading-relaxed">
                  Tu registro para la{" "}
                  <strong className="text-[#FBF6EC]">
                    Cena bajo las estrellas
                  </strong>{" "}
                  está listo. Envía el resumen por WhatsApp al equipo de
                  coordinación para confirmar tu contacto para próximas
                  ediciones.
                </p>
              </div>

              {/* Resumen compacto */}
              <div className="text-left rounded-2xl bg-[#0E1830]/75 border border-[#FBF6EC]/10 p-4 text-xs text-[#C9D0DE] space-y-1.5 max-w-md mx-auto">
                <div>
                  <span className="text-[#9BA7BF]">Participación:</span>{" "}
                  <strong className="text-[#FBF6EC]">
                    {getParticipationLabel(form)}
                  </strong>
                </div>
                {form.participationType === "empresa" && form.companyName && (
                  <div>
                    <span className="text-[#9BA7BF]">Empresa:</span>{" "}
                    <strong className="text-[#FBF6EC]">
                      {form.companyName}
                    </strong>
                  </div>
                )}
                {form.participationType === "voluntario" &&
                  form.volunteerAreas.length > 0 && (
                    <div>
                      <span className="text-[#9BA7BF]">Área de apoyo:</span>{" "}
                      <strong className="text-[#FBF6EC]">
                        {form.volunteerAreas.join(", ")}
                      </strong>
                    </div>
                  )}
                <div>
                  <span className="text-[#9BA7BF]">Próximas ediciones:</span>{" "}
                  <strong className="text-[#F2B544]">
                    {form.participateAgain}
                  </strong>{" "}
                  ({form.contactPreference || "Sin preferencia"})
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <a
                  href={buildWhatsAppSummaryUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#F2B544] hover:bg-[#FFC75E] text-[#14213D] font-bold text-xs sm:text-sm uppercase tracking-[0.1em] transition-all cursor-pointer shadow-lg"
                >
                  <WhatsAppIcon className="w-5 h-5 shrink-0" />
                  <span>Enviar registro por WhatsApp</span>
                </a>

                    <a
                      href={PHOTOS_DRIVE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#FBF6EC]/5 hover:bg-[#FBF6EC]/10 border border-[#FBF6EC]/20 text-[#FBF6EC] font-semibold text-xs sm:text-sm transition-all cursor-pointer"
                    >
                      <Camera className="w-4 h-4 text-[#F2B544]" />
                      <span>Abrir carpeta de fotos</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-75" />
                    </a>
              </div>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="text-xs text-[#9BA7BF] hover:text-[#FBF6EC] underline cursor-pointer pt-1"
              >
                Cerrar ventana
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {/* Descripción de bienvenida en la primera sección */}
              {currentSection === 1 && (
                <p className="text-sm text-[#C9D0DE] leading-relaxed bg-[#0E1830]/60 border border-[#FBF6EC]/10 rounded-2xl p-4">
                  ¡Gracias por ser parte de la{" "}
                  <strong className="text-[#FBF6EC]">
                    Cena bajo las estrellas
                  </strong>
                  ! Queremos mantenernos en contacto contigo para las próximas
                  ediciones.
                </p>
              )}

              {/* ============================================================
                  SECCIÓN 1: TUS DATOS
                  ============================================================ */}
              {currentSection === 1 && (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="cena-fullname"
                      className="block text-xs font-semibold text-[#EAE2D2] mb-1.5"
                    >
                      Nombre completo <span className="text-[#F2B544]">*</span>
                    </label>
                    <input
                      id="cena-fullname"
                      type="text"
                      required
                      value={form.fullName}
                      onChange={(e) =>
                        setForm({ ...form, fullName: e.target.value })
                      }
                      placeholder="Ej. María Camila Restrepo"
                      className="w-full rounded-xl bg-[#0E1830]/80 border border-[#FBF6EC]/15 focus:border-[#F2B544] focus:outline-none px-4 py-3 text-sm text-[#FBF6EC] placeholder:text-[#7D8AA5]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="cena-phone"
                        className="block text-xs font-semibold text-[#EAE2D2] mb-1.5"
                      >
                        Celular / WhatsApp{" "}
                        <span className="text-[#F2B544]">*</span>
                      </label>
                      <input
                        id="cena-phone"
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        required
                        value={form.phone}
                        onChange={(e) => {
                          // Validación estricta de número: solo dígitos
                          const onlyDigits = e.target.value.replace(/\D/g, "");
                          setForm({ ...form, phone: onlyDigits });
                        }}
                        placeholder="Solo números (ej. 3001234567)"
                        className="w-full rounded-xl bg-[#0E1830]/80 border border-[#FBF6EC]/15 focus:border-[#F2B544] focus:outline-none px-4 py-3 text-sm text-[#FBF6EC] placeholder:text-[#7D8AA5]"
                      />
                      <p className="text-[11px] text-[#9BA7BF] mt-1">
                        Solo caracteres numéricos, sin espacios ni símbolos.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="cena-email"
                        className="block text-xs font-semibold text-[#EAE2D2] mb-1.5"
                      >
                        Correo electrónico{" "}
                        <span className="text-[#F2B544]">*</span>
                      </label>
                      <input
                        id="cena-email"
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) =>
                          setForm({ ...form, email: e.target.value })
                        }
                        placeholder="tucorreo@ejemplo.com"
                        className="w-full rounded-xl bg-[#0E1830]/80 border border-[#FBF6EC]/15 focus:border-[#F2B544] focus:outline-none px-4 py-3 text-sm text-[#FBF6EC] placeholder:text-[#7D8AA5]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="cena-city"
                      className="block text-xs font-semibold text-[#EAE2D2] mb-1.5"
                    >
                      Ciudad{" "}
                      <span className="text-[#9BA7BF] font-normal">
                        (opcional)
                      </span>
                    </label>
                    <input
                      id="cena-city"
                      type="text"
                      value={form.city}
                      onChange={(e) =>
                        setForm({ ...form, city: e.target.value })
                      }
                      placeholder="Ej. Medellín"
                      className="w-full rounded-xl bg-[#0E1830]/80 border border-[#FBF6EC]/15 focus:border-[#F2B544] focus:outline-none px-4 py-3 text-sm text-[#FBF6EC] placeholder:text-[#7D8AA5]"
                    />
                  </div>
                </div>
              )}

              {/* ============================================================
                  SECCIÓN 2: TU PARTICIPACIÓN (Ramificación condicional)
                  ============================================================ */}
              {currentSection === 2 && (
                <div className="space-y-3.5">
                  <div>
                    <p className="text-sm font-semibold text-[#FBF6EC]">
                      ¿Cómo participaste?{" "}
                      <span className="text-[#F2B544]">*</span>
                    </p>
                    <p className="text-xs text-[#9BA7BF] mt-0.5">
                      Elige una opción para mostrarte únicamente las preguntas
                      que corresponden a tu participación.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {PARTICIPATION_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const selected = form.participationType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setForm({ ...form, participationType: opt.id });
                            setError(null);
                          }}
                          className={`w-full text-left flex items-center gap-3.5 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                            selected
                              ? "border-[#F2B544] bg-[#F2B544]/10"
                              : "border-[#FBF6EC]/15 bg-[#0E1830]/55 hover:border-[#F2B544]/45"
                          }`}
                        >
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              selected
                                ? "bg-[#F2B544] text-[#14213D]"
                                : "bg-[#FBF6EC]/8 text-[#F2B544]"
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <span className="block text-sm font-semibold text-[#FBF6EC]">
                              {opt.label}
                            </span>
                            <span className="block text-xs text-[#A9B3C7]">
                              {opt.sub}
                            </span>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              selected
                                ? "border-[#F2B544] bg-[#F2B544] text-[#14213D]"
                                : "border-[#FBF6EC]/30"
                            }`}
                          >
                            {selected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {form.participationType === "otro" && (
                    <div className="pt-1">
                      <label
                        htmlFor="cena-part-other"
                        className="block text-xs font-semibold text-[#EAE2D2] mb-1.5"
                      >
                        ¿Cómo participaste? (opcional)
                      </label>
                      <input
                        id="cena-part-other"
                        type="text"
                        value={form.participationOther}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            participationOther: e.target.value,
                          })
                        }
                        placeholder="Cuéntanos brevemente..."
                        className="w-full rounded-xl bg-[#0E1830]/80 border border-[#FBF6EC]/15 focus:border-[#F2B544] focus:outline-none px-4 py-3 text-sm text-[#FBF6EC] placeholder:text-[#7D8AA5]"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================
                  SECCIÓN 3: SI VINO POR UNA EMPRESA
                  ============================================================ */}
              {currentSection === 3 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="cena-company"
                        className="block text-xs font-semibold text-[#EAE2D2] mb-1.5"
                      >
                        Nombre de la empresa{" "}
                        <span className="text-[#F2B544]">*</span>
                      </label>
                      <input
                        id="cena-company"
                        type="text"
                        required
                        value={form.companyName}
                        onChange={(e) =>
                          setForm({ ...form, companyName: e.target.value })
                        }
                        placeholder="Nombre de la empresa u organización"
                        className="w-full rounded-xl bg-[#0E1830]/80 border border-[#FBF6EC]/15 focus:border-[#F2B544] focus:outline-none px-4 py-3 text-sm text-[#FBF6EC] placeholder:text-[#7D8AA5]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cena-company-role"
                        className="block text-xs font-semibold text-[#EAE2D2] mb-1.5"
                      >
                        Cargo{" "}
                        <span className="text-[#9BA7BF] font-normal">
                          (opcional)
                        </span>
                      </label>
                      <input
                        id="cena-company-role"
                        type="text"
                        value={form.companyRole}
                        onChange={(e) =>
                          setForm({ ...form, companyRole: e.target.value })
                        }
                        placeholder="Ej. Coordinador de RSE"
                        className="w-full rounded-xl bg-[#0E1830]/80 border border-[#FBF6EC]/15 focus:border-[#F2B544] focus:outline-none px-4 py-3 text-sm text-[#FBF6EC] placeholder:text-[#7D8AA5]"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#EAE2D2] mb-2">
                      Tipo de apoyo
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      {COMPANY_SUPPORT_OPTIONS.map((type) => {
                        const selected = form.companySupport === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() =>
                              setForm({ ...form, companySupport: type })
                            }
                            className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                              selected
                                ? "border-[#F2B544] bg-[#F2B544]/15 text-[#F2B544]"
                                : "border-[#FBF6EC]/15 bg-[#0E1830]/60 text-[#C9D0DE] hover:border-[#F2B544]/40"
                            }`}
                          >
                            {type}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {form.companySupport === "Otro" && (
                    <div>
                      <label
                        htmlFor="cena-support-other"
                        className="block text-xs font-semibold text-[#EAE2D2] mb-1.5"
                      >
                        Especifica el tipo de apoyo
                      </label>
                      <input
                        id="cena-support-other"
                        type="text"
                        value={form.companySupportOther}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            companySupportOther: e.target.value,
                          })
                        }
                        placeholder="Ej. Transporte, sonido, difusión..."
                        className="w-full rounded-xl bg-[#0E1830]/80 border border-[#FBF6EC]/15 focus:border-[#F2B544] focus:outline-none px-4 py-3 text-sm text-[#FBF6EC] placeholder:text-[#7D8AA5]"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================
                  SECCIÓN 4: SI FUE VOLUNTARIO(A)
                  ============================================================ */}
              {currentSection === 4 && (
                <div className="space-y-4">
                  <div>
                    <p className="text-sm font-semibold text-[#FBF6EC]">
                      ¿En qué área apoyaste?
                    </p>
                    <p className="text-xs text-[#9BA7BF] mt-0.5">
                      Puedes seleccionar una o varias áreas.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {VOLUNTEER_AREA_OPTIONS.map((area) => {
                      const selected = form.volunteerAreas.includes(area);
                      return (
                        <button
                          key={area}
                          type="button"
                          onClick={() => toggleVolunteerArea(area)}
                          className={`px-3.5 py-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                            selected
                              ? "border-[#F2B544] bg-[#F2B544]/15 text-[#F2B544]"
                              : "border-[#FBF6EC]/15 bg-[#0E1830]/60 text-[#C9D0DE] hover:border-[#F2B544]/40"
                          }`}
                        >
                          <span>{area}</span>
                          {selected && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {form.volunteerAreas.includes("Otro") && (
                    <div>
                      <label
                        htmlFor="cena-vol-other"
                        className="block text-xs font-semibold text-[#EAE2D2] mb-1.5"
                      >
                        ¿En qué otra área apoyaste?
                      </label>
                      <input
                        id="cena-vol-other"
                        type="text"
                        value={form.volunteerAreaOther}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            volunteerAreaOther: e.target.value,
                          })
                        }
                        placeholder="Ej. Música, animación, bienestar..."
                        className="w-full rounded-xl bg-[#0E1830]/80 border border-[#FBF6EC]/15 focus:border-[#F2B544] focus:outline-none px-4 py-3 text-sm text-[#FBF6EC] placeholder:text-[#7D8AA5]"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================
                  SECCIÓN 5: PRÓXIMAS EDICIONES
                  ============================================================ */}
              {currentSection === 5 && (
                <div className="space-y-5">
                  <div>
                    <span className="block text-xs font-semibold text-[#EAE2D2] mb-2">
                      ¿Te gustaría participar de nuevo?{" "}
                      <span className="text-[#F2B544]">*</span>
                    </span>
                    <div className="grid grid-cols-3 gap-2.5">
                      {(["Sí", "Tal vez", "No"] as const).map((option) => {
                        const selected = form.participateAgain === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => {
                              setForm({ ...form, participateAgain: option });
                              setError(null);
                            }}
                            className={`py-3 px-3 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                              selected
                                ? "border-[#F2B544] bg-[#F2B544]/15 text-[#F2B544]"
                                : "border-[#FBF6EC]/15 bg-[#0E1830]/60 text-[#C9D0DE] hover:border-[#F2B544]/40"
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#EAE2D2] mb-2">
                      ¿Cómo prefieres que te contactemos?
                    </span>
                    <div className="grid grid-cols-3 gap-2.5">
                      {(["WhatsApp", "Llamada", "Correo"] as const).map(
                        (pref) => {
                          const selected = form.contactPreference === pref;
                          return (
                            <button
                              key={pref}
                              type="button"
                              onClick={() =>
                                setForm({ ...form, contactPreference: pref })
                              }
                              className={`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                                selected
                                  ? "border-[#F2B544] bg-[#F2B544]/15 text-[#F2B544]"
                                  : "border-[#FBF6EC]/15 bg-[#0E1830]/60 text-[#C9D0DE] hover:border-[#F2B544]/40"
                              }`}
                            >
                              {pref}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="cena-comments"
                      className="block text-xs font-semibold text-[#EAE2D2] mb-1.5"
                    >
                      Comentarios o sugerencias{" "}
                      <span className="text-[#9BA7BF] font-normal">
                        (opcional)
                      </span>
                    </label>
                    <textarea
                      id="cena-comments"
                      rows={3}
                      value={form.comments}
                      onChange={(e) =>
                        setForm({ ...form, comments: e.target.value })
                      }
                      placeholder="Cuéntanos tu experiencia o ideas para próximas ediciones..."
                      className="w-full rounded-xl bg-[#0E1830]/80 border border-[#FBF6EC]/15 focus:border-[#F2B544] focus:outline-none px-4 py-3 text-sm text-[#FBF6EC] placeholder:text-[#7D8AA5] resize-none"
                    />
                  </div>

                  {/* Ley 1581 de 2012 (Obligatorio en Colombia) */}
                  <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#0E1830]/75 border border-[#F2B544]/25 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.dataConsent}
                      onChange={(e) => {
                        setForm({ ...form, dataConsent: e.target.checked });
                        setError(null);
                      }}
                      className="mt-0.5 w-4 h-4 accent-[#F2B544] rounded shrink-0 cursor-pointer"
                    />
                    <span className="text-xs text-[#EAE2D2] leading-relaxed">
                      Autorizo a la{" "}
                      <strong>Fundación Arca de la Alianza</strong> a tratar mis
                      datos personales según la{" "}
                      <strong>Ley 1581 de 2012</strong>.{" "}
                      <span className="text-[#F2B544] font-bold">*</span>
                    </span>
                  </label>
                </div>
              )}

              {/* ============================================================
                  SECCIÓN 6: ¡COMPARTE TUS FOTOS! 📸 (Powermail Drive)
                  ============================================================ */}
              {currentSection === 6 && (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-[#0E1830]/80 border border-[#F2B544]/30 p-5 space-y-4">
                    <div className="flex items-center gap-2.5 text-[#F2B544]">
                      <Camera className="w-5 h-5 shrink-0" />
                      <h4 className="font-body text-base font-bold text-[#FBF6EC]">
                        ¡Comparte tus fotos! 📸
                      </h4>
                    </div>

                    <p className="text-sm text-[#C9D0DE] leading-relaxed">
                      Sube aquí todas tus fotos y videos del evento sin iniciar
                      sesión. Se guardan directamente en nuestra carpeta oficial
                      de Powermail Drive:{" "}
                      <a
                        href={PHOTOS_DRIVE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#F2B544] underline font-semibold break-all"
                      >
                        {PHOTOS_DRIVE_URL}
                      </a>
                    </p>

                    {/* Subida directa integrada + acceso externo a la carpeta */}
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <label className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-[#F2B544]/15 hover:bg-[#F2B544]/25 border border-[#F2B544]/50 text-[#F2B544] font-bold text-xs sm:text-sm transition-all cursor-pointer">
                        <UploadCloud className="w-4 h-4 shrink-0" />
                        <span>Subir fotos o videos aquí</span>
                        <input
                          type="file"
                          accept="image/*,video/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            void handleDirectUpload(e.target.files);
                            e.target.value = "";
                          }}
                        />
                      </label>

                      <a
                        href={PHOTOS_DRIVE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#FBF6EC]/5 hover:bg-[#FBF6EC]/10 border border-[#FBF6EC]/20 text-[#FBF6EC] font-semibold text-xs sm:text-sm transition-all cursor-pointer"
                      >
                        <span>Abrir enlace de la carpeta</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
                      </a>
                    </div>

                    {uploads.length > 0 && (
                      <div className="space-y-2 pt-1 max-h-40 overflow-y-auto">
                        {uploads.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 rounded-xl bg-[#14213D]/90 border border-[#FBF6EC]/10 px-3.5 py-2 text-xs"
                          >
                            <span className="truncate text-[#FBF6EC]">
                              {item.name}
                            </span>
                            {item.status === "uploading" && (
                              <span className="inline-flex items-center gap-1.5 text-[#F2B544] font-semibold shrink-0">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                {item.progressLabel || "Subiendo..."}
                              </span>
                            )}
                            {item.status === "done" && (
                              <span className="text-emerald-300 font-semibold shrink-0">
                                ✓ Guardado en Drive
                              </span>
                            )}
                            {item.status === "error" && (
                              <span className="text-red-300 font-semibold shrink-0">
                                {item.error || "Error"}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#0E1830]/60 border border-[#FBF6EC]/15 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.photoConsent}
                      onChange={(e) =>
                        setForm({ ...form, photoConsent: e.target.checked })
                      }
                      className="mt-0.5 w-4 h-4 accent-[#F2B544] rounded shrink-0 cursor-pointer"
                    />
                    <span className="text-xs text-[#EAE2D2] leading-relaxed">
                      Autorizo a la fundación a usar las fotos que comparta en
                      sus redes y comunicaciones.
                    </span>
                  </label>
                </div>
              )}

              {/* Mensaje de validación */}
              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-500/15 border border-red-400/40 px-4 py-2.5 text-xs text-red-200"
                >
                  {error}
                </div>
              )}

              {/* Footer de navegación entre secciones */}
              <div className="pt-2 border-t border-[#FBF6EC]/10 flex items-center justify-between gap-3">
                {currentStepIdx > 0 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[#FBF6EC]/20 hover:border-[#FBF6EC]/40 text-xs sm:text-sm font-semibold text-[#C9D0DE] hover:text-[#FBF6EC] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Anterior</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-[#9BA7BF]">
                    <span className="text-[#F2B544]">*</span> Campos
                    obligatorios
                  </span>
                )}

                {currentSection !== 6 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F2B544] hover:bg-[#FFC75E] text-[#14213D] font-bold text-xs sm:text-sm uppercase tracking-[0.08em] transition-all cursor-pointer shadow-lg shadow-[#F2B544]/15"
                  >
                    <span>Siguiente</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F2B544] hover:bg-[#FFC75E] disabled:opacity-60 text-[#14213D] font-bold text-xs sm:text-sm uppercase tracking-[0.08em] transition-all cursor-pointer shadow-lg shadow-[#F2B544]/15"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {submitting ? "Enviando..." : "Finalizar registro"}
                    </span>
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
