-- Tabla de planes v2: solo el primer espacio tiene prueba Pro; los extra heredan el plan pago del dueño.
\set ON_ERROR_STOP 0
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
insert into auth.users (id, email) values ('55555555-5555-5555-5555-555555555555', 'e@x.org') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';
select id as w1 from public.create_workspace('Primera') \gset
select public.workspace_plan(:'w1') as plan_primera_prueba;   -- pro (prueba)
reset role;
-- Termina la prueba y paga Premium.
update subscriptions set plan_id = 'premium', status = 'active', trial_ends_at = null where workspace_id = :'w1';
set role authenticated;
set request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';
select id as w2 from public.create_workspace('Segunda') \gset
select status as estado_segunda from subscriptions where workspace_id = :'w2';  -- active (sin prueba)
select public.workspace_plan(:'w2') as plan_segunda_hereda;   -- premium
select public.create_workspace('Tercera') is not null as tercera_ok;  -- t
select public.create_workspace('Cuarta');  -- debe fallar: PLAN_LIMIT:workspaces
reset role;
select array_position(features, 'loops') is not null and array_position(features, 'announcements') is not null as free_tiene_loops_y_anuncios from plans where id = 'free';
