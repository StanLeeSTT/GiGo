-- Distribution records are created and advanced only by the trusted Worker.
-- Authenticated owners can read their own rows through RLS, but cannot forge a
-- published state, Whop IDs, checkout URLs or approval references through REST.
revoke all on table public.creator_course_distributions from public, anon, authenticated, service_role;
grant select on table public.creator_course_distributions to authenticated;
grant select, insert, update, delete on table public.creator_course_distributions to service_role;
