import {
  createProfile,
  createStory,
  deleteStory,
  editStory,
  grantManager,
  purgeStory,
  restoreVersion,
  revokeManager,
  transferOwnership,
  validateDraft,
  type StoryDraft,
} from '../commands';
import {
  canEditStory,
  canGrantManager,
  canRevokeManager,
  canTellAs,
  canTransferOwnership,
  canViewStory,
  isDeleted,
  latestContent,
  roleFor,
} from '../policy';
import { emptyState } from '../seed';
import type { State } from '../types';
import { testCtx, tok, unwrap } from './helpers';

/**
 * Permission matrix tests. Roles: owner, manager, removed manager, former
 * owner, stranger. Keep in sync with docs/permissions.md.
 */

const OWNER = 'acc_owner';
const MANAGER = 'acc_manager';
const STRANGER = 'acc_stranger';

function setup() {
  const ctx = testCtx();
  let state: State = {
    ...emptyState(),
    accounts: [OWNER, MANAGER, STRANGER].map((id) => ({ id, displayName: id, selfProfileId: null })),
  };
  const me = unwrap(createProfile(state, ctx, OWNER, { name: 'Owner Self' }));
  state = me.state;
  const dad = unwrap(createProfile(state, ctx, OWNER, { name: 'Walter', label: 'Dad' }));
  state = dad.state;
  const grandma = unwrap(createProfile(state, ctx, OWNER, { name: 'June', label: 'Grandma' }));
  state = grandma.state;
  const strangerSelf = unwrap(createProfile(state, ctx, STRANGER, { name: 'Stranger' }));
  state = strangerSelf.state;
  state = unwrap(grantManager(state, ctx, OWNER, dad.value, MANAGER)).state;

  const draft = (over: Partial<StoryDraft> = {}): StoryDraft => ({
    tellerProfileId: me.value,
    title: 'Fishing',
    body: `${tok('Dad', dad.value)} took me fishing.`,
    occurred: { from: { year: 2003 } },
    ...over,
  });
  const story = unwrap(createStory(state, ctx, OWNER, draft()));
  state = story.state;
  return {
    ctx,
    state,
    draft,
    me: me.value,
    dad: dad.value,
    grandma: grandma.value,
    strangerSelf: strangerSelf.value,
    storyId: story.value,
  };
}

const getStory = (state: State, id: string) => state.stories.find((s) => s.id === id)!;

