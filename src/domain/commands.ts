import { mentionedIds, toPlainText } from './mentions';
import { validateOccurred } from './occurred';
import {
  canDeleteStory,
  canEditProfile,
  canEditStory,
  canGrantManager,
  canMention,
  canPurgeStory,
  canRestoreVersion,
  canRevokeManager,
  canTellAs,
  canTransferOwnership,
  canViewProfile,
  latestContent,
  latestVersion,
  type Decision,
} from './policy';
import type {
  AccountId,
  AuditEvent,
  ContentVersion,
  OccurredDate,
  ProfileId,
  State,
  Story,
  StoryId,
  VersionId,
} from './types';

/**
 * State transitions. Each command checks policy before mutating, the same
 * way the planned server functions will. Commands are pure: they return a
 * new State and never touch storage.
 */

export type Ctx = { now: () => string; newId: (prefix: string) => string };

export type Result<T = undefined> =
  | { ok: true; state: State; value: T }
  | { ok: false; reason: string };

const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

function denied(d: Decision): { ok: false; reason: string } | null {
  return d.ok ? null : fail(d.reason);
}

function audit(ctx: Ctx, event: Omit<AuditEvent, 'id' | 'at'>): AuditEvent {
  return { id: ctx.newId('evt'), at: ctx.now(), ...event };
}

export const LIMITS = { name: 80, label: 40, title: 120, body: 20000, bio: 500 } as const;

// --- Profiles -------------------------------------------------------------

export function createProfile(
  state: State,
  ctx: Ctx,
  actor: AccountId,
  input: { name: string; label?: string; bio?: string },
): Result<ProfileId> {
  const name = input.name.trim();
  if (!name) return fail('Add a name.');
  if (name.length > LIMITS.name) return fail('That name is too long.');
  const label = input.label?.trim() ?? '';
  if (label.length > LIMITS.label) return fail('That relationship is too long.');
  const bio = input.bio?.trim() ?? '';
  if (bio.length > LIMITS.bio) return fail('That note is too long.');

  const at = ctx.now();
  const id = ctx.newId('prf');
  return {
    ok: true,
    value: id,
    state: {
      ...state,
      profiles: [...state.profiles, { id, name, bio, createdAt: at, createdByAccountId: actor }],
      grants: [
        ...state.grants,
        { profileId: id, accountId: actor, role: 'owner', grantedAt: at, grantedByAccountId: actor },
      ],
      labels: label ? [...state.labels, { accountId: actor, profileId: id, label }] : state.labels,
      audit: [...state.audit, audit(ctx, { actorAccountId: actor, action: 'profile.created', profileId: id })],
    },
  };
}

export function updateProfile(
  state: State,
  ctx: Ctx,
  actor: AccountId,
  profileId: ProfileId,
  input: { name: string; bio: string },
): Result {
  const err = denied(canEditProfile(state, actor, profileId));
  if (err) return err;
  const name = input.name.trim();
  if (!name) return fail('Add a name.');
  if (name.length > LIMITS.name) return fail('That name is too long.');
  const bio = input.bio.trim();
  if (bio.length > LIMITS.bio) return fail('That note is too long.');
  return {
    ok: true,
    value: undefined,
    state: {
      ...state,
      profiles: state.profiles.map((p) => (p.id === profileId ? { ...p, name, bio } : p)),
      audit: [...state.audit, audit(ctx, { actorAccountId: actor, action: 'profile.updated', profileId })],
    },
  };
}

/** Labels are private to the actor, so this only needs view access. */
export function setLabel(state: State, actor: AccountId, profileId: ProfileId, label: string): Result {
  const err = denied(canViewProfile(state, actor, profileId));
  if (err) return err;
  const trimmed = label.trim();
  if (trimmed.length > LIMITS.label) return fail('That relationship is too long.');
  const others = state.labels.filter((l) => !(l.accountId === actor && l.profileId === profileId));
  return {
    ok: true,
    value: undefined,
    state: {
      ...state,
      labels: trimmed ? [...others, { accountId: actor, profileId, label: trimmed }] : others,
    },
  };
}

export function grantManager(
  state: State,
  ctx: Ctx,
  actor: AccountId,
  profileId: ProfileId,
  target: AccountId,
): Result {
  const err = denied(canGrantManager(state, actor, profileId, target));
  if (err) return err;
  return {
    ok: true,
    value: undefined,
    state: {
      ...state,
      grants: [
        ...state.grants,
        { profileId, accountId: target, role: 'manager', grantedAt: ctx.now(), grantedByAccountId: actor },
      ],
      audit: [
        ...state.audit,
        audit(ctx, { actorAccountId: actor, action: 'access.granted', profileId, targetAccountId: target }),
      ],
    },
  };
}

