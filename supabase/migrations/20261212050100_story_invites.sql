-- ACT-01, ACT-02, ACT-10 (2026-12-12, owner decision B1/B2/B3): a story
-- reaches someone without an account through a single-story invite link.
--
-- The teller's side (the same rule as api.share_story) makes a link with
-- api.create_story_invite and sends it themselves with the iOS share sheet.
-- Stories sends nothing. Only a sha256 hash of the token is stored, so the
-- table never holds a usable link.
--
-- Nothing is readable before sign-up: the person confirms their email with a
-- code, finishes onboarding, and only then api.accept_story_invite adds their
-- own profile as a reader of that one story, exactly as share_story would
-- (added_by = the person who made the link). It opens nothing else.
--
-- A link works once, for 30 days, while the story is not deleted and its maker
-- may still share it. Every other case gets one neutral message that says
-- nothing about the story or whether the link ever existed (decision 1).
--
-- Accepting also connects the two accounts (ACT-10, option a). A connection
-- is a record that they know each other through Stories; it grants no access
-- by itself. api.list_connections lists them for the person who asks.

create table app.story_invites (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references app.stories (id) on delete cascade,
  token_hash text not null unique,
  created_by uuid references app.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  accepted_by uuid references app.accounts (id) on delete set null,
  accepted_at timestamptz,
  revoked boolean not null default false
);
create index story_invites_by_story on app.story_invites (story_id);
alter table app.story_invites enable row level security;

-- One row per pair, smaller id first.
create table app.connections (
  account_a uuid not null references app.accounts (id) on delete cascade,
  account_b uuid not null references app.accounts (id) on delete cascade,
  made_at timestamptz not null default now(),
  via_story uuid references app.stories (id) on delete set null,
  primary key (account_a, account_b),
  check (account_a < account_b)
);
create index connections_by_b on app.connections (account_b);
alter table app.connections enable row level security;

create function app.invite_hash(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
$$;

-- Make a single-story invite link token. Same rule as api.share_story: only
-- the teller's side of a story that isn't deleted. Returns the token once.
create function api.create_story_invite(p_story uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  s app.stories := app.lock_story(me, p_story);
  token text;
begin
  if s.is_deleted then perform app.invalid('Restore this story before sharing it.'); end if;
  if app.role_for(me, (app.latest_content(p_story)).teller_profile_id) is null then
    perform app.deny('Only the teller''s side can share this story.');
  end if;
  -- Two random v4 UUIDs: 244 random bits, 64 hex characters.
  token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into app.story_invites (story_id, token_hash, created_by) values (p_story, app.invite_hash(token), me);
  perform app.audit(me, 'story.invite_created', null, p_story);
  return token;
end $$;

-- Accept an invite link. For a signed-in, onboarded account. Returns the
-- story id. Someone who can already see the story just gets the id back and
-- the link stays unused (so opening your own link doesn't spend it).
create function api.accept_story_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  my_self uuid;
  inv app.story_invites;
  s app.stories;
  neutral constant text := 'This invite link has expired or was already used.';
begin
  select * into inv from app.story_invites where token_hash = app.invite_hash(p_token) for update;
  if inv.id is null or inv.revoked or inv.accepted_at is not null or inv.expires_at <= now() or inv.created_by is null then
    perform app.invalid(neutral);
  end if;
  select * into s from app.stories where id = inv.story_id for update;
  if s.id is null or s.is_deleted then perform app.invalid(neutral); end if;
  -- The maker must still be allowed to share it today.
  if app.role_for(inv.created_by, (app.latest_content(s.id)).teller_profile_id) is null then
    perform app.invalid(neutral);
  end if;

  if app.story_access(me, s.id) is not null then return s.id; end if;

  select self_profile_id into my_self from app.accounts where id = me;
  if my_self is null then perform app.invalid(neutral); end if;

  insert into app.story_audience (story_id, profile_id, added_by) values (s.id, my_self, inv.created_by);
  update app.story_invites set accepted_by = me, accepted_at = now() where id = inv.id;
  insert into app.connections (account_a, account_b, via_story)
  values (least(me, inv.created_by), greatest(me, inv.created_by), s.id)
  on conflict do nothing;
  perform app.audit(inv.created_by, 'story.shared', my_self, s.id, me);
  perform app.audit(me, 'story.invite_accepted', my_self, s.id, inv.created_by);
  return s.id;
end $$;

-- People I'm connected with: their chosen name and own profile id. Only the
-- other side of my own connections; nothing about anyone else.
create function api.list_connections() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.current_account();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'accountId', o.id,
      'displayName', o.display_name,
      'selfProfileId', o.self_profile_id,
      'connectedAt', c.made_at
    ) order by c.made_at, o.id)
    from app.connections c
    join app.accounts o on o.id = case when c.account_a = me then c.account_b else c.account_a end
    where me in (c.account_a, c.account_b)
  ), '[]'::jsonb);
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on function api.create_story_invite(uuid), api.accept_story_invite(text), api.list_connections() from public, anon;
grant execute on function api.create_story_invite(uuid), api.accept_story_invite(text), api.list_connections() to authenticated;
