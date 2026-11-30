-- Private GiGo research file bucket in the existing Supabase Storage project.
-- Signed-in user JWTs are used for object operations; no service-role key is needed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gigo-research-private','gigo-research-private',false,5242880,
  array['text/plain','text/html','text/csv','application/pdf']::text[])
on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists gigo_research_storage_select on storage.objects;
create policy gigo_research_storage_select on storage.objects for select to authenticated
using (bucket_id='gigo-research-private' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists gigo_research_storage_insert on storage.objects;
create policy gigo_research_storage_insert on storage.objects for insert to authenticated
with check (bucket_id='gigo-research-private' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists gigo_research_storage_delete on storage.objects;
create policy gigo_research_storage_delete on storage.objects for delete to authenticated
using (bucket_id='gigo-research-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
