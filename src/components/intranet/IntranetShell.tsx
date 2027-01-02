"use client";

import AssistantWidget from "./AssistantWidget";
import PullToRefresh from "./PullToRefresh";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  DatabaseBackup,
  ArrowLeft,
  CalendarDays,
  NotebookPen,
  CheckSquare,
  ChevronDown,
  Clapperboard,
  Eye,
  EyeOff,
  FolderOpen,
  History,
  KeyRound,
  WifiOff,
  UserPen,
  LayoutDashboard,
  Loader2,
  Lock,
  LockKeyhole,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  ClipboardList,
  Share2,
  Smartphone,
  Store,
  Users,
  UtensilsCrossed,
  X,
  MonitorPlay,
  Wallet,
  IdCard,
  Receipt,
  Landmark,
  HardHat,
  GraduationCap,
  ChartColumn,
  Banknote,
  BedDouble,
  CalendarClock,
  AlarmClock,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  MailOpen,
  MessagesSquare,
} from "lucide-react";
import MessagesSection from "./messages/MessagesSection";
import { pedirAnuncio } from "./anuncios/abrirAnuncio";
import { pedirInvitados } from "./abrirBitacora";
import { pedirPieza } from "./social/abrirPieza";
import MeetingHost from "./meetings/MeetingHost";
import { MentionMeContext } from "./MentionHoverCard";
import { chatApi } from "@/lib/chat";
import LogoTexto from "@/components/LogoTexto";
import LanguageSwitch from "@/components/LanguageSwitch";
import ThemeSwitch from "@/components/ThemeSwitch";
import { usePreferences } from "@/context/PreferencesContext";
import {
  ROLE_LABELS,
  deviceHint,
  getDeviceId,
  getPendingToken,
  getStoredToken,
  IntranetApiError,
  intranetFetch,
  isGuestMode,
  setDeviceId,
  setPendingToken,
  setStoredToken,
  takeGuestLink,
  type DashboardData,
  type PazionartUser,
  type TeamMember,
  type UserChannel,
} from "@/lib/intranet";
import { canManageSignage } from "@/lib/signage";
import OverviewSection, { type IntranetSectionId } from "./OverviewSection";
import PayrollSection, { MyPayrollRecord } from "./PayrollSection";
import PayablesSection from "./PayablesSection";
import AccountingSection from "./AccountingSection";
import SstSection from "./SstSection";
import EscnnaSection from "./EscnnaSection";
import TalentSection from "./TalentSection";
import ReportsSection from "./ReportsSection";
import CashSection from "./CashSection";
import TurnoversSection from "./TurnoversSection";
import ShiftsSection from "./ShiftsSection";
import OvertimeSection from "./OvertimeSection";
import ComplianceSection from "./ComplianceSection";
import CompanyDocsSection from "./CompanyDocsSection";
import MaintenanceSection from "./MaintenanceSection";
import MailSection from "./MailSection";
import AnnouncementsSection from "./AnnouncementsSection";
import ContentBankSection from "./ContentBankSection";
import RestaurantControlSection from "./RestaurantControlSection";
import EnergySoftSignature from "@/components/EnergySoftSignature";
import TabletModeScreen from "./restaurant/TabletModeScreen";
import { NotificationBell, UrgentTaskModal } from "./NotificationCenter";
import ProfileModal, { PersonBadgeContext, UserAvatar, type PersonBadge } from "./ProfileModal";
import { roleEmoji, workStatus } from "@/lib/roleEmoji";
import { useNotifications, type NotificationItem } from "@/lib/notifications";
import { disablePush, registerIntranetServiceWorker, resyncPush, setAppBadge } from "@/lib/push";
import { playNotifyChime, unlockNotifySound } from "@/lib/notifySound";
import AppInstallCard from "./AppInstallCard";
import { useInstalledApp } from "@/lib/appMode";
import { readTabletMode, saveTabletMode, type TabletMode } from "@/lib/restaurantService";
import ShopPosSection from "./ShopPosSection";
import SocialSection from "./social/SocialSection";
import PagesSection from "./paginas/PagesSection";
import ReservationsSection from "./ReservationsSection";
import LibrarySection from "./LibrarySection";
import CenaSection from "./CenaSection";
import AuditSection from "./AuditSection";
import BackupsSection from "./BackupsSection";
import PermissionsSection from "./PermissionsSection";
import UsersSection from "./UsersSection";
import GuestBanner from "./GuestBanner";
import RescueNotice from "./RescueNotice";
import SignageSection from "./SignageSection";
import PhonesSection from "./PhonesSection";

const NAV_COLLAPSED_KEY = "pazionart_nav_collapsed";
/** Secciones a las que se puede llegar por enlace (?section=…). Las restringidas se validan al pintar. */
const DEEP_LINK_SECTIONS: IntranetSectionId[] = [
  "cena", "overview",
  "announcements",
  "messages",
  "content",
  "restaurant",
  "shop",
  "cash",
  "turnovers",
  "shifts",
  "maintenance",
  "compliance",
  "vault",
  "accounting",
  "sst",
  "escnna",
  "talent",
  "payroll",
  "myrecord",
  "overtime",
  "payables",
  "platforms",
  "operations",
  "reservations",
  "library",
  "pages",
  "phones",
  "mail",
  "users",
  "audit",
  "permissions",
  "backups",
];

/** Grupos del menú lateral. Lo que no esté en un grupo (Resumen) va arriba, suelto. */

const SIDEBAR_KEY = "pazionart_sidebar_width";
const SIDEBAR_DEFAULT = 256;
const SIDEBAR_MIN = 220;
const SIDEBAR_MAX = 440;
const clampSidebar = (w: number) => Math.round(Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, w)));

const NAV_GROUPS: Array<{ id: string; label: string; items: IntranetSectionId[] }> = [
  { id: "comunicacion", label: "Comunicación", items: ["messages", "announcements", "mail", "phones"] },
  { id: "redes", label: "Redes y contenido", items: ["content", "platforms", "signage"] },
  { id: "operacion", label: "Operación", items: ["operations", "pages", "shifts", "overtime", "reservations", "turnovers", "maintenance", "sst", "escnna"] },
  { id: "restaurante", label: "Restaurante y tienda", items: ["restaurant", "shop", "cash"] },
  { id: "recursos", label: "Recursos y comunidad", items: ["library", "cena"] },
  { id: "admin", label: "Administración", items: ["reports", "accounting", "payroll", "myrecord", "talent", "payables", "compliance", "vault", "users"] },
  { id: "seguridad", label: "Seguridad informática", items: ["permissions", "audit", "backups"] },
];

