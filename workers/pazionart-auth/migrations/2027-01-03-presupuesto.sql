-- Presupuesto mensual: metas de ingreso y topes de gasto por rubro.
CREATE TABLE IF NOT EXISTS monthly_budgets (
  month TEXT NOT NULL,     -- YYYY-MM
  item TEXT NOT NULL,      -- restaurante | tienda | chalets | mercado | proveedores | servicios | nomina | prestaciones | otros
  amount_cop INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (month, item)
);
