-- Tabla de planes aprobada por Martin el 2026-12-16.
-- Premium: hasta 3 espacios. Free: loops generativos y 1 rotación de anuncios (el tope de 1 lo controla la app).
update plans set max_workspaces_per_owner = 3 where id = 'premium';
update plans set features = (
  select array_agg(distinct f) from unnest(features || array['loops', 'announcements']) f
) where id = 'free';

-- Los espacios extra heredan el mejor plan PAGO de su dueño (la prueba Pro no se hereda).
create or replace function public.workspace_plan(ws uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  with own as (
    select case
      when s.status = 'trialing' and s.trial_ends_at > now() then 'pro'
      when s.status in ('active', 'past_due') then s.plan_id
      else 'free'
    end as plan
    from subscriptions s where s.workspace_id = ws
  ),
  inherited as (
    select s.plan_id as plan
    from workspaces w
    join workspaces o on o.owner_id = w.owner_id and o.id <> w.id
    join subscriptions s on s.workspace_id = o.id
    where w.id = ws and s.status in ('active', 'past_due')
  ),
  candidates as (
    select plan from own
    union all select plan from inherited
    union all select 'free'
  )
  select plan from candidates
  order by case plan when 'pro' then 2 when 'premium' then 1 else 0 end desc
  limit 1;
$$;

-- Solo el primer espacio de cada persona arranca con 14 días de prueba Pro.
create or replace function public.handle_new_workspace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into workspace_members (workspace_id, user_id, role) values (new.id, new.owner_id, 'admin');
  if exists (select 1 from workspaces where owner_id = new.owner_id and id <> new.id) then
    insert into subscriptions (workspace_id, plan_id, status) values (new.id, 'free', 'active');
  else
    insert into subscriptions (workspace_id, plan_id, status, trial_ends_at)
    values (new.id, 'free', 'trialing', now() + interval '14 days');
  end if;
  return new;
end $$;
