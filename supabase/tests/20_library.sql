-- Biblioteca en la nube: gana el updated_at más nuevo, bajas definitivas, RLS y cupo de almacenamiento.
-- Errores esperados: RLS (otro usuario), PLAN_LIMIT:storage.
\set ON_ERROR_STOP 0
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
insert into auth.users values ('33333333-3333-3333-3333-333333333333','c@x.com','{}'),('44444444-4444-4444-4444-444444444444','d@x.com','{}');
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select id as ws from public.create_workspace('Iglesia C') \gset
select public.library_upsert('loops', jsonb_build_object('id','bbbbbbbb-0000-0000-0000-000000000001','workspace_id',:'ws','name','Uno','config','{"preset":"aurora"}'::jsonb,'updated_at','2026-01-02T00:00:00Z'))->>'name' as inserted;
select public.library_upsert('loops', jsonb_build_object('id','bbbbbbbb-0000-0000-0000-000000000001','workspace_id',:'ws','name','Viejo','config','{}'::jsonb,'updated_at','2026-01-01T00:00:00Z'))->>'name' as older_loses;
select public.library_upsert('loops', jsonb_build_object('id','bbbbbbbb-0000-0000-0000-000000000001','workspace_id',:'ws','name','Nuevo','config','{}'::jsonb,'updated_at','2026-01-03T00:00:00Z'))->>'name' as newer_wins;
select public.library_upsert('loops', jsonb_build_object('id','bbbbbbbb-0000-0000-0000-000000000001','workspace_id',:'ws','deleted_at','2026-01-04T00:00:00Z','updated_at','2026-01-04T00:00:00Z'))->>'deleted_at' is not null as deleted;
select public.library_upsert('loops', jsonb_build_object('id','bbbbbbbb-0000-0000-0000-000000000001','workspace_id',:'ws','name','Revive','updated_at','2026-01-05T00:00:00Z'))->>'name' as stays_deleted;
select public.library_upsert('announcement_decks', jsonb_build_object('id','bbbbbbbb-0000-0000-0000-000000000002','workspace_id',:'ws','name','Avisos','interval_sec',10,'slides','[{"id":"s1"}]'::jsonb,'updated_at','2026-01-01T00:00:00Z'))->'slides' as deck;
select public.library_upsert('media_files', jsonb_build_object('id','bbbbbbbb-0000-0000-0000-000000000003','workspace_id',:'ws','name','foto','type','image','mime','image/jpeg','size',1000,'updated_at','2026-01-01T00:00:00Z'))->>'size' as media;
-- otro usuario no ve ni escribe
set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
select count(*) as other_sees from public.loops;
select public.library_upsert('loops', jsonb_build_object('id','bbbbbbbb-0000-0000-0000-000000000009','workspace_id',:'ws','name','hack','updated_at','2026-01-01T00:00:00Z'));
-- cupo: en Free (500 MB) un archivo de 600 MB no entra
reset role;
update public.subscriptions set trial_ends_at = now() - interval '1 day' where workspace_id = :'ws';
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select public.library_upsert('media_files', jsonb_build_object('id','bbbbbbbb-0000-0000-0000-000000000004','workspace_id',:'ws','name','video','type','video','size',629145600,'updated_at','2026-01-01T00:00:00Z'));
select count(*) as media_count from public.media_files;
