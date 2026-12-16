-- Servicio de sala: toma de pedidos por mesa (tablet del mesero) y comandas
-- en vivo (tablet de cocina). Al cobrar, cada plato se registra como venta
-- (rest_movements 'venta_receta') y descuenta inventario como una venta normal.

-- Una cuenta por mesa abierta.
CREATE TABLE IF NOT EXISTS rest_tickets (
  id TEXT PRIMARY KEY NOT NULL,
  table_no INTEGER NOT NULL,                -- 1..5
  guests INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'abierta',   -- abierta | cerrada | anulada
  notes TEXT NOT NULL DEFAULT '',
  waiter_id TEXT NOT NULL,
  waiter_name TEXT NOT NULL,
  subtotal_cop INTEGER NOT NULL DEFAULT 0,
  tip_cop INTEGER NOT NULL DEFAULT 0,
  total_cop INTEGER NOT NULL DEFAULT 0,
  cost_cop INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT '',  -- efectivo | tarjeta | transferencia | mixto
  closed_by_name TEXT NOT NULL DEFAULT '',
  opened_at TEXT NOT NULL,
  closed_at TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rest_tickets_status ON rest_tickets (status, table_no);
CREATE INDEX IF NOT EXISTS idx_rest_tickets_closed ON rest_tickets (closed_at);

-- Cada plato pedido. Nombre y precio quedan congelados al pedir.
CREATE TABLE IF NOT EXISTS rest_ticket_items (
  id TEXT PRIMARY KEY NOT NULL,
  ticket_id TEXT NOT NULL,
  recipe_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  station TEXT NOT NULL DEFAULT 'cocina',   -- cocina | bar
  unit_price_cop INTEGER NOT NULL DEFAULT 0,
  qty INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'en_cocina', -- en_cocina | listo | entregado | anulado
  batch_no INTEGER NOT NULL DEFAULT 1,      -- cada "Enviar a cocina" es una comanda
  created_by_name TEXT NOT NULL DEFAULT '',
  sent_at TEXT NOT NULL,
  ready_at TEXT,
  delivered_at TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rest_ticket_items_ticket ON rest_ticket_items (ticket_id);
CREATE INDEX IF NOT EXISTS idx_rest_ticket_items_status ON rest_ticket_items (status);

-- Plato agotado: desaparece del menú del mesero hasta que cocina lo reactive.
ALTER TABLE rest_recipes ADD COLUMN available INTEGER NOT NULL DEFAULT 1;
