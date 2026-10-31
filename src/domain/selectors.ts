import { occurredSortKey } from './occurred';
import { canViewStory, involvedProfiles, latestContent, roleFor } from './policy';
import type { AccountId, Profile, ProfileId, State, Story } from './types';

export type StorySort = 'occurred' | 'created';
export type SortDirection = 'asc' | 'desc';

export function labelFor(state: State, actor: AccountId, profileId: ProfileId): string | null {
  return state.labels.find((l) => l.accountId === actor && l.profileId === profileId)?.label ?? null;
}

export function profileById(state: State, id: ProfileId): Profile | undefined {
  return state.profiles.find((p) => p.id === id);
}

/** What this viewer calls the person: their label, else the profile name. */
export function displayName(state: State, actor: AccountId, profileId: ProfileId): string {
  return labelFor(state, actor, profileId) ?? profileById(state, profileId)?.name ?? 'Unknown';
}

export function accountName(state: State, accountId: AccountId): string {
  return state.accounts.find((a) => a.id === accountId)?.displayName ?? 'Unknown account';
}

export function visibleStories(state: State, actor: AccountId): Story[] {
  return state.stories.filter((s) => canViewStory(state, actor, s).ok);
}

function sortKey(story: Story, by: StorySort): number {
  if (by === 'created') return Date.parse(story.createdAt);
  const v = latestContent(story);
  return v ? occurredSortKey(v.occurred) : 0;
}

/** Ties fall back to creation time so ordering is stable. */
export function sortStories(stories: Story[], by: StorySort, direction: SortDirection): Story[] {
  const sign = direction === 'asc' ? 1 : -1;
  return [...stories].sort((a, b) => {
    const diff = sortKey(a, by) - sortKey(b, by);
    if (diff !== 0) return sign * diff;
    return sign * (Date.parse(a.createdAt) - Date.parse(b.createdAt));
  });
}

export function storiesForProfile(state: State, actor: AccountId, profileId: ProfileId): Story[] {
  return visibleStories(state, actor).filter((s) => involvedProfiles(s).includes(profileId));
}

/** Stories that involve both people, e.g. "me and Dad". */
export function storiesBetween(state: State, actor: AccountId, a: ProfileId, b: ProfileId): Story[] {
  return visibleStories(state, actor).filter((s) => {
    const involved = involvedProfiles(s);
    return involved.includes(a) && involved.includes(b);
  });
}

export function accessibleProfiles(state: State, actor: AccountId) {
  const owned: Profile[] = [];
  const managed: Profile[] = [];
  for (const p of state.profiles) {
    const role = roleFor(state, actor, p.id);
    if (role === 'owner') owned.push(p);
    else if (role === 'manager') managed.push(p);
  }
  return { owned, managed };
}

export function searchProfiles(state: State, actor: AccountId, query: string): Profile[] {
  const { owned, managed } = accessibleProfiles(state, actor);
  const q = query.trim().toLowerCase();
  const all = [...owned, ...managed];
  if (!q) return all;
  return all.filter((p) => {
    const label = labelFor(state, actor, p.id)?.toLowerCase() ?? '';
    return p.name.toLowerCase().includes(q) || label.includes(q);
  });
}
