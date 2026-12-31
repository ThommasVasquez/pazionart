-- Lo que el huésped eligió de la carta al registrarse: [{ date, name, choice, qty }]. Es una nota para el equipo, no un pedido a cocina.
ALTER TABLE stay_requests ADD COLUMN menu_json TEXT NOT NULL DEFAULT '[]';