export function revokeManager(
  state: State,
  ctx: Ctx,
  actor: AccountId,
  profileId: ProfileId,
  target: AccountId,
): Result {
  const err = denied(canRevokeManager(state, actor, profileId, target));
  if (err) return err;
  return {
    ok: true,
    value: undefined,
    state: {
      ...state,
      grants: state.grants.filter((g) => !(g.profileId === profileId && g.accountId === target)),
      audit: [
        ...state.audit,
        audit(ctx, { actorAccountId: actor, action: 'access.revoked', profileId, targetAccountId: target }),
      ],
    },
  };
}

/**
 * Hand a profile to another account. The new owner gets everything; the
 * previous owner keeps no access unless the new owner grants it back.
 */
export function transferOwnership(
  state: State,
  ctx: Ctx,
  actor: AccountId,
  profileId: ProfileId,
  target: AccountId,
): Result {
  const err = denied(canTransferOwnership(state, actor, profileId, target));
  if (err) return err;
  const at = ctx.now();
  const grants = state.grants.filter(
    (g) => !(g.profileId === profileId && (g.accountId === actor || g.accountId === target)),
  );
  grants.push({ profileId, accountId: target, role: 'owner', grantedAt: at, grantedByAccountId: actor });
  return {
    ok: true,
    value: undefined,
    state: {
      ...state,
      grants,
      audit: [
        ...state.audit,
        audit(ctx, { actorAccountId: actor, action: 'ownership.transferred', profileId, targetAccountId: target }),
      ],
    },
  };
}

// --- Stories --------------------------------------------------------------

export type StoryDraft = {
  tellerProfileId: ProfileId | null;
  title: string;
  /** Serialized body with mention tokens. */
  body: string;
  occurred: OccurredDate;
};

export type DraftErrors = Partial<Record<'teller' | 'title' | 'body' | 'mentions' | 'occurred', string>>;

/**
 * When editing, `previous` is the current content: co-owners may keep a
 * teller or mentions they couldn't pick themselves, but anything they change
 * or add must be theirs to choose.
 */
export function validateDraft(
  state: State,
  actor: AccountId,
  draft: StoryDraft,
  now: Date = new Date(),
  previous?: ContentVersion,
): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.tellerProfileId) {
    errors.teller = 'Choose who is telling this story.';
  } else if (draft.tellerProfileId !== previous?.tellerProfileId) {
    const d = canTellAs(state, actor, draft.tellerProfileId);
    if (!d.ok) errors.teller = d.reason;
  }
  if (draft.title.trim().length > LIMITS.title) errors.title = 'That title is too long.';
  const plain = toPlainText(draft.body).trim();
  if (!plain) errors.body = 'Write the story.';
  else if (plain.length > LIMITS.body) errors.body = 'That story is too long.';

  const others = mentionedIds(draft.body).filter((id) => id !== draft.tellerProfileId);
  if (others.length === 0) {
    errors.mentions = 'Stories here are always about someone. Mention at least one other person with @.';
  } else {
    const kept = new Set([...(previous?.mentionedProfileIds ?? []), previous?.tellerProfileId]);
    const blocked = others.find((id) => !kept.has(id) && !canMention(state, actor, id).ok);
    if (blocked) errors.mentions = "You've mentioned someone you don't have access to.";
  }
  const occurredError = validateOccurred(draft.occurred, now);
  if (occurredError) errors.occurred = occurredError;
  return errors;
}

function firstError(errors: DraftErrors): string | null {
  return Object.values(errors).find(Boolean) ?? null;
}

function contentFrom(
  draft: StoryDraft,
  base: { id: VersionId; storyId: StoryId; number: number; createdAt: string; editorAccountId: AccountId },
): ContentVersion {
  const teller = draft.tellerProfileId!;
  return {
    ...base,
    kind: 'content',
    tellerProfileId: teller,
    title: draft.title.trim(),
    body: draft.body.trim(),
    mentionedProfileIds: mentionedIds(draft.body).filter((id) => id !== teller),
    occurred: draft.occurred,
  };
}

function updateStory(state: State, storyId: StoryId, fn: (s: Story) => Story): State {
  return { ...state, stories: state.stories.map((s) => (s.id === storyId ? fn(s) : s)) };
}

function findStory(state: State, storyId: StoryId): Story | undefined {
  return state.stories.find((s) => s.id === storyId);
}

