-- US-INVITE-06 (2026-12-13): see and cancel the invite links made for a story.
--
-- Who: whoever may share the story, the same rule as api.create_story_invite
-- (the teller's side). A reader is told no; anyone who can't open the story,
-- or asks about a link that doesn't exist, gets the same not_found, so nothing
-- leaks about which stories or links exist.
--
-- api.story_invites lists the links that still work (not used, not cancelled,
-- not expired, story not deleted, and the maker may still share it) and, so
-- the writer sees who came in, the links used in the last 30 days with the
-- name of whoever joined. The token is never returned: only its hash is
-- stored.
--
-- api.revoke_story_invite cancels one link. A link that was already used,
-- cancelled or had expired is left as it is, and the caller gets a plain
-- sentence saying so instead of an error. Nothing else changes: nobody loses
-- access, and the person who joined with a used link stays a reader.

create function app.require_story_sharer(p_actor uuid, p_story uuid, p_not_found text) returns app.stories
language plpgsql stable security definer set search_path = '' as $$
declare s app.stories;
begin
  select * into s from app.stories where id = p_story;
  if s.id is null or app.story_access(p_actor, p_story) is null then
    perform app.not_found(p_not_found);
  end if;
  if app.story_access(p_actor, p_story) = 'reader' then
    perform app.deny('Only the people in a story can change it.');
  end if;
  if app.role_for(p_actor, (app.latest_content(p_story)).teller_profile_id) is null then
    perform app.deny('Only the teller''s side can share this story.');
  end if;
  return s;
end $$;

create function api.story_invites(p_story uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.require_story_sharer(me, p_story, 'This story isn''t available.');
  teller uuid := (app.latest_content(p_story)).teller_profile_id;
begin
  return jsonb_build_object(
    'open', case when s.is_deleted or s.is_memory then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id,
        'createdAt', i.created_at,
        'expiresAt', i.expires_at,
        'createdByName', a.display_name
      ) order by i.created_at, i.id)
      from app.story_invites i
      join app.accounts a on a.id = i.created_by
      where i.story_id = p_story
        and not i.revoked
        and i.accepted_at is null
        and i.expires_at > now()
        -- The same test accept_story_invite makes: the maker may still share it.
        and app.role_for(i.created_by, teller) is not null
    ), '[]'::jsonb) end,
    'joined', coalesce((
      select jsonb_agg(jsonb_build_object(
        'acceptedByName', a.display_name,
        'acceptedAt', i.accepted_at
      ) order by i.accepted_at, i.id)
      from app.story_invites i
      join app.accounts a on a.id = i.accepted_by
      where i.story_id = p_story
        and i.accepted_at > now() - interval '30 days'
    ), '[]'::jsonb)
  );
end $$;

-- Returns null when the link was cancelled now, or a plain sentence when there
-- was nothing to cancel.
create function api.revoke_story_invite(p_invite uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  inv app.story_invites;
  missing constant text := 'This link isn''t available.';
begin
  select * into inv from app.story_invites where id = p_invite for update;
  if inv.id is null then perform app.not_found(missing); end if;
  perform app.require_story_sharer(me, inv.story_id, missing);

  if inv.revoked then return 'This link was already cancelled.'; end if;
  if inv.accepted_at is not null then return 'Someone already used this link, so there was nothing to cancel.'; end if;
  if inv.expires_at <= now() then return 'This link had already stopped working.'; end if;

  update app.story_invites set revoked = true where id = inv.id;
  perform app.audit(me, 'story.invite_revoked', null, inv.story_id);
  return null;
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on function api.story_invites(uuid), api.revoke_story_invite(uuid) from public, anon;
grant execute on function api.story_invites(uuid), api.revoke_story_invite(uuid) to authenticated;
