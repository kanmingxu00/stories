-- Finishing an account closure never changes who can read a memory (MD-1;
-- decision 2026-12-13 "Closing an account": "Stories they wrote stay for the
-- people in them. Nothing about who can read a story changes.").
--
-- 20261213020103_memory_access_follow.sql recomputes a memory's people when
-- its teller's side gains or loses a page. When a closing writer's own page
-- passes to its helper, that helper usually can't open the stories the
-- writer told for others, so a memory the writer told as themselves lost the
-- original's people (for example the helper of Dad and Grandma could no
-- longer read it). Access changes made by app.finish_account_closure now
-- leave memories as they are. Every other change of who looks after whom
-- (helper removed, helper steps down, hand-over) works as before.
--
-- How: finish_account_closure flushes any earlier pending recompute (so
-- changes made before it in the same transaction are handled as usual),
-- sets the transaction-local flag app.finishing_closure, does its work,
-- fires its own pending recomputes while the flag is on (they return
-- early), then clears the flag. Nothing waits for commit, so the flag is
-- scoped exactly to the closure's own changes.

-- From 20261213020103_memory_access_follow.sql, plus: nothing to do while a
-- closure is being finished.
create or replace function app.memories_follow_access() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  m record;
begin
  if coalesce(current_setting('app.finishing_closure', true), '') = 'on' then
    return null;
  end if;
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  for m in
    select s.id, (app.latest_content(s.id)).teller_profile_id as teller
    from app.stories s
    where s.is_memory and s.reply_to is not null
      and exists (
        select 1 from app.story_people sp
        where sp.story_id = s.id and sp.is_teller
          and (sp.profile_id = r.profile_id
            or sp.profile_id in (select pa.profile_id from app.profile_access pa where pa.account_id = r.account_id)))
  loop
    perform app.set_story_people(m.id, m.teller, '{}');
  end loop;
  return null;
end $$;

-- From 20261213030101_closure_hardening.sql, plus: memories keep their
-- people through the closure's own changes of access.
create or replace function app.finish_account_closure(p_account uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p uuid;
  heir uuid;
  acc app.accounts := (select a from app.accounts a where a.id = p_account);
begin
  -- Anything already waiting from before the closure is handled as usual.
  set constraints app.memories_follow_access immediate;
  set constraints app.memories_follow_access deferred;
  perform set_config('app.finishing_closure', 'on', true);

  perform app.end_closing_ties(p_account);
  for p in
    select profile_id from app.profile_access where account_id = p_account and role = 'owner' order by profile_id
  loop
    select h.account_id into heir
    from app.profile_access h join app.accounts ha on ha.id = h.account_id
    where h.profile_id = p and h.role = 'manager' and h.account_id <> p_account and ha.closing_at is null
    order by h.granted_at, h.account_id
    limit 1;
    if heir is not null then
      perform app.give_profile(p, p_account, heir, false);
    elsif acc.erase_self_on_close and p = acc.self_profile_id then
      perform app.erase_page_now(p_account, p);
    end if;
    -- Any other page whose helpers all left in the meantime stays, looked after by nobody.
  end loop;
  delete from app.connections where p_account in (account_a, account_b);
  delete from app.relationship_labels where account_id = p_account;
  delete from app.profile_access where account_id = p_account;
  delete from app.accounts where id = p_account;
  delete from auth.users where id = p_account;
  perform app.audit(null, 'account.closed');

  -- The closure's own recomputes run now, while the flag is on, and do nothing.
  set constraints app.memories_follow_access immediate;
  set constraints app.memories_follow_access deferred;
  perform set_config('app.finishing_closure', '', true);
end $$;

revoke execute on all functions in schema app from public, anon, authenticated;
grant execute on function app.finish_account_closures() to service_role;
