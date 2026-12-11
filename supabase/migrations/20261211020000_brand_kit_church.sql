-- Datos de la iglesia en el kit de marca (licencia CCLI).
alter table public.brand_kits add column if not exists church jsonb not null default '{}'::jsonb;
