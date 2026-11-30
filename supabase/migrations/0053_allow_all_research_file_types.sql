-- Allow any file format in GiGo's private research bucket.
-- Keep the existing 5 MiB limit and owner-folder isolation policies unchanged.
update storage.buckets
set allowed_mime_types = null,
    file_size_limit = 5242880,
    public = false
where id = 'gigo-research-private';
