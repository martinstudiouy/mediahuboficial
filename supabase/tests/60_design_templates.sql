-- Plantillas de diseño: alta por un miembro, tipo inválido rechazado y alguien ajeno no la ve.
\set ON_ERROR_STOP 0
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select id as ws from public.workspaces where name = 'Iglesia C' \gset
select public.library_upsert('design_templates', jsonb_build_object('id','eeeeeeee-0000-0000-0000-000000000001','workspace_id',:'ws','name','Bienvenida','kind','announcement','data','{"elements":[{"id":"a","type":"text","text":"Hola"}]}'::jsonb,'updated_at','2026-01-01T00:00:00Z'))->'data'->'elements'->0->>'text' as plantilla_texto;
-- Debe fallar: tipo inválido.
select public.library_upsert('design_templates', jsonb_build_object('id','eeeeeeee-0000-0000-0000-000000000002','workspace_id',:'ws','name','X','kind','otra','updated_at','2026-01-01T00:00:00Z'));
-- Un tercio inferior guardado.
select public.library_upsert('design_templates', jsonb_build_object('id','eeeeeeee-0000-0000-0000-000000000003','workspace_id',:'ws','name','Pastor','kind','lower_third','data','{"lowerThird":{"title":"Pastor Juan"}}'::jsonb,'updated_at','2026-01-01T00:00:00Z'))->>'kind' as tercio;
select count(*) as plantillas_visibles from public.design_templates;
reset role;
-- Alguien de otro espacio no las ve.
set role authenticated;
set request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';
select count(*) as plantillas_ajenas from public.design_templates;
reset role;
