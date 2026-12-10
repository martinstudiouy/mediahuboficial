-- Mediahub 2.0, fase 1: carpetas de la biblioteca y permisos de plan nuevos.

create table public.media_folders (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  parent_id uuid references public.media_folders (id) on delete set null,
  name text not null default '' check (char_length(name) <= 80),
  color text not null default '#8e8e93',
  sort double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  updated_by uuid references auth.users (id),
  server_updated_at timestamptz not null default clock_timestamp()
);
create index on public.media_folders (workspace_id, server_updated_at);

create trigger folders_touch before insert or update on public.media_folders
  for each row execute function public.touch_library_row();

-- Una carpeta por elemento. Sin clave foránea: la carpeta puede llegar después que el elemento
-- (sincronización desordenada) y una carpeta borrada deja el elemento en "Sin carpeta".
alter table public.media_files add column folder_id uuid;
alter table public.loops add column folder_id uuid;
alter table public.announcement_decks add column folder_id uuid;

create or replace function public.library_upsert(p_table text, p_row jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare
  existing jsonb;
  cols text;
  ins_vals text;
  upd text;
  result jsonb;
begin
  if p_table not in ('loops', 'announcement_decks', 'media_files', 'media_folders') then
    raise exception 'SYNC_TABLE_NOT_ALLOWED';
  end if;
  p_row := p_row - 'updated_by' - 'server_updated_at';

  execute format('select to_jsonb(t) from %I t where id = $1 for update', p_table)
    into existing using (p_row ->> 'id')::uuid;

  if existing is not null then
    if existing ->> 'workspace_id' <> p_row ->> 'workspace_id' then
      raise exception 'SYNC_WORKSPACE_MISMATCH';
    end if;
    -- Una baja es definitiva; si no, gana el updated_at más nuevo.
    if existing ->> 'deleted_at' is not null
       or (existing ->> 'updated_at')::timestamptz >= (p_row ->> 'updated_at')::timestamptz then
      return existing;
    end if;
  end if;

  select string_agg(format('%I', c.column_name), ', '),
         string_agg(format('r.%I', c.column_name), ', '),
         string_agg(format('%I = excluded.%I', c.column_name, c.column_name), ', ')
           filter (where c.column_name not in ('id', 'workspace_id', 'created_at'))
    into cols, ins_vals, upd
  from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = p_table and p_row ? c.column_name;

  execute format(
    'insert into %I as t (%s) select %s from jsonb_populate_record(null::%I, $1) r
     on conflict (id) do update set %s returning to_jsonb(t.*)',
    p_table, cols, ins_vals, p_table, upd
  ) into result using p_row;
  return result;
end $$;
revoke execute on function public.library_upsert(text, jsonb) from public, anon;
grant execute on function public.library_upsert(text, jsonb) to authenticated;

alter table public.media_folders enable row level security;
create policy "leer carpetas" on public.media_folders for select using (public.is_member(workspace_id));
create policy "crear carpetas" on public.media_folders for insert with check (public.has_role(workspace_id, '{admin,editor,operator}'));
create policy "editar carpetas" on public.media_folders for update using (public.has_role(workspace_id, '{admin,editor,operator}'));

alter publication supabase_realtime add table public.media_folders;

-- Permisos nuevos. Reparto inicial propuesto; se ajusta editando estas filas.
update public.plans set features = array(select distinct unnest(features || array[
  'library_folders', 'service_sections', 'transitions_basic', 'brand_kit', 'canva_import'
])) where id = 'free';
update public.plans set features = array(select distinct unnest(features || array[
  'library_folders', 'service_sections', 'transitions_basic', 'transitions_advanced', 'text_animations',
  'brand_kit', 'brand_kit_canva', 'canva_import', 'loops_cinematic', 'loops_layers'
])) where id = 'premium';
update public.plans set features = array(select distinct unnest(features || array[
  'library_folders', 'service_sections', 'transitions_basic', 'transitions_advanced', 'text_animations',
  'brand_kit', 'brand_kit_canva', 'canva_import', 'loops_cinematic', 'loops_layers', 'loop_export_4k'
])) where id = 'pro';