export default function IntranetShell() {
  const { theme } = usePreferences();
  const isLight = theme === "light";

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [user, setUser] = useState<PazionartUser | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [channels, setChannels] = useState<UserChannel[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);

  // La sección puede llegar en la URL (?section=…): accesos directos de la app y notificaciones.
  const [activeSection, setActiveSection] = useState<IntranetSectionId>(() => {
    if (typeof window === "undefined") return "overview";
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("section") as IntranetSectionId | null;
    // Un aviso de chat abre directo su conversación.
    if (fromUrl === "messages" && params.get("room")) window.sessionStorage.setItem("pz_chat_room", params.get("room") || "");
    // Un aviso de un anuncio o de una pieza del calendario abre justo eso.
    if (fromUrl === "audit" && params.get("tab") === "invitados") pedirInvitados();
    if (fromUrl === "platforms" && params.get("ann")) pedirPieza(params.get("ann") || "");
    if (fromUrl === "announcements" && params.get("ann")) window.sessionStorage.setItem("pz_ann_open", params.get("ann") || "");
    // Reuniones vive dentro de Mensajes: un aviso de reunión abre esa pestaña (y esa reunión).
    if (fromUrl === "meetings") {
      window.sessionStorage.setItem("pz_msg_tab", "meetings");
      if (params.get("meeting")) window.sessionStorage.setItem("pz_meeting_open", params.get("meeting") || "");
      return "messages";
    }
    return fromUrl && DEEP_LINK_SECTIONS.includes(fromUrl) ? fromUrl : "overview";
  });
  const [offline, setOffline] = useState(false);
  const [openAnnComposer, setOpenAnnComposer] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // Ancho del menú lateral en escritorio: se ajusta arrastrando su borde y se recuerda en este equipo.
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT);
  useEffect(() => {
    const saved = Number(window.localStorage.getItem(SIDEBAR_KEY));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leer localStorage solo es posible ya montado
    if (saved) setSidebarWidth(clampSidebar(saved));
  }, []);
  const saveSidebarWidth = (w: number) => {
    const v = clampSidebar(w);
    setSidebarWidth(v);
    window.localStorage.setItem(SIDEBAR_KEY, String(v));
  };
  const startSidebarResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    let last = sidebarWidth;
    const move = (ev: PointerEvent) => {
      last = clampSidebar(ev.clientX);
      setSidebarWidth(last);
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      saveSidebarWidth(last);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  };
  // Grupos plegados del menú lateral; se recuerdan en este navegador.
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try {
      return JSON.parse(window.localStorage.getItem(NAV_COLLAPSED_KEY) || "{}") as Record<string, boolean>;
    } catch {
      return {};
    }
  });

  // Tablet fija del restaurante (Tomar pedido o Comandas); se recuerda en este navegador.
  const [tabletMode, setTabletMode] = useState<TabletMode | null>(() => readTabletMode());
  // Notificaciones personales (no en las tablets fijas del restaurante).
  const notif = useNotifications(Boolean(user) && !tabletMode);

  // App instalable: service worker y re-suscripción del push de este dispositivo.
  const userId = user?.id;

  // Insignia junto a cada foto: emoji del cargo (ficha laboral o perfil) y 🚫 mientras esté de vacaciones.
  // El estado de los demás (aura, «fuera de horario», vacaciones) se refresca solo: cada minuto con la
  // pestaña visible y al volver a ella. Solo se reemplaza la lista si algo cambió.
  useEffect(() => {
    if (!userId) return;
    let last = "";
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      intranetFetch<{ ok: boolean; team: TeamMember[] }>("/api/team")
        .then((r) => {
          const next = JSON.stringify(r.team || []);
          if (next === last) return;
          last = next;
          setTeam(r.team || []);
        })
        .catch(() => {});
    };
    const t = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [userId]);

  // El aura depende de la hora: se recalcula cada minuto.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const personBadges = useMemo(
    () =>
      new Map<string, PersonBadge>(
        team.map((m) => [
          m.id,
          {
            emoji: m.badgeEmoji || roleEmoji(m.workTitle, m.jobTitle),
            autoEmoji: roleEmoji(m.workTitle, m.jobTitle),
            customEmoji: m.badgeEmoji || "",
            title: m.workTitle || m.jobTitle || "",
            awayUntil: m.awayUntil || null,
            mode: m.availability?.mode || "turnos",
            manualOff: Boolean(m.availability?.off),
            ...workStatus(m.workWindows, m.awayUntil, nowMs, m.availability),
          },
        ])
      ),
    [team, nowMs]
  );

  // Quien administra nómina y además tiene ficha propia ve «Mi ficha laboral» aparte de «Nómina».
  const canManagePayroll = Boolean(user?.canManagePayroll);
  // Documentos de la empresa: el acceso es por persona y lo decide el servidor.
  const [vaultAccess, setVaultAccess] = useState(false);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    intranetFetch<{ access: boolean }>("/api/vault/me")
      .then((d) => active && setVaultAccess(d.access))
      .catch(() => {});
    return () => {
      active = false;
      setVaultAccess(false);
    };
  }, [userId]);
  const [hasOwnRecord, setHasOwnRecord] = useState(false);
  useEffect(() => {
    if (!userId || !canManagePayroll) return;
    let active = true;
    intranetFetch<{ employee: unknown }>("/api/payroll/me")
      .then((d) => active && setHasOwnRecord(Boolean(d.employee)))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, canManagePayroll]);
  useEffect(() => {
    if (!userId) return;
    if (!isGuestMode()) void registerIntranetServiceWorker().then(() => resyncPush());
    if (new URLSearchParams(window.location.search).has("section") || window.location.search.includes("source=app")) {
      window.history.replaceState(null, "", "/intranet");
    }
  }, [userId]);

  // «Mensaje» en la tarjeta de una mención (desde cualquier sección): ir al Chat y abrir ese chat directo.
  useEffect(() => {
    // «Anuncio» y «Correo» en la tarjeta de @todos: abrir el formulario de anuncio o un correo para todos.
    const onGo = (e: Event) => {
      const d = (e as CustomEvent<{ section?: string; room?: string }>).detail;
      if (d?.section === "announcements") {
        setOpenAnnComposer(true);
        setActiveSection("announcements");
        setMobileNavOpen(false);
        window.dispatchEvent(new Event("pz-ann-compose"));
        return;
      }
      if (d?.section === "mail") {
        setActiveSection("mail");
        setMobileNavOpen(false);
        window.dispatchEvent(new Event("pz-mail-compose"));
        return;
      }
      if (d?.section && d.section !== "messages" && DEEP_LINK_SECTIONS.includes(d.section as IntranetSectionId)) {
        setActiveSection(d.section as IntranetSectionId);
        setMobileNavOpen(false);
        return;
      }
      if (d?.section !== "messages") return;
      setActiveSection("messages");
      setMobileNavOpen(false);
      if (d.room) window.dispatchEvent(new CustomEvent("pz-chat-open", { detail: d.room }));
    };
    window.addEventListener("pz-go", onGo);
    return () => window.removeEventListener("pz-go", onGo);
  }, []);

  // Mensajes del service worker: llegó un push (refrescar campana) o se tocó una notificación (ir a la sección).
  const refreshNotifications = notif.refresh;
  useEffect(() => {
    if (!userId || !("serviceWorker" in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { type?: string; section?: string; tab?: string | null; room?: string | null; meeting?: string | null; ann?: string | null; urgent?: boolean } | null;
      if (data?.type === "pz-notification") {
        void refreshNotifications();
        playNotifyChime(Boolean(data.urgent));
      }
      if (data?.type === "pz-chat") {
        window.dispatchEvent(new Event("pz-chat-refresh"));
        playNotifyChime(false);
      }
      if (data?.type === "pz-navigate") {
        void refreshNotifications();
        let section = data.section as IntranetSectionId | undefined;
        if (data.tab === "pedido") sessionStorage.setItem("pz_rest_tab", "pedido");
        if (section === "messages" && data.room) {
          sessionStorage.setItem("pz_chat_room", data.room);
          window.dispatchEvent(new CustomEvent("pz-chat-open", { detail: data.room }));
        }
        if (section === "announcements" && data.ann) pedirAnuncio(data.ann);
        if (section === "audit" && data.tab === "invitados") pedirInvitados();
        if (section === "platforms" && data.ann) pedirPieza(data.ann);
        if (section === "meetings") {
          sessionStorage.setItem("pz_msg_tab", "meetings");
          window.dispatchEvent(new CustomEvent("pz-messages-tab", { detail: "meetings" }));
          if (data.meeting) {
            sessionStorage.setItem("pz_meeting_open", data.meeting);
            window.dispatchEvent(new CustomEvent("pz-meeting-open", { detail: data.meeting }));
          }
          section = "messages";
        }
        if (section && DEEP_LINK_SECTIONS.includes(section)) {
          setActiveSection(section);
          setMobileNavOpen(false);
        }
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [userId, refreshNotifications]);

  // iOS exige un gesto del usuario para habilitar el audio: lo «despertamos» al primer toque.
  useEffect(() => {
    const unlock = () => unlockNotifySound();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const enterTabletMode = (mode: TabletMode) => {
    saveTabletMode(mode);
    setTabletMode(mode);
    try {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } catch {}
    window.scrollTo(0, 0);
  };

  const exitTabletMode = () => {
    saveTabletMode(null);
    setTabletMode(null);
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
    } catch {}
    setActiveSection("restaurant");
  };

  const setGroupCollapsed = (groupId: string, collapsed: boolean) => {
    setCollapsedGroups((prev) => {
      if (Boolean(prev[groupId]) === collapsed) return prev;
      const next = { ...prev, [groupId]: collapsed };
      try {
        window.localStorage.setItem(NAV_COLLAPSED_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Login inline cuando se entra directo a /intranet sin sesión
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  // Dentro de la app instalada no se ofrece ir al sitio público.
  const installedApp = useInstalledApp();
  const [loginError, setLoginError] = useState<string | null>(null);
  // Contraseña correcta en un dispositivo nuevo: se espera a que Sergio lo autorice.
  const [pendingLogin, setPendingLogin] = useState<{ token: string; label?: string; place?: string } | null>(null);

  // Modal cambio de contraseña propio (todos menos Sandra)
  const [showPwModal, setShowPwModal] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  // Llegó con un enlace de invitado que ya no sirve.
  const [guestEnded, setGuestEnded] = useState(false);

  // Deslizar hacia abajo en el celular: se vuelve a montar la sección (recarga sus datos) y el resumen.
  const [refreshKey, setRefreshKey] = useState(0);

  // Mensajes sin leer para el menú. Dentro de Mensajes los informa la sección; fuera, se consulta cada minuto
  // (y al llegar un aviso). Consultar también deja los mensajes como «entregados».
  const [chatUnread, setChatUnread] = useState(0);
  useEffect(() => {
    if (!userId || tabletMode || activeSection === "messages") return;
    let alive = true;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      chatApi
        .rooms()
        .then((r) => {
          if (alive) setChatUnread(r.rooms.reduce((n, x) => n + (x.access !== "hidden" && !x.muted ? x.unread || (x.markedUnread ? 1 : 0) : 0), 0));
        })
        .catch(() => {});
    };
    load();
    const timer = window.setInterval(load, 60000);
    window.addEventListener("pz-chat-refresh", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("pz-chat-refresh", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [userId, tabletMode, activeSection]);
  // Número en el ícono de la app: notificaciones y mensajes sin leer, como en WhatsApp.
  useEffect(() => {
    if (user && !isGuestMode()) setAppBadge(notif.unread + chatUnread);
  }, [user, notif.unread, chatUnread]);

  const handlePullRefresh = () => {
    setRefreshKey((k) => k + 1);
    return Promise.all([loadWorkspaceData(), notif.refresh()]);
  };

  const loadWorkspaceData = async () => {
    setLoadingDash(true);
    try {
      const [dashRes, teamRes] = await Promise.all([
        intranetFetch<DashboardData & { ok: boolean }>("/api/dashboard"),
        intranetFetch<{ ok: boolean; team: TeamMember[] }>("/api/team"),
      ]);
      setDashboard(dashRes);
      setTeam(teamRes.team || []);
    } catch {
      // Silencioso; cada módulo recarga su propia vista
    } finally {
      setLoadingDash(false);
    }
  };

  useEffect(() => {
    let active = true;
    // Enlace de invitado: con la pestaña ya abierta solo cambia el «#», así que se recarga.
    takeGuestLink();
    const onHash = () => takeGuestLink() && window.location.reload();
    window.addEventListener("hashchange", onHash);
    (async () => {
      const token = getStoredToken();
      if (!token) {
        const pendingToken = getPendingToken();
        if (active && pendingToken) setPendingLogin({ token: pendingToken });
        if (active) setCheckingAuth(false);
        return;
      }
      try {
        const me = await intranetFetch<{
          ok: boolean;
          user: PazionartUser;
          channels: UserChannel[];
        }>("/api/me");
        if (!active) return;
        setUser(me.user);
        setChannels(me.channels || []);
        setCheckingAuth(false);
        // Nombra bien este dispositivo en la lista de Sergio (Android en modo escritorio, modelo…).
        if (!isGuestMode()) void deviceHint()
          .then((device) => intranetFetch("/api/device/hint", { method: "POST", body: JSON.stringify({ device }) }))
          .catch(() => {});
        await loadWorkspaceData();
      } catch (err) {
        // Solo se cierra la sesión si el servidor la rechaza; sin señal se espera y se reintenta.
        const status = err instanceof IntranetApiError ? err.status : 0;
        if (status === 401 || status === 403) {
          const wasGuest = isGuestMode();
          setStoredToken(null);
          if (active) {
            setGuestEnded(wasGuest);
            setUser(null);
            setCheckingAuth(false);
          }
        } else if (active) {
          setOffline(true);
          setCheckingAuth(false);
        }
      }
    })();
    return () => {
      active = false;
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await intranetFetch<{
        ok: boolean;
        token: string;
        user: PazionartUser;
        channels: UserChannel[];
        deviceId?: string;
      }>("/api/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          deviceId: getDeviceId(),
          device: await deviceHint(),
        }),
      });
      setDeviceId(res.deviceId);
      setPendingToken(null);
      setStoredToken(res.token);
      setUser(res.user);
      setChannels(res.channels || []);
      setPassword("");
      await loadWorkspaceData();
    } catch (err) {
      const data = err instanceof IntranetApiError ? err.data : {};
      if (typeof data.deviceId === "string") setDeviceId(data.deviceId);
      if (data.pending && typeof data.pendingToken === "string") {
        const device = (data.device || {}) as { label?: string; place?: string };
        setPendingToken(data.pendingToken);
        setPendingLogin({ token: data.pendingToken, label: device.label, place: device.place });
        setPassword("");
        return;
      }
      setLoginError(
        err instanceof Error ? err.message : "No se pudo iniciar sesión."
      );
    } finally {
      setLoginLoading(false);
    }
  };

  // Mientras se espera la autorización se pregunta cada 5 s; al aprobarla se entra solo.
  useEffect(() => {
    if (!pendingLogin) return;
    let alive = true;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await intranetFetch<{ ok: boolean; status: "pending" | "approved" | "denied" }>("/api/device/status", {
          headers: { Authorization: `Bearer ${pendingLogin.token}` },
        });
        if (!alive || res.status === "pending") return;
        setPendingToken(null);
        if (res.status === "denied") {
          setPendingLogin(null);
          setLoginError("Este dispositivo no fue autorizado o la solicitud venció. Habla con Sergio.");
          return;
        }
        setStoredToken(pendingLogin.token);
        const me = await intranetFetch<{ ok: boolean; user: PazionartUser; channels: UserChannel[] }>("/api/me");
        if (!alive) return;
        setPendingLogin(null);
        setUser(me.user);
        setChannels(me.channels || []);
        await loadWorkspaceData();
      } catch {
        // Sin señal: se vuelve a intentar en el siguiente ciclo.
      }
    };
    void check();
    const timer = window.setInterval(check, 5000);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [pendingLogin]);

  const cancelPendingLogin = () => {
    setPendingToken(null);
    setPendingLogin(null);
  };

  // Un aviso o enlace no abre un módulo que Sergio le ocultó a esta persona.
  const hiddenKey = [...(user?.hiddenModules || []), ...(user && !user.canManagePermissions ? ["audit", "permissions", "backups"] : [])].join(",");
  useEffect(() => {
    const blocked = new Set(hiddenKey ? hiddenKey.split(",") : []);
    if (blocked.has(activeSection === "meetings" ? "messages" : activeSection)) {
      const t = window.setTimeout(() => setActiveSection("overview"), 0);
      return () => window.clearTimeout(t);
    }
  }, [hiddenKey, activeSection]);

  // Bitácora de actividad: cada sección que se abre.
  useEffect(() => {
    if (!userId) return;
    void intranetFetch("/api/activity/view", {
      method: "POST",
      body: JSON.stringify({ section: activeSection }),
    }).catch(() => {});
  }, [userId, activeSection]);

  // Volver a la app que quedó abierta (celular o pestaña) también es entrar: actualiza el «Último acceso».
  useEffect(() => {
    if (!userId) return;
    let last = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 60_000) return;
      last = Date.now();
      void intranetFetch("/api/activity/view", {
        method: "POST",
        body: JSON.stringify({ resumed: true }),
      }).catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId]);

  const handleLogout = async () => {
    if (isGuestMode()) {
      setStoredToken(null);
      window.location.replace("/");
      return;
    }
    await disablePush().catch(() => {});
    setAppBadge(0);
    try {
      await intranetFetch("/api/logout", { method: "POST" });
    } catch {}
    setStoredToken(null);
    setUser(null);
    setChannels([]);
    setDashboard(null);
    setActiveSection("overview");
  };

  const handleOpenChannel = (ch: UserChannel) => {
    window.open(ch.url, "_blank", "noopener,noreferrer");
    void intranetFetch<{ ok: boolean; lastAccessedAt: string }>(
      `/api/channels/${encodeURIComponent(ch.slug)}/access`,
      { method: "POST" }
    )
      .then((res) => {
        if (res.lastAccessedAt) {
          setChannels((prev) =>
            prev.map((item) =>
              item.slug === ch.slug
                ? { ...item, lastAccessedAt: res.lastAccessedAt }
                : item
            )
          );
        }
      })
      .catch(() => {});
  };

  const handleRefreshMyChannels = async () => {
    try {
      const res = await intranetFetch<{
        ok: boolean;
        channels: UserChannel[];
      }>("/api/channels");
      setChannels(res.channels || []);
    } catch {}
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);
    if (newPw.length < 6) {
      setPwError("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (newPw !== confirmPw) {
      setPwError("Las contraseñas nuevas no coinciden.");
      return;
    }
    setPwLoading(true);
    try {
      await intranetFetch("/api/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: currentPw,
          newPassword: newPw,
        }),
      });
      setPwSuccess("Contraseña actualizada correctamente.");
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
    } catch (err) {
      setPwError(
        err instanceof Error ? err.message : "No se pudo cambiar la contraseña."
      );
    } finally {
      setPwLoading(false);
    }
  };

  const canvasBg = isLight
    ? "bg-[#F7F5EE] text-[#1A2219]"
    : "bg-[#151D14] text-[#F5F2ED]";
  const sidebarBg = isLight
    ? "bg-white border-[#1A2219]/10"
    : "bg-[#1B251A] border-[#8D996E]/15";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";

  if (guestEnded && !user) {
    return (
      <div className={`min-h-screen flex items-center justify-center px-6 text-center ${canvasBg}`}>
        <div className="flex flex-col items-center gap-3 max-w-xs">
          <Eye className="w-8 h-8 text-[#8D996E]" />
          <p className="text-lg font-semibold">Este acceso de invitado ya terminó</p>
          <p className={`text-sm ${muted}`}>Venció o fue desactivado. Pide un enlace nuevo a quien te invitó.</p>
          <Link href="/" className="mt-2 px-5 py-2.5 rounded-xl bg-[#8D996E] text-[#151D14] text-sm font-semibold">
            Ir a pazionart.com
          </Link>
        </div>
      </div>
    );
  }

  if (offline && !user) {
    return (
      <div className={`min-h-screen flex items-center justify-center px-6 text-center ${canvasBg}`}>
        <div className="flex flex-col items-center gap-3 max-w-xs">
          <WifiOff className="w-8 h-8 text-[#8D996E]" />
          <p className="text-lg font-semibold">Sin conexión</p>
          <p className={`text-sm ${muted}`}>No pudimos hablar con el servidor. Tu sesión sigue guardada: revisa la señal e intenta otra vez.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-2 px-5 py-2.5 rounded-xl bg-[#8D996E] text-[#151D14] text-sm font-semibold cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  if (checkingAuth) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${canvasBg}`}>
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#8D996E]" />
          <p className={`text-xs ${muted}`}>Cargando Intranet Pazionart...</p>
        </div>
      </div>
    );
  }

  // Vista de acceso directo si no hay sesión iniciada
  if (!user) {
    return (
      <div
        className={`min-h-screen flex flex-col items-center justify-center px-4 py-12 ${canvasBg}`}
      >
        <div className="w-full max-w-md space-y-6">
          <div className="flex flex-col items-center text-center gap-3">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10">
                <Image
                  src="/brand/simbolo-pazionart.svg"
                  alt="Pazionart"
                  fill
                  className="object-contain"
                />
              </div>
              <div className="h-9 flex items-center">
                <LogoTexto
                  className="h-full w-auto"
                  preserveAspectRatio="xMinYMid meet"
                  fill={isLight ? "#1A2219" : "#F5F2ED"}
                />
              </div>
            </div>
            <p className={`text-xs ${muted}`}>
              Acceso privado para el equipo de Pazionart
            </p>
          </div>

          {pendingLogin ? (
            <div className={`rounded-3xl border p-6 sm:p-8 space-y-4 shadow-xl text-center ${sidebarBg}`}>
              <ShieldCheck className="w-10 h-10 mx-auto text-[#8D996E]" />
              <div>
                <h1 className="text-3xl">Esperando autorización</h1>
                <p className={`text-sm mt-2 ${muted}`}>
                  Este dispositivo es nuevo. Por seguridad, Sergio debe autorizarlo antes de que puedas entrar.
                  Ya le llegó el aviso; esta pantalla se abre sola cuando lo apruebe.
                </p>
              </div>
              {(pendingLogin.label || pendingLogin.place) && (
                <p className={`text-xs ${muted}`}>
                  {[pendingLogin.label, pendingLogin.place].filter(Boolean).join(" · ")}
                </p>
              )}
              <div className={`inline-flex items-center gap-2 text-xs ${muted}`}>
                <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
                Revisando cada pocos segundos…
              </div>
              <div>
                <button
                  type="button"
                  onClick={cancelPendingLogin}
                  className={`text-xs underline cursor-pointer ${muted}`}
                >
                  Cancelar y volver al inicio de sesión
                </button>
              </div>
              <Link href="/rescate" className={`block text-xs underline ${muted}`}>¿Seguridad informática perdió sus equipos?</Link>
            </div>
          ) : (
          <form
            onSubmit={handleLogin}
            className={`rounded-3xl border p-6 sm:p-8 space-y-4 shadow-xl ${sidebarBg}`}
          >
            <div>
              <h1 className="text-3xl">Iniciar sesión</h1>
              <p className={`text-xs mt-1 ${muted}`}>
                Ingresa con tu cuenta corporativa para acceder a la intranet.
              </p>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
                {loginError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className={`block text-xs font-medium mb-1.5 ${muted}`}>
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail
                    className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${muted}`}
                  />
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@pazionart.com"
                    className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#8D996E] ${inputCls}`}
                  />
                </div>
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1.5 ${muted}`}>
                  Contraseña
                </label>
                <div className="relative">
                  <Lock
                    className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${muted}`}
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#8D996E] ${inputCls}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${muted}`}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {loginLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loginLoading ? "Ingresando..." : "Entrar a la Intranet"}
            </button>
            {loginError && <Link href="/rescate" className={`block text-center text-xs underline ${muted}`}>¿Seguridad informática perdió el acceso?</Link>}

            {!installedApp && (
              <div className="pt-2 text-center">
                <Link
                  href="/"
                  className={`inline-flex items-center gap-1.5 text-xs hover:underline ${muted}`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Volver a pazionart.com
                </Link>
              </div>
            )}
          </form>
          )}
        </div>
        <div className="mt-10 flex flex-col items-center gap-6">
          <LanguageSwitch />
          <EnergySoftSignature size="sm" />
        </div>
      </div>
    );
  }

  // Módulos que Sergio le ocultó a esta persona (Seguridad informática → Permisos).
  const hidden = new Set(user.hiddenModules || []);
  const allNavItems: Array<{
    id: IntranetSectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "overview", label: "Resumen", icon: LayoutDashboard },
    { id: "messages", label: "Chat", icon: MessagesSquare },
    { id: "announcements", label: "Anuncios", icon: Megaphone },
    { id: "content", label: "Biblioteca de contenido", icon: Clapperboard },
    { id: "restaurant", label: "Control restaurante", icon: UtensilsCrossed },
    { id: "shop", label: "Tienda y ventas (POS)", icon: Store },
    { id: "cash", label: "Cierre de caja", icon: Banknote },
    { id: "platforms", label: "Gestión social y plataformas", icon: Share2 },
    { id: "operations", label: "Tareas", icon: CheckSquare },
    { id: "pages", label: "Páginas", icon: NotebookPen },
    { id: "reservations", label: "Reservas", icon: CalendarDays },
    { id: "turnovers", label: "Alistamiento chalets", icon: BedDouble },
    { id: "shifts", label: "Turnos del equipo", icon: CalendarClock },
    { id: "overtime", label: "Horas extra", icon: AlarmClock },
    { id: "maintenance", label: "Mantenimiento", icon: Wrench },
    { id: "sst", label: "Seguridad y salud (SST)", icon: HardHat },
    { id: "escnna", label: "Prevención ESCNNA", icon: ShieldAlert },
    ...(user.canManagePayroll ? [{ id: "talent" as const, label: "Talento humano", icon: GraduationCap }] : []),
    { id: "library", label: "Manual corporativo", icon: FolderOpen },
    { id: "cena", label: "Formularios", icon: ClipboardList },
    { id: "phones", label: "Números y WhatsApp", icon: Smartphone },
    { id: "mail", label: "Correo", icon: MailOpen },
    ...(canManageSignage(user)
      ? [{ id: "signage" as const, label: "Pantallas TV", icon: MonitorPlay }]
      : []),
    {
      id: "payroll" as const,
      label: user.canManagePayroll ? "Nómina" : "Mi ficha laboral",
      icon: Wallet,
    },
    ...(user.canManagePayroll && (hasOwnRecord || user.canViewAllRecords)
      ? [{ id: "myrecord" as const, label: "Mi ficha laboral", icon: IdCard }]
      : []),
    ...(user.canViewReports
      ? [{ id: "reports" as const, label: "Reportes", icon: ChartColumn }]
      : []),
    ...(user.canManagePayables
      ? [{ id: "payables" as const, label: "Cuentas por pagar", icon: Receipt }]
      : []),
    ...(user.canManageAccounting
      ? [{ id: "accounting" as const, label: "Contabilidad", icon: Landmark }]
      : []),
    ...(user.canManageOperations
      ? [{ id: "compliance" as const, label: "Vencimientos legales", icon: ShieldCheck }]
      : []),
    ...(vaultAccess ? [{ id: "vault" as const, label: "Documentos de la empresa", icon: LockKeyhole }] : []),
    ...(user.canManageUsers || user.canManageTeam
      ? [{ id: "users" as const, label: "Equipo y cuentas", icon: Users }]
      : []),
    // Seguridad informática: solo Sergio.
    ...(user.canManagePermissions
      ? [{ id: "audit" as const, label: "Bitácora", icon: History }, { id: "permissions" as const, label: "Permisos", icon: KeyRound }, { id: "backups" as const, label: "Copias de seguridad", icon: DatabaseBackup }]
      : []),
  ];
  const navItems = allNavItems.filter((item) => !hidden.has(item.id === "meetings" ? "messages" : item.id));

  const navById = new Map(navItems.map((item) => [item.id, item]));
  const visibleNavGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.flatMap((id) => {
      const item = navById.get(id);
      // Tareas y Páginas son un solo espacio: una entrada en el menú, que abre en Tareas.
      if (!item || (id === "pages" && navById.has("operations"))) return [];
      return [id === "operations" && navById.has("pages") ? { ...item, label: "Tareas y páginas" } : item];
    }),
  })).filter((group) => group.items.length > 0);
  const ungroupedNav = navItems.filter(
    (item) => !NAV_GROUPS.some((group) => group.items.includes(item.id))
  );

  const openNotification = (n: NotificationItem) => {
    void notif.markRead([n.id]);
    if (n.section === "announcements" && n.ref_id) pedirAnuncio(n.ref_id);
    if (n.kind === "guest_entered") pedirInvitados();
    if (n.section === "platforms" && n.ref_id) pedirPieza(n.ref_id);
    // Un invitado abrió una llamada: se entra por su enlace, como visitante.
    if (n.kind === "guest_call") {
      if (n.ref_id) window.open(`/reunion#${n.ref_id}`, "_blank", "noopener");
      return;
    }
    const section = n.section as IntranetSectionId;
    // Un pedido de chalet abre directo «Tomar pedido» para llevarlo y cobrarlo.
    if (n.kind === "chalet_order") sessionStorage.setItem("pz_rest_tab", "pedido");
    // Llamada o acta: Mensajes › Reuniones, con esa reunión abierta.
    if (section === "meetings") {
      if (n.ref_id) sessionStorage.setItem("pz_meeting_open", n.ref_id);
      handleSelectSection("meetings");
      if (n.ref_id) window.dispatchEvent(new CustomEvent("pz-meeting-open", { detail: n.ref_id }));
      return;
    }
    // Un aviso de chat abre su conversación.
    if (section === "messages" && n.ref_id) {
      sessionStorage.setItem("pz_chat_room", n.ref_id);
      window.dispatchEvent(new CustomEvent("pz-chat-open", { detail: n.ref_id }));
    }
    // Lleva a la sección de la notificación: cualquiera de enlace directo o que el usuario tenga en su menú.
    if (section && (DEEP_LINK_SECTIONS.includes(section) || navById.has(section))) {
      handleSelectSection(section);
    }
  };

  const handleSelectSection = (
    target: IntranetSectionId,
    options?: { openComposer?: boolean }
  ) => {
    // Reuniones es una pestaña de Mensajes (avisos, el asistente y «Ver en Reuniones» llegan con «meetings»).
    if (target === "meetings") {
      sessionStorage.setItem("pz_msg_tab", "meetings");
      window.dispatchEvent(new CustomEvent("pz-messages-tab", { detail: "meetings" }));
    }
    const id: IntranetSectionId = target === "meetings" ? "messages" : target;
    // Si se llega a una sección desde otro lado (p. ej. el Resumen), se abre su grupo.
    const group = NAV_GROUPS.find((g) => g.items.includes(id));
    if (group) setGroupCollapsed(group.id, false);
    setOpenAnnComposer(Boolean(options?.openComposer));
    setActiveSection(id);
    setMobileNavOpen(false);
    if (id === "overview") {
      void loadWorkspaceData();
    }
  };

  const renderNavItem = (item: (typeof navItems)[number]) => {
    const Icon = item.icon;
    const isActive = activeSection === item.id || (item.id === "operations" && activeSection === "pages");
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelectSection(item.id)}
        aria-current={isActive ? "page" : undefined}
        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
          isActive
            ? "bg-[#8D996E] text-[#151D14] font-semibold"
            : isLight
            ? "text-[#1A2219]/75 hover:bg-[#F7F5EE] hover:text-[#1A2219]"
            : "text-[#F5F2ED]/75 hover:bg-[#222E21] hover:text-[#F5F2ED]"
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className="flex-1 min-w-0 text-left leading-snug">{item.label}</span>
        {item.id === "messages" && chatUnread > 0 && (
          <span className={`shrink-0 min-w-5 h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center ${isActive ? "bg-[#151D14] text-[#F5F2ED]" : "bg-[#A45D41] text-white"}`}>
            {chatUnread > 99 ? "99+" : chatUnread}
          </span>
        )}
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Encabezado marca */}
      <div className="px-5 py-5 border-b border-[#8D996E]/15 flex items-center justify-between gap-2">
        <Link href={installedApp ? "/intranet" : "/"} className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-8 h-8 shrink-0">
            <Image
              src="/brand/simbolo-pazionart.svg"
              alt="Pazionart"
              fill
              className="object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="h-6 flex items-center">
              <LogoTexto
                className="h-full w-auto"
                preserveAspectRatio="xMinYMid meet"
                fill={isLight ? "#1A2219" : "#F5F2ED"}
              />
            </div>
            <p className={`text-[11px] leading-none mt-1 ${muted}`}>Intranet</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className={`lg:hidden p-1.5 rounded-lg cursor-pointer ${muted}`}
          aria-label="Cerrar menú"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navegación principal */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Secciones de la intranet">
        {ungroupedNav.map(renderNavItem)}

        {visibleNavGroups.map((group) => {
          const collapsed = Boolean(collapsedGroups[group.id]);
          const hasActive = group.items.some((item) => item.id === activeSection || (item.id === "operations" && activeSection === "pages"));
          const listId = `nav-group-${group.id}`;
          return (
            <div key={group.id} className="pt-3">
              <button
                type="button"
                onClick={() => setGroupCollapsed(group.id, !collapsed)}
                aria-expanded={!collapsed}
                aria-controls={listId}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                  isLight ? "text-[#1A2219]/50 hover:text-[#1A2219]" : "text-[#F5F2ED]/45 hover:text-[#F5F2ED]"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {group.label}
                  {collapsed && hasActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8D996E]" aria-label="(sección abierta aquí)" />
                  )}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${collapsed ? "-rotate-90" : ""}`}
                />
              </button>
              {!collapsed && (
                <div id={listId} className="mt-1 space-y-1">
                  {group.items.map(renderNavItem)}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Perfil y controles inferiores */}
      <div className="p-4 border-t border-[#8D996E]/15 space-y-3">
        <button
          type="button"
          onClick={() => {
            setShowProfile(true);
            setMobileNavOpen(false);
          }}
          title="Editar mi perfil"
          className={`w-full flex items-center gap-3 -m-1.5 p-1.5 rounded-xl text-left cursor-pointer transition-colors ${
            isLight ? "hover:bg-[#F7F5EE]" : "hover:bg-[#222E21]"
          }`}
        >
          <UserAvatar name={user.name} url={user.avatarUrl} userId={user.id} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold truncate">{user.name}</span>
            <span className={`block text-[11px] truncate ${muted}`}>
              {user.jobTitle || ROLE_LABELS[user.role] || user.role}
            </span>
          </span>
          <UserPen className={`w-4 h-4 shrink-0 ${muted}`} />
        </button>

        <div className={`flex items-center gap-2 pt-1 ${installedApp ? "justify-end" : "justify-between"}`}>
          {!installedApp && (
            <Link
              href="/"
              className={`inline-flex items-center gap-1.5 text-xs hover:underline ${muted}`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Sitio web
            </Link>
          )}
          <ThemeSwitch isRestaurante={false} />
        </div>

        <div className="flex flex-col gap-1.5">
          {user.canChangeOwnPassword && !isGuestMode() && (
            <button
              type="button"
              onClick={() => {
                setPwError(null);
                setPwSuccess(null);
                setShowPwModal(true);
                setMobileNavOpen(false);
              }}
              className={`w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                isLight
                  ? "border-[#1A2219]/12 hover:bg-[#F7F5EE]"
                  : "border-[#8D996E]/20 hover:bg-[#222E21]"
              }`}
            >
              <KeyRound className="w-3.5 h-3.5 text-[#8D996E]" />
              Cambiar contraseña
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-red-500/25 bg-red-500/10 hover:bg-red-500/18 text-red-400 text-xs font-semibold cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            {isGuestMode() ? "Salir del modo invitado" : "Cerrar sesión"}
          </button>
        </div>
      </div>
    </div>
  );

  if (tabletMode) {
    return <TabletModeScreen mode={tabletMode} user={user} isLight={isLight} onExit={exitTabletMode} />;
  }

  return (
    <MentionMeContext.Provider
      value={{ id: user.id, canAnnounce: Boolean(user.canManageOperations), teamEmails: team.filter((m) => m.id !== user.id).map((m) => m.email) }}
    >
    <PersonBadgeContext.Provider value={personBadges}>
    <div className={`min-h-screen flex ${canvasBg}`} style={{ "--sbw": `${sidebarWidth}px` } as React.CSSProperties}>
      {/* Sidebar escritorio */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:w-[var(--sbw)] lg:fixed lg:inset-y-0 border-r z-30 ${sidebarBg}`}
      >
        {sidebarContent}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Ajustar el ancho del menú"
          aria-valuemin={SIDEBAR_MIN}
          aria-valuemax={SIDEBAR_MAX}
          aria-valuenow={sidebarWidth}
          tabIndex={0}
          title="Arrastra para ajustar el ancho · doble clic para restablecer"
          onPointerDown={startSidebarResize}
          onDoubleClick={() => saveSidebarWidth(SIDEBAR_DEFAULT)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              saveSidebarWidth(sidebarWidth + (e.key === "ArrowRight" ? 16 : -16));
            }
          }}
          className="group absolute inset-y-0 -right-1.5 w-3 cursor-col-resize touch-none focus:outline-none"
        >
          <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-transparent transition-colors group-hover:bg-[#A45D41]/60 group-focus-visible:bg-[#A45D41] group-active:bg-[#A45D41]" />
        </div>
      </aside>

      {showProfile && (
        <ProfileModal
          user={user}
          isLight={isLight}
          onClose={() => setShowProfile(false)}
          onSaved={(updated) => setUser(updated)}
          onAvailabilityChanged={() => {
            void intranetFetch<{ ok: boolean; team: TeamMember[] }>("/api/team").then((r) => setTeam(r.team || [])).catch(() => {});
          }}
        />
      )}

      {/* Aviso de tarea urgente: aparece encima de todo hasta que se confirme */}
      <UrgentTaskModal
        urgent={notif.urgent}
        isLight={isLight}
        onAck={(n) => void notif.markRead([n.id])}
        onSee={(n) => openNotification(n)}
      />

      {/* Drawer móvil */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className={`relative w-72 max-w-[85vw] h-full border-r z-10 ${sidebarBg}`}>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Contenido principal */}
      <div className="flex-1 lg:pl-[var(--sbw)] flex flex-col min-w-0">
        {/* Barra superior móvil */}
        <header
          className={`lg:hidden sticky top-0 z-20 px-4 h-14 border-b flex items-center justify-between gap-3 ${sidebarBg}`}
        >
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="p-2 -ml-2 rounded-lg cursor-pointer"
            aria-label="Abrir menú"
          >
            <span className="relative block">
              <Menu className="w-5 h-5" />
              {chatUnread > 0 && activeSection !== "messages" && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#A45D41] ring-2 ring-current/0" aria-label="Mensajes sin leer" />}
            </span>
          </button>
          <p className="text-sm font-semibold truncate">
            {navItems.find((n) => n.id === activeSection)?.label || "Intranet"}
          </p>
          <div className="flex items-center gap-2">
            <NotificationBell
              items={notif.items}
              unread={notif.unread}
              isLight={isLight}
              onOpenItem={openNotification}
              onMarkAll={() => void notif.markAllRead()}
            />
            <ThemeSwitch isRestaurante={false} />
          </div>
        </header>

        <PullToRefresh isLight={isLight} onRefresh={handlePullRefresh}>
        <main key={refreshKey} className="flex-1 w-full min-w-0 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {/* Campana de notificaciones (en móvil va en el encabezado) */}
          <div className="hidden lg:flex justify-end -mt-2 mb-3">
            <NotificationBell
              items={notif.items}
              unread={notif.unread}
              isLight={isLight}
              onOpenItem={openNotification}
              onMarkAll={() => void notif.markAllRead()}
            />
          </div>
          {isGuestMode() && <GuestBanner isLight={isLight} onRefresh={() => void handlePullRefresh()} />}
          {!isGuestMode() && user.isTop && <RescueNotice isLight={isLight} seccion={activeSection} />}
          {activeSection === "overview" && !isGuestMode() && <AppInstallCard isLight={isLight} />}
          {activeSection === "overview" && (
            <OverviewSection
              user={user}
              channels={channels}
              dashboard={dashboard}
              loading={loadingDash}
              isLight={isLight}
              onNavigate={handleSelectSection}
              onOpenChannel={handleOpenChannel}
              team={team}
            />
          )}

          {activeSection === "messages" && <MessagesSection user={user} team={team} isLight={isLight} onUnread={setChatUnread} shortcuts={navItems.filter((n) => n.id !== "messages").map((n) => ({ id: n.id, label: n.label }))} onOpenModule={(id) => handleSelectSection(id as IntranetSectionId)} />}

          {activeSection === "announcements" && (
            <AnnouncementsSection
              key={openAnnComposer ? "ann-compose" : "ann-feed"}
              user={user}
              team={team}
              isLight={isLight}
              initialOpenComposer={openAnnComposer}
            />
          )}

          {activeSection === "content" && (
            <ContentBankSection user={user} isLight={isLight} />
          )}

          {activeSection === "restaurant" && (
            <RestaurantControlSection user={user} isLight={isLight} onEnterTabletMode={enterTabletMode} />
          )}

          {activeSection === "shop" && (
            <ShopPosSection user={user} isLight={isLight} />
          )}

          {activeSection === "platforms" && (
            <SocialSection
              user={user}
              team={team}
              channels={channels}
              isLight={isLight}
              onOpenChannel={handleOpenChannel}
              onRefreshMyChannels={handleRefreshMyChannels}
            />
          )}

          {(activeSection === "operations" || activeSection === "pages") && (
            <PagesSection user={user} team={team} isLight={isLight} conTareas={navById.has("operations")} conPaginas={navById.has("pages")} enTareas={activeSection === "operations"} onSeccion={setActiveSection} />
          )}

          {activeSection === "payables" && user.canManagePayables && <PayablesSection isLight={isLight} />}
          {activeSection === "accounting" && user.canManageAccounting && <AccountingSection isLight={isLight} />}
          {activeSection === "sst" && <SstSection isLight={isLight} canManage={Boolean(user.canManageSst)} />}
          {activeSection === "escnna" && <EscnnaSection isLight={isLight} canManage={Boolean(user.canManageEscnna)} />}
          {activeSection === "talent" && user.canManagePayroll && <TalentSection isLight={isLight} canManage={Boolean(user.canManagePayroll)} />}

          {activeSection === "reports" && user.canViewReports && <ReportsSection isLight={isLight} />}

          {activeSection === "cash" && <CashSection user={user} isLight={isLight} />}

          {activeSection === "turnovers" && <TurnoversSection team={team} isLight={isLight} />}

          {activeSection === "shifts" && <ShiftsSection isLight={isLight} />}
          {activeSection === "overtime" && <OvertimeSection user={user} team={team} isLight={isLight} />}

          {activeSection === "maintenance" && <MaintenanceSection team={team} isLight={isLight} />}
          {activeSection === "mail" && <MailSection isLight={isLight} />}

          {activeSection === "compliance" && user.canManageOperations && <ComplianceSection team={team} isLight={isLight} />}

          {activeSection === "vault" && vaultAccess && <CompanyDocsSection isLight={isLight} />}

          {/* Lo de cada persona (capacitaciones, documentos, evaluaciones) vive en su ficha laboral. */}
          {(activeSection === "payroll" || (!user.canManagePayroll && (activeSection === "myrecord" || activeSection === "talent"))) && (
            <PayrollSection user={user} team={team} isLight={isLight} />
          )}
          {activeSection === "myrecord" && user.canManagePayroll && <MyPayrollRecord isLight={isLight} canViewAll={Boolean(user.canViewAllRecords)} />}

          {activeSection === "reservations" && (
            <ReservationsSection user={user} isLight={isLight} />
          )}

          {activeSection === "library" && (
            <LibrarySection user={user} isLight={isLight} />
          )}

          {activeSection === "cena" && (
            <CenaSection user={user} isLight={isLight} />
          )}

          {activeSection === "phones" && (
            <PhonesSection user={user} team={team} isLight={isLight} />
          )}

          {activeSection === "signage" && canManageSignage(user) && (
            <SignageSection user={user} isLight={isLight} />
          )}

          {activeSection === "audit" && user.canManagePermissions && <AuditSection isLight={isLight} />}

          {activeSection === "backups" && user.canManagePermissions && <BackupsSection isLight={isLight} />}

          {activeSection === "permissions" && user.canManagePermissions && <PermissionsSection isLight={isLight} />}

          {activeSection === "users" && (user.canManageUsers || user.canManageTeam) && (
            <UsersSection
              currentUser={user}
              isLight={isLight}
              onOpenPermissions={() => handleSelectSection("permissions")}
              onTeamChanged={() => {
                void loadWorkspaceData();
              }}
            />
          )}

          {/* Firma del desarrollador, igual que en el sitio */}
          <footer className="mt-12 pt-4 border-t border-[#8D996E]/10 flex justify-center">
            <EnergySoftSignature size="sm" />
          </footer>
        </main>
        </PullToRefresh>
      </div>

      {/* Modal cambio de contraseña propio (todos excepto Sandra) */}
      {showPwModal && user.canChangeOwnPassword && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowPwModal(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleChangeOwnPassword}
            className={`w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl ${sidebarBg}`}
          >
            <div className="flex items-center justify-between">
              <p className="text-base font-semibold">Cambiar mi contraseña</p>
              <button
                type="button"
                onClick={() => setShowPwModal(false)}
                className={`p-1 cursor-pointer ${muted}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pwError && (
              <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
                {pwError}
              </div>
            )}
            {pwSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500">
                {pwSuccess}
              </div>
            )}

            <div className="space-y-3">
              <input
                type="password"
                autoComplete="current-password"
                required
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                placeholder="Contraseña actual"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              />
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="Nueva contraseña (mín. 6 caracteres)"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              />
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="Confirmar nueva contraseña"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPwModal(false)}
                className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${muted}`}
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={pwLoading}
                className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {pwLoading ? "Guardando..." : "Actualizar contraseña"}
              </button>
            </div>
          </form>
        </div>
      )}

      {!tabletMode && (
        <MeetingHost
          isLight={isLight}
          onOpenMeeting={(id) => {
            sessionStorage.setItem("pz_meeting_open", id);
            handleSelectSection("meetings");
            window.dispatchEvent(new CustomEvent("pz-meeting-open", { detail: id }));
          }}
        />
      )}
      {!hidden.has("assistant") && <AssistantWidget raised={activeSection === "messages"} user={user} isLight={isLight} sections={navItems.map((n) => ({ id: n.id, label: n.label }))} onNavigate={(id) => handleSelectSection(id)} />}
    </div>
    </PersonBadgeContext.Provider>
    </MentionMeContext.Provider>
  );
}