export function createStory(state: State, ctx: Ctx, actor: AccountId, draft: StoryDraft): Result<StoryId> {
  const error = firstError(validateDraft(state, actor, draft, new Date(ctx.now())));
  if (error) return fail(error);
  const at = ctx.now();
  const storyId = ctx.newId('sty');
  const version = contentFrom(draft, {
    id: ctx.newId('ver'),
    storyId,
    number: 1,
    createdAt: at,
    editorAccountId: actor,
  });
  return {
    ok: true,
    value: storyId,
    state: {
      ...state,
      stories: [...state.stories, { id: storyId, createdAt: at, createdByAccountId: actor, versions: [version] }],
      audit: [...state.audit, audit(ctx, { actorAccountId: actor, action: 'story.created', storyId })],
    },
  };
}

function sameContent(a: ContentVersion, b: ContentVersion): boolean {
  return (
    a.tellerProfileId === b.tellerProfileId &&
    a.title === b.title &&
    a.body === b.body &&
    JSON.stringify(a.occurred) === JSON.stringify(b.occurred)
  );
}

export function editStory(
  state: State,
  ctx: Ctx,
  actor: AccountId,
  storyId: StoryId,
  draft: StoryDraft,
): Result {
  const story = findStory(state, storyId);
  if (!story) return fail('Story not found.');
  const err = denied(canEditStory(state, actor, story));
  if (err) return err;
  const previous = latestContent(story);
  const error = firstError(validateDraft(state, actor, draft, new Date(ctx.now()), previous));
  if (error) return fail(error);
  const version = contentFrom(draft, {
    id: ctx.newId('ver'),
    storyId,
    number: latestVersion(story).number + 1,
    createdAt: ctx.now(),
    editorAccountId: actor,
  });
  if (previous && sameContent(previous, version)) return fail('Nothing has changed.');
  return {
    ok: true,
    value: undefined,
    state: {
      ...updateStory(state, storyId, (s) => ({ ...s, versions: [...s.versions, version] })),
      audit: [...state.audit, audit(ctx, { actorAccountId: actor, action: 'story.edited', storyId })],
    },
  };
}

/** Deletion appends a tombstone; history stays restorable until purged. */
export function deleteStory(state: State, ctx: Ctx, actor: AccountId, storyId: StoryId): Result {
  const story = findStory(state, storyId);
  if (!story) return fail('Story not found.');
  const err = denied(canDeleteStory(state, actor, story));
  if (err) return err;
  return {
    ok: true,
    value: undefined,
    state: {
      ...updateStory(state, storyId, (s) => ({
        ...s,
        versions: [
          ...s.versions,
          {
            id: ctx.newId('ver'),
            storyId,
            number: latestVersion(s).number + 1,
            createdAt: ctx.now(),
            editorAccountId: actor,
            kind: 'deleted',
          },
        ],
      })),
      audit: [...state.audit, audit(ctx, { actorAccountId: actor, action: 'story.deleted', storyId })],
    },
  };
}

/** Restoring copies an earlier version forward as a new version. */
export function restoreVersion(
  state: State,
  ctx: Ctx,
  actor: AccountId,
  storyId: StoryId,
  versionId: VersionId,
): Result {
  const story = findStory(state, storyId);
  if (!story) return fail('Story not found.');
  const err = denied(canRestoreVersion(state, actor, story));
  if (err) return err;
  const source = story.versions.find((v) => v.id === versionId);
  if (!source || source.kind !== 'content') return fail('That version has no content to restore.');
  const current = latestVersion(story);
  if (current.kind === 'content' && sameContent(current, source)) {
    return fail('This is already the current version.');
  }
  const restored: ContentVersion = {
    ...source,
    id: ctx.newId('ver'),
    number: current.number + 1,
    createdAt: ctx.now(),
    editorAccountId: actor,
    restoredFromVersionId: source.id,
  };
  return {
    ok: true,
    value: undefined,
    state: {
      ...updateStory(state, storyId, (s) => ({ ...s, versions: [...s.versions, restored] })),
      audit: [...state.audit, audit(ctx, { actorAccountId: actor, action: 'story.restored', storyId })],
    },
  };
}

/** Permanently erase a deleted story and all its versions. Irreversible. */
export function purgeStory(state: State, ctx: Ctx, actor: AccountId, storyId: StoryId): Result {
  const story = findStory(state, storyId);
  if (!story) return fail('Story not found.');
  const err = denied(canPurgeStory(state, actor, story));
  if (err) return err;
  return {
    ok: true,
    value: undefined,
    state: {
      ...state,
      stories: state.stories.filter((s) => s.id !== storyId),
      audit: [...state.audit, audit(ctx, { actorAccountId: actor, action: 'story.purged', storyId })],
    },
  };
}
