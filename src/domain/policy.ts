import type {
  AccountId,
  ContentVersion,
  ProfileId,
  Role,
  State,
  Story,
} from './types';

/**
 * Authorization rules — the single source of truth for docs/permissions.md.
 * In the Supabase slice the same rules move into RLS policies and privileged
 * functions; the UI only uses these to decide what to show.
 */

export type Decision = { ok: true } | { ok: false; reason: string };

const allow: Decision = { ok: true };
const deny = (reason: string): Decision => ({ ok: false, reason });

export function roleFor(state: State, accountId: AccountId, profileId: ProfileId): Role | null {
  return (
    state.grants.find((g) => g.accountId === accountId && g.profileId === profileId)?.role ?? null
  );
}

export function ownerOf(state: State, profileId: ProfileId): AccountId | null {
  return state.grants.find((g) => g.profileId === profileId && g.role === 'owner')?.accountId ?? null;
}

/** A ghost profile is one no account has linked as "this is me". */
export function isGhost(state: State, profileId: ProfileId): boolean {
  return !state.accounts.some((a) => a.selfProfileId === profileId);
}

export function latestVersion(story: Story) {
  return story.versions[story.versions.length - 1];
}

/** Latest version with content (skips a trailing tombstone). */
export function latestContent(story: Story): ContentVersion | undefined {
  for (let i = story.versions.length - 1; i >= 0; i--) {
    const v = story.versions[i];
    if (v.kind === 'content') return v;
  }
  return undefined;
}

export function isDeleted(story: Story): boolean {
  return latestVersion(story)?.kind === 'deleted';
}

/** Teller plus everyone mentioned, from the latest content version. */
export function involvedProfiles(story: Story): ProfileId[] {
  const v = latestContent(story);
  if (!v) return [];
  return [v.tellerProfileId, ...v.mentionedProfileIds.filter((id) => id !== v.tellerProfileId)];
}

// --- Profiles -------------------------------------------------------------

export function canViewProfile(state: State, actor: AccountId, profileId: ProfileId): Decision {
  return roleFor(state, actor, profileId) ? allow : deny("You don't have access to this person.");
}

export function canEditProfile(state: State, actor: AccountId, profileId: ProfileId): Decision {
  return roleFor(state, actor, profileId) ? allow : deny('Only owners and managers can edit.');
}

/** Tell a story in this profile's voice. */
export function canTellAs(state: State, actor: AccountId, profileId: ProfileId): Decision {
  return roleFor(state, actor, profileId)
    ? allow
    : deny('You can only tell stories as people you own or manage.');
}

/** MVP: you can only mention people you can see. Stops discovery of hidden profiles. */
export function canMention(state: State, actor: AccountId, profileId: ProfileId): Decision {
  return canViewProfile(state, actor, profileId);
}

export function canGrantManager(
  state: State,
  actor: AccountId,
  profileId: ProfileId,
  target: AccountId,
): Decision {
  if (roleFor(state, actor, profileId) !== 'owner') return deny('Only the owner can add managers.');
  if (!state.accounts.some((a) => a.id === target)) return deny('That account does not exist.');
  if (roleFor(state, target, profileId)) return deny('They already have access.');
  return allow;
}

export function canRevokeManager(
  state: State,
  actor: AccountId,
  profileId: ProfileId,
  target: AccountId,
): Decision {
  const actorRole = roleFor(state, actor, profileId);
  const targetRole = roleFor(state, target, profileId);
  if (targetRole === 'owner') return deny("The owner can't be removed; transfer ownership instead.");
  if (targetRole !== 'manager') return deny("They aren't a manager.");
  // A manager may step down themselves; otherwise only the owner decides.
  if (actor === target) return allow;
  if (actorRole !== 'owner') return deny('Only the owner can remove managers.');
  return allow;
}

export function canTransferOwnership(
  state: State,
  actor: AccountId,
  profileId: ProfileId,
  target: AccountId,
): Decision {
  if (roleFor(state, actor, profileId) !== 'owner') return deny('Only the owner can transfer.');
  if (actor === target) return deny('You already own this profile.');
  if (!state.accounts.some((a) => a.id === target)) return deny('That account does not exist.');
  return allow;
}

// --- Stories --------------------------------------------------------------

/** Owners/managers of any involved profile. Applies to deleted stories too. */
export function canViewStory(state: State, actor: AccountId, story: Story): Decision {
  return involvedProfiles(story).some((id) => roleFor(state, actor, id))
    ? allow
    : deny("You don't have access to this story.");
}

/** Joint ownership: anyone who can act for an involved profile may edit. */
export function canEditStory(state: State, actor: AccountId, story: Story): Decision {
  const view = canViewStory(state, actor, story);
  if (!view.ok) return view;
  if (isDeleted(story)) return deny('Restore this story before editing it.');
  return allow;
}

export function canDeleteStory(state: State, actor: AccountId, story: Story): Decision {
  const view = canViewStory(state, actor, story);
  if (!view.ok) return view;
  if (isDeleted(story)) return deny('This story is already deleted.');
  return allow;
}

/** History and restore are for owners/managers of involved profiles. */
export function canViewHistory(state: State, actor: AccountId, story: Story): Decision {
  return canViewStory(state, actor, story);
}

export function canRestoreVersion(state: State, actor: AccountId, story: Story): Decision {
  return canViewStory(state, actor, story);
}

/**
 * Permanent delete is the confirmation step after delete. With 3+ profiles,
 * deletion becomes a removal request (not built yet), so purge is refused.
 */
export function canPurgeStory(state: State, actor: AccountId, story: Story): Decision {
  const view = canViewStory(state, actor, story);
  if (!view.ok) return view;
  if (!isDeleted(story)) return deny('Delete the story first.');
  if (involvedProfiles(story).length > 2) {
    return deny('Stories with three or more people need a removal request. Coming soon.');
  }
  return allow;
}
