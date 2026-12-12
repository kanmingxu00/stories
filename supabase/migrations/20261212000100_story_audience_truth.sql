-- The story screen tells the truth about who can see a story (G1.2, G4.2;
-- findings FN-01, FN-05 of 2026-12-12).
--
-- get_story adds two fields:
--   lookedAfterBy: names of the accounts that own or manage someone in the
--     story, other than the viewer. Only profiles the viewer can already open
--     count (get_profile already shows their owner and managers), so this
--     reveals no one new. The screen says "whoever looks after them" for the
--     rest. Empty for readers.
--   sharedByName: for a reader, who shared it with them (story_audience.added_by),
--     not who wrote it. Null for co-owners, or if that account is gone.
-- No access rule changes: app.story_access still decides who sees what.

create function app.story_looked_after_by(p_viewer uuid, p_story uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(n.name order by n.first_granted, n.name), '[]'::jsonb)
  from (
    select app.account_name(pa.account_id) as name, min(pa.granted_at) as first_granted
    from app.story_people sp
    join app.profile_access mine on mine.profile_id = sp.profile_id and mine.account_id = p_viewer
    join app.profile_access pa on pa.profile_id = sp.profile_id and pa.account_id <> p_viewer
    where sp.story_id = p_story
    group by pa.account_id
  ) n
  where n.name is not null
$$;

create function app.story_shared_by(p_viewer uuid, p_story uuid) returns text
language sql stable security definer set search_path = '' as $$
  select app.account_name(a.added_by)
  from app.story_audience a
  join app.profile_access pa on pa.profile_id = a.profile_id and pa.account_id = p_viewer
  left join app.accounts me on me.id = p_viewer
  where a.story_id = p_story
  -- The viewer's own profile first, then the earliest share.
  order by (a.profile_id = me.self_profile_id) desc nulls last, a.added_at
  limit 1
$$;

create or replace function api.get_story(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  access text := app.story_access(me, p_story);
begin
  if access is null then perform app.not_found('This story isn''t available.'); end if;
  return app.story_json(me, p_story) || jsonb_build_object(
    'lookedAfterBy', case when access = 'coowner' then app.story_looked_after_by(me, p_story) else '[]'::jsonb end,
    'sharedByName', case when access = 'reader' then app.story_shared_by(me, p_story) end
  );
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on all functions in schema api from public, anon;
grant execute on all functions in schema api to authenticated;
