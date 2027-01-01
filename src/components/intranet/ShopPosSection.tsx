"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Ban,
  Check,
  ClipboardList,
  Copy,
  Image as ImageIcon,
  Loader2,
  Minus,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  SHOP_CATEGORY_LABELS,
  SHOP_CHANNEL_LABELS,
  SHOP_LOCATION_LABELS,
  SHOP_PAYMENT_LABELS,
  fetchShopProductPhotoUrl,
  formatCop,
  formatDateTimeBogota,
  shopFetch,
  type PazionartUser,
  type ShopOverviewData,
  type ShopProduct,
  type ShopSaleRecord,
} from "@/lib/intranet";

interface ShopPosSectionProps {
  user: PazionartUser;
  isLight: boolean;
}

type ShopTab = "pos" | "catalog" | "sales" | "kardex";

interface CartLine {
  product: ShopProduct;
  qty: number;
}

function ProductThumb({
  product,
  isLight,
  size = "md",
}: {
  product: ShopProduct;
  isLight: boolean;
  size?: "sm" | "md";
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!product.has_photo) return;
    let active = true;
    let created: string | null = null;
    (async () => {
      try {
        const blobUrl = await fetchShopProductPhotoUrl(product.id);
        created = blobUrl;
        if (active) setUrl(blobUrl);
        else URL.revokeObjectURL(blobUrl);
      } catch {}
    })();
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [product.id, product.has_photo, product.updated_at]);

  const cls =
    size === "sm" ? "w-12 h-12 rounded-xl" : "w-full h-32 rounded-xl";
  const bg = isLight ? "bg-[#F1EDE4]" : "bg-[#151D14]";

  if (product.has_photo && url) {
    return (
      <div className={`overflow-hidden shrink-0 ${cls} ${bg}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={product.name}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center shrink-0 ${cls} ${bg} border border-[#8D996E]/15`}
    >
      <Tag className="w-5 h-5 text-[#8D996E]/60" />
    </div>
  );
}

