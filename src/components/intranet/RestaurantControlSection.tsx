"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChefHat,
  ClipboardList,
  Copy,
  Flame,
  Loader2,
  MonitorSmartphone,
  NotebookPen,
  Package,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Trash2,
  Trophy,
  TrendingDown,
  Truck,
  UtensilsCrossed,
  X, Paperclip
} from "lucide-react";
import BpmTab from "@/components/intranet/restaurant/BpmTab";
import DailyMenuTab from "@/components/intranet/restaurant/DailyMenuTab";
import MenuEngineeringTab from "@/components/intranet/restaurant/MenuEngineeringTab";
import OrdersCountTab from "@/components/intranet/restaurant/OrdersCountTab";
import KitchenTab from "@/components/intranet/restaurant/KitchenTab";
import TakeOrderTab from "@/components/intranet/restaurant/TakeOrderTab";
import RecipeEditForm from "@/components/intranet/restaurant/RecipeEditForm";
import type { TabletMode } from "@/lib/restaurantService";
import { restStyles } from "@/lib/restaurantChef";
import {
  REST_CATEGORY_LABELS,
  REST_RECIPE_CATEGORIES,
  formatCop,
  formatDateTimeBogota,
  formatShortDate,
  getTodayBogota,
  intranetFetch,
  type PazionartUser,
  type RestIngredient,
  type RestaurantOverviewData,
} from "@/lib/intranet";
import Attachments, { useAttachmentCounts, uploadAttachment } from "./Attachments";

interface RestaurantControlSectionProps {
  user: PazionartUser;
  isLight: boolean;
  /** Pone esta tablet en modo fijo (Tomar pedido o Comandas) a pantalla completa. */
  onEnterTabletMode?: (mode: TabletMode) => void;
}

type RestTab = "pedido" | "comandas" | "daily_menu" | "inventory" | "purchases" | "recipes" | "kardex" | "suppliers" | "bpm" | "orders" | "menu";

/** «Sabor: Maracuyá, Fresa…» a partir del JSON de opciones de una receta. */
function recipeOptionsText(raw?: string) {
  try {
    const o = JSON.parse(raw || "");
    if (o && Array.isArray(o.values) && o.values.length) return `${o.label || "Opciones"}: ${o.values.join(", ")}`;
  } catch {}
  return "";
}

