const SUPERADMIN_EMAIL = "sandra@pazionart.com";

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function toHex(u8) {
  return Array.from(u8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function makeId(prefix) {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return prefix + "_" + toHex(bytes);
}

function safeJsonParse(raw, fallback) {
  try {
    const p = JSON.parse(String(raw || ""));
    return p ?? fallback;
  } catch {
    return fallback;
  }
}

function sanitizeFileName(name) {
  const clean = String(name || "foto")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return clean.slice(0, 120) || "foto";
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  );
  return toHex(new Uint8Array(buf));
}

async function authenticate(request, env) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    "SELECT u.id, u.email, u.name, u.role, u.disabled, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND u.disabled = 0 LIMIT 1"
  )
    .bind(tokenHash)
    .first();
  if (!row || row.expires_at < now) return null;
  const email = String(row.email || "").toLowerCase();
  const isSandra = email === SUPERADMIN_EMAIL && row.role === "superadmin";
  return {
    id: row.id,
    email,
    name: row.name,
    role: row.role,
    canManageOperations: isSandra || row.role === "admin",
  };
}

async function logAudit(env, actor, { action, category, targetLabel = "", details = "" }) {
  try {
    await env.DB.prepare(
      "INSERT INTO audit_logs (id, actor_id, actor_name, actor_email, action, category, target_label, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
      .bind(
        makeId("aud"),
        actor.id,
        actor.name,
        actor.email,
        action,
        category,
        String(targetLabel).slice(0, 180),
        String(details).slice(0, 400),
        new Date().toISOString()
      )
      .run();
  } catch {}
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  if (request.method === "GET" && url.pathname === "/api/shop/health") {
    return json({ ok: true, service: "pazionart-pages-shop" }, 200);
  }

  // 1. OVERVIEW (Products, Sales, Cash Close, Consignments, Kardex)
  if (request.method === "GET" && url.pathname === "/api/shop/overview") {
    try {
      const authUser = await authenticate(request, env);
      if (!authUser) return json({ ok: false, error: "No autenticado." }, 401);
      const canSeeCosts = Boolean(authUser.canManageOperations);

      const [prodRes, salesRes, movRes] = await Promise.all([
        env.DB.prepare(
          "SELECT * FROM shop_products WHERE active = 1 ORDER BY category ASC, name ASC"
        ).all(),
        env.DB.prepare(
          "SELECT * FROM shop_sales ORDER BY created_at DESC LIMIT 120"
        ).all(),
        env.DB.prepare(
          "SELECT * FROM shop_movements ORDER BY created_at DESC LIMIT 120"
        ).all(),
      ]);

      const rawProducts = prodRes.results || [];
      let inventoryRetailValueCop = 0;
      let inventoryCostValueCop = 0;
      let lowStockCount = 0;

      const products = rawProducts.map((p) => {
        const stock = Number(p.stock || 0);
        const minStock = Number(p.min_stock || 0);
        const price = Number(p.sale_price_cop || 0);
        const cost = Number(p.cost_cop || 0);
        const profitUnit = price - cost;
        const marginPct =
          price > 0 ? Number(((profitUnit / price) * 100).toFixed(1)) : 0;
        const isLow = stock <= minStock;
        if (isLow) lowStockCount++;
        inventoryRetailValueCop += stock * price;
        inventoryCostValueCop += stock * cost;

        return {
          id: p.id,
          sku: p.sku || "",
          name: p.name,
          category: p.category,
          location: p.location,
          ownership: p.ownership || "propio",
          supplier_name: p.supplier_name || "",
          sale_price_cop: price,
          cost_cop: canSeeCosts ? cost : null,
          profit_unit_cop: canSeeCosts ? profitUnit : null,
          margin_pct: canSeeCosts ? marginPct : null,
          stock,
          min_stock: minStock,
          is_low_stock: isLow,
          has_photo: Boolean(p.photo_r2_key),
          description: p.description || "",
          updated_at: p.updated_at,
        };
      });

      const todayBog = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Bogota",
      }).format(new Date());
      const monthPrefix = todayBog.slice(0, 7);

      let todaySalesCop = 0;
      let todayOrders = 0;
      let monthSalesCop = 0;
      let monthProfitCop = 0;
      let monthOrders = 0;
      const byPaymentMethod = {};
      const byChannel = {};
      const productQtyMap = new Map();
      const consignmentBySupplier = new Map();

      const sales = (salesRes.results || []).map((s) => {
        const items = safeJsonParse(s.items_json, []);
        const isCompleted = s.status !== "anulada";
        if (isCompleted && s.sale_date === todayBog) {
          todaySalesCop += Number(s.total_cop || 0);
          todayOrders++;
        }
        if (isCompleted && String(s.sale_date || "").startsWith(monthPrefix)) {
          monthSalesCop += Number(s.total_cop || 0);
          monthProfitCop += Number(s.profit_cop || 0);
          monthOrders++;
          byPaymentMethod[s.payment_method] =
            (byPaymentMethod[s.payment_method] || 0) + Number(s.total_cop || 0);
          byChannel[s.channel] =
            (byChannel[s.channel] || 0) + Number(s.total_cop || 0);
          for (const it of Array.isArray(items) ? items : []) {
            const prev = productQtyMap.get(it.productName) || {
              name: it.productName,
              qty: 0,
              revenue: 0,
            };
            prev.qty += Number(it.qty || 0);
            prev.revenue += Number(it.lineTotalCop || 0);
            productQtyMap.set(it.productName, prev);

            if (it.ownership === "consignacion") {
              const sup = it.supplierName || "Aliado sin nombre";
              const cPrev = consignmentBySupplier.get(sup) || {
                supplier: sup,
                units: 0,
                salesCop: 0,
                payoutCop: 0,
              };
              cPrev.units += Number(it.qty || 0);
              cPrev.salesCop += Number(it.lineTotalCop || 0);
              cPrev.payoutCop += Number(it.lineCostCop || 0);
              consignmentBySupplier.set(sup, cPrev);
            }
          }
        }

        return {
          id: s.id,
          receipt_no: s.receipt_no,
          sale_date: s.sale_date,
          channel: s.channel,
          payment_method: s.payment_method,
          customer_name: s.customer_name || "",
          customer_contact: s.customer_contact || "",
          subtotal_cop: Number(s.subtotal_cop || 0),
          discount_cop: Number(s.discount_cop || 0),
          total_cop: Number(s.total_cop || 0),
          cost_cop: canSeeCosts ? Number(s.cost_cop || 0) : null,
          profit_cop: canSeeCosts ? Number(s.profit_cop || 0) : null,
          items: (Array.isArray(items) ? items : []).map((it) => ({
            ...it,
            unitCostCop: canSeeCosts ? it.unitCostCop : undefined,
            lineCostCop: canSeeCosts ? it.lineCostCop : undefined,
          })),
          status: s.status,
          notes: s.notes || "",
          seller_name: s.seller_name,
          created_at: s.created_at,
        };
      });

      const topProducts = Array.from(productQtyMap.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 6);

      const consignmentSummary = canSeeCosts
        ? Array.from(consignmentBySupplier.values())
        : [];

      return json(
        {
          ok: true,
          summary: {
            todaySalesCop,
            todayOrders,
            monthSalesCop,
            monthProfitCop: canSeeCosts ? monthProfitCop : null,
            monthOrders,
            inventoryRetailValueCop,
            inventoryCostValueCop: canSeeCosts ? inventoryCostValueCop : null,
            lowStockCount,
            totalProducts: products.length,
            byPaymentMethod,
            byChannel,
            topProducts,
            consignmentSummary,
          },
          products,
          sales,
          movements: movRes.results || [],
        },
        200
      );
    } catch (err) {
      return json(
        { ok: false, error: "Error cargando tienda y ventas: " + String(err) },
        500
      );
    }
  }

  // 2. SEED STARTER CATALOG (optional 1-click)
  if (request.method === "POST" && url.pathname === "/api/shop/seed-starter") {
    try {
      const authUser = await authenticate(request, env);
      if (!authUser) return json({ ok: false, error: "No autenticado." }, 401);
      if (!authUser.canManageOperations)
        return json({ ok: false, error: "Solo Sandra o Sergio." }, 403);

      const existing = await env.DB.prepare(
        "SELECT COUNT(*) AS c FROM shop_products WHERE active = 1"
      ).first();
      if (Number(existing?.c || 0) > 0) {
        return json(
          { ok: false, error: "Ya tienes productos en el catálogo." },
          400
        );
      }

      const nowIso = new Date().toISOString();
      const items = [
        [
          "PAZ-BOL-01",
          "Bolso artesanal en cuero y cabuya",
          "bolsos",
          "restaurante",
          "consignacion",
          "Taller Cuero Santa Elena",
          185000,
          110000,
          6,
          2,
          "Hecho a mano por artesanos locales.",
        ],
        [
          "PAZ-COL-01",
          "Colonia Bosque de Niebla 100ml",
          "colonias",
          "todos",
          "propio",
          "Esencias Botánicas",
          98000,
          42000,
          10,
          3,
          "Aroma insignia de Pazionart con cedro y pino.",
        ],
        [
          "PAZ-BIL-01",
          "Billetera minimalista en cuero",
          "billeteras",
          "restaurante",
          "consignacion",
          "Taller Cuero Santa Elena",
          115000,
          68000,
          8,
          2,
          "Cuero natural grabado con símbolo Pazionart.",
        ],
        [
          "PAZ-DEC-01",
          "Vela aromática Pino & Madera",
          "decoracion",
          "susurros",
          "propio",
          "Cerería Artesanal",
          58000,
          24000,
          12,
          4,
          "Cera de soya natural exhibida en chalets.",
        ],
        [
          "PAZ-CAF-01",
          "Café de Origen Santa Elena 340g",
          "gourmet",
          "todos",
          "propio",
          "Finca Cafetera Local",
          45000,
          22000,
          15,
          5,
          "Tueste medio en grano o molido.",
        ],
        [
          "PAZ-DEC-02",
          "Set portavasos madera tallada x4",
          "decoracion",
          "aroma",
          "propio",
          "Carpintería Local",
          65000,
          28000,
          7,
          2,
          "Madera nativa con acabado natural.",
        ],
      ];

      for (const [
        sku,
        name,
        cat,
        loc,
        own,
        sup,
        price,
        cost,
        stock,
        minS,
        desc,
      ] of items) {
        await env.DB.prepare(
          "INSERT INTO shop_products (id, sku, name, category, location, ownership, supplier_name, sale_price_cop, cost_cop, stock, min_stock, description, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)"
        )
          .bind(
            makeId("prd"),
            sku,
            name,
            cat,
            loc,
            own,
            sup,
            price,
            cost,
            stock,
            minS,
            desc,
            nowIso,
            nowIso
          )
          .run();
      }
      return json({ ok: true }, 201);
    } catch {
      return json(
        { ok: false, error: "No se pudo cargar el catálogo base." },
        500
      );
    }
  }

  // 3. CREATE PRODUCT
  if (request.method === "POST" && url.pathname === "/api/shop/products") {
    try {
      const authUser = await authenticate(request, env);
      if (!authUser) return json({ ok: false, error: "No autenticado." }, 401);
      if (!authUser.canManageOperations) {
        return json(
          { ok: false, error: "Solo Sandra o Sergio pueden crear productos." },
          403
        );
      }

      const contentType = request.headers.get("Content-Type") || "";
      const validCats = [
        "bolsos",
        "colonias",
        "decoracion",
        "billeteras",
        "gourmet",
        "textiles",
        "amenidades",
        "otros",
      ];
      const validLocs = [
        "restaurante",
        "susurros",
        "aroma",
        "bruma",
        "bodega",
        "todos",
      ];

      let fields = {};
      let photoFile = null;
      if (contentType.includes("multipart/form-data")) {
        const form = await request.formData();
        fields = {
          sku: form.get("sku"),
          name: form.get("name"),
          category: form.get("category"),
          location: form.get("location"),
          ownership: form.get("ownership"),
          supplierName: form.get("supplierName"),
          salePriceCop: form.get("salePriceCop"),
          costCop: form.get("costCop"),
          stock: form.get("stock"),
          minStock: form.get("minStock"),
          description: form.get("description"),
        };
        const f = form.get("photo");
        if (f && typeof f !== "string" && f.size > 0) photoFile = f;
      } else {
        fields = (await request.json().catch(() => ({}))) || {};
      }

      const name = String(fields.name || "").trim().slice(0, 120);
      if (!name) {
        return json(
          { ok: false, error: "Escribe el nombre del producto." },
          400
        );
      }
      const sku = String(fields.sku || "").trim().toUpperCase().slice(0, 40);
      const category = validCats.includes(String(fields.category))
        ? String(fields.category)
        : "decoracion";
      const location = validLocs.includes(String(fields.location))
        ? String(fields.location)
        : "restaurante";
      const ownership =
        fields.ownership === "consignacion" ? "consignacion" : "propio";
      const supplierName = String(fields.supplierName || "").trim().slice(0, 100);
      const salePriceCop = Math.max(0, Math.round(Number(fields.salePriceCop) || 0));
      const costCop = Math.max(0, Math.round(Number(fields.costCop) || 0));
      const stock = Math.max(0, Math.round(Number(fields.stock) || 0));
      const minStock = Math.max(0, Math.round(Number(fields.minStock) || 2));
      const description = String(fields.description || "").trim().slice(0, 400);

      const id = makeId("prd");
      let photoR2Key = null;
      let photoMime = "";
      if (photoFile) {
        if (photoFile.size > 10 * 1024 * 1024) {
          return json({ ok: false, error: "La foto supera 10 MB." }, 400);
        }
        const safeName = sanitizeFileName(photoFile.name);
        photoR2Key = "shop/" + id + "/" + safeName;
        photoMime = photoFile.type || "image/jpeg";
        await env.FILES.put(photoR2Key, await photoFile.arrayBuffer(), {
          httpMetadata: { contentType: photoMime },
        });
      }

      const nowIso = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO shop_products (id, sku, name, category, location, ownership, supplier_name, sale_price_cop, cost_cop, stock, min_stock, photo_r2_key, photo_mime, description, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)"
      )
        .bind(
          id,
          sku,
          name,
          category,
          location,
          ownership,
          supplierName,
          salePriceCop,
          costCop,
          stock,
          minStock,
          photoR2Key,
          photoMime,
          description,
          nowIso,
          nowIso
        )
        .run();

      if (stock > 0) {
        await env.DB.prepare(
          "INSERT INTO shop_movements (id, movement_type, product_id, product_name, qty_delta, unit_cost_cop, total_cop, reason, actor_id, actor_name, created_at) VALUES (?, 'reposicion', ?, ?, ?, ?, ?, 'Inventario inicial', ?, ?, ?)"
        )
          .bind(
            makeId("smv"),
            id,
            name,
            stock,
            costCop,
            stock * costCop,
            authUser.id,
            authUser.name,
            nowIso
          )
          .run();
      }
      return json({ ok: true, id }, 201);
    } catch {
      return json({ ok: false, error: "No se pudo crear el producto." }, 500);
    }
  }

  // 4. PRODUCT PHOTO
  const shopPhotoMatch = url.pathname.match(
    /^\/api\/shop\/products\/([A-Za-z0-9_-]+)\/photo$/
  );
  if (request.method === "GET" && shopPhotoMatch) {
    try {
      const authUser = await authenticate(request, env);
      if (!authUser) return json({ ok: false, error: "No autenticado." }, 401);
      const row = await env.DB.prepare(
        "SELECT photo_r2_key, photo_mime FROM shop_products WHERE id = ? LIMIT 1"
      )
        .bind(shopPhotoMatch[1])
        .first();
      if (!row || !row.photo_r2_key)
        return json({ ok: false, error: "Sin foto." }, 404);
      const obj = await env.FILES.get(row.photo_r2_key);
      if (!obj) return json({ ok: false, error: "Foto no disponible." }, 404);
      return new Response(obj.body, {
        status: 200,
        headers: {
          "Content-Type": row.photo_mime || "image/jpeg",
          "Cache-Control": "private, max-age=300",
        },
      });
    } catch {
      return json({ ok: false, error: "Error cargando foto." }, 500);
    }
  }

  // 5. RESTOCK PRODUCT
  const shopRestockMatch = url.pathname.match(
    /^\/api\/shop\/products\/([A-Za-z0-9_-]+)\/restock$/
  );
  if (request.method === "POST" && shopRestockMatch) {
    try {
      const authUser = await authenticate(request, env);
      if (!authUser) return json({ ok: false, error: "No autenticado." }, 401);
      if (!authUser.canManageOperations)
        return json({ ok: false, error: "No autorizado." }, 403);
      const prod = await env.DB.prepare(
        "SELECT * FROM shop_products WHERE id = ? LIMIT 1"
      )
        .bind(shopRestockMatch[1])
        .first();
      if (!prod)
        return json({ ok: false, error: "Producto no encontrado." }, 404);

      const body = await request.json().catch(() => null);
      const qty = Math.max(1, Math.round(Number(body?.qty) || 0));
      const unitCost =
        body?.unitCostCop !== undefined && Number(body.unitCostCop) >= 0
          ? Math.round(Number(body.unitCostCop))
          : Number(prod.cost_cop || 0);
      const reason =
        String(body?.reason || "").trim().slice(0, 200) ||
        "Entrada de mercancía";

      const oldStock = Math.max(0, Number(prod.stock || 0));
      const oldCost = Math.max(0, Number(prod.cost_cop || 0));
      const newStock = oldStock + qty;
      const newAvgCost =
        newStock > 0
          ? Math.round((oldStock * oldCost + qty * unitCost) / newStock)
          : unitCost;
      const nowIso = new Date().toISOString();

      await env.DB.prepare(
        "UPDATE shop_products SET stock = ?, cost_cop = ?, updated_at = ? WHERE id = ?"
      )
        .bind(newStock, newAvgCost, nowIso, prod.id)
        .run();

      await env.DB.prepare(
        "INSERT INTO shop_movements (id, movement_type, product_id, product_name, qty_delta, unit_cost_cop, total_cop, reason, actor_id, actor_name, created_at) VALUES (?, 'reposicion', ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
        .bind(
          makeId("smv"),
          prod.id,
          prod.name,
          qty,
          unitCost,
          qty * unitCost,
          reason,
          authUser.id,
          authUser.name,
          nowIso
        )
        .run();

      return json({ ok: true, newStock, newAvgCost }, 200);
    } catch {
      return json({ ok: false, error: "No se pudo ingresar stock." }, 500);
    }
  }

  // 6. UPDATE / DELETE PRODUCT
  const shopProdMatch = url.pathname.match(
    /^\/api\/shop\/products\/([A-Za-z0-9_-]+)$/
  );
  if (request.method === "PATCH" && shopProdMatch) {
    try {
      const authUser = await authenticate(request, env);
      if (!authUser) return json({ ok: false, error: "No autenticado." }, 401);
      if (!authUser.canManageOperations)
        return json({ ok: false, error: "No autorizado." }, 403);
      const existing = await env.DB.prepare(
        "SELECT * FROM shop_products WHERE id = ? LIMIT 1"
      )
        .bind(shopProdMatch[1])
        .first();
      if (!existing)
        return json({ ok: false, error: "Producto no encontrado." }, 404);

      const contentType = request.headers.get("Content-Type") || "";
      let fields = {};
      let photoFile = null;
      if (contentType.includes("multipart/form-data")) {
        const form = await request.formData();
        fields = {
          sku: form.get("sku"),
          name: form.get("name"),
          category: form.get("category"),
          location: form.get("location"),
          ownership: form.get("ownership"),
          supplierName: form.get("supplierName"),
          salePriceCop: form.get("salePriceCop"),
          costCop: form.get("costCop"),
          stock: form.get("stock"),
          minStock: form.get("minStock"),
          description: form.get("description"),
        };
        const f = form.get("photo");
        if (f && typeof f !== "string" && f.size > 0) photoFile = f;
      } else {
        fields = (await request.json().catch(() => ({}))) || {};
      }

      const nextName =
        fields.name !== undefined
          ? String(fields.name).trim().slice(0, 120)
          : existing.name;
      const nextSku =
        fields.sku !== undefined
          ? String(fields.sku).trim().toUpperCase().slice(0, 40)
          : existing.sku;
      const nextCat =
        fields.category !== undefined
          ? String(fields.category)
          : existing.category;
      const nextLoc =
        fields.location !== undefined
          ? String(fields.location)
          : existing.location;
      const nextOwn =
        fields.ownership === "consignacion"
          ? "consignacion"
          : fields.ownership === "propio"
          ? "propio"
          : existing.ownership;
      const nextSup =
        fields.supplierName !== undefined
          ? String(fields.supplierName).trim().slice(0, 100)
          : existing.supplier_name;
      const nextPrice =
        fields.salePriceCop !== undefined
          ? Math.max(0, Math.round(Number(fields.salePriceCop) || 0))
          : existing.sale_price_cop;
      const nextCost =
        fields.costCop !== undefined
          ? Math.max(0, Math.round(Number(fields.costCop) || 0))
          : existing.cost_cop;
      const nextStock =
        fields.stock !== undefined
          ? Math.max(0, Math.round(Number(fields.stock) || 0))
          : existing.stock;
      const nextMin =
        fields.minStock !== undefined
          ? Math.max(0, Math.round(Number(fields.minStock) || 0))
          : existing.min_stock;
      const nextDesc =
        fields.description !== undefined
          ? String(fields.description).trim().slice(0, 400)
          : existing.description;

      let photoR2Key = existing.photo_r2_key;
      let photoMime = existing.photo_mime || "";
      if (photoFile) {
        if (existing.photo_r2_key)
          await env.FILES.delete(existing.photo_r2_key).catch(() => {});
        const safeName = sanitizeFileName(photoFile.name);
        photoR2Key = "shop/" + existing.id + "/" + Date.now() + "_" + safeName;
        photoMime = photoFile.type || "image/jpeg";
        await env.FILES.put(photoR2Key, await photoFile.arrayBuffer(), {
          httpMetadata: { contentType: photoMime },
        });
      }

      const nowIso = new Date().toISOString();
      await env.DB.prepare(
        "UPDATE shop_products SET sku = ?, name = ?, category = ?, location = ?, ownership = ?, supplier_name = ?, sale_price_cop = ?, cost_cop = ?, stock = ?, min_stock = ?, photo_r2_key = ?, photo_mime = ?, description = ?, updated_at = ? WHERE id = ?"
      )
        .bind(
          nextSku,
          nextName || existing.name,
          nextCat,
          nextLoc,
          nextOwn,
          nextSup,
          nextPrice,
          nextCost,
          nextStock,
          nextMin,
          photoR2Key,
          photoMime,
          nextDesc,
          nowIso,
          existing.id
        )
        .run();

      const delta = nextStock - Number(existing.stock || 0);
      if (delta !== 0) {
        await env.DB.prepare(
          "INSERT INTO shop_movements (id, movement_type, product_id, product_name, qty_delta, unit_cost_cop, total_cop, reason, actor_id, actor_name, created_at) VALUES (?, 'ajuste', ?, ?, ?, ?, ?, 'Ajuste manual de inventario', ?, ?, ?)"
        )
          .bind(
            makeId("smv"),
            existing.id,
            nextName || existing.name,
            delta,
            nextCost,
            Math.abs(delta) * nextCost,
            authUser.id,
            authUser.name,
            nowIso
          )
          .run();
      }
      return json({ ok: true }, 200);
    } catch {
      return json(
        { ok: false, error: "No se pudo actualizar el producto." },
        500
      );
    }
  }

  if (request.method === "DELETE" && shopProdMatch) {
    try {
      const authUser = await authenticate(request, env);
      if (!authUser) return json({ ok: false, error: "No autenticado." }, 401);
      if (!authUser.canManageOperations)
        return json({ ok: false, error: "No autorizado." }, 403);
      const existing = await env.DB.prepare(
        "SELECT photo_r2_key FROM shop_products WHERE id = ? LIMIT 1"
      )
        .bind(shopProdMatch[1])
        .first();
      if (existing?.photo_r2_key)
        await env.FILES.delete(existing.photo_r2_key).catch(() => {});
      await env.DB.prepare("UPDATE shop_products SET active = 0 WHERE id = ?")
        .bind(shopProdMatch[1])
        .run();
      return json({ ok: true }, 200);
    } catch {
      return json(
        { ok: false, error: "No se pudo eliminar el producto." },
        500
      );
    }
  }

  // 7. POS REGISTER SALE (ALL authenticated users)
  if (request.method === "POST" && url.pathname === "/api/shop/sales") {
    try {
      const authUser = await authenticate(request, env);
      if (!authUser) return json({ ok: false, error: "No autenticado." }, 401);

      const body = await request.json().catch(() => null);
      const rawItems = Array.isArray(body?.items) ? body.items : [];
      if (rawItems.length === 0) {
        return json(
          { ok: false, error: "Agrega al menos un producto al carrito." },
          400
        );
      }

      const channel = [
        "restaurante",
        "susurros",
        "aroma",
        "bruma",
        "redes",
        "whatsapp",
      ].includes(body?.channel)
        ? body.channel
        : "restaurante";
      const paymentMethod = [
        "transferencia",
        "efectivo",
        "tarjeta",
        "wompi",
        "cargo_chalet",
      ].includes(body?.paymentMethod)
        ? body.paymentMethod
        : "transferencia";
      const customerName =
        String(body?.customerName || "").trim().slice(0, 120) ||
        "Cliente directo";
      const customerContact = String(body?.customerContact || "")
        .trim()
        .slice(0, 100);
      const discountCop = Math.max(0, Math.round(Number(body?.discountCop) || 0));
      const notes = String(body?.notes || "").trim().slice(0, 400);

      const loaded = [];
      for (const it of rawItems) {
        const pid = String(it?.productId || "").trim();
        const qty = Math.max(1, Math.round(Number(it?.qty) || 0));
        if (!pid || qty <= 0) continue;
        const prod = await env.DB.prepare(
          "SELECT * FROM shop_products WHERE id = ? AND active = 1 LIMIT 1"
        )
          .bind(pid)
          .first();
        if (!prod) {
          return json(
            { ok: false, error: "Uno de los productos ya no existe." },
            404
          );
        }
        if (Number(prod.stock || 0) < qty) {
          return json(
            {
              ok: false,
              error:
                "Stock insuficiente para " +
                prod.name +
                " (disponible: " +
                prod.stock +
                ").",
            },
            400
          );
        }
        loaded.push({ prod, qty });
      }
      if (loaded.length === 0)
        return json({ ok: false, error: "Carrito vacío." }, 400);

      const countRow = await env.DB.prepare(
        "SELECT COUNT(*) AS c FROM shop_sales"
      ).first();
      const nextNum = Number(countRow?.c || 0) + 1;
      const receiptNo = "VTA-" + String(nextNum).padStart(4, "0");
      const saleDate = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Bogota",
      }).format(new Date());
      const nowIso = new Date().toISOString();

      let subtotal = 0;
      let totalCost = 0;
      const saleItems = [];

      for (const { prod, qty } of loaded) {
        const unitPrice = Number(prod.sale_price_cop || 0);
        const unitCost = Number(prod.cost_cop || 0);
        const lineTotal = unitPrice * qty;
        const lineCost = unitCost * qty;
        subtotal += lineTotal;
        totalCost += lineCost;

        const newStock = Math.max(0, Number(prod.stock || 0) - qty);
        await env.DB.prepare(
          "UPDATE shop_products SET stock = ?, updated_at = ? WHERE id = ?"
        )
          .bind(newStock, nowIso, prod.id)
          .run();

        await env.DB.prepare(
          "INSERT INTO shop_movements (id, movement_type, product_id, product_name, qty_delta, unit_cost_cop, total_cop, reason, actor_id, actor_name, created_at) VALUES (?, 'venta', ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
          .bind(
            makeId("smv"),
            prod.id,
            prod.name,
            -qty,
            unitPrice,
            lineTotal,
            receiptNo + " · " + customerName,
            authUser.id,
            authUser.name,
            nowIso
          )
          .run();

        saleItems.push({
          productId: prod.id,
          sku: prod.sku || "",
          productName: prod.name,
          qty,
          unitPriceCop: unitPrice,
          lineTotalCop: lineTotal,
          unitCostCop: unitCost,
          lineCostCop: lineCost,
          ownership: prod.ownership || "propio",
          supplierName: prod.supplier_name || "",
        });
      }

      const safeDiscount = Math.min(subtotal, discountCop);
      const total = subtotal - safeDiscount;
      const profit = total - totalCost;
      const saleId = makeId("vta");

      await env.DB.prepare(
        "INSERT INTO shop_sales (id, receipt_no, sale_date, channel, payment_method, customer_name, customer_contact, subtotal_cop, discount_cop, total_cop, cost_cop, profit_cop, items_json, status, notes, seller_id, seller_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completada', ?, ?, ?, ?)"
      )
        .bind(
          saleId,
          receiptNo,
          saleDate,
          channel,
          paymentMethod,
          customerName,
          customerContact,
          subtotal,
          safeDiscount,
          total,
          totalCost,
          profit,
          JSON.stringify(saleItems),
          notes,
          authUser.id,
          authUser.name,
          nowIso
        )
        .run();

      await logAudit(env, authUser, {
        action: "shop_sale",
        category: "operations",
        targetLabel: receiptNo + " · " + customerName,
        details:
          "Total: $" +
          total.toLocaleString("es-CO") +
          " (" +
          paymentMethod +
          " · " +
          channel +
          ")",
      });

      return json(
        {
          ok: true,
          sale: {
            id: saleId,
            receipt_no: receiptNo,
            sale_date: saleDate,
            channel,
            payment_method: paymentMethod,
            customer_name: customerName,
            total_cop: total,
            subtotal_cop: subtotal,
            discount_cop: safeDiscount,
            items: saleItems,
          },
        },
        201
      );
    } catch {
      return json({ ok: false, error: "No se pudo registrar la venta." }, 500);
    }
  }

  // 8. VOID SALE (Sandra & Sergio — returns stock)
  const shopVoidMatch = url.pathname.match(
    /^\/api\/shop\/sales\/([A-Za-z0-9_-]+)\/void$/
  );
  if (request.method === "POST" && shopVoidMatch) {
    try {
      const authUser = await authenticate(request, env);
      if (!authUser) return json({ ok: false, error: "No autenticado." }, 401);
      if (!authUser.canManageOperations) {
        return json(
          { ok: false, error: "Solo Sandra o Sergio pueden anular ventas." },
          403
        );
      }

      const sale = await env.DB.prepare(
        "SELECT * FROM shop_sales WHERE id = ? LIMIT 1"
      )
        .bind(shopVoidMatch[1])
        .first();
      if (!sale) return json({ ok: false, error: "Venta no encontrada." }, 404);
      if (sale.status === "anulada")
        return json({ ok: false, error: "Esta venta ya fue anulada." }, 400);

      const items = safeJsonParse(sale.items_json, []);
      const nowIso = new Date().toISOString();
      for (const it of Array.isArray(items) ? items : []) {
        const prod = await env.DB.prepare(
          "SELECT id, name, stock FROM shop_products WHERE id = ? LIMIT 1"
        )
          .bind(it.productId)
          .first();
        if (prod) {
          const restored = Number(prod.stock || 0) + Number(it.qty || 0);
          await env.DB.prepare(
            "UPDATE shop_products SET stock = ?, updated_at = ? WHERE id = ?"
          )
            .bind(restored, nowIso, prod.id)
            .run();
          await env.DB.prepare(
            "INSERT INTO shop_movements (id, movement_type, product_id, product_name, qty_delta, unit_cost_cop, total_cop, reason, actor_id, actor_name, created_at) VALUES (?, 'anulacion', ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
            .bind(
              makeId("smv"),
              prod.id,
              prod.name,
              Number(it.qty || 0),
              Number(it.unitPriceCop || 0),
              Number(it.lineTotalCop || 0),
              "Anulación " + sale.receipt_no,
              authUser.id,
              authUser.name,
              nowIso
            )
            .run();
        }
      }

      await env.DB.prepare(
        "UPDATE shop_sales SET status = 'anulada' WHERE id = ?"
      )
        .bind(sale.id)
        .run();
      await logAudit(env, authUser, {
        action: "shop_sale_voided",
        category: "operations",
        targetLabel: sale.receipt_no,
        details: "Venta anulada y stock devuelto al inventario",
      });

      return json({ ok: true }, 200);
    } catch {
      return json({ ok: false, error: "No se pudo anular la venta." }, 500);
    }
  }

  return json({ ok: false, error: "Not found" }, 404);
}
