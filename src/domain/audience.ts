import type { SeenBy } from '@/api/contract';

/**
 * What the story screen says about who can see or change a story. Each sentence
 * must never be narrower than what the server allows (G1.2): anyone who looks
 * after a profile in the story (owner or manager) can see and change it, and
 * whoever looks after a reader's profile can read it.
 */

/** "A", "A and B", "A, B and C". */
export const list = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/**
 * One short, true line about who can see a story, on its page, its card, its
 * memories and in Search (US-AUD-07). Built from what the server says the
 * viewer may know, and never narrower than its rule: "anyone helping them",
 * "whoever looks after" and "others" cover everyone it can't name (G1.2).
 */
export function audienceLine(seenBy: SeenBy | null | undefined): string {
  if (!seenBy) return "The people in it, whoever looks after them, and anyone it's shared with can see this.";
  const known = seenBy.others.filter((o) => o.kind === 'person' || o.kind === 'shared');
  const pages = seenBy.others.filter((o) => o.kind === 'page');
  // Someone whose page the viewer can't open may have helpers the viewer can't be told about.
  const mayHaveHelpers = seenBy.others.some((o) => o.kind !== 'page');
  const all = ['You', ...[...seenBy.people, ...known].map((p) => (p.name === 'Someone' ? 'someone' : p.name))];
  const names = [...new Set(all)];
  // Two people can share a name (two Sams, or two "Someone"s): never let that hide one of them (G1.2).
  const sameName = names.length < all.length;
  if (names.length > 3 || sameName || (pages.length > 0 && mayHaveHelpers)) {
    return `${names.slice(0, 3).join(', ')} and others can see this.`;
  }
  const upTo = names.join(', ');
  if (pages.length === 1 && pages[0].name !== 'Someone') return `${upTo} and whoever looks after ${pages[0].name}'s page can see this.`;
  if (pages.length > 0) return `${upTo} and whoever looks after the other people in it can see this.`;
  if (mayHaveHelpers) return `${upTo} and anyone helping them can see this.`;
  return names.length === 1 ? 'Only you can see this.' : `${list(names)} can see this.`;
}

/** The line for one story: a reader isn't told the audience (decision 2026-11-26). */
export function storyAudienceLine(story: { access: 'coowner' | 'reader'; seenBy?: SeenBy | null; sharedWithName?: string | null }): string {
  return story.access === 'reader' ? `Shared with ${story.sharedWithName ?? 'you'}.` : audienceLine(story.seenBy);
}

type Shared = { sharedByName?: string | null; sharedWithName?: string | null };

/** For a reader: who shared it, and with whom when they only look after that person's page. */
export function sharedLine({ sharedByName, sharedWithName }: Shared, toRead = ''): string {
  const line = `${sharedByName ? `${sharedByName} shared this` : 'This was shared'} with ${sharedWithName ?? 'you'}${toRead}.`;
  return sharedWithName ? `${line} You can read it because you look after their page.` : line;
}

type AudienceRow = { name: string; reason?: string };

const pageOf = (name: string) => (name === 'Someone' ? "someone's page" : `${name}'s page`);

/**
 * The share sheet's rows: everyone in the story and whoever looks after them.
 * People it was only shared with are listed apart. A page the viewer can't open
 * never says whether its person has an account (US-PRIVACY-03). A 'listed' page
 * belongs to someone in `people`, who has a row already, unless all they look
 * after there only reads the story (readOnly). The server doesn't say which
 * account it is, so then it gets its own row: twice is better than never (G1.2).
 */
export function audienceRows(seenBy: SeenBy): AudienceRow[] {
  const maybeUnnamed = seenBy.people.some((p) => p.readOnly);
  return [
    { name: 'You' },
    ...seenBy.people
      .filter((p) => !p.readOnly)
      .map((p) => ({ name: p.name, reason: `Looks after ${list([...(p.helpsYou ? ['your page'] : []), ...p.pages.map(pageOf)])}` })),
    ...seenBy.others
      .filter((o) => o.kind === 'person' || (o.kind === 'listed' && maybeUnnamed))
      .map((o) => ({ name: o.name, reason: 'In this story' })),
    ...seenBy.others
      .filter((o) => o.kind === 'page')
      .map((o) => ({
        name:
          o.name === 'Someone'
            ? 'Someone else in it, and whoever looks after their page'
            : `${o.name}, if they use Stories, and whoever looks after their page`,
      })),
  ];
}

/** Some of them may have helpers the viewer can't be told about. */
export const mayHaveOtherHelpers = (seenBy: SeenBy) => seenBy.others.some((o) => o.kind === 'listed' || o.kind === 'person');

/** `names`: people the server says look after those in the story (as far as the viewer may know). */
export function audienceSentence(names: string[]): string {
  const base = 'The people in this story and whoever looks after them can see it';
  return names.length ? `${base}, including ${list(names)}.` : `${base}.`;
}

/** `sharedByName`: who actually shared it (story_audience.added_by), not who wrote it. */
export function readerNote(story: Shared): string {
  return `${sharedLine(story, ' to read')} The people in it, and whoever looks after them, can change it.`;
}

/**
 * Soft delete: the words are withheld from everyone; everyone who could see it
 * sees that it was deleted; anyone who looks after someone in it can restore
 * it. True for stories with three or more people too, so it never promises the
 * story can be erased.
 */
export const deleteWarning =
  "Its words and photos will be hidden. The people in it, whoever looks after them, and anyone it's shared with will see that it was deleted. You, or anyone who looks after the people in it, can bring it back from History.";

/** Only a memory's own side brings it back (server: app.lock_story). */
export const deleteMemoryWarning =
  "Its words and photos will be hidden. Whoever could see it will see that it was deleted. Only you, and anyone who looks after the page of whoever told it, can bring it back from History.";

/** When nobody else looks after anyone in it: purge erases every version at once; backup retention is still an owner decision, so not stated. */
export const purgeWarning = "This erases the story, its photos and every version of it now, for everyone in Stories. It can't be undone.";

/** The day a waiting permanent delete happens, in full: "January 24, 2027". */
export const erasesOn = (erasesAt: string) =>
  new Date(erasesAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });

const ERASE_WAIT_DAYS = 30;

/** When someone else looks after a person in it, erasing waits and they are told (SEC-6). */
export function purgeWaitWarning(now: Date = new Date()): string {
  const day = erasesOn(new Date(now.getTime() + ERASE_WAIT_DAYS * 86_400_000).toISOString());
  return `The story and its photos will be erased in 30 days, on ${day}, for everyone in Stories. Whoever else looks after someone in it will be told, and can read it in History until then. Only you can stop it.`;
}

/**
 * Why a deleted story can't be erased by one person, each in its own words.
 * 'remembered' also covers a mark cleared in the last 30 days, so it never says
 * flatly that someone has died.
 */
export const purgeBlockedText = {
  people: 'Stories with three or more people need a removal request. Coming soon.',
  remembered: "Someone in this story is marked as having died, or was until recently, so one person can't erase it. It stays deleted.",
} as const;
