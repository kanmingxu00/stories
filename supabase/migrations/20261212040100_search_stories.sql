-- RD-04: story search for the Search tab.
--
-- Finds stories the caller can already read (the same rule as
-- api.list_stories and app.story_access: they own or manage someone in it, or
-- it was shared with a profile they own or manage) whose current title or text
-- contains the query, case-insensitively. Deleted stories are left out, since
-- their content is withheld anyway. No access rule changes.
--
-- The query is matched literally: %, _ and \ are escaped, so they are not
-- wildcards. Under 2 characters returns nothing. Newest first, at most 50.

create function api.search_stories(p_query text, p_limit int default 20) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  q text := left(btrim(coalesce(p_query, '')), 100);
  page_size int := least(greatest(coalesce(p_limit, 20), 1), 50);
  pat text;
begin
  if char_length(q) < 2 then return '[]'::jsonb; end if;
  pat := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return coalesce((
    select jsonb_agg(app.story_json(me, x.id) order by x.created_at desc, x.id desc)
    from (
      select s.id, s.created_at
      from app.stories s
      join app.story_versions v on v.story_id = s.id and v.number = s.current_version
      where not s.is_deleted
        and (exists (
            select 1 from app.story_people sp
            join app.profile_access pa on pa.profile_id = sp.profile_id and pa.account_id = me
            where sp.story_id = s.id)
          or exists (
            select 1 from app.story_audience a
            join app.profile_access pa on pa.profile_id = a.profile_id and pa.account_id = me
            where a.story_id = s.id))
        -- Match the words people see: "@[Dad](p:<id>)" is searched as "Dad".
        and (v.title ilike pat escape '\'
          or regexp_replace(v.body, '@\[([^]]*)\]\(p:[^)]*\)', '\1', 'g') ilike pat escape '\')
      order by s.created_at desc, s.id desc
      limit page_size
    ) x
  ), '[]'::jsonb);
end $$;

revoke execute on all functions in schema api from public, anon;
grant execute on function api.search_stories(text, int) to authenticated;
