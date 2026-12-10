-- Kit de marca: alta por un editor, rechazo de un id distinto al espacio y tipografía en medios.
\set ON_ERROR_STOP 0
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select id as ws from public.workspaces where name = 'Iglesia C' \gset
select public.library_upsert('brand_kits', jsonb_build_object('id',:'ws','workspace_id',:'ws','palette','{"primary":"#ff0000"}'::jsonb,'updated_at','2026-01-01T00:00:00Z'))->'palette'->>'primary' as primary_color;
-- Debe fallar: un kit con id distinto al del espacio.
select public.library_upsert('brand_kits', jsonb_build_object('id','dddddddd-0000-0000-0000-000000000001','workspace_id',:'ws','updated_at','2026-01-01T00:00:00Z'));
select public.library_upsert('media_files', jsonb_build_object('id','dddddddd-0000-0000-0000-000000000002','workspace_id',:'ws','name','Mi fuente','type','font','mime','font/woff2','size',1000,'updated_at','2026-01-01T00:00:00Z'))->>'type' as font_type;
reset role;
