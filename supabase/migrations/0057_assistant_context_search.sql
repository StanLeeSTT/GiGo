-- Search owner-private memories and conversation history with native Postgres full-text search.
-- No external embedding API or paid vector service is required.
create index if not exists memory_items_search_fts_idx
  on public.memory_items using gin (
    setweight(to_tsvector('simple', coalesce(category, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(content, '')), 'B')
  );

create index if not exists assistant_messages_search_fts_idx
  on public.assistant_messages using gin (
    to_tsvector('simple', coalesce(content, ''))
  );

create or replace function public.gigo_search_memory(
  p_query text,
  p_limit integer default 10
)
returns table (
  id uuid,
  category text,
  content text,
  source text,
  confidence numeric,
  created_at timestamptz,
  updated_at timestamptz,
  relevance real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with query_terms as (
    select pg_catalog.string_agg(term || ':*', ' | ' order by term) as query_text
    from (
      select distinct token as term
      from pg_catalog.regexp_split_to_table(
        pg_catalog.lower(pg_catalog.left(coalesce(p_query, ''), 500)),
        '[^[:alnum:]]+'
      ) as tokens(token)
      where pg_catalog.char_length(token) between 3 and 40
        and token not in (
          'the','and','for','with','from','that','this','about','what','when','where','were',
          'have','has','had','our','your','their','into','onto','then','than','them','they',
          'you','are','was','how','why','who','which','previous','conversation','conversations',
          'discussion','discussions','please','did','tell','show','find','search','continue','okay',
          'stopped','yes','next','gigo'
        )
      order by token
      limit 12
    ) terms
  ),
  parsed as (
    select case when query_text is null then null
      else pg_catalog.to_tsquery('simple'::regconfig, query_text)
    end as tsq
    from query_terms
  )
  select
    m.id, m.category, pg_catalog.left(m.content, 5000), m.source, m.confidence,
    m.created_at, m.updated_at,
    pg_catalog.ts_rank_cd(
      setweight(to_tsvector('simple', coalesce(m.category, '')), 'A') ||
      setweight(to_tsvector('simple', coalesce(m.content, '')), 'B'),
      parsed.tsq
    ) as relevance
  from public.memory_items m
  cross join parsed
  where m.user_id = (select auth.uid())
    and m.is_active = true
    and parsed.tsq is not null
    and (
      setweight(to_tsvector('simple', coalesce(m.category, '')), 'A') ||
      setweight(to_tsvector('simple', coalesce(m.content, '')), 'B')
    ) @@ parsed.tsq
  order by relevance desc, m.updated_at desc
  limit greatest(1, least(coalesce(p_limit, 10), 20));
$$;

create or replace function public.gigo_search_conversations(
  p_query text,
  p_limit integer default 10,
  p_exclude_conversation_id uuid default null,
  p_exclude_message_id uuid default null
)
returns table (
  id uuid,
  conversation_id uuid,
  role text,
  content text,
  created_at timestamptz,
  conversation_title text,
  relevance real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with query_terms as (
    select pg_catalog.string_agg(term || ':*', ' | ' order by term) as query_text
    from (
      select distinct token as term
      from pg_catalog.regexp_split_to_table(
        pg_catalog.lower(pg_catalog.left(coalesce(p_query, ''), 500)),
        '[^[:alnum:]]+'
      ) as tokens(token)
      where pg_catalog.char_length(token) between 3 and 40
        and token not in (
          'the','and','for','with','from','that','this','about','what','when','where','were',
          'have','has','had','our','your','their','into','onto','then','than','them','they',
          'you','are','was','how','why','who','which','previous','conversation','conversations',
          'discussion','discussions','please','tell','show','find','search','continue','okay',
          'stopped','yes','next','gigo'
        )
      order by token
      limit 12
    ) terms
  ),
  parsed as (
    select case when query_text is null then null
      else pg_catalog.to_tsquery('simple'::regconfig, query_text)
    end as tsq
    from query_terms
  )
  select
    m.id,
    m.conversation_id,
    m.role,
    pg_catalog.left(m.content, 2000),
    m.created_at,
    c.title,
    pg_catalog.ts_rank_cd(to_tsvector('simple', coalesce(m.content, '')), parsed.tsq)
      + case when m.role = 'user' then 0.05::real else 0::real end as relevance
  from public.assistant_messages m
  join public.assistant_conversations c
    on c.id = m.conversation_id and c.user_id = m.user_id
  cross join parsed
  where m.user_id = (select auth.uid())
    and parsed.tsq is not null
    and (p_exclude_conversation_id is null or m.conversation_id <> p_exclude_conversation_id)
    and (p_exclude_message_id is null or m.id <> p_exclude_message_id)
    and to_tsvector('simple', coalesce(m.content, '')) @@ parsed.tsq
  order by relevance desc, m.created_at desc
  limit greatest(1, least(coalesce(p_limit, 10), 30));
$$;

revoke all on function public.gigo_search_memory(text, integer) from public, anon;
revoke all on function public.gigo_search_conversations(text, integer, uuid, uuid) from public, anon;
grant execute on function public.gigo_search_memory(text, integer) to authenticated;
grant execute on function public.gigo_search_conversations(text, integer, uuid, uuid) to authenticated;

comment on function public.gigo_search_memory(text, integer) is
  'Owner-scoped, ranked keyword retrieval over active saved memories; uses native Postgres full-text search.';
comment on function public.gigo_search_conversations(text, integer, uuid, uuid) is
  'Owner-scoped, ranked retrieval over prior assistant messages; uses native Postgres full-text search.';
