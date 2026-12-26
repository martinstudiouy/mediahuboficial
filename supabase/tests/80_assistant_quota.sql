-- Cupo del asistente: por espacio, por mes y solo desde el servidor.
\echo '--- asistente'
select id as ai_ws, owner_id as ai_owner from public.workspaces where name = 'Primera' \gset
update public.subscriptions set plan_id = 'premium', status = 'active', ai_requests_used = 0, ai_steps_used = 0, ai_period_start = date_trunc('month', now()) where workspace_id = :'ai_ws';
create or replace function pg_temp.check(name text, ok boolean) returns text language plpgsql as $$
begin
  if ok is not true then raise exception 'FALLA: %', name; end if;
  return 'ok: ' || name;
end $$;
select pg_temp.check('consume 1 de 100', public.consume_ai(:'ai_ws', :'ai_owner') = '{"ok": true, "used": 1, "limit": 100}');
select pg_temp.check('una vuelta no gasta consulta', public.consume_ai(:'ai_ws', :'ai_owner', true)->>'used' = '1');
select public.refund_ai(:'ai_ws');
select pg_temp.check('devolucion', (select ai_requests_used from public.subscriptions where workspace_id = :'ai_ws') = 0);
select pg_temp.check('ajeno al espacio', public.consume_ai(:'ai_ws', '00000000-0000-0000-0000-000000000009')->>'reason' = 'forbidden');
update public.subscriptions set ai_requests_used = 100 where workspace_id = :'ai_ws';
select pg_temp.check('sin cupo', public.consume_ai(:'ai_ws', :'ai_owner')->>'reason' = 'quota');
select pg_temp.check('sin cupo, termina lo empezado', (public.consume_ai(:'ai_ws', :'ai_owner', true)->>'ok')::boolean);
update public.subscriptions set ai_steps_used = 1200 where workspace_id = :'ai_ws';
select pg_temp.check('tope de vueltas', public.consume_ai(:'ai_ws', :'ai_owner', true)->>'reason' = 'quota');
update public.subscriptions set ai_period_start = ai_period_start - interval '1 month' where workspace_id = :'ai_ws';
select pg_temp.check('mes nuevo', public.consume_ai(:'ai_ws', :'ai_owner')->>'used' = '1');
update public.subscriptions set plan_id = 'free' where workspace_id = :'ai_ws';
select pg_temp.check('Free no incluye', public.consume_ai(:'ai_ws', :'ai_owner')->>'reason' = 'plan');
update public.subscriptions set status = 'trialing', trial_ends_at = now() + interval '5 days' where workspace_id = :'ai_ws';
select pg_temp.check('prueba con tope de 100', public.consume_ai(:'ai_ws', :'ai_owner')->>'limit' = '100');
select pg_temp.check('nadie lo llama desde el navegador',
  not has_function_privilege('authenticated', 'public.consume_ai(uuid,uuid,boolean)', 'execute')
  and not has_function_privilege('anon', 'public.consume_ai(uuid,uuid,boolean)', 'execute')
  and not has_function_privilege('authenticated', 'public.refund_ai(uuid)', 'execute')
  and has_function_privilege('service_role', 'public.consume_ai(uuid,uuid,boolean)', 'execute'));
