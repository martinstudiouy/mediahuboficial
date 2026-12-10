-- Fase 2 · Canal en vivo privado y medios en Storage.
-- Canal en vivo privado: solo miembros del espacio escuchan; solo operadores envían comandos.
create policy "miembros escuchan el canal en vivo" on realtime.messages
  for select to authenticated
  using (
    realtime.topic() like 'live:%'
    and public.is_member((split_part(realtime.topic(), ':', 2))::uuid)
  );

create policy "operadores publican en el canal en vivo" on realtime.messages
  for insert to authenticated
  with check (
    realtime.topic() like 'live:%'
    and public.has_role((split_part(realtime.topic(), ':', 2))::uuid, '{admin,editor,operator}')
  );

-- Medios del espacio: bucket privado, carpeta por espacio (<workspace_id>/<archivo>).
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 314572800)
on conflict (id) do nothing;

create policy "miembros leen medios" on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "operadores suben medios" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.has_role(((storage.foldername(name))[1])::uuid, '{admin,editor,operator}'));
create policy "operadores borran medios" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.has_role(((storage.foldername(name))[1])::uuid, '{admin,editor,operator}'));
