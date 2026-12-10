-- Mediahub · esquema inicial (Fase 1)
-- Espacios de trabajo, miembros con roles, invitaciones, planes y suscripciones,
-- canciones y servicios con sincronización por campo (última escritura gana).

create extension if not exists pgcrypto;

-- ───────────────────────────── Tipos ─────────────────────────────
create type public.member_role as enum ('admin', 'editor', 'operator', 'viewer');
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'canceled', 'incomplete');

-- ───────────────────────────── Perfiles ─────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  locale text not null default 'es',
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────────── Planes ─────────────────────────────
create table public.plans (
  id text primary key,
  name text not null,
  max_members int,            -- null = ilimitado
  max_songs int,
  max_workspaces_per_owner int,
  max_bible_versions int,
  storage_mb int not null,
  ai_monthly_requests int not null,
  watermark boolean not null,
  features text[] not null default '{}'
);

insert into public.plans values
  ('free',    'Free',    1,    50,   1,    2,    500,    0,    true,  '{presentation,offline}'),
  ('premium', 'Premium', 5,    null, 1,    null, 10240,  100,  false, '{presentation,offline,announcements,loops,stage,remote,ai_basic}'),
  ('pro',     'Pro',     null, null, null, null, 102400, 2000, false, '{presentation,offline,announcements,loops,stage,remote,ai_basic,ai_live,ai_translate,loop_creator,ai_planner,streaming,events,teams,multi_campus,priority_support}');

-- ───────────────────────────── Espacios ─────────────────────────────
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  owner_id uuid not null references auth.users (id),
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index on public.workspace_members (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null,
  role public.member_role not null default 'editor',
  token text not null unique default encode(gen_random_bytes(24), 'hex'),
  invited_by uuid not null references auth.users (id),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  plan_id text not null references public.plans (id) default 'free',
  status public.subscription_status not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  billing_interval text check (billing_interval in ('month', 'year')),
  provider text check (provider in ('stripe', 'mercadopago')),
  provider_customer_id text,
  provider_subscription_id text,
  ai_requests_used int not null default 0,
  ai_period_start timestamptz not null default date_trunc('month', now()),
  updated_at timestamptz not null default now()
);

create table public.ai_usage (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  feature text not null,
  tokens_in int not null default 0,
  tokens_out int not null default 0,
  created_at timestamptz not null default now()
);

-- ───────────────────────────── Helpers de seguridad ─────────────────────────────
create or replace function public.is_member(ws uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from workspace_members where workspace_id = ws and user_id = auth.uid());
$$;

create or replace function public.has_role(ws uuid, roles public.member_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from workspace_members
    where workspace_id = ws and user_id = auth.uid() and role = any (roles)
  );
$$;

