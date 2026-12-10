-- Corrige la política de subida: dentro del exists, `name` se resolvía como media_files.name
-- (el nombre visible del archivo) en vez de storage.objects.name (la ruta). Se califica la columna.
drop policy if exists "operadores suben medios" on storage.objects;
create policy "operadores suben medios" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'media'
    and public.has_role(((storage.foldername(objects.name))[1])::uuid, '{admin,editor,operator}')
    and exists (
      select 1 from public.media_files f
      where f.id::text = split_part(storage.filename(objects.name), '.', 1)
        and f.workspace_id::text = (storage.foldername(objects.name))[1]
        and f.deleted_at is null
    )
  );
