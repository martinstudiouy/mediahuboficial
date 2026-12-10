-- Biblioteca en la nube: loops, rotaciones de anuncios y metadatos de medios.
-- Los archivos viven en el bucket privado `media` bajo `<workspace_id>/<id>` y `<workspace_id>/<id>.thumb.jpg`.
-- Fusión: la escritura con `updated_at` más nuevo gana el registro entero (son registros chicos
-- que edita una persona a la vez). Las bajas son lógicas (`deleted_at`) para que se propaguen.

create table public.loops (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null default '',
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  updated_by uuid references auth.users (id),
  server_updated_at timestamptz not null default clock_timestamp()
);
create index on public.loops (workspace_id, server_updated_at);

create table public.announcement_decks (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null default '',
  interval_sec int not null default 8 check (interval_sec between 2 and 600),
  slides jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  updated_by uuid references auth.users (id),
  server_updated_at timestamptz not null default clock_timestamp()
);
create index on public.announcement_decks (workspace_id, server_updated_at);

create table public.media_files (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null default '',
  type text not null check (type in ('image', 'video')),
  mime text not null default '',
  size bigint not null default 0 check (size >= 0),
  has_thumb boolean not null default false,
  -- El archivo se sube después de registrar la fila (así el cupo se controla antes).
  uploaded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  updated_by uuid references auth.users (id),
  server_updated_at timestamptz not null default clock_timestamp()
);
create index on public.media_files (workspace_id, server_updated_at);

create or replace function public.touch_library_row()
returns trigger language plpgsql set search_path = public as $$
begin
  new.server_updated_at := clock_timestamp();
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger loops_touch before insert or update on public.loops
  for each row execute function public.touch_library_row();
create trigger decks_touch before insert or update on public.announcement_decks
  for each row execute function public.touch_library_row();
create trigger media_touch before insert or update on public.media_files
  for each row execute function public.touch_library_row();

-- Cupo de almacenamiento por plan (plans.storage_mb).
create or replace function public.enforce_storage_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  lim_mb int;
  used bigint;
begin
  if new.deleted_at is not null then return new; end if;
  if tg_op = 'UPDATE' and old.deleted_at is null and new.size <= old.size then return new; end if;
  select p.storage_mb into lim_mb from plans p where p.id = public.workspace_plan(new.workspace_id);
  if lim_mb is null then return new; end if;
  select coalesce(sum(size), 0) into used from media_files
    where workspace_id = new.workspace_id and deleted_at is null and id <> new.id;
  if used + new.size > lim_mb::bigint * 1024 * 1024 then
    raise exception 'PLAN_LIMIT:storage' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.enforce_storage_limit() from public, anon, authenticated;

create trigger media_storage_limit before insert or update on public.media_files
  for each row execute function public.enforce_storage_limit();

-- Alta o actualización "gana el más nuevo". Security invoker: RLS decide.
create or replace function public.library_upsert(p_table text, p_row jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare
  existing jsonb;
  cols text;
  ins_vals text;
  upd text;
  result jsonb;
begin
  if p_table not in ('loops', 'announcement_decks', 'media_files') then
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

alter table public.loops enable row level security;
alter table public.announcement_decks enable row level security;
alter table public.media_files enable row level security;

create policy "leer loops" on public.loops for select using (public.is_member(workspace_id));
create policy "crear loops" on public.loops for insert with check (public.has_role(workspace_id, '{admin,editor,operator}'));
create policy "editar loops" on public.loops for update using (public.has_role(workspace_id, '{admin,editor,operator}'));

create policy "leer anuncios" on public.announcement_decks for select using (public.is_member(workspace_id));
create policy "crear anuncios" on public.announcement_decks for insert with check (public.has_role(workspace_id, '{admin,editor,operator}'));
create policy "editar anuncios" on public.announcement_decks for update using (public.has_role(workspace_id, '{admin,editor,operator}'));

create policy "leer medios" on public.media_files for select using (public.is_member(workspace_id));
create policy "crear medios" on public.media_files for insert with check (public.has_role(workspace_id, '{admin,editor,operator}'));
create policy "editar medios" on public.media_files for update using (public.has_role(workspace_id, '{admin,editor,operator}'));

-- Solo se suben archivos que ya tienen su fila en media_files (y por lo tanto pasaron el cupo).
drop policy if exists "operadores suben medios" on storage.objects;
create policy "operadores suben medios" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'media'
    and public.has_role(((storage.foldername(name))[1])::uuid, '{admin,editor,operator}')
    and exists (
      select 1 from public.media_files f
      where f.id::text = split_part(storage.filename(name), '.', 1)
        and f.workspace_id::text = (storage.foldername(name))[1]
        and f.deleted_at is null
    )
  );

-- Reemplazar un archivo (subida repetida tras un corte) necesita update en storage.
create policy "operadores reemplazan medios" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.has_role(((storage.foldername(name))[1])::uuid, '{admin,editor,operator}'));

alter publication supabase_realtime add table public.loops, public.announcement_decks, public.media_files;
