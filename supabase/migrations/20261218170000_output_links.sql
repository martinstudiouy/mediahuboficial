-- Mediahub fase 4: enlaces de salida para otros dispositivos (TV, otra PC) y OBS.
-- Cada enlace tiene un token secreto: quien lo abre ve la salida en vivo (sin iniciar sesión)
-- por el canal privado de Realtime `out:<token>` (las políticas validan el token, así que funciona
-- sin sesión) y pide los archivos a /api/out/<token>/media/<id>, que valida el token en el servidor.
-- Revocar el enlace corta el canal y los archivos.

create table public.output_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  kind text not null default 'screen' check (kind in ('screen', 'obs')),
  token text not null unique default gen_random_uuid()::text check (char_length(token) >= 32),
  options jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) default auth.uid(),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index on public.output_links (workspace_id);

-- ¿El plan del espacio incluye la función? (la tabla plans es la fuente de verdad)
create or replace function public.workspace_has_feature(ws uuid, feature text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from plans p where p.id = public.workspace_plan(ws) and feature = any (p.features));
$$;
revoke execute on function public.workspace_has_feature(uuid, text) from public, anon;
grant execute on function public.workspace_has_feature(uuid, text) to authenticated;

alter table public.output_links enable row level security;
create policy "leer enlaces de salida" on public.output_links for select using (public.is_member(workspace_id));
-- Pantallas en otros dispositivos: Premium (función remote). OBS: Pro (función streaming).
create policy "crear enlaces de salida" on public.output_links for insert with check (
  public.has_role(workspace_id, '{admin,editor,operator}')
  and public.workspace_has_feature(workspace_id, case when kind = 'obs' then 'streaming' else 'remote' end)
);
create policy "editar enlaces de salida" on public.output_links for update using (public.has_role(workspace_id, '{admin,editor,operator}'));

-- ¿El token existe y no fue revocado? (lo usan las políticas de Realtime, también para anon)
create or replace function public.output_link_valid(p_token text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from output_links where token = p_token and revoked_at is null);
$$;
-- ¿Quien llama puede publicar en ese enlace? (operador del espacio dueño)
create or replace function public.output_link_publisher(p_token text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from output_links l
    where l.token = p_token and l.revoked_at is null
      and public.has_role(l.workspace_id, '{admin,editor,operator}')
  );
$$;
revoke execute on function public.output_link_valid(text) from public;
revoke execute on function public.output_link_publisher(text) from public, anon;
grant execute on function public.output_link_valid(text) to anon, authenticated;
grant execute on function public.output_link_publisher(text) to authenticated;

-- Canal out:<token>. Con el enlace se escucha (difusión y presencia) y se avisa presencia;
-- solo los operadores del espacio difunden el estado, así nadie con el enlace puede tomar la pantalla.
create policy "enlace de salida escucha" on realtime.messages
  for select to anon, authenticated
  using (realtime.topic() like 'out:%' and public.output_link_valid(split_part(realtime.topic(), ':', 2)));
create policy "enlace de salida avisa presencia" on realtime.messages
  for insert to anon, authenticated
  with check (
    realtime.topic() like 'out:%'
    and realtime.messages.extension = 'presence'
    and public.output_link_valid(split_part(realtime.topic(), ':', 2))
  );
create policy "operadores difunden a enlaces de salida" on realtime.messages
  for insert to authenticated
  with check (
    realtime.topic() like 'out:%'
    and public.output_link_publisher(split_part(realtime.topic(), ':', 2))
  );
