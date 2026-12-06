begin;

-- Supabase's RLS initplan advisor recommends evaluating auth.uid() once per
-- statement via a scalar subquery rather than once for every candidate row.
-- pg_policies normalizes scalar subqueries (for example, "( SELECT auth.uid() AS uid)"),
-- so identify and preserve those normalized forms rather than matching raw input text.
do $optimize$
declare
  policy_row record;
  next_qual text;
  next_check text;
  alter_statement text;
  before_count integer;
  after_count integer;
begin
  select count(*) into before_count
  from pg_policies
  where schemaname = 'public'
    and (
      regexp_replace(coalesce(qual, ''), '\(\s*SELECT\s+auth\.uid\(\)[^)]*\)', '', 'gi') ilike '%auth.uid()%'
      or regexp_replace(coalesce(with_check, ''), '\(\s*SELECT\s+auth\.uid\(\)[^)]*\)', '', 'gi') ilike '%auth.uid()%'
    );

  for policy_row in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (
        regexp_replace(coalesce(qual, ''), '\(\s*SELECT\s+auth\.uid\(\)[^)]*\)', '', 'gi') ilike '%auth.uid()%'
        or regexp_replace(coalesce(with_check, ''), '\(\s*SELECT\s+auth\.uid\(\)[^)]*\)', '', 'gi') ilike '%auth.uid()%'
      )
    order by tablename, policyname
  loop
    next_qual := policy_row.qual;
    if next_qual is not null then
      next_qual := regexp_replace(next_qual, '\(\s*SELECT\s+auth\.uid\(\)[^)]*\)', '__GIGO_AUTH_UID_SCALAR__', 'gi');
      next_qual := regexp_replace(next_qual, 'auth\.uid\(\)', '(select auth.uid())', 'gi');
      next_qual := replace(next_qual, '__GIGO_AUTH_UID_SCALAR__', '(select auth.uid())');
    end if;

    next_check := policy_row.with_check;
    if next_check is not null then
      next_check := regexp_replace(next_check, '\(\s*SELECT\s+auth\.uid\(\)[^)]*\)', '__GIGO_AUTH_UID_SCALAR__', 'gi');
      next_check := regexp_replace(next_check, 'auth\.uid\(\)', '(select auth.uid())', 'gi');
      next_check := replace(next_check, '__GIGO_AUTH_UID_SCALAR__', '(select auth.uid())');
    end if;

    alter_statement := format(
      'ALTER POLICY %I ON %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );
    if policy_row.qual is not null then
      alter_statement := alter_statement || format(' USING (%s)', next_qual);
    end if;
    if policy_row.with_check is not null then
      alter_statement := alter_statement || format(' WITH CHECK (%s)', next_check);
    end if;
    execute alter_statement;
  end loop;

  select count(*) into after_count
  from pg_policies
  where schemaname = 'public'
    and (
      regexp_replace(coalesce(qual, ''), '\(\s*SELECT\s+auth\.uid\(\)[^)]*\)', '', 'gi') ilike '%auth.uid()%'
      or regexp_replace(coalesce(with_check, ''), '\(\s*SELECT\s+auth\.uid\(\)[^)]*\)', '', 'gi') ilike '%auth.uid()%'
    );

  if after_count <> 0 then
    raise exception 'RLS initplan optimization left % unwrapped auth.uid() policies', after_count;
  end if;

  if before_count < 1 then
    raise exception 'Expected owner RLS policies were not found; refusing an empty optimization';
  end if;
end;
$optimize$;

commit;
