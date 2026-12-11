-- Biblias importadas: se guardan como archivos de la biblioteca (type 'bible'),
-- con sus datos (abreviatura, idioma, licencia, conteos) en meta. Así reusan la
-- sincronización, el bucket privado "media" y el cupo de almacenamiento.
alter table public.media_files drop constraint if exists media_files_type_check;
alter table public.media_files add constraint media_files_type_check check (type in ('image', 'video', 'font', 'bible'));
alter table public.media_files add column if not exists meta jsonb not null default '{}'::jsonb;
