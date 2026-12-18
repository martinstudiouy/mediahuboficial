-- Enlaces de salida: Premium puede crear pantallas pero no OBS; ajenos no los ven;
-- el canal out:<token> lo escucha cualquiera con el token, pero solo el espacio difunde.
\set ON_ERROR_STOP 0
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
grant usage on schema realtime to anon, authenticated;
grant select, insert on realtime.messages to anon, authenticated;
grant usage on sequence realtime.messages_id_seq to anon, authenticated;
set role authenticated;
set request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';
select id as w1 from public.workspaces where name = 'Primera' \gset
select public.workspace_plan(:'w1') as plan;
insert into public.output_links (workspace_id, name, kind) values (:'w1', 'TV hall', 'screen') returning token as tok \gset
-- Debe fallar: OBS es Pro.
insert into public.output_links (workspace_id, name, kind) values (:'w1', 'OBS', 'obs');
select count(*) as enlaces_propios from public.output_links;
select set_config('realtime.topic', 'out:' || :'tok', false);
-- Operador del espacio: difunde (1 fila).
insert into realtime.messages (topic, extension, payload) values ('out:' || :'tok', 'broadcast', '{}');
reset role;
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select count(*) as enlaces_ajenos from public.output_links;
-- Ajeno con el enlace: puede avisar presencia, NO difundir (debe fallar).
insert into realtime.messages (topic, extension, payload) values ('out:' || :'tok', 'presence', '{}');
insert into realtime.messages (topic, extension, payload) values ('out:' || :'tok', 'broadcast', '{"hack":1}');
reset role;
set role anon;
set request.jwt.claim.sub = '';
-- Visitante sin sesión: ve los mensajes del canal (2) y puede avisar presencia.
select count(*) as visibles_anon from realtime.messages;
insert into realtime.messages (topic, extension, payload) values ('out:' || :'tok', 'presence', '{}');
insert into realtime.messages (topic, extension, payload) values ('out:' || :'tok', 'broadcast', '{"hack":2}');
-- Token inventado: no ve nada.
select set_config('realtime.topic', 'out:00000000-0000-0000-0000-000000000000', false);
select count(*) as visibles_token_falso from realtime.messages;
reset role;
-- Revocado: deja de ser válido.
update public.output_links set revoked_at = now() where token = :'tok';
set role anon;
select set_config('realtime.topic', 'out:' || :'tok', false);
select count(*) as visibles_revocado from realtime.messages;
reset role;