-- Plan efectivo: la prueba Pro vale hasta trial_ends_at; luego, si no hay pago activo, Free.
create or replace function public.workspace_plan(ws uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when s.status = 'trialing' and s.trial_ends_at > now() then 'pro'
    when s.status in ('active', 'past_due') then s.plan_id
    else 'free'
  end
  from subscriptions s where s.workspace_id = ws;
$$;

-- ───────────────────────────── Alta de espacios ─────────────────────────────
create or replace function public.enforce_workspace_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  owned int;
  best_limit int;
begin
  select count(*) into owned from workspaces where owner_id = new.owner_id;
  if owned = 0 then
    return new;
  end if;
  -- El límite lo da el mejor plan entre los espacios que ya posee.
  select max(coalesce(p.max_workspaces_per_owner, 1000000)) into best_limit
  from workspaces w join plans p on p.id = public.workspace_plan(w.id)
  where w.owner_id = new.owner_id;
  if owned >= coalesce(best_limit, 1) then
    raise exception 'PLAN_LIMIT:workspaces' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger workspaces_limit before insert on public.workspaces
  for each row execute function public.enforce_workspace_limit();

create or replace function public.handle_new_workspace()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into workspace_members (workspace_id, user_id, role) values (new.id, new.owner_id, 'admin');
  insert into subscriptions (workspace_id, plan_id, status, trial_ends_at)
  values (new.id, 'free', 'trialing', now() + interval '14 days');
  return new;
end $$;

create trigger workspaces_after_insert after insert on public.workspaces
  for each row execute function public.handle_new_workspace();

-- Alta por RPC: devuelve el espacio ya con el creador como Admin (evita la carrera de RLS en RETURNING).
create or replace function public.create_workspace(p_name text)
returns public.workspaces language plpgsql security definer set search_path = public as $$
declare
  ws workspaces;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = 'P0001';
  end if;
  insert into workspaces (name, owner_id) values (p_name, auth.uid()) returning * into ws;
  return ws;
end $$;

-- Límite de miembros
create or replace function public.enforce_member_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  lim int;
  cnt int;
begin
  select p.max_members into lim from plans p where p.id = public.workspace_plan(new.workspace_id);
  if lim is null then return new; end if;
  select count(*) into cnt from workspace_members where workspace_id = new.workspace_id;
  if cnt >= lim then
    raise exception 'PLAN_LIMIT:members' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger members_limit before insert on public.workspace_members
  for each row execute function public.enforce_member_limit();

-- Aceptar invitación por token (el email debe coincidir con la cuenta)
create or replace function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  inv invitations;
  user_email text;
begin
  select * into inv from invitations where token = p_token for update;
  if inv is null or inv.accepted_at is not null or inv.expires_at < now() then
    raise exception 'INVITATION_INVALID' using errcode = 'P0001';
  end if;
  select email into user_email from auth.users where id = auth.uid();
  if lower(user_email) <> lower(inv.email) then
    raise exception 'INVITATION_EMAIL_MISMATCH' using errcode = 'P0001';
  end if;
  insert into workspace_members (workspace_id, user_id, role)
  values (inv.workspace_id, auth.uid(), inv.role)
  on conflict (workspace_id, user_id) do update set role = excluded.role;
  update invitations set accepted_at = now() where id = inv.id;
  return inv.workspace_id;
end $$;

-- ───────────────────────────── Contenido sincronizable ─────────────────────────────
create table public.songs (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null default '',
  author text not null default '',
  key text not null default '',
  bpm int,
  ccli text not null default '',
  tags text[] not null default '{}',
  sections jsonb not null default '[]'::jsonb,
  arrangements jsonb not null default '[]'::jsonb,
  notes text not null default '',
  -- sincronización
  field_versions jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_by uuid references auth.users (id) default auth.uid(),
  updated_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  server_updated_at timestamptz not null default clock_timestamp()
);
create index on public.songs (workspace_id, server_updated_at);

create table public.services (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null default '',
  starts_at timestamptz,
  items jsonb not null default '[]'::jsonb,
  notes text not null default '',
  field_versions jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_by uuid references auth.users (id) default auth.uid(),
  updated_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  server_updated_at timestamptz not null default clock_timestamp()
);
create index on public.services (workspace_id, server_updated_at);

create or replace function public.touch_server_updated_at()
returns trigger language plpgsql as $$
begin
  new.server_updated_at := clock_timestamp();
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger songs_touch before insert or update on public.songs
  for each row execute function public.touch_server_updated_at();
create trigger services_touch before insert or update on public.services
  for each row execute function public.touch_server_updated_at();

create or replace function public.enforce_song_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  lim int;
  cnt int;
begin
  select p.max_songs into lim from plans p where p.id = public.workspace_plan(new.workspace_id);
  if lim is null then return new; end if;
  select count(*) into cnt from songs where workspace_id = new.workspace_id and deleted_at is null;
  if cnt >= lim then
    raise exception 'PLAN_LIMIT:songs' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger songs_limit before insert on public.songs
  for each row execute function public.enforce_song_limit();

-- Fusión por campo: para cada campo con versión entrante más nueva, gana el valor entrante.
-- Es security invoker: RLS decide si el usuario puede insertar o actualizar.
create or replace function public.sync_upsert(p_table text, p_row jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare
  existing jsonb;
  merged jsonb;
  versions jsonb;
  incoming_versions jsonb := coalesce(p_row -> 'field_versions', '{}'::jsonb);
  max_ts bigint := (extract(epoch from now()) * 1000)::bigint + 300000; -- tolerancia de 5 min
  k text;
  inc_ts bigint;
  cur_ts bigint;
  cols text;
  ins_vals text;
  result jsonb;
begin
  if p_table not in ('songs', 'services') then
    raise exception 'SYNC_TABLE_NOT_ALLOWED';
  end if;

  -- recorta marcas del futuro (relojes desfasados)
  for k in select jsonb_object_keys(incoming_versions) loop
    if (incoming_versions ->> k)::bigint > max_ts then
      incoming_versions := incoming_versions || jsonb_build_object(k, max_ts);
    end if;
  end loop;

  execute format('select to_jsonb(t) from %I t where id = $1 for update', p_table)
    into existing using (p_row ->> 'id')::uuid;

  if existing is null then
    p_row := (p_row - 'created_by' - 'updated_by' - 'server_updated_at' - 'created_at')
      || jsonb_build_object('field_versions', incoming_versions);
    -- Solo las columnas presentes: las ausentes toman su valor por defecto.
    select string_agg(format('%I', c.column_name), ', '), string_agg(format('r.%I', c.column_name), ', ')
      into cols, ins_vals
    from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = p_table and p_row ? c.column_name;
    execute format(
      'insert into %I (%s) select %s from jsonb_populate_record(null::%I, $1) r returning to_jsonb(%I.*)',
      p_table, cols, ins_vals, p_table, p_table
    ) into result using p_row;
    return result;
  end if;

  if existing ->> 'workspace_id' <> p_row ->> 'workspace_id' then
    raise exception 'SYNC_WORKSPACE_MISMATCH';
  end if;

  merged := existing;
  versions := coalesce(existing -> 'field_versions', '{}'::jsonb);
  for k in select jsonb_object_keys(incoming_versions) loop
    if k in ('id', 'workspace_id', 'field_versions', 'created_by', 'created_at', 'updated_by', 'server_updated_at') then
      continue;
    end if;
    inc_ts := (incoming_versions ->> k)::bigint;
    cur_ts := coalesce((versions ->> k)::bigint, 0);
    if inc_ts > cur_ts and p_row ? k then
      merged := merged || jsonb_build_object(k, p_row -> k);
      versions := versions || jsonb_build_object(k, inc_ts);
    end if;
  end loop;
  merged := merged || jsonb_build_object('field_versions', versions);

  select string_agg(format('%I = r.%I', column_name, column_name), ', ')
    into cols
  from information_schema.columns
  where table_schema = 'public' and table_name = p_table
    and column_name not in ('id', 'workspace_id', 'created_by', 'created_at', 'updated_by', 'server_updated_at');

  execute format(
    'update %I t set %s from jsonb_populate_record(null::%I, $1) r where t.id = r.id returning to_jsonb(t.*)',
    p_table, cols, p_table
  ) into result using merged;
  return result;
end $$;

-- ───────────────────────────── RLS ─────────────────────────────
alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.invitations enable row level security;
alter table public.subscriptions enable row level security;
alter table public.ai_usage enable row level security;
alter table public.songs enable row level security;
alter table public.services enable row level security;

create policy "perfil propio o de compañeros" on public.profiles for select using (
  id = auth.uid() or exists (
    select 1 from workspace_members a join workspace_members b on a.workspace_id = b.workspace_id
    where a.user_id = auth.uid() and b.user_id = profiles.id
  )
);
create policy "editar perfil propio" on public.profiles for update using (id = auth.uid());

create policy "planes públicos" on public.plans for select using (true);

create policy "ver espacios propios" on public.workspaces for select using (public.is_member(id));
create policy "crear espacio" on public.workspaces for insert with check (owner_id = auth.uid());
create policy "admin edita espacio" on public.workspaces for update using (public.has_role(id, '{admin}'));
create policy "dueño borra espacio" on public.workspaces for delete using (owner_id = auth.uid());

create policy "ver miembros" on public.workspace_members for select using (public.is_member(workspace_id));
create policy "admin gestiona miembros" on public.workspace_members for update using (public.has_role(workspace_id, '{admin}'));
create policy "admin quita miembros o uno se va" on public.workspace_members for delete
  using (public.has_role(workspace_id, '{admin}') or user_id = auth.uid());

create policy "admin ve invitaciones" on public.invitations for select using (public.has_role(workspace_id, '{admin}'));
create policy "admin invita" on public.invitations for insert
  with check (public.has_role(workspace_id, '{admin}') and invited_by = auth.uid());
create policy "admin revoca" on public.invitations for delete using (public.has_role(workspace_id, '{admin}'));

-- Las suscripciones sólo las escribe el servidor (webhooks con service_role).
create policy "miembros ven suscripción" on public.subscriptions for select using (public.is_member(workspace_id));
create policy "admin ve uso de IA" on public.ai_usage for select using (public.has_role(workspace_id, '{admin}'));

create policy "leer canciones" on public.songs for select using (public.is_member(workspace_id));
create policy "crear canciones" on public.songs for insert with check (public.has_role(workspace_id, '{admin,editor}'));
create policy "editar canciones" on public.songs for update using (public.has_role(workspace_id, '{admin,editor}'));

create policy "leer servicios" on public.services for select using (public.is_member(workspace_id));
create policy "crear servicios" on public.services for insert with check (public.has_role(workspace_id, '{admin,editor,operator}'));
create policy "editar servicios" on public.services for update using (public.has_role(workspace_id, '{admin,editor,operator}'));

-- ───────────────────────────── Realtime ─────────────────────────────
alter publication supabase_realtime add table public.songs, public.services;
