-- Estilo de letra a nivel canción (las secciones guardan el suyo dentro de sections jsonb).
alter table public.songs add column if not exists style jsonb;