export default function ShopPosSection({ user, isLight }: ShopPosSectionProps) {
  const [tab, setTab] = useState<ShopTab>("pos");
  const [data, setData] = useState<ShopOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // POS filters & cart
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [locFilter, setLocFilter] = useState("all");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [channel, setChannel] = useState("restaurante");
  const [paymentMethod, setPaymentMethod] = useState("transferencia");
  const [customerName, setCustomerName] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [discountCop, setDiscountCop] = useState("");
  const [saleNotes, setSaleNotes] = useState("");
  const [lastReceipt, setLastReceipt] = useState<ShopSaleRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Product form (Create / Edit)
  const [showProdForm, setShowProdForm] = useState(false);
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [pSku, setPSku] = useState("");
  const [pName, setPName] = useState("");
  const [pCat, setPCat] = useState("bolsos");
  const [pLoc, setPLoc] = useState("restaurante");
  const [pOwn, setPOwn] = useState<"propio" | "consignacion">("propio");
  const [pSup, setPSup] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pCost, setPCost] = useState("");
  const [pStock, setPStock] = useState("");
  const [pMinStock, setPMinStock] = useState("2");
  const [pDesc, setPDesc] = useState("");
  const [pPhoto, setPPhoto] = useState<File | null>(null);

  // Inline restock modal
  const [restockProd, setRestockProd] = useState<ShopProduct | null>(null);
  const [restockQty, setRestockQty] = useState("5");
  const [restockCost, setRestockCost] = useState("");
  const [restockReason, setRestockReason] = useState("");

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

  const reloadShop = async () => {
    try {
      const res = await shopFetch<ShopOverviewData & { ok: boolean }>(
        "/api/shop/overview"
      );
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error cargando tienda y ventas."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await shopFetch<ShopOverviewData & { ok: boolean }>(
          "/api/shop/overview"
        );
        if (active) setData(res);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Error cargando tienda y ventas."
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
      await shopFetch("/api/shop/seed-starter", { method: "POST" });
      await reloadShop();
      flashNotice("Catálogo boutique base cargado (bolsos, colonia, billeteras, velas y café).");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar.");
    } finally {
      setSaving(false);
    }
  };

  // Cart helpers
  const addToCart = (product: ShopProduct) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const found = prev.find((l) => l.product.id === product.id);
      if (found) {
        if (found.qty >= product.stock) return prev;
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.product.id !== productId) return l;
          const next = l.qty + delta;
          if (next <= 0) return null;
          if (next > l.product.stock) return l;
          return { ...l, qty: next };
        })
        .filter((x): x is CartLine => x !== null)
    );
  };

  const cartSubtotal = cart.reduce(
    (acc, l) => acc + l.product.sale_price_cop * l.qty,
    0
  );
  const safeDiscount = Math.min(
    cartSubtotal,
    Math.max(0, Math.round(Number(discountCop) || 0))
  );
  const cartTotal = cartSubtotal - safeDiscount;

  const handleCompleteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const res = await shopFetch<{ ok: boolean; sale: ShopSaleRecord }>(
        "/api/shop/sales",
        {
          method: "POST",
          body: JSON.stringify({
            channel,
            paymentMethod,
            customerName,
            customerContact,
            discountCop: safeDiscount,
            notes: saleNotes,
            items: cart.map((l) => ({
              productId: l.product.id,
              qty: l.qty,
            })),
          }),
        }
      );
      setCart([]);
      setCustomerName("");
      setCustomerContact("");
      setDiscountCop("");
      setSaleNotes("");
      setLastReceipt(res.sale);
      await reloadShop();
      flashNotice(`Venta ${res.sale.receipt_no} registrada e inventario descontado.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo registrar la venta."
      );
    } finally {
      setSaving(false);
    }
  };

  const formatReceiptWhatsApp = (sale: ShopSaleRecord): string => {
    const lines = [
      `🌿 *PAZIONART · Comprobante de Compra ${sale.receipt_no}*`,
      `Cliente: ${sale.customer_name || "Cliente"}`,
      `Punto: ${SHOP_CHANNEL_LABELS[sale.channel] || sale.channel}`,
      `Pago: ${SHOP_PAYMENT_LABELS[sale.payment_method] || sale.payment_method}`,
      "",
      ...sale.items.map(
        (it) =>
          `• ${it.qty}x ${it.productName} — ${formatCop(it.lineTotalCop)}`
      ),
      "",
      ...(sale.discount_cop > 0
        ? [`Descuento: -${formatCop(sale.discount_cop)}`]
        : []),
      `*TOTAL: ${formatCop(sale.total_cop)}*`,
      "",
      "¡Gracias por llevar un pedacito de Pazionart contigo! ✨",
    ];
    return lines.join("\n");
  };

  const handleCopyReceipt = async (sale: ShopSaleRecord) => {
    try {
      await navigator.clipboard.writeText(formatReceiptWhatsApp(sale));
      setCopiedId(sale.id);
      setTimeout(() => setCopiedId((cur) => (cur === sale.id ? null : cur)), 2500);
    } catch {}
  };

  const handleVoidSale = async (sale: ShopSaleRecord) => {
    setSaving(true);
    setError(null);
    try {
      await shopFetch(`/api/shop/sales/${encodeURIComponent(sale.id)}/void`, {
        method: "POST",
      });
      await reloadShop();
      flashNotice(`Venta ${sale.receipt_no} anulada y unidades devueltas al inventario.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo anular.");
    } finally {
      setSaving(false);
    }
  };

  // Product form helpers
  const resetProdForm = () => {
    setEditingProdId(null);
    setPSku("");
    setPName("");
    setPCat("bolsos");
    setPLoc("restaurante");
    setPOwn("propio");
    setPSup("");
    setPPrice("");
    setPCost("");
    setPStock("");
    setPMinStock("2");
    setPDesc("");
    setPPhoto(null);
    setShowProdForm(false);
  };

  const handleStartEditProd = (p: ShopProduct) => {
    setEditingProdId(p.id);
    setPSku(p.sku);
    setPName(p.name);
    setPCat(p.category);
    setPLoc(p.location);
    setPOwn(p.ownership);
    setPSup(p.supplier_name);
    setPPrice(String(p.sale_price_cop));
    setPCost(p.cost_cop !== null ? String(p.cost_cop) : "");
    setPStock(String(p.stock));
    setPMinStock(String(p.min_stock));
    setPDesc(p.description);
    setPPhoto(null);
    setShowProdForm(true);
    setTab("catalog");
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("sku", pSku.trim());
      form.append("name", pName.trim());
      form.append("category", pCat);
      form.append("location", pLoc);
      form.append("ownership", pOwn);
      form.append("supplierName", pSup.trim());
      form.append("salePriceCop", pPrice || "0");
      form.append("costCop", pCost || "0");
      form.append("stock", pStock || "0");
      form.append("minStock", pMinStock || "2");
      form.append("description", pDesc.trim());
      if (pPhoto) form.append("photo", pPhoto);

      if (editingProdId) {
        await shopFetch(`/api/shop/products/${encodeURIComponent(editingProdId)}`, {
          method: "PATCH",
          body: form,
        });
        flashNotice("Producto actualizado correctamente.");
      } else {
        await shopFetch("/api/shop/products", { method: "POST", body: form });
        flashNotice("Producto agregado al catálogo de Pazionart.");
      }
      resetProdForm();
      await reloadShop();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await shopFetch(`/api/shop/products/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await reloadShop();
    } catch {}
  };

  const handleSubmitRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockProd) return;
    setSaving(true);
    setError(null);
    try {
      await shopFetch(
        `/api/shop/products/${encodeURIComponent(restockProd.id)}/restock`,
        {
          method: "POST",
          body: JSON.stringify({
            qty: Number(restockQty) || 1,
            unitCostCop:
              restockCost !== "" ? Number(restockCost) : undefined,
            reason: restockReason,
          }),
        }
      );
      setRestockProd(null);
      setRestockQty("5");
      setRestockCost("");
      setRestockReason("");
      await reloadShop();
      flashNotice("Mercancía ingresada al inventario correctamente.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo ingresar stock.");
    } finally {
      setSaving(false);
    }
  };

  const products = data?.products || [];
  const sales = data?.sales || [];
  const movements = data?.movements || [];
  const summary = data?.summary;

  const filteredProducts = products.filter((p) => {
    if (catFilter !== "all" && p.category !== catFilter) return false;
    if (locFilter !== "all" && p.location !== locFilter && p.location !== "todos")
      return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (
        !`${p.name} ${p.sku} ${p.category} ${p.supplier_name}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Tienda y ventas (POS)</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Ventas centralizadas e inventario de bolsos, colonias, decoración, billeteras y productos exhibidos en restaurante y chalets.
          </p>
        </div>

        <div className={`inline-flex flex-wrap p-1 rounded-xl border self-start ${surface}`}>
          {[
            { id: "pos" as const, label: "Punto de venta", icon: ShoppingCart },
            { id: "catalog" as const, label: "Catálogo e inventario", icon: Store },
            { id: "sales" as const, label: "Ventas y caja", icon: Receipt },
            { id: "kardex" as const, label: "Kardex", icon: ClipboardList },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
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

      {/* KPIs */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className={`p-4 rounded-2xl border ${surface}`}>
            <div className="flex items-center justify-between">
              <ShoppingCart className="w-4 h-4 text-[#8D996E]" />
              <span className={`text-[11px] ${muted}`}>
                {summary.todayOrders} {summary.todayOrders === 1 ? "venta" : "ventas"}
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-semibold mt-2">
              {formatCop(summary.todaySalesCop)}
            </p>
            <p className={`text-xs mt-0.5 ${muted}`}>Vendido hoy</p>
          </div>

          <div className={`p-4 rounded-2xl border ${surface}`}>
            <div className="flex items-center justify-between">
              <Receipt className="w-4 h-4 text-[#A45D41]" />
              <span className={`text-[11px] ${muted}`}>
                {summary.monthOrders} este mes
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-semibold mt-2">
              {formatCop(summary.monthSalesCop)}
            </p>
            <p className={`text-xs mt-0.5 ${muted}`}>
              {summary.monthProfitCop !== null
                ? `Utilidad mes: ${formatCop(summary.monthProfitCop)}`
                : "Ventas del mes"}
            </p>
          </div>

          <div className={`p-4 rounded-2xl border ${surface}`}>
            <div className="flex items-center justify-between">
              <Package className="w-4 h-4 text-[#8D996E]" />
              <span className={`text-[11px] ${muted}`}>
                {summary.totalProducts} referencias
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-semibold mt-2">
              {formatCop(summary.inventoryRetailValueCop)}
            </p>
            <p className={`text-xs mt-0.5 ${muted}`}>
              {summary.inventoryCostValueCop !== null
                ? `Costo stock: ${formatCop(summary.inventoryCostValueCop)}`
                : "Valor exhibido PVP"}
            </p>
          </div>

          <div className={`p-4 rounded-2xl border ${surface}`}>
            <div className="flex items-center justify-between">
              <AlertTriangle
                className={`w-4 h-4 ${
                  summary.lowStockCount > 0 ? "text-amber-500" : "text-emerald-500"
                }`}
              />
              <span className={`text-[11px] ${muted}`}>Reposición</span>
            </div>
            <p className="text-xl sm:text-2xl font-semibold mt-2">
              {summary.lowStockCount}
            </p>
            <p className={`text-xs mt-0.5 ${muted}`}>Productos en stock bajo</p>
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
          <span className={muted}>Cargando punto de venta...</span>
        </div>
      ) : (
        <>
          {/* Starter catalog prompt when empty */}
          {products.length === 0 && user.canManageOperations && (
            <div
              className={`rounded-2xl border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${surface}`}
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#A45D41]" />
                  ¿Quieres arrancar con un catálogo boutique de ejemplo?
                </p>
                <p className={`text-xs ${muted}`}>
                  Carga 6 artículos (bolso cuero y cabuya en consignación, colonia, billetera, vela, café de origen y portavasos) para probar la caja y el descuento de stock al instante.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleSeedStarter}
                className="px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer shrink-0"
              >
                {saving ? "Cargando..." : "Cargar catálogo boutique"}
              </button>
            </div>
          )}

          {/* ===================== TAB 1: PUNTO DE VENTA (POS) ===================== */}
          {tab === "pos" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Selección de productos */}
              <div className="xl:col-span-7 space-y-4">
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar producto o SKU..."
                      className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                  </div>
                  <select
                    value={catFilter}
                    onChange={(e) => setCatFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                  >
                    <option value="all">Todas las categorías</option>
                    {Object.entries(SHOP_CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <select
                    value={locFilter}
                    onChange={(e) => setLocFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                  >
                    <option value="all">Cualquier ubicación</option>
                    {Object.entries(SHOP_LOCATION_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
                    No hay productos disponibles para este filtro.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
                    {filteredProducts.map((p) => {
                      const inCart = cart.find((c) => c.product.id === p.id);
                      const outOfStock = p.stock <= 0;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={outOfStock}
                          onClick={() => addToCart(p)}
                          className={`text-left rounded-2xl border p-3 flex flex-col justify-between gap-2.5 transition-all ${surface} ${
                            outOfStock
                              ? "opacity-45 cursor-not-allowed"
                              : "cursor-pointer hover:border-[#8D996E]"
                          } ${inCart ? "ring-2 ring-[#8D996E]" : ""}`}
                        >
                          <div className="space-y-2">
                            <ProductThumb product={p} isLight={isLight} />
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <span className={`text-[10px] font-medium ${muted}`}>
                                  {SHOP_LOCATION_LABELS[p.location] || p.location}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                                    outOfStock
                                      ? "bg-red-500/15 text-red-400"
                                      : p.is_low_stock
                                      ? "bg-amber-500/15 text-amber-500"
                                      : "bg-emerald-500/15 text-emerald-500"
                                  }`}
                                >
                                  {outOfStock ? "Agotado" : `${p.stock} disp.`}
                                </span>
                              </div>
                              <p className="text-xs font-semibold mt-1 leading-snug line-clamp-2">
                                {p.name}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1.5 border-t border-[#8D996E]/12">
                            <span className="text-sm font-bold text-[#8D996E]">
                              {formatCop(p.sale_price_cop)}
                            </span>
                            {inCart ? (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#8D996E] text-[#151D14]">
                                {inCart.qty} en caja
                              </span>
                            ) : (
                              <span className={`text-[11px] ${muted}`}>+ Sumar</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Carrito / Caja registradora */}
              <div className="xl:col-span-5 space-y-4">
                {lastReceipt && (
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-emerald-500">
                        ¡Venta {lastReceipt.receipt_no} confirmada! ({formatCop(lastReceipt.total_cop)})
                      </p>
                      <button
                        type="button"
                        onClick={() => setLastReceipt(null)}
                        className="text-emerald-500/70 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyReceipt(lastReceipt)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      {copiedId === lastReceipt.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Recibo copiado para WhatsApp
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copiar recibo para WhatsApp
                        </>
                      )}
                    </button>
                  </div>
                )}

                <form
                  onSubmit={handleCompleteSale}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-[#A45D41]" />
                      Caja rápida ({cart.reduce((a, l) => a + l.qty, 0)} ítems)
                    </p>
                    {cart.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCart([])}
                        className="text-xs text-red-400 hover:underline cursor-pointer"
                      >
                        Vaciar
                      </button>
                    )}
                  </div>

                  {cart.length === 0 ? (
                    <div className={`p-6 rounded-xl border text-center text-xs ${subSurface} ${muted}`}>
                      Toca cualquier producto de la izquierda para agregarlo a la venta.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {cart.map((l) => (
                        <div
                          key={l.product.id}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${subSurface}`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">
                              {l.product.name}
                            </p>
                            <p className={`text-[11px] ${muted}`}>
                              {formatCop(l.product.sale_price_cop)} c/u
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCartQty(l.product.id, -1)}
                              className={`p-1 rounded-md border cursor-pointer ${surface}`}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-semibold w-5 text-center">
                              {l.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(l.product.id, 1)}
                              className={`p-1 rounded-md border cursor-pointer ${surface}`}
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#8D996E]/12">
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value)}
                      className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(SHOP_CHANNEL_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          Punto: {v}
                        </option>
                      ))}
                    </select>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(SHOP_PAYMENT_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nombre cliente / huésped"
                      className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="number"
                      min="0"
                      value={discountCop}
                      onChange={(e) => setDiscountCop(e.target.value)}
                      placeholder="Descuento (COP, opcional)"
                      className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                  </div>

                  <input
                    type="text"
                    value={saleNotes}
                    onChange={(e) => setSaleNotes(e.target.value)}
                    placeholder="Notas (ej. Regalo aniversario, entrega en Chalet Bruma)"
                    className={`w-full px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                  />

                  <div className="space-y-1 pt-2 border-t border-[#8D996E]/12 text-xs">
                    <div className="flex justify-between">
                      <span className={muted}>Subtotal</span>
                      <span>{formatCop(cartSubtotal)}</span>
                    </div>
                    {safeDiscount > 0 && (
                      <div className="flex justify-between text-amber-500">
                        <span>Descuento</span>
                        <span>-{formatCop(safeDiscount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-bold pt-1">
                      <span>Total a cobrar</span>
                      <span className="text-[#8D996E]">{formatCop(cartTotal)}</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={saving || cart.length === 0}
                    className="w-full py-3 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-sm font-semibold cursor-pointer disabled:opacity-45"
                  >
                    {saving ? "Registrando venta..." : "Confirmar venta"}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ===================== TAB 2: CATÁLOGO E INVENTARIO ===================== */}
          {tab === "catalog" && (
            <div className="space-y-4">
              {user.canManageOperations && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (showProdForm) resetProdForm();
                      else setShowProdForm(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                  >
                    {showProdForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {showProdForm ? "Cerrar formulario" : "Nuevo producto"}
                  </button>
                </div>
              )}

              {showProdForm && user.canManageOperations && (
                <form
                  onSubmit={handleSaveProduct}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <p className="text-sm font-semibold">
                    {editingProdId ? "Editar producto" : "Crear producto de tienda / boutique"}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      placeholder="Nombre (ej. Bolso cuero y cabuya)"
                      className={`sm:col-span-2 px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={pSku}
                      onChange={(e) => setPSku(e.target.value)}
                      placeholder="SKU / Código (ej. PAZ-BOL-01)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={pCat}
                      onChange={(e) => setPCat(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(SHOP_CATEGORY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <select
                      value={pLoc}
                      onChange={(e) => setPLoc(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(SHOP_LOCATION_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          Exhibición: {v}
                        </option>
                      ))}
                    </select>
                    <select
                      value={pOwn}
                      onChange={(e) =>
                        setPOwn(e.target.value as "propio" | "consignacion")
                      }
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="propio">Inventario propio</option>
                      <option value="consignacion">En consignación (artesano/aliado)</option>
                    </select>
                    <input
                      type="text"
                      value={pSup}
                      onChange={(e) => setPSup(e.target.value)}
                      placeholder="Artesano / Proveedor"
                      className={`sm:col-span-2 px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <div>
                      <label className={`block text-[11px] mb-1 ${muted}`}>
                        Precio de venta (COP)
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={pPrice}
                        onChange={(e) => setPPrice(e.target.value)}
                        placeholder="Ej. 120000"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[11px] mb-1 ${muted}`}>
                        Costo / Pago aliado (COP)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={pCost}
                        onChange={(e) => setPCost(e.target.value)}
                        placeholder="Ej. 65000"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[11px] mb-1 ${muted}`}>
                        Stock actual (und)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={pStock}
                        onChange={(e) => setPStock(e.target.value)}
                        placeholder="0"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-[11px] mb-1 ${muted}`}>
                        Alerta stock mínimo
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={pMinStock}
                        onChange={(e) => setPMinStock(e.target.value)}
                        placeholder="2"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs ${inputCls}`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <input
                      type="text"
                      value={pDesc}
                      onChange={(e) => setPDesc(e.target.value)}
                      placeholder="Descripción corta (materiales, aromas, presentación...)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <label
                      className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed text-xs cursor-pointer hover:border-[#8D996E] ${subSurface}`}
                    >
                      {pPhoto ? (
                        <ImageIcon className="w-4 h-4 text-[#8D996E]" />
                      ) : (
                        <Upload className="w-4 h-4 text-[#8D996E]" />
                      )}
                      <span className="truncate">
                        {pPhoto ? pPhoto.name : "Subir foto del producto (opcional)"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => setPPhoto(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={resetProdForm}
                      className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                    >
                      {editingProdId ? "Guardar cambios" : "Crear producto"}
                    </button>
                  </div>
                </form>
              )}

              {/* Modal inline de reposición */}
              {restockProd && (
                <form
                  onSubmit={handleSubmitRestock}
                  className={`rounded-2xl border border-[#8D996E]/40 p-5 space-y-3 ${surface}`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">
                      Ingresar mercancía: {restockProd.name}
                    </p>
                    <button
                      type="button"
                      onClick={() => setRestockProd(null)}
                      className="cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="number"
                      min="1"
                      required
                      value={restockQty}
                      onChange={(e) => setRestockQty(e.target.value)}
                      placeholder="Unidades que ingresan"
                      className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="number"
                      min="0"
                      value={restockCost}
                      onChange={(e) => setRestockCost(e.target.value)}
                      placeholder={`Costo unitario (actual: ${restockProd.cost_cop ?? 0})`}
                      className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={restockReason}
                      onChange={(e) => setRestockReason(e.target.value)}
                      placeholder="Nota (ej. Lote nuevo artesano)"
                      className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRestockProd(null)}
                      className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                    >
                      Sumar al inventario
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2.5">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className={`rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${surface}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <ProductThumb product={p} isLight={isLight} size="sm" />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold">{p.name}</p>
                          {p.sku && (
                            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${subSurface} ${muted}`}>
                              {p.sku}
                            </span>
                          )}
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#8D996E]/15 text-[#8D996E] font-medium">
                            {SHOP_CATEGORY_LABELS[p.category] || p.category}
                          </span>
                          {p.ownership === "consignacion" && (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#A45D41]/15 text-[#A45D41] font-medium">
                              Consignación
                            </span>
                          )}
                        </div>
                        <div className={`flex flex-wrap gap-x-3 gap-y-0.5 text-xs ${muted}`}>
                          <span>
                            Exhibición: <strong>{SHOP_LOCATION_LABELS[p.location] || p.location}</strong>
                          </span>
                          <span>
                            PVP: <strong className="text-current">{formatCop(p.sale_price_cop)}</strong>
                          </span>
                          {p.cost_cop !== null && (
                            <span>
                              Costo: {formatCop(p.cost_cop)} · Margen:{" "}
                              <strong className="text-emerald-500">{p.margin_pct}%</strong>
                            </span>
                          )}
                          {p.supplier_name && <span>· {p.supplier_name}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 self-end lg:self-center shrink-0">
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                          p.stock <= 0
                            ? "bg-red-500/15 text-red-400"
                            : p.is_low_stock
                            ? "bg-amber-500/15 text-amber-500"
                            : "bg-emerald-500/15 text-emerald-500"
                        }`}
                      >
                        Stock: {p.stock}
                      </span>

                      {user.canManageOperations && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRestockProd(p);
                              setRestockCost(
                                p.cost_cop !== null ? String(p.cost_cop) : ""
                              );
                            }}
                            title="Ingresar mercancía"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#8D996E]/15 text-[#8D996E] text-xs font-semibold cursor-pointer"
                          >
                            <PackagePlus className="w-3.5 h-3.5" /> + Stock
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEditProd(p)}
                            className={`p-1.5 rounded-lg border cursor-pointer ${subSurface}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===================== TAB 3: VENTAS Y CIERRE DE CAJA ===================== */}
          {tab === "sales" && (
            <div className="space-y-6">
              {summary && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className={`rounded-2xl border p-4 space-y-2.5 ${surface}`}>
                    <p className="text-xs font-semibold">Cierre del mes por medio de pago</p>
                    {Object.keys(summary.byPaymentMethod).length === 0 ? (
                      <p className={`text-xs ${muted}`}>Sin ventas este mes.</p>
                    ) : (
                      Object.entries(summary.byPaymentMethod).map(([k, val]) => (
                        <div key={k} className="flex justify-between text-xs">
                          <span className={muted}>
                            {SHOP_PAYMENT_LABELS[k] || k}
                          </span>
                          <span className="font-semibold">{formatCop(val)}</span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className={`rounded-2xl border p-4 space-y-2.5 ${surface}`}>
                    <p className="text-xs font-semibold">Ventas por punto (Restaurante / Chalets)</p>
                    {Object.keys(summary.byChannel).length === 0 ? (
                      <p className={`text-xs ${muted}`}>Sin ventas este mes.</p>
                    ) : (
                      Object.entries(summary.byChannel).map(([k, val]) => (
                        <div key={k} className="flex justify-between text-xs">
                          <span className={muted}>
                            {SHOP_CHANNEL_LABELS[k] || k}
                          </span>
                          <span className="font-semibold">{formatCop(val)}</span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className={`rounded-2xl border p-4 space-y-2.5 ${surface}`}>
                    <p className="text-xs font-semibold">Más vendidos del mes</p>
                    {summary.topProducts.length === 0 ? (
                      <p className={`text-xs ${muted}`}>Sin datos aún.</p>
                    ) : (
                      summary.topProducts.map((tp) => (
                        <div key={tp.name} className="flex justify-between gap-2 text-xs">
                          <span className={`truncate ${muted}`}>
                            {tp.qty}x {tp.name}
                          </span>
                          <span className="font-semibold shrink-0">
                            {formatCop(tp.revenue)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Liquidación de Consignaciones (solo Sandra y Sergio) */}
              {summary && summary.consignmentSummary.length > 0 && (
                <div className={`rounded-2xl border p-5 space-y-3 ${surface}`}>
                  <p className="text-sm font-semibold">
                    Liquidación de consignaciones del mes (artesanos y aliados)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
                    {summary.consignmentSummary.map((c) => (
                      <div key={c.supplier} className={`p-3.5 rounded-xl border ${subSurface}`}>
                        <p className="text-xs font-semibold">{c.supplier}</p>
                        <p className={`text-[11px] mt-1 ${muted}`}>
                          {c.units} und. vendidas · Ventas: {formatCop(c.salesCop)}
                        </p>
                        <p className="text-xs font-bold text-[#A45D41] mt-1">
                          Por liquidar: {formatCop(c.payoutCop)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Historial de facturas / recibos */}
              <div className="space-y-3">
                {sales.length === 0 ? (
                  <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
                    Aún no hay ventas registradas en la tienda.
                  </div>
                ) : (
                  sales.map((s) => (
                    <div
                      key={s.id}
                      className={`rounded-2xl border p-4 space-y-3 ${surface} ${
                        s.status === "anulada" ? "opacity-55" : ""
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#8D996E]/15 text-[#8D996E]">
                              {s.receipt_no}
                            </span>
                            <p className="text-sm font-semibold">{s.customer_name}</p>
                            {s.status === "anulada" && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500/15 text-red-400">
                                Anulada
                              </span>
                            )}
                          </div>
                          <p className={`text-xs mt-0.5 ${muted}`}>
                            {formatDateTimeBogota(s.created_at)} ·{" "}
                            {SHOP_CHANNEL_LABELS[s.channel] || s.channel} ·{" "}
                            {SHOP_PAYMENT_LABELS[s.payment_method] || s.payment_method} ·
                            Vendedor: {s.seller_name}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <div className="text-right">
                            <p className="text-sm font-bold">{formatCop(s.total_cop)}</p>
                            {s.profit_cop !== null && s.status !== "anulada" && (
                              <p className="text-[10px] text-emerald-500">
                                Utilidad: {formatCop(s.profit_cop)}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopyReceipt(s)}
                            title="Copiar recibo para WhatsApp"
                            className={`p-2 rounded-lg border cursor-pointer ${subSurface}`}
                          >
                            {copiedId === s.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {user.canManageOperations && s.status !== "anulada" && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleVoidSale(s)}
                              title="Anular venta y devolver inventario"
                              className="p-2 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {s.items.map((it, idx) => (
                          <span
                            key={idx}
                            className={`text-xs px-2.5 py-1 rounded-lg border ${subSurface}`}
                          >
                            {it.qty}x {it.productName} ({formatCop(it.lineTotalCop)})
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ===================== TAB 4: KARDEX DE TIENDA ===================== */}
          {tab === "kardex" && (
            <div className={`rounded-2xl border overflow-hidden ${surface}`}>
              <div className="px-5 py-3.5 border-b border-[#8D996E]/12 flex items-center justify-between">
                <p className="text-sm font-semibold">Kardex de movimientos de tienda</p>
                <span className={`text-xs ${muted}`}>{movements.length} registros</span>
              </div>
              {movements.length === 0 ? (
                <p className={`p-8 text-center text-xs ${muted}`}>
                  Aún no hay movimientos registrados.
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
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 p-1 rounded-md ${
                              isIn
                                ? "bg-emerald-500/15 text-emerald-500"
                                : "bg-[#A45D41]/15 text-[#A45D41]"
                            }`}
                          >
                            {isIn ? (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <div>
                            <p className="text-xs font-semibold">
                              {m.product_name}{" "}
                              <span
                                className={
                                  isIn ? "text-emerald-500" : "text-[#A45D41]"
                                }
                              >
                                ({isIn ? "+" : ""}
                                {m.qty_delta} und)
                              </span>
                            </p>
                            <p className={`text-[11px] ${muted}`}>
                              <Bold text={m.reason} /> · {m.actor_name}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          {m.total_cop > 0 && (
                            <p className="text-xs font-semibold">
                              {formatCop(m.total_cop)}
                            </p>
                          )}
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
          )}
        </>
      )}
    </div>
  );
}
