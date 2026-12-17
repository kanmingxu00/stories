-- ACT-10, composer half (2026-12-12 owner decision B3: two accounts connect
-- when an invite link is accepted). A story may now also mention the own
-- (self) profile of an account the writer is connected with. Nothing else
-- about mentions changes: a mentioned connection becomes one of the story's
-- people under the existing story_people / app.story_access rules, exactly
-- like any other mention.
--
-- A connection can't be chosen as teller: the teller check still requires a
-- role on that profile (app.role_for), which a connection does not give.
--
-- Mentioning anyone else (a stranger's self profile, or a profile only a
-- connection looks after) gets the same neutral refusal as before, so the
-- refusal never says whether that profile exists or belongs to someone.

-- Is p_profile the self profile of an account p_actor is connected with?
create function app.is_connected_self(p_actor uuid, p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from app.connections c
    join app.accounts o on o.id = case when c.account_a = p_actor then c.account_b else c.account_a end
    where p_actor in (c.account_a, c.account_b)
      and o.self_profile_id = p_profile
  )
$$;

-- Replaces the last definition (20261126000000_rules_hardening.sql); the only
-- change is the extra "or a connection's own profile" in the mention check.
create or replace function app.validate_draft(
  p_actor uuid, p_teller uuid, p_title text, p_body text, p_occurred jsonb,
  p_prev_teller uuid default null, p_prev_people uuid[] default '{}'
) returns uuid[] language plpgsql stable security definer set search_path = '' as $$
declare
  others uuid[];
  blocked uuid;
  plain text;
begin
  if p_teller is null then perform app.invalid('Choose who is telling this story.'); end if;
  if p_teller is distinct from p_prev_teller and app.role_for(p_actor, p_teller) is null then
    perform app.deny('You can only tell stories as people you own or manage.');
  end if;
  if char_length(app.clean(p_title)) > 120 then perform app.invalid('That title is too long.'); end if;
  plain := app.clean(app.plain_text(coalesce(p_body, '')));
  if plain = '' then perform app.invalid('Write the story.'); end if;
  if char_length(plain) > 20000 then perform app.invalid('That story is too long.'); end if;

  select coalesce(array_agg(id), '{}') into others
  from unnest(app.mentioned_ids(p_body)) id where id <> p_teller;
  if cardinality(others) = 0 then
    perform app.invalid('Stories here are always about someone. Mention at least one other person with @.');
  end if;
  select id into blocked from unnest(others) id
  where not (id = any (p_prev_people))
    and app.role_for(p_actor, id) is null
    and not app.is_connected_self(p_actor, id)
  limit 1;
  if blocked is not null then perform app.deny('You''ve mentioned someone you don''t have access to.'); end if;

  perform app.validate_occurred(p_occurred);
  return others;
end $$;

revoke execute on function app.is_connected_self(uuid, uuid) from public, anon, authenticated;
