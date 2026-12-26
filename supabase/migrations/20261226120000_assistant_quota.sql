-- Asistente con IA: cupo mensual por espacio, controlado por el servidor.
-- Un pedido de la persona cuenta como 1 consulta. Las vueltas que da el asistente para usar sus
-- herramientas se cuentan aparte, con un tope propio, para que nadie las use como consultas gratis.

alter table public.subscriptions add column if not exists ai_steps_used int not null default 0;

create or replace function public.consume_ai(p_ws uuid, p_user uuid, p_step boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  lim int;
  feats text[];
  sub subscriptions%rowtype;
begin
  if not exists (select 1 from workspace_members where workspace_id = p_ws and user_id = p_user) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  -- Bloquea la fila: dos pedidos a la vez no pueden pasarse del cupo.
  select * into sub from subscriptions where workspace_id = p_ws for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'plan');
  end if;
  select p.ai_monthly_requests, p.features into lim, feats from plans p where p.id = public.workspace_plan(p_ws);
  if lim is null or lim <= 0 or not ('ai_basic' = any (feats)) then
    return jsonb_build_object('ok', false, 'reason', 'plan');
  end if;
  -- La prueba gratis no abre el cupo completo de Pro: cada consulta tiene costo.
  if sub.status = 'trialing' then
    lim := least(lim, 100);
  end if;
  if sub.ai_period_start < date_trunc('month', now()) then
    sub.ai_requests_used := 0;
    sub.ai_steps_used := 0;
    sub.ai_period_start := date_trunc('month', now());
  end if;
  if (not p_step and sub.ai_requests_used >= lim) or (p_step and sub.ai_steps_used >= lim * 12) then
    return jsonb_build_object('ok', false, 'reason', 'quota', 'used', sub.ai_requests_used, 'limit', lim);
  end if;
  if p_step then
    sub.ai_steps_used := sub.ai_steps_used + 1;
  else
    sub.ai_requests_used := sub.ai_requests_used + 1;
  end if;
  update subscriptions
    set ai_requests_used = sub.ai_requests_used, ai_steps_used = sub.ai_steps_used, ai_period_start = sub.ai_period_start
    where workspace_id = p_ws;
  return jsonb_build_object('ok', true, 'used', sub.ai_requests_used, 'limit', lim);
end $$;

-- Devuelve la consulta si el proveedor falló antes de contestar.
create or replace function public.refund_ai(p_ws uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update subscriptions set ai_requests_used = greatest(ai_requests_used - 1, 0) where workspace_id = p_ws;
$$;

revoke all on function public.consume_ai(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.refund_ai(uuid) from public, anon, authenticated;
grant execute on function public.consume_ai(uuid, uuid, boolean) to service_role;
grant execute on function public.refund_ai(uuid) to service_role;