describe('profile access', () => {
  it('creator owns a new ghost profile', () => {
    const { state, dad } = setup();
    expect(roleFor(state, OWNER, dad)).toBe('owner');
    expect(roleFor(state, MANAGER, dad)).toBe('manager');
    expect(roleFor(state, STRANGER, dad)).toBeNull();
  });

  it('every profile has exactly one owner', () => {
    const { state } = setup();
    for (const p of state.profiles) {
      expect(state.grants.filter((g) => g.profileId === p.id && g.role === 'owner')).toHaveLength(1);
    }
  });

  it('only the owner manages who manages', () => {
    const { state, dad } = setup();
    expect(canGrantManager(state, OWNER, dad, STRANGER).ok).toBe(true);
    expect(canGrantManager(state, MANAGER, dad, STRANGER).ok).toBe(false);
    expect(canGrantManager(state, STRANGER, dad, STRANGER).ok).toBe(false);
    expect(canRevokeManager(state, OWNER, dad, MANAGER).ok).toBe(true);
    expect(canRevokeManager(state, STRANGER, dad, MANAGER).ok).toBe(false);
  });

  it('a manager can step down but not remove others or the owner', () => {
    const { state, ctx, dad } = setup();
    const s2 = unwrap(grantManager(state, ctx, OWNER, dad, STRANGER)).state;
    expect(canRevokeManager(s2, MANAGER, dad, STRANGER).ok).toBe(false);
    expect(canRevokeManager(s2, MANAGER, dad, OWNER).ok).toBe(false);
    expect(canRevokeManager(s2, MANAGER, dad, MANAGER).ok).toBe(true);
  });

  it('managers can tell stories as the profile; strangers cannot', () => {
    const { state, dad } = setup();
    expect(canTellAs(state, OWNER, dad).ok).toBe(true);
    expect(canTellAs(state, MANAGER, dad).ok).toBe(true);
    expect(canTellAs(state, STRANGER, dad).ok).toBe(false);
  });

  it('a removed manager loses access', () => {
    const { state, ctx, dad, storyId } = setup();
    const s2 = unwrap(revokeManager(state, ctx, OWNER, dad, MANAGER)).state;
    expect(roleFor(s2, MANAGER, dad)).toBeNull();
    expect(canViewStory(s2, MANAGER, getStory(s2, storyId)).ok).toBe(false);
    expect(s2.audit.at(-1)).toMatchObject({ action: 'access.revoked', targetAccountId: MANAGER });
  });

  it('transfer hands over everything; the former owner keeps nothing', () => {
    const { state, ctx, dad } = setup();
    const s2 = unwrap(transferOwnership(state, ctx, OWNER, dad, MANAGER)).state;
    expect(roleFor(s2, MANAGER, dad)).toBe('owner');
    expect(roleFor(s2, OWNER, dad)).toBeNull();
    expect(s2.grants.filter((g) => g.profileId === dad && g.role === 'owner')).toHaveLength(1);
    expect(canTransferOwnership(s2, OWNER, dad, MANAGER).ok).toBe(false);
    // ...and the new owner can hand it back.
    const s3 = unwrap(transferOwnership(s2, ctx, MANAGER, dad, OWNER)).state;
    expect(roleFor(s3, OWNER, dad)).toBe('owner');
  });

  it('transferring one profile leaves other ghosts untouched', () => {
    const { state, ctx, dad, grandma } = setup();
    const s2 = unwrap(transferOwnership(state, ctx, OWNER, dad, MANAGER)).state;
    expect(roleFor(s2, OWNER, grandma)).toBe('owner');
  });
});

