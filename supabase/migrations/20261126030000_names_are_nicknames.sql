-- Names work like nicknames (owner input 2026-11-26): what you call someone
-- ("Dad") is yours alone and only changes what you see. Everyone else sees the
-- person's real name, unless they have their own name for them. Story text is
-- shown exactly as written. Replaces the "names follow access" fallbacks of
-- 2026-11-26; the saved teller_display is no longer shown.
create or replace function app.visible_name(p_viewer uuid, p_profile uuid, p_body text, p_teller_text text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select label from app.relationship_labels where account_id = p_viewer and profile_id = p_profile),
    (select name from app.profiles where id = p_profile),
    'Someone'
  )
$$;

revoke execute on all functions in schema app from public, anon, authenticated;
