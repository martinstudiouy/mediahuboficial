-- Carpetas: alta, elemento con carpeta y permisos de plan nuevos.
\set ON_ERROR_STOP 0
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select id as ws from public.workspaces where name = 'Iglesia C' \gset
select public.library_upsert('media_folders', jsonb_build_object('id','cccccccc-0000-0000-0000-000000000001','workspace_id',:'ws','name','Fondos','color','#0a84ff','sort',1,'updated_at','2026-01-01T00:00:00Z'))->>'name' as folder;
select public.library_upsert('loops', jsonb_build_object('id','cccccccc-0000-0000-0000-000000000002','workspace_id',:'ws','name','L','folder_id','cccccccc-0000-0000-0000-000000000001','updated_at','2026-01-01T00:00:00Z'))->>'folder_id' as loop_folder;
reset role;
select 'library_folders' = any(features) as free_has_folders from public.plans where id = 'free';
