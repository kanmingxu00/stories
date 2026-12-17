-- ACT-R4-01 (owner decision 2026-12-13): a stories:// invite link opens
-- nothing for someone who doesn't have the app yet. Until there is a real web
-- link (later, with a domain and hosting), each invite also gets a short code
-- that can be typed after installing and signing up.
--
-- A code is 8 characters from an alphabet with no 0/O/1/I/L, shown grouped as
-- 'K7QM-3XTP'. Like the token, only a sha256 hash is kept. It lives on the
-- same app.story_invites row as the link, so the same rules apply to both: 30
-- days, one use (using either uses the invite), cancelled with the link, and
-- refused for a deleted story, a memory, or a maker who may no longer share.
--
-- api.create_story_invite_with_code makes the invite through
-- api.create_story_invite (so its checks stay in one place) and adds a code.
-- api.create_story_invite still returns just the token for older callers.
--
-- api.accept_story_invite_code takes a typed code (case, dashes and spaces
-- don't matter). Every failure gets one neutral sentence that says nothing
-- about the story or whether the code ever existed. A failed try is counted
-- per account; after 10 in an hour the next is refused with a plain sentence
-- before the code is even looked at, so codes can't be guessed. Because the
-- try must be kept, a refused code is returned as {"refused": ...} instead of
-- raised (a raise would roll the count back). Success is {"storyId": ...}.

alter table app.story_invites add column code_hash text unique;

create table app.invite_code_tries (
  account_id uuid not null references app.accounts (id) on delete cascade,
  tried_at timestamptz not null default now()
);
create index invite_code_tries_by_account on app.invite_code_tries (account_id, tried_at);
alter table app.invite_code_tries enable row level security;

-- What a typed code means: upper case, letters and digits only.
create function app.invite_code_normal(p_code text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g')
$$;

-- Hashed apart from link tokens, so a code can never match a token.
create function app.invite_code_hash(p_code text) returns text
language sql immutable set search_path = '' as $$
  select app.invite_hash('code:' || app.invite_code_normal(p_code))
$$;

-- 8 characters from 31 (about 40 bits), drawn without bias from the random
-- bytes of v4 UUIDs (bytes 6 and 8 carry version bits and are skipped).
create function app.new_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text := '';
  bytes bytea;
  b int;
  i int;
begin
  while length(code) < 8 loop
    bytes := uuid_send(gen_random_uuid());
    foreach i in array array[0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 15] loop
      b := get_byte(bytes, i);
      -- 248 = 31 * 8: anything above would favour the first letters.
      if b < 248 and length(code) < 8 then
        code := code || substr(alphabet, b % 31 + 1, 1);
      end if;
    end loop;
  end loop;
  return code;
end $$;

-- Make an invite with a link and a code. The same rule as
-- api.create_story_invite, which it calls. Returns both once.
create function api.create_story_invite_with_code(p_story uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  token text := api.create_story_invite(p_story);
  code text;
begin
  loop
    code := app.new_invite_code();
    begin
      update app.story_invites set code_hash = app.invite_code_hash(code) where token_hash = app.invite_hash(token);
      exit;
    exception when unique_violation then
      -- Another invite already has this code: draw again.
    end;
  end loop;
  return jsonb_build_object('token', token, 'code', substr(code, 1, 4) || '-' || substr(code, 5, 4));
end $$;

-- Accept an invite by its code. The same outcome as api.accept_story_invite
-- (as 20261212060100_memory_fixes.sql), looked up by code instead of token.
create function api.accept_story_invite_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_account();
  my_self uuid;
  inv app.story_invites;
  s app.stories;
  neutral constant text := 'That code didn''t work. Check it, or ask whoever sent it for a new one.';
begin
  -- One try at a time per account, so parallel tries can't slip past the count.
  perform pg_advisory_xact_lock(hashtextextended('invite_code:' || me::text, 0));
  delete from app.invite_code_tries where account_id = me and tried_at < now() - interval '1 day';
  if (select count(*) from app.invite_code_tries where account_id = me and tried_at > now() - interval '1 hour') >= 10 then
    perform app.invalid('Too many tries for now. Wait an hour, then try the code again.');
  end if;

  if length(app.invite_code_normal(p_code)) = 8 then
    select * into inv from app.story_invites where code_hash = app.invite_code_hash(p_code) for update;
  end if;
  if inv.id is not null and not inv.revoked and inv.accepted_at is null and inv.expires_at > now()
     and inv.created_by is not null then
    select * into s from app.stories where id = inv.story_id for update;
    if s.id is not null and (s.is_deleted or s.is_memory) then
      s := null;
    end if;
    -- The maker must still be allowed to share it today.
    if s.id is not null then
      if app.role_for(inv.created_by, (app.latest_content(s.id)).teller_profile_id) is null then
        s := null;
      end if;
    end if;
  end if;
  if s.id is null then
    insert into app.invite_code_tries (account_id) values (me);
    return jsonb_build_object('refused', neutral);
  end if;

  if app.story_access(me, s.id) is not null then return jsonb_build_object('storyId', s.id); end if;

  select self_profile_id into my_self from app.accounts where id = me;
  if my_self is null then
    insert into app.invite_code_tries (account_id) values (me);
    return jsonb_build_object('refused', neutral);
  end if;

  insert into app.story_audience (story_id, profile_id, added_by) values (s.id, my_self, inv.created_by);
  update app.story_invites set accepted_by = me, accepted_at = now() where id = inv.id;
  insert into app.connections (account_a, account_b, via_story)
  values (least(me, inv.created_by), greatest(me, inv.created_by), s.id)
  on conflict do nothing;
  perform app.audit(inv.created_by, 'story.shared', my_self, s.id, me);
  perform app.audit(me, 'story.invite_accepted', my_self, s.id, inv.created_by);
  return jsonb_build_object('storyId', s.id);
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on function api.create_story_invite_with_code(uuid), api.accept_story_invite_code(text) from public, anon;
grant execute on function api.create_story_invite_with_code(uuid), api.accept_story_invite_code(text) to authenticated;