describe('story rules', () => {
  it('requires mentioning someone other than the teller', () => {
    const { state, me, draft } = setup();
    const errors = validateDraft(state, OWNER, draft({ body: `Just ${tok('me', me)}.` }));
    expect(errors.mentions).toMatch(/about someone/);
    expect(validateDraft(state, OWNER, draft({ body: 'No mentions' })).mentions).toBeDefined();
  });

  it('rejects mentioning a profile you cannot see', () => {
    const { state, draft, strangerSelf } = setup();
    const errors = validateDraft(state, OWNER, draft({ body: `${tok('X', strangerSelf)} hi` }));
    expect(errors.mentions).toMatch(/access/);
  });

  it('rejects telling as someone you do not manage', () => {
    const { state, draft, strangerSelf } = setup();
    expect(validateDraft(state, OWNER, draft({ tellerProfileId: strangerSelf })).teller).toBeDefined();
  });

  it('joint ownership: managers of any involved profile can edit', () => {
    const { state, storyId } = setup();
    const story = getStory(state, storyId);
    expect(canEditStory(state, OWNER, story).ok).toBe(true);
    expect(canEditStory(state, MANAGER, story).ok).toBe(true);
    expect(canEditStory(state, STRANGER, story).ok).toBe(false);
  });

  it('edits append versions; nothing is overwritten', () => {
    const { state, ctx, draft, dad, storyId } = setup();
    const s2 = unwrap(
      editStory(state, ctx, MANAGER, storyId, draft({ body: `${tok('Dad', dad)} took me fishing at dawn.` })),
    ).state;
    const story = getStory(s2, storyId);
    expect(story.versions.map((v) => v.number)).toEqual([1, 2]);
    expect(story.versions[0]).toEqual(getStory(state, storyId).versions[0]);
    expect(story.versions[1].editorAccountId).toBe(MANAGER);
  });

  it('co-owners keep a teller they cannot choose, but cannot switch to one', () => {
    const { state, ctx, draft, storyId, grandma, dad } = setup();
    // Manager of Dad edits a story told by the owner's own profile.
    expect(editStory(state, ctx, MANAGER, storyId, draft({ title: 'Fishing trip' })).ok).toBe(true);
    // ...but can't re-attribute it to Grandma, whom they don't manage.
    const r = editStory(state, ctx, MANAGER, storyId, draft({ tellerProfileId: grandma }));
    expect(r.ok).toBe(false);
    // ...nor add a mention of someone they can't see.
    const r2 = editStory(
      state,
      ctx,
      MANAGER,
      storyId,
      draft({ body: `${tok('Dad', dad)} and ${tok('Grandma', grandma)}` }),
    );
    expect(r2.ok).toBe(false);
  });

  it('refuses no-op edits and stranger edits', () => {
    const { state, ctx, draft, storyId } = setup();
    expect(editStory(state, ctx, OWNER, storyId, draft()).ok).toBe(false);
    expect(editStory(state, ctx, STRANGER, storyId, draft({ title: 'x' })).ok).toBe(false);
  });

  it('delete is a tombstone version and can be restored', () => {
    const { state, ctx, storyId } = setup();
    const deleted = unwrap(deleteStory(state, ctx, MANAGER, storyId)).state;
    const story = getStory(deleted, storyId);
    expect(isDeleted(story)).toBe(true);
    expect(story.versions).toHaveLength(2);
    expect(canEditStory(deleted, OWNER, story).ok).toBe(false);
    // Owners/managers still see it so they can restore.
    expect(canViewStory(deleted, OWNER, story).ok).toBe(true);
    const restored = unwrap(restoreVersion(deleted, ctx, OWNER, storyId, story.versions[0].id)).state;
    const after = getStory(restored, storyId);
    expect(isDeleted(after)).toBe(false);
    expect(latestContent(after)).toMatchObject({ number: 3, restoredFromVersionId: story.versions[0].id });
  });

  it('permanent delete requires a prior delete and erases every version', () => {
    const { state, ctx, storyId } = setup();
    expect(purgeStory(state, ctx, OWNER, storyId).ok).toBe(false);
    const deleted = unwrap(deleteStory(state, ctx, OWNER, storyId)).state;
    expect(purgeStory(deleted, ctx, STRANGER, storyId).ok).toBe(false);
    const purged = unwrap(purgeStory(deleted, ctx, MANAGER, storyId)).state;
    expect(purged.stories.find((s) => s.id === storyId)).toBeUndefined();
    expect(purged.audit.at(-1)).toMatchObject({ action: 'story.purged', storyId });
  });

  it('stories with three or more people cannot be purged yet', () => {
    const { state, ctx, draft, dad, grandma } = setup();
    const created = unwrap(
      createStory(state, ctx, OWNER, draft({ body: `${tok('Dad', dad)} and ${tok('Grandma', grandma)}` })),
    );
    const deleted = unwrap(deleteStory(created.state, ctx, OWNER, created.value)).state;
    const r = purgeStory(deleted, ctx, OWNER, created.value);
    expect(r.ok).toBe(false);
  });

  it('a former owner loses access to stories only reachable through that profile', () => {
    const { state, ctx, draft, dad, me, storyId } = setup();
    const ray = unwrap(createProfile(state, ctx, MANAGER, { name: 'Ray' }));
    const told = unwrap(
      createStory(ray.state, ctx, MANAGER, draft({ tellerProfileId: dad, body: `${tok('Ray', ray.value)} and me` })),
    );
    expect(canViewStory(told.state, OWNER, getStory(told.state, told.value)).ok).toBe(true);
    const s2 = unwrap(transferOwnership(told.state, ctx, OWNER, dad, MANAGER)).state;
    expect(canViewStory(s2, OWNER, getStory(s2, told.value)).ok).toBe(false);
    // Stories involving the former owner's own profile stay visible.
    expect(canViewStory(s2, OWNER, getStory(s2, storyId)).ok).toBe(true);
    expect(roleFor(s2, OWNER, me)).toBe('owner');
  });
});
