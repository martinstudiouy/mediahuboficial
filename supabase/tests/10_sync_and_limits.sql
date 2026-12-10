-- Prueba de la migración: fusión LWW, RLS entre espacios, prueba Pro, límites del plan e invitaciones.
-- Errores esperados: RLS (línea 'hack'), PLAN_LIMIT:songs, PLAN_LIMIT:workspaces, PLAN_LIMIT:members.
\set ON_ERROR_STOP 0
grant usage on schema public, auth to authenticated;
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema public, auth to authenticated;
insert into auth.users values ('11111111-1111-1111-1111-111111111111','a@x.com','{"full_name":"Ana"}'),('22222222-2222-2222-2222-222222222222','b@x.com','{}');
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select id as ws from public.create_workspace('Iglesia A') \gset
select public.workspace_plan(:'ws') as plan_trial;
-- alta vía sync_upsert
select public.sync_upsert('songs', jsonb_build_object('id','aaaaaaaa-0000-0000-0000-000000000001','workspace_id',:'ws','title','Uno','author','X','field_versions','{"title":100,"author":100}'::jsonb))->>'title' as inserted;
-- fusión: título más nuevo gana, autor más viejo pierde
select s->>'title' as title, s->>'author' as author, s->'field_versions' as fv from (select public.sync_upsert('songs', jsonb_build_object('id','aaaaaaaa-0000-0000-0000-000000000001','workspace_id',:'ws','title','Dos','author','VIEJO','field_versions','{"title":200,"author":50}'::jsonb)) s) q;
-- marca del futuro se recorta
select (s->'field_versions'->>'notes')::bigint < 99999999999999 as clamped from (select public.sync_upsert('songs', jsonb_build_object('id','aaaaaaaa-0000-0000-0000-000000000001','workspace_id',:'ws','notes','n','field_versions','{"notes":99999999999999}'::jsonb)) s) q;
-- otro usuario no ve ni escribe
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select count(*) as other_sees from public.songs;
select public.sync_upsert('songs', jsonb_build_object('id','aaaaaaaa-0000-0000-0000-000000000002','workspace_id',:'ws','title','hack','field_versions','{"title":1}'::jsonb));
-- límite Free: termina la prueba y se cargan 50 canciones
reset role;
update public.subscriptions set trial_ends_at = now() - interval '1 day';
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select public.workspace_plan(:'ws') as plan_after;
select count(*) from (select public.sync_upsert('songs', jsonb_build_object('id', gen_random_uuid(), 'workspace_id', :'ws','title','x','field_versions','{"title":1}'::jsonb)) from generate_series(1,49)) q;
select public.sync_upsert('songs', jsonb_build_object('id', gen_random_uuid(), 'workspace_id', :'ws','title','51','field_versions','{"title":1}'::jsonb));
-- segundo espacio en Free: bloqueado
select public.create_workspace('Otra');
-- invitación y aceptación
insert into public.invitations (workspace_id, email, role, invited_by) values (:'ws','b@x.com','editor','11111111-1111-1111-1111-111111111111') returning token as tok \gset
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select public.accept_invitation(:'tok');
