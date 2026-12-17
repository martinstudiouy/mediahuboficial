-- Mediahub fase 3: plantillas de diseño (editor tipo Canva) y tercios inferiores guardados.
-- Un registro por plantilla; el diseño va en `data` (jsonb). Misma fusión que el resto de la
-- biblioteca: gana el updated_at más nuevo y las bajas son lógicas.

create table public.design_templates (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 120),
  kind text not null default 'announcement' check (kind in ('announcement', 'lower_third')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  updated_by uuid references auth.users (id),
  server_updated_at timestamptz not null default clock_timestamp(),
  constraint design_template_size check (pg_column_size(data) < 262144)
);
create index on public.design_templates (workspace_id, server_updated_at);

create trigger design_templates_touch before insert or update on public.design_templates
  for each row execute function public.touch_library_row();

alter table public.design_templates enable row level security;
create policy "leer plantillas" on public.design_templates for select using (public.is_member(workspace_id));
create policy "crear plantillas" on public.design_templates for insert with check (public.has_role(workspace_id, '{admin,editor,operator}'));
create policy "editar plantillas" on public.design_templates for update using (public.has_role(workspace_id, '{admin,editor,operator}'));

alter publication supabase_realtime add table public.design_templates;

create or replace function public.library_upsert(p_table text, p_row jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare
  existing jsonb;
  cols text;
  ins_vals text;
  upd text;
  result jsonb;
begin
  if p_table not in ('loops', 'announcement_decks', 'media_files', 'media_folders', 'brand_kits', 'design_templates') then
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
