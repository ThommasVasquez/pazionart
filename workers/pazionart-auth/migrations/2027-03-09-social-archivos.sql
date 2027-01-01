-- Varias fotos y videos por pieza del calendario. Se corre una sola vez, antes de publicar el worker.
ALTER TABLE content_calendar ADD COLUMN asset_ids TEXT;
