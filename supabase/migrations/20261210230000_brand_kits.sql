-- Mediahub 2.0, fase 3: kit de marca (uno por espacio) y tipografías subidas.

create table public.brand_kits (
  id uuid primary key,
  workspace_id uuid not null unique references public.workspaces (id) on delete cascade,
  palette jsonb not null default '{}'::jsonb,
  fonts jsonb not null default '{}'::jsonb,
  logos jsonb not null default '{}'::jsonb,
  styles jsonb not null default '{}'::jsonb,
  transition jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  updated_by uuid references auth.users (id),
  server_updated_at timestamptz not null default clock_timestamp(),
  -- Un kit por espacio: su id es el del espacio.
  constraint brand_kit_id_is_workspace check (id = workspace_id),
  constraint brand_kit_size check (pg_column_size(palette) + pg_column_size(fonts) + pg_column_size(logos) + pg_column_size(styles) + pg_column_size(transition) < 32768)
);
create index on public.brand_kits (workspace_id, server_updated_at);

create trigger brand_kits_touch before insert or update on public.brand_kits
  for each row execute function public.touch_library_row();

alter table public.brand_kits enable row level security;
create policy "leer kit de marca" on public.brand_kits for select using (public.is_member(workspace_id));
create policy "crear kit de marca" on public.brand_kits for insert with check (public.has_role(workspace_id, '{admin,editor}'));
create policy "editar kit de marca" on public.brand_kits for update using (public.has_role(workspace_id, '{admin,editor}'));

alter publication supabase_realtime add table public.brand_kits;

-- Tipografías (woff2/woff/ttf/otf) en la misma tabla y bucket de medios.
alter table public.media_files drop constraint if exists media_files_type_check;
alter table public.media_files add constraint media_files_type_check check (type in ('image', 'video', 'font'));

create or replace function public.library_upsert(p_table text, p_row jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare
  existing jsonb;
  cols text;
  ins_vals text;
  upd text;
  result jsonb;
begin
  if p_table not in ('loops', 'announcement_decks', 'media_files', 'media_folders', 'brand_kits') then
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