export default function RestaurantControlSection({
  user,
  isLight,
  onEnterTabletMode,
}: RestaurantControlSectionProps) {
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null);
  const [tab, setTab] = useState<RestTab>(() => {
    // Llegar desde un aviso de pedido de chalet (notificación o push) abre «Tomar pedido».
    if (typeof window === "undefined") return "inventory";
    const hint = sessionStorage.getItem("pz_rest_tab") || new URLSearchParams(window.location.search).get("tab");
    sessionStorage.removeItem("pz_rest_tab");
    return hint === "pedido" ? "pedido" : "inventory";
  });
  const [data, setData] = useState<RestaurantOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [openPurchaseDocs, setOpenPurchaseDocs] = useState<string | null>(null);
  const [purchaseDocsTick, setPurchaseDocsTick] = useState(0);

  // Filtros y proyección de mercado
  const [catFilter, setCatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [projectionDays, setProjectionDays] = useState(7);
  const [copiedList, setCopiedList] = useState(false);

  // Form nuevo insumo / editar insumo
  const [showIngForm, setShowIngForm] = useState(false);
  const [editingIngId, setEditingIngId] = useState<string | null>(null);
  const [ingName, setIngName] = useState("");
  const [ingCat, setIngCat] = useState("verduras");
  const [ingUnit, setIngUnit] = useState("kg");
  const [ingStock, setIngStock] = useState("");
  const [ingMin, setIngMin] = useState("");
  const [ingDaily, setIngDaily] = useState("");
  const [ingCost, setIngCost] = useState("");
  const [ingSup, setIngSup] = useState("");

  // Form compra de mercado
  const [showPurchaseForm, setShowPurchaseForm] = useState(false);
  const [purchDate, setPurchDate] = useState(getTodayBogota());
  const [purchSupId, setPurchSupId] = useState("");
  const [purchSupName, setPurchSupName] = useState("");
  const [purchPay, setPurchPay] = useState("transferencia");
  const [purchRef, setPurchRef] = useState("");
  const [purchNotes, setPurchNotes] = useState("");
  const [purchFile, setPurchFile] = useState<File | null>(null);
  const [purchLines, setPurchLines] = useState<
    Array<{ ingredientId: string; qty: string; totalCop: string }>
  >([{ ingredientId: "", qty: "", totalCop: "" }]);

  // Form receta
  const [showRecipeForm, setShowRecipeForm] = useState(false);
  const [recName, setRecName] = useState("");
  const [recCat, setRecCat] = useState("fuertes");
  const [recPrice, setRecPrice] = useState("");
  const [recNotes, setRecNotes] = useState("");
  const [recLines, setRecLines] = useState<
    Array<{ ingredientId: string; qty: string }>
  >([{ ingredientId: "", qty: "" }]);

  // Form venta por receta + merma
  const [saleRecipeId, setSaleRecipeId] = useState("");
  const [saleQty, setSaleQty] = useState("1");
  const [saleNotes, setSaleNotes] = useState("");

  const [wasteIngId, setWasteIngId] = useState("");
  const [wasteQty, setWasteQty] = useState("");
  const [wasteType, setWasteType] = useState<"merma" | "consumo_interno" | "ajuste">("merma");
  const [wasteReason, setWasteReason] = useState("");

  // Form proveedor
  const [showSupForm, setShowSupForm] = useState(false);
  const [supName, setSupName] = useState("");
  const [supCat, setSupCat] = useState("verduras");
  const [supContact, setSupContact] = useState("");
  const [supPhone, setSupPhone] = useState("");
  const [supDays, setSupDays] = useState("");
  const [supNotes, setSupNotes] = useState("");

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const subSurface = isLight
    ? "bg-[#F7F5EE] border-[#1A2219]/10"
    : "bg-[#151D14]/80 border-[#8D996E]/15";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";

  const reloadRestaurant = async () => {
    try {
      const res = await intranetFetch<RestaurantOverviewData & { ok: boolean }>(
        "/api/restaurant/overview"
      );
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error cargando el control de restaurante."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await intranetFetch<RestaurantOverviewData & { ok: boolean }>(
          "/api/restaurant/overview"
        );
        if (active) setData(res);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Error cargando el control de restaurante."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 4500);
  };

  const handleSeedStarter = async () => {
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/restaurant/seed-starter", { method: "POST" });
      await reloadRestaurant();
      flashNotice("Catálogo base de Pazionart cargado con insumos, proveedores y recetas de muestra.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar el catálogo.");
    } finally {
      setSaving(false);
    }
  };

  const resetIngForm = () => {
    setEditingIngId(null);
    setIngName("");
    setIngCat("verduras");
    setIngUnit("kg");
    setIngStock("");
    setIngMin("");
    setIngDaily("");
    setIngCost("");
    setIngSup("");
    setShowIngForm(false);
  };

  const handleStartEditIng = (ing: RestIngredient) => {
    setEditingIngId(ing.id);
    setIngName(ing.name);
    setIngCat(ing.category);
    setIngUnit(ing.unit);
    setIngStock(String(ing.current_stock));
    setIngMin(String(ing.min_stock));
    setIngDaily(String(ing.daily_usage));
    setIngCost(String(ing.avg_cost_cop));
    setIngSup(ing.supplier_id || "");
    setShowIngForm(true);
  };

  const handleSaveIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: ingName,
        category: ingCat,
        unit: ingUnit,
        currentStock: Number(ingStock) || 0,
        minStock: Number(ingMin) || 0,
        dailyUsage: Number(ingDaily) || 0,
        avgCostCop: Number(ingCost) || 0,
        supplierId: ingSup || null,
      };
      if (editingIngId) {
        await intranetFetch(
          `/api/restaurant/ingredients/${encodeURIComponent(editingIngId)}`,
          { method: "PATCH", body: JSON.stringify(payload) }
        );
        flashNotice("Insumo actualizado.");
      } else {
        await intranetFetch("/api/restaurant/ingredients", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        flashNotice("Insumo agregado al inventario.");
      }
      resetIngForm();
      await reloadRestaurant();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el insumo.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIngredient = async (id: string) => {
    try {
      await intranetFetch(`/api/restaurant/ingredients/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await reloadRestaurant();
    } catch {}
  };

  const handleCreatePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const items = purchLines
        .filter((l) => l.ingredientId && Number(l.qty) > 0)
        .map((l) => ({
          ingredientId: l.ingredientId,
          qty: Number(l.qty),
          totalCop: Number(l.totalCop) || 0,
        }));
      if (items.length === 0) {
        throw new Error("Agrega al menos un insumo con cantidad mayor a 0.");
      }
      const created = await intranetFetch<{ ok: boolean; id: string }>("/api/restaurant/purchases", {
        method: "POST",
        body: JSON.stringify({
          purchaseDate: purchDate,
          supplierId: purchSupId || null,
          supplierName: purchSupName,
          paymentMethod: purchPay,
          invoiceRef: purchRef,
          notes: purchNotes,
          items,
        }),
      });
      let fileWarn = "";
      if (purchFile && created?.id) {
        try {
          await uploadAttachment("purchase", created.id, purchFile);
          setPurchaseDocsTick((t) => t + 1);
        } catch (upErr) {
          fileWarn = " (pero la factura no se pudo adjuntar: " + (upErr instanceof Error ? upErr.message : "inténtalo de nuevo") + ")";
        }
      }
      setPurchRef("");
      setPurchNotes("");
      setPurchSupName("");
      setPurchFile(null);
      setPurchLines([{ ingredientId: "", qty: "", totalCop: "" }]);
      setShowPurchaseForm(false);
      await reloadRestaurant();
      flashNotice("Mercado registrado: stock actualizado y costo promedio recalculado." + fileWarn);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar el mercado.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const ingredients = recLines
        .filter((l) => l.ingredientId && Number(l.qty) > 0)
        .map((l) => ({ ingredientId: l.ingredientId, qty: Number(l.qty) }));
      await intranetFetch("/api/restaurant/recipes", {
        method: "POST",
        body: JSON.stringify({
          name: recName,
          category: recCat,
          salePriceCop: Number(recPrice) || 0,
          prepNotes: recNotes,
          ingredients,
        }),
      });
      setRecName("");
      setRecPrice("");
      setRecNotes("");
      setRecLines([{ ingredientId: "", qty: "" }]);
      setShowRecipeForm(false);
      await reloadRestaurant();
      flashNotice("Receta guardada con escandallo y Food Cost calculado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la receta.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecipe = async (id: string) => {
    try {
      await intranetFetch(`/api/restaurant/recipes/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await reloadRestaurant();
    } catch {}
  };

  const handleRegisterSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleRecipeId) return;
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/restaurant/sales", {
        method: "POST",
        body: JSON.stringify({
          recipeId: saleRecipeId,
          quantity: Number(saleQty) || 1,
          notes: saleNotes,
        }),
      });
      setSaleQty("1");
      setSaleNotes("");
      await reloadRestaurant();
      flashNotice("Venta registrada: ingredientes descontados automáticamente del inventario.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar la venta.");
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterWaste = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wasteIngId || !Number(wasteQty)) return;
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/restaurant/waste", {
        method: "POST",
        body: JSON.stringify({
          ingredientId: wasteIngId,
          qty: Number(wasteQty),
          movementType: wasteType,
          reason: wasteReason,
        }),
      });
      setWasteQty("");
      setWasteReason("");
      await reloadRestaurant();
      flashNotice("Salida registrada en el Kardex e inventario actualizado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar la salida.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/restaurant/suppliers", {
        method: "POST",
        body: JSON.stringify({
          name: supName,
          category: supCat,
          contactName: supContact,
          phone: supPhone,
          deliveryDays: supDays,
          notes: supNotes,
        }),
      });
      setSupName("");
      setSupContact("");
      setSupPhone("");
      setSupDays("");
      setSupNotes("");
      setShowSupForm(false);
      await reloadRestaurant();
      flashNotice("Proveedor agregado al directorio.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el proveedor.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSupplier = async (id: string) => {
    try {
      await intranetFetch(`/api/restaurant/suppliers/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await reloadRestaurant();
    } catch {}
  };

  const ingredients = data?.ingredients || [];
  const suppliers = data?.suppliers || [];
  const purchases = data?.purchases || [];
  const purchaseDocCounts = useAttachmentCounts("purchase", purchases.map((p) => p.id), purchaseDocsTick);
  const recipes = data?.recipes || [];
  const movements = data?.movements || [];
  const summary = data?.summary;

  // Proyección inteligente de lista de mercado para cubrir `projectionDays` días
  const suggestedMarketItems = ingredients
    .map((ing) => {
      const targetQty =
        ing.effective_daily_usage > 0
          ? ing.effective_daily_usage * projectionDays
          : ing.min_stock * 1.5;
      const toBuy = Math.max(0, Number((targetQty - ing.current_stock).toFixed(2)));
      const estCost = Math.round(toBuy * ing.avg_cost_cop);
      return { ing, toBuy, estCost };
    })
    .filter((x) => x.toBuy > 0);

  const suggestedTotalCop = suggestedMarketItems.reduce(
    (acc, x) => acc + x.estCost,
    0
  );

  const handleCopyMarketList = async () => {
    const lines = [
      `🛒 LISTA DE MERCADO PAZIONART (proyección ${projectionDays} días)`,
      ...suggestedMarketItems.map(
        (x) =>
          `• ${x.ing.name}: ${x.toBuy} ${x.ing.unit}${
            x.estCost > 0 ? ` (~${formatCop(x.estCost)})` : ""
          }${x.ing.supplier_name ? ` [${x.ing.supplier_name}]` : ""}`
      ),
      "",
      `Presupuesto estimado: ${formatCop(suggestedTotalCop)}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedList(true);
      setTimeout(() => setCopiedList(false), 2500);
    } catch {}
  };

  const filteredIngredients = ingredients.filter((i) => {
    if (catFilter !== "all" && i.category !== catFilter) return false;
    if (statusFilter !== "all" && i.stock_status !== statusFilter) return false;
    return true;
  });

  // Preview de costo de receta en tiempo real al crear
  const draftRecipeCost = recLines.reduce((acc, l) => {
    const ing = ingredients.find((i) => i.id === l.ingredientId);
    return acc + (ing ? (Number(l.qty) || 0) * ing.avg_cost_cop : 0);
  }, 0);
  const isServiceTab = tab === "pedido" || tab === "comandas";
  const hideInventoryChrome = isServiceTab || tab === "daily_menu";
  const draftPriceNum = Number(recPrice) || 0;
  const draftFoodCostPct =
    draftPriceNum > 0 ? ((draftRecipeCost / draftPriceNum) * 100).toFixed(1) : "0";

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Control de restaurante</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Inventario, mercado y pedidos, recetas con food cost, Kardex, toma física, sanidad BPM e ingeniería de menú del fogón.
          </p>
        </div>

        <div className={`inline-flex flex-wrap p-1 rounded-xl border self-start ${surface}`}>
          {[
            { id: "pedido" as const, label: "Tomar pedido", icon: NotebookPen, service: true },
            { id: "comandas" as const, label: "Comandas", icon: ChefHat, service: true },
            { id: "daily_menu" as const, label: "Menú del día", icon: CalendarDays },
            { id: "inventory" as const, label: "Inventario y proyección", icon: Package },
            { id: "purchases" as const, label: "Mercado", icon: ShoppingBag },
            { id: "recipes" as const, label: "Recetas y Costos", icon: ChefHat },
            { id: "kardex" as const, label: "Ventas y Kardex", icon: ClipboardList },
            { id: "suppliers" as const, label: "Proveedores", icon: Truck },
            { id: "orders" as const, label: "Pedidos y conteo", icon: ShoppingCart },
            { id: "bpm" as const, label: "Sanidad BPM", icon: ShieldCheck },
            { id: "menu" as const, label: "Ingeniería de menú", icon: Trophy },
          ].map((t: { id: RestTab; label: string; icon: typeof Package; service?: boolean }) => {
            const Icon = t.icon;
            const active = tab === t.id;
            if (t.service) {
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active ? "bg-[#A45D41] text-[#F5F2ED]" : "text-[#A45D41] hover:bg-[#A45D41]/10"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            }
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active ? "bg-[#8D996E] text-[#151D14]" : `${muted} hover:text-current`
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* KPIs principales estilo Loggro */}
      {summary && !hideInventoryChrome && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className={`p-4 rounded-2xl border ${surface}`}>
            <div className="flex items-center justify-between">
              <Package className="w-4 h-4 text-[#8D996E]" />
              <span className={`text-[11px] ${muted}`}>
                {summary.totalIngredients} insumos
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-semibold mt-2">
              {formatCop(summary.totalInventoryValueCop)}
            </p>
            <p className={`text-xs mt-0.5 ${muted}`}>Valor del inventario actual</p>
          </div>

          <div className={`p-4 rounded-2xl border ${surface}`}>
            <div className="flex items-center justify-between">
              <AlertTriangle
                className={`w-4 h-4 ${
                  summary.criticalCount > 0 ? "text-red-400" : "text-emerald-500"
                }`}
              />
              <span className="text-[11px] text-amber-500 font-medium">
                {summary.attentionCount} en atención
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-semibold mt-2">
              {summary.criticalCount}
              <span className={`text-sm font-normal ml-1 ${muted}`}>críticos</span>
            </p>
            <p className={`text-xs mt-0.5 ${muted}`}>Por agotarse (≤ 2 días o mín.)</p>
          </div>

          <div className={`p-4 rounded-2xl border ${surface}`}>
            <div className="flex items-center justify-between">
              <ShoppingBag className="w-4 h-4 text-[#A45D41]" />
              <span className={`text-[11px] ${muted}`}>Este mes</span>
            </div>
            <p className="text-xl sm:text-2xl font-semibold mt-2">
              {formatCop(summary.monthPurchasesCop)}
            </p>
            <p className={`text-xs mt-0.5 ${muted}`}>
              Invertido en mercado · Ventas: {formatCop(summary.monthRevenueCop)}
            </p>
          </div>

          <div className={`p-4 rounded-2xl border ${surface}`}>
            <div className="flex items-center justify-between">
              <Flame className="w-4 h-4 text-[#A45D41]" />
              <span className={`text-[11px] ${muted}`}>Meta ≤ 32%</span>
            </div>
            <p className="text-xl sm:text-2xl font-semibold mt-2">
              {summary.avgFoodCostPct}%
            </p>
            <p className={`text-xs mt-0.5 ${muted}`}>
              Food Cost prom. · Mermas mes: {formatCop(summary.monthWasteCop)}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="py-14 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Cargando sistema de restaurante...</span>
        </div>
      ) : (
        <>
          {/* Botón opcional de catálogo inicial si el inventario está vacío */}
          {ingredients.length === 0 && user.canManageOperations && !hideInventoryChrome && (
            <div
              className={`rounded-2xl border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${surface}`}
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#A45D41]" />
                  ¿Quieres arrancar con un catálogo base para Restaurante Pazionart?
                </p>
                <p className={`text-xs ${muted}`}>
                  Carga 8 insumos esenciales (leña, trucha, punta de anca, papa criolla, café, vino, queso), 2 proveedores y 2 recetas de ejemplo para probar las proyecciones al instante.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleSeedStarter}
                className="px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
              >
                {saving ? "Cargando..." : "Cargar catálogo base"}
              </button>
            </div>
          )}

          {/* ============ SERVICIO DE SALA: tablet del mesero y tablet de cocina ============ */}
          {isServiceTab && (
            <div className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${surface}`}>
              <p className={`text-xs ${muted}`}>
                {tab === "pedido"
                  ? "Para la tablet del mesero: mesas, menú, envío a cocina y cobro. Cada cobro queda registrado como venta y descuenta inventario."
                  : "Para la tablet de cocina: las comandas llegan solas con timbre; marca lo que está listo y el mesero recibe el aviso."}
              </p>
              {onEnterTabletMode && (
                <button
                  type="button"
                  onClick={() => onEnterTabletMode(tab as TabletMode)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer shrink-0"
                >
                  <MonitorSmartphone className="w-4 h-4" />
                  Usar esta tablet en modo {tab === "pedido" ? "Tomar pedido" : "Comandas"}
                </button>
              )}
            </div>
          )}
          {tab === "pedido" && <TakeOrderTab user={user} styles={restStyles(isLight)} />}
          {tab === "comandas" && <KitchenTab styles={restStyles(isLight)} />}
          {tab === "daily_menu" && <DailyMenuTab user={user} styles={restStyles(isLight)} isLight={isLight} />}

          {/* ============ MÓDULOS DE CHEF (componentes en ./restaurant/) ============ */}
          {tab === "bpm" && <BpmTab user={user} styles={restStyles(isLight)} />}
          {tab === "orders" && data && (
            <OrdersCountTab user={user} styles={restStyles(isLight)} data={data} onInventoryChanged={reloadRestaurant} />
          )}
          {tab === "menu" && data && <MenuEngineeringTab styles={restStyles(isLight)} data={data} />}

          {/* ================= TAB 1: INVENTARIO Y PROYECCIÓN ================= */}
          {tab === "inventory" && (
            <div className="space-y-5">
              {/* Proyector de Mercado Inteligente */}
              {ingredients.length > 0 && (
                <section className={`rounded-2xl border p-5 space-y-4 ${surface}`}>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-[#8D996E]" />
                        Proyector de mercado inteligente
                      </p>
                      <p className={`text-xs mt-0.5 ${muted}`}>
                        Calcula exactamente qué comprar y cuánto costará para cubrir los próximos{" "}
                        <strong>{projectionDays} días</strong> según el consumo diario de cada insumo.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {[7, 10, 14].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setProjectionDays(d)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            projectionDays === d
                              ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]"
                              : `${subSurface} ${muted}`
                          }`}
                        >
                          {d} días
                        </button>
                      ))}
                      {suggestedMarketItems.length > 0 && (
                        <button
                          type="button"
                          onClick={handleCopyMarketList}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                        >
                          {copiedList ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Lista copiada
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" /> Copiar lista ({formatCop(suggestedTotalCop)})
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {suggestedMarketItems.length === 0 ? (
                    <p className="text-xs text-emerald-500">
                      Tu inventario actual cubre los próximos {projectionDays} días sin faltantes.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-2.5">
                      {suggestedMarketItems.map((x) => (
                        <div
                          key={x.ing.id}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${subSurface}`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">
                              {x.ing.name}
                            </p>
                            <p className={`text-[11px] ${muted}`}>
                              Comprar:{" "}
                              <strong className="text-current">
                                {x.toBuy} {x.ing.unit}
                              </strong>
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#8D996E] shrink-0">
                            {formatCop(x.estCost)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Controles de inventario */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <select
                    value={catFilter}
                    onChange={(e) => setCatFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                  >
                    <option value="all">Todas las categorías</option>
                    {Object.entries(REST_CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                  >
                    <option value="all">Todos los estados</option>
                    <option value="critico">Crítico (≤ 2 días)</option>
                    <option value="atencion">Atención (3–5 días)</option>
                    <option value="optimo">Óptimo (&gt; 5 días)</option>
                  </select>
                </div>

                {user.canManageOperations && (
                  <button
                    type="button"
                    onClick={() => {
                      if (showIngForm) resetIngForm();
                      else setShowIngForm(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                  >
                    {showIngForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {showIngForm ? "Cerrar" : "Nuevo insumo"}
                  </button>
                )}
              </div>

              {showIngForm && user.canManageOperations && (
                <form
                  onSubmit={handleSaveIngredient}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <p className="text-sm font-semibold">
                    {editingIngId ? "Editar insumo" : "Crear insumo de restaurante"}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      value={ingName}
                      onChange={(e) => setIngName(e.target.value)}
                      placeholder="Nombre (ej. Trucha arcoíris)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={ingCat}
                      onChange={(e) => setIngCat(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(REST_CATEGORY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <select
                      value={ingUnit}
                      onChange={(e) => setIngUnit(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {["kg", "g", "L", "ml", "und", "bulto", "botella", "paq"].map(
                        (u) => (
                          <option key={u} value={u}>
                            Unidad: {u}
                          </option>
                        )
                      )}
                    </select>
                    <select
                      value={ingSup}
                      onChange={(e) => setIngSup(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="">Proveedor (opcional)</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <div>
                      <label className={`block text-[11px] mb-1 ${muted}`}>
                        Stock actual ({ingUnit})
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={ingStock}
                        onChange={(e) => setIngStock(e.target.value)}
                        placeholder="0"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[11px] mb-1 ${muted}`}>
                        Stock mínimo alerta ({ingUnit})
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={ingMin}
                        onChange={(e) => setIngMin(e.target.value)}
                        placeholder="0"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[11px] mb-1 ${muted}`}>
                        Consumo diario est. ({ingUnit}/día)
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={ingDaily}
                        onChange={(e) => setIngDaily(e.target.value)}
                        placeholder="Ej. 1.2"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[11px] mb-1 ${muted}`}>
                        Costo prom. por {ingUnit} (COP)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={ingCost}
                        onChange={(e) => setIngCost(e.target.value)}
                        placeholder="Ej. 28000"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={resetIngForm}
                      className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                    >
                      {editingIngId ? "Guardar cambios" : "Crear insumo"}
                    </button>
                  </div>
                </form>
              )}

              {/* Lista de insumos y proyección */}
              <div className="space-y-2.5">
                {filteredIngredients.map((ing) => (
                  <div
                    key={ing.id}
                    className={`rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${surface}`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold">{ing.name}</p>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#8D996E]/15 text-[#8D996E] font-medium">
                          {REST_CATEGORY_LABELS[ing.category] || ing.category}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            ing.stock_status === "critico"
                              ? "bg-red-500/15 text-red-400"
                              : ing.stock_status === "atencion"
                              ? "bg-amber-500/15 text-amber-500"
                              : "bg-emerald-500/15 text-emerald-500"
                          }`}
                        >
                          {ing.days_remaining !== null
                            ? `Dura ~${ing.days_remaining} días`
                            : ing.stock_status === "critico"
                            ? "Bajo mínimo"
                            : "Sin consumo diario"}
                        </span>
                      </div>
                      <div className={`flex flex-wrap gap-x-4 gap-y-1 text-xs ${muted}`}>
                        <span>
                          Stock:{" "}
                          <strong className="text-current">
                            {ing.current_stock} {ing.unit}
                          </strong>{" "}
                          (mín. {ing.min_stock})
                        </span>
                        <span>
                          Consumo/día:{" "}
                          <strong className="text-current">
                            {ing.effective_daily_usage} {ing.unit}
                          </strong>
                        </span>
                        <span>
                          Costo prom.: {formatCop(ing.avg_cost_cop)}/{ing.unit}
                        </span>
                        {ing.depletion_date && (
                          <span>
                            Agotamiento est.:{" "}
                            <strong>{formatShortDate(ing.depletion_date)}</strong>
                          </span>
                        )}
                        {ing.supplier_name && <span>· {ing.supplier_name}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end lg:self-center">
                      <div className="text-right">
                        <p className="text-xs font-semibold">
                          {formatCop(ing.inventory_value_cop)}
                        </p>
                        <p className={`text-[10px] ${muted}`}>en inventario</p>
                      </div>
                      {user.canManageOperations && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleStartEditIng(ing)}
                            title="Editar / conteo físico"
                            className={`p-1.5 rounded-lg border cursor-pointer ${subSurface}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteIngredient(ing.id)}
                            title="Eliminar insumo"
                            className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= TAB 2: COMPRAS DE MERCADO ================= */}
          {tab === "purchases" && (
            <div className="space-y-4">
              {user.canManageOperations && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowPurchaseForm(!showPurchaseForm)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {showPurchaseForm ? "Cerrar" : "Registrar compra de mercado"}
                  </button>
                </div>
              )}

              {showPurchaseForm && user.canManageOperations && (
                <form
                  onSubmit={handleCreatePurchase}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <p className="text-sm font-semibold">
                    Ingresar mercado al inventario (recalcula costo promedio automático)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="date"
                      required
                      value={purchDate}
                      onChange={(e) => setPurchDate(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={purchSupId}
                      onChange={(e) => setPurchSupId(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="">Proveedor libre / Plaza</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={purchSupName}
                      onChange={(e) => setPurchSupName(e.target.value)}
                      placeholder="Nombre lugar / plaza (opcional)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={purchPay}
                      onChange={(e) => setPurchPay(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="transferencia">Pago: Transferencia</option>
                      <option value="efectivo">Pago: Efectivo</option>
                      <option value="tarjeta">Pago: Tarjeta</option>
                      <option value="credito">Pago: Crédito proveedor</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <p className={`text-xs font-medium ${muted}`}>
                      Insumos comprados en este mercado:
                    </p>
                    {purchLines.map((line, idx) => {
                      const selIng = ingredients.find(
                        (i) => i.id === line.ingredientId
                      );
                      const unitPreview =
                        Number(line.qty) > 0 && Number(line.totalCop) > 0
                          ? Math.round(Number(line.totalCop) / Number(line.qty))
                          : 0;
                      return (
                        <div
                          key={idx}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                        >
                          <select
                            required
                            value={line.ingredientId}
                            onChange={(e) =>
                              setPurchLines((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, ingredientId: e.target.value }
                                    : r
                                )
                              )
                            }
                            className={`sm:col-span-5 px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                          >
                            <option value="">Seleccionar insumo...</option>
                            {ingredients.map((i) => (
                              <option key={i.id} value={i.id}>
                                {i.name} ({i.unit})
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            required
                            value={line.qty}
                            onChange={(e) =>
                              setPurchLines((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, qty: e.target.value } : r
                                )
                              )
                            }
                            placeholder={`Cantidad${selIng ? ` (${selIng.unit})` : ""}`}
                            className={`sm:col-span-3 px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                          />
                          <input
                            type="number"
                            min="0"
                            required
                            value={line.totalCop}
                            onChange={(e) =>
                              setPurchLines((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, totalCop: e.target.value }
                                    : r
                                )
                              )
                            }
                            placeholder="Valor total COP"
                            className={`sm:col-span-3 px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                          />
                          <div className="sm:col-span-1 flex items-center justify-between gap-1">
                            {unitPreview > 0 && (
                              <span className={`text-[10px] sm:hidden ${muted}`}>
                                {formatCop(unitPreview)}/{selIng?.unit}
                              </span>
                            )}
                            {purchLines.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPurchLines((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="p-2 rounded-lg text-red-400 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() =>
                        setPurchLines((prev) => [
                          ...prev,
                          { ingredientId: "", qty: "", totalCop: "" },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#8D996E] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Agregar otro insumo
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={purchRef}
                      onChange={(e) => setPurchRef(e.target.value)}
                      placeholder="N° Factura o remisión (opcional)"
                      className={`px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={purchNotes}
                      onChange={(e) => setPurchNotes(e.target.value)}
                      placeholder="Notas del mercado (opcional)"
                      className={`px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                  </div>

                  <div>
                    <label className={`flex items-center gap-2 text-xs font-medium mb-1.5 ${muted}`}>
                      <Paperclip className="w-3.5 h-3.5" /> Factura o soporte (opcional): PDF, Excel o foto de la factura
                    </label>
                    <input
                      type="file"
                      accept="image/*,application/pdf,.pdf,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                      onChange={(e) => setPurchFile(e.target.files?.[0] || null)}
                      className={`w-full text-xs file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-[#8D996E]/15 file:text-[#8D996E] file:font-semibold file:cursor-pointer ${muted}`}
                    />
                    {purchFile && (
                      <p className="text-[11px] text-[#8D996E] mt-1">Adjunto: {purchFile.name}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#8D996E]/12">
                    <p className="text-sm font-semibold">
                      Total mercado:{" "}
                      {formatCop(
                        purchLines.reduce(
                          (a, l) => a + (Number(l.totalCop) || 0),
                          0
                        )
                      )}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPurchaseForm(false)}
                        className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                      >
                        {saving ? "Ingresando..." : "Ingresar al inventario"}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {purchases.length === 0 ? (
                <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
                  Aún no se han registrado compras de mercado.
                </div>
              ) : (
                <div className="space-y-3">
                  {purchases.map((p) => (
                    <div
                      key={p.id}
                      className={`rounded-2xl border p-4 space-y-3 ${surface}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">
                            {p.supplier_name}
                            {p.invoice_ref ? ` · Ref. ${p.invoice_ref}` : ""}
                          </p>
                          <p className={`text-xs ${muted}`}>
                            {formatShortDate(p.purchase_date)} · Pago: {p.payment_method} ·
                            Registrado por {p.created_by_name}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setOpenPurchaseDocs(openPurchaseDocs === p.id ? null : p.id)}
                            title="Factura y soportes de la compra"
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${purchaseDocCounts[p.id] ? "border-[#8D996E]/50 text-[#8D996E]" : `border-[#8D996E]/20 ${muted}`}`}
                          >
                            <Paperclip className="w-3 h-3" /> {purchaseDocCounts[p.id] ? purchaseDocCounts[p.id] : "Factura"}
                          </button>
                          <p className="text-base font-semibold text-[#8D996E]">
                            {formatCop(p.total_cop)}
                          </p>
                        </div>
                      </div>
                      {openPurchaseDocs === p.id && (
                        <Attachments kind="purchase" entityId={p.id} isLight={isLight} title="Factura y soportes" hint="Foto o PDF de la factura del proveedor, remisión o recibo." onChange={() => setPurchaseDocsTick((t) => t + 1)} />
                      )}
                      <div className="flex flex-wrap gap-2">
                        {p.items.map((it, i) => (
                          <span
                            key={i}
                            className={`text-xs px-2.5 py-1 rounded-lg border ${subSurface}`}
                          >
                            {it.ingredientName}: <strong>+{it.qty} {it.unit}</strong> ({formatCop(it.totalCop)})
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 3: RECETAS & FOOD COST ================= */}
          {tab === "recipes" && (
            <div className="space-y-4">
              {user.canManageOperations && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowRecipeForm(!showRecipeForm)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {showRecipeForm ? "Cerrar" : "Nueva receta / escandallo"}
                  </button>
                </div>
              )}

              {showRecipeForm && user.canManageOperations && (
                <form
                  onSubmit={handleCreateRecipe}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <p className="text-sm font-semibold">Crear ficha técnica de plato o bebida</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={recName}
                      onChange={(e) => setRecName(e.target.value)}
                      placeholder="Nombre del plato (ej. Punta de Anca Pazionart)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={recCat}
                      onChange={(e) => setRecCat(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(REST_RECIPE_CATEGORIES).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      required
                      value={recPrice}
                      onChange={(e) => setRecPrice(e.target.value)}
                      placeholder="Precio de venta carta (COP)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                  </div>

                  <div className="space-y-2">
                    <p className={`text-xs font-medium ${muted}`}>
                      Ingredientes por 1 porción (se descontarán al registrar ventas):
                    </p>
                    {recLines.map((l, idx) => (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <select
                          value={l.ingredientId}
                          onChange={(e) =>
                            setRecLines((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, ingredientId: e.target.value } : r
                              )
                            )
                          }
                          className={`sm:col-span-7 px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                        >
                          <option value="">Seleccionar insumo...</option>
                          {ingredients.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.name} ({i.unit} · {formatCop(i.avg_cost_cop)})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="any"
                          min="0.001"
                          value={l.qty}
                          onChange={(e) =>
                            setRecLines((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, qty: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Cantidad por plato (ej. 0.35)"
                          className={`sm:col-span-4 px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                        />
                        {recLines.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setRecLines((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="sm:col-span-1 p-2 text-red-400 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setRecLines((prev) => [
                          ...prev,
                          { ingredientId: "", qty: "" },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#8D996E] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Añadir ingrediente
                    </button>
                  </div>

                  <input
                    type="text"
                    value={recNotes}
                    onChange={(e) => setRecNotes(e.target.value)}
                    placeholder="Notas de preparación o emplatado (opcional)"
                    className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#8D996E]/12">
                    <div className="text-xs space-x-3">
                      <span>
                        Costo plato: <strong>{formatCop(Math.round(draftRecipeCost))}</strong>
                      </span>
                      <span>
                        Food Cost: <strong>{draftFoodCostPct}%</strong>
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowRecipeForm(false)}
                        className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                      >
                        Guardar receta
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {recipes.length === 0 ? (
                <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
                  <BookOpen className="w-6 h-6 mx-auto mb-2 opacity-60" />
                  Aún no hay recetas creadas. Crea tus platos para ver su Food Cost exacto y descontar stock al vender.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {recipes.map((r) => (
                    <div
                      key={r.id}
                      className={`rounded-2xl border p-5 space-y-3 ${surface}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-[#A45D41]/15 text-[#A45D41]">
                            {REST_RECIPE_CATEGORIES[r.category] || r.category}
                          </span>
                          {r.menu_group && <span className={`ml-1.5 text-[10px] ${muted}`}>{r.menu_group}</span>}
                          <p className="text-base font-semibold mt-1">{r.name}</p>
                          {r.description && <p className={`text-xs ${muted}`}><Bold text={r.description} /></p>}
                          {recipeOptionsText(r.options_json) && <p className="text-xs text-[#A45D41] mt-0.5">{recipeOptionsText(r.options_json)}</p>}
                          {r.sale_price_cop <= 0 && <p className="text-xs text-amber-500 font-semibold mt-0.5">Sin precio: no aparece en la carta</p>}
                        </div>
                        {user.canManageOperations && (
                          <div className="flex gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingRecipeId(editingRecipeId === r.id ? null : r.id)}
                              aria-label={`Editar ${r.name}`}
                              className={`p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer ${muted}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRecipe(r.id)}
                              aria-label={`Eliminar ${r.name}`}
                              className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                      {editingRecipeId === r.id && (
                        <RecipeEditForm
                          recipe={r}
                          isLight={isLight}
                          onDone={(saved) => {
                            setEditingRecipeId(null);
                            if (saved) {
                              void reloadRestaurant();
                              flashNotice("Receta actualizada.");
                            }
                          }}
                        />
                      )}

                      <div className="grid grid-cols-3 gap-2">
                        <div className={`p-2.5 rounded-xl border ${subSurface}`}>
                          <p className={`text-[10px] ${muted}`}>Precio carta</p>
                          <p className="text-xs font-semibold mt-0.5">
                            {formatCop(r.sale_price_cop)}
                          </p>
                        </div>
                        <div className={`p-2.5 rounded-xl border ${subSurface}`}>
                          <p className={`text-[10px] ${muted}`}>Costo insumos</p>
                          <p className="text-xs font-semibold mt-0.5">
                            {formatCop(r.recipe_cost_cop)}
                          </p>
                        </div>
                        <div className={`p-2.5 rounded-xl border ${subSurface}`}>
                          <p className={`text-[10px] ${muted}`}>Food Cost</p>
                          <p
                            className={`text-xs font-semibold mt-0.5 ${
                              r.food_cost_pct > 35
                                ? "text-red-400"
                                : r.food_cost_pct > 30
                                ? "text-amber-500"
                                : "text-emerald-500"
                            }`}
                          >
                            {r.food_cost_pct}% ({formatCop(r.margin_cop)})
                          </p>
                        </div>
                      </div>

                      {r.ingredients.length > 0 && (
                        <div className="space-y-1 pt-1">
                          {r.ingredients.map((it, idx) => (
                            <div
                              key={idx}
                              className={`flex items-center justify-between text-xs ${muted}`}
                            >
                              <span>
                                {it.ingredientName} · {it.qty} {it.unit}
                              </span>
                              <span>{formatCop(it.lineCostCop)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="pt-2 border-t border-[#8D996E]/12 flex items-center justify-between text-xs">
                        <span className={muted}>
                          {r.max_servings_available !== null
                            ? `Alcanza para ~${r.max_servings_available} porciones hoy`
                            : "Sin ingredientes vinculados"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 4: VENTAS, MERMAS Y KARDEX ================= */}
          {tab === "kardex" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Registrar platos vendidos */}
                <form
                  onSubmit={handleRegisterSale}
                  className={`rounded-2xl border p-5 space-y-3 ${surface}`}
                >
                  <p className="text-sm font-semibold flex items-center gap-2">
                    <UtensilsCrossed className="w-4 h-4 text-[#8D996E]" />
                    Registrar venta de plato (descuenta inventario)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <select
                      required
                      value={saleRecipeId}
                      onChange={(e) => setSaleRecipeId(e.target.value)}
                      className={`sm:col-span-3 px-3 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="">Seleccionar receta del menú...</option>
                      {recipes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({formatCop(r.sale_price_cop)})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      required
                      value={saleQty}
                      onChange={(e) => setSaleQty(e.target.value)}
                      placeholder="Cant."
                      className={`px-3 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={saleNotes}
                      onChange={(e) => setSaleNotes(e.target.value)}
                      placeholder="Nota (ej. Mesa 4, Chalet Susurros, Cierre sábado)"
                      className={`flex-1 px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                    <button
                      type="submit"
                      disabled={saving || recipes.length === 0}
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Descontar
                    </button>
                  </div>
                </form>

                {/* Registrar merma / consumo interno */}
                <form
                  onSubmit={handleRegisterWaste}
                  className={`rounded-2xl border p-5 space-y-3 ${surface}`}
                >
                  <p className="text-sm font-semibold flex items-center gap-2">
                    <TrendingDown className="w-4 h-4 text-[#A45D41]" />
                    Registrar merma o consumo interno
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <select
                      required
                      value={wasteIngId}
                      onChange={(e) => setWasteIngId(e.target.value)}
                      className={`sm:col-span-5 px-3 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="">Insumo...</option>
                      {ingredients.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} ({i.unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={wasteQty}
                      onChange={(e) => setWasteQty(e.target.value)}
                      placeholder="Cant."
                      className={`sm:col-span-3 px-3 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={wasteType}
                      onChange={(e) =>
                        setWasteType(
                          e.target.value as "merma" | "consumo_interno" | "ajuste"
                        )
                      }
                      className={`sm:col-span-4 px-3 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="merma">Merma / Daño</option>
                      <option value="consumo_interno">Consumo equipo</option>
                      <option value="ajuste">Salida manual</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={wasteReason}
                      onChange={(e) => setWasteReason(e.target.value)}
                      placeholder="Motivo (ej. producto vencido, almuerzo personal)"
                      className={`flex-1 px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                    <button
                      type="submit"
                      disabled={saving || ingredients.length === 0}
                      className="px-4 py-2 rounded-xl bg-[#A45D41] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Registrar
                    </button>
                  </div>
                </form>
              </div>

              {/* Kardex */}
              <div className={`rounded-2xl border overflow-hidden ${surface}`}>
                <div className="px-5 py-3.5 border-b border-[#8D996E]/12 flex items-center justify-between">
                  <p className="text-sm font-semibold">Kardex de movimientos recientes</p>
                  <span className={`text-xs ${muted}`}>{movements.length} registros</span>
                </div>
                {movements.length === 0 ? (
                  <p className={`p-8 text-center text-xs ${muted}`}>
                    Aún no hay movimientos registrados en el Kardex.
                  </p>
                ) : (
                  <div className="divide-y divide-[#8D996E]/12">
                    {movements.map((m) => {
                      const isIn = m.qty_delta > 0;
                      return (
                        <div
                          key={m.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`mt-0.5 p-1 rounded-md shrink-0 ${
                                isIn
                                  ? "bg-emerald-500/15 text-emerald-500"
                                  : m.movement_type === "merma"
                                  ? "bg-red-500/15 text-red-400"
                                  : "bg-[#A45D41]/15 text-[#A45D41]"
                              }`}
                            >
                              {isIn ? (
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              ) : (
                                <ArrowDownRight className="w-3.5 h-3.5" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold">
                                {m.ingredient_name}{" "}
                                <span
                                  className={
                                    isIn ? "text-emerald-500" : "text-red-400"
                                  }
                                >
                                  ({isIn ? "+" : ""}
                                  {m.qty_delta} {m.unit})
                                </span>
                              </p>
                              <p className={`text-[11px] ${muted}`}>
                                <Bold text={m.reason} /> · {m.actor_name}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            {m.revenue_cop > 0 ? (
                              <p className="text-xs font-semibold text-emerald-500">
                                +{formatCop(m.revenue_cop)}
                              </p>
                            ) : m.cost_cop > 0 ? (
                              <p className="text-xs font-medium">
                                {formatCop(m.cost_cop)}
                              </p>
                            ) : null}
                            <p className={`text-[10px] ${muted}`}>
                              {formatDateTimeBogota(m.created_at)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 5: PROVEEDORES ================= */}
          {tab === "suppliers" && (
            <div className="space-y-4">
              {user.canManageOperations && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowSupForm(!showSupForm)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {showSupForm ? "Cerrar" : "Nuevo proveedor"}
                  </button>
                </div>
              )}

              {showSupForm && user.canManageOperations && (
                <form
                  onSubmit={handleCreateSupplier}
                  className={`rounded-2xl border p-5 space-y-3 ${surface}`}
                >
                  <p className="text-sm font-semibold">Registrar proveedor del restaurante</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={supName}
                      onChange={(e) => setSupName(e.target.value)}
                      placeholder="Nombre proveedor o plaza"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={supCat}
                      onChange={(e) => setSupCat(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(REST_CATEGORY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={supContact}
                      onChange={(e) => setSupContact(e.target.value)}
                      placeholder="Nombre de contacto"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={supPhone}
                      onChange={(e) => setSupPhone(e.target.value)}
                      placeholder="Celular / WhatsApp (ej. 573001234567)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={supDays}
                      onChange={(e) => setSupDays(e.target.value)}
                      placeholder="Días de entrega (ej. Mar y Vie)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={supNotes}
                      onChange={(e) => setSupNotes(e.target.value)}
                      placeholder="Notas (pedidos mínimos, horarios...)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSupForm(false)}
                      className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                    >
                      Guardar proveedor
                    </button>
                  </div>
                </form>
              )}

              {suppliers.length === 0 ? (
                <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
                  No hay proveedores registrados todavía.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                  {suppliers.map((s) => {
                    const cleanPhone = s.phone.replace(/[^\d]/g, "");
                    return (
                      <div
                        key={s.id}
                        className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${surface}`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold">{s.name}</p>
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#8D996E]/15 text-[#8D996E] font-medium">
                                {REST_CATEGORY_LABELS[s.category] || s.category}
                              </span>
                            </div>
                            {user.canManageOperations && (
                              <button
                                type="button"
                                onClick={() => handleDeleteSupplier(s.id)}
                                className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          {s.contact_name && (
                            <p className={`text-xs ${muted}`}>
                              Contacto: {s.contact_name}
                            </p>
                          )}
                          {s.delivery_days && (
                            <p className={`text-xs ${muted}`}>
                              Entregas: {s.delivery_days}
                            </p>
                          )}
                          {s.notes && (
                            <p className={`text-xs ${muted}`}><Bold text={s.notes} /></p>
                          )}
                        </div>

                        {cleanPhone && (
                          <div className="pt-2 border-t border-[#8D996E]/12 flex justify-end">
                            <a
                              href={`https://wa.me/${cleanPhone}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              Pedir por WhatsApp
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
