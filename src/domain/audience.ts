/**
 * What the story screen says about who can see or change a story. Each sentence
 * must never be narrower than what the server allows (G1.2): anyone who looks
 * after a profile in the story (owner or manager) can see and change it, and
 * whoever looks after a reader's profile can read it.
 */

const list = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/** `names`: people the server says look after those in the story (as far as the viewer may know). */
export function audienceSentence(names: string[]): string {
  const base = 'The people in this story and whoever looks after them can see it';
  return names.length ? `${base}, including ${list(names)}.` : `${base}.`;
}

/**
 * Said once above a list of stories the viewer can change (VC-R2-03, JOY-R2-01),
 * instead of under every card. The list does not carry each story's readers,
 * so it names every group the server lets read one and is never narrower (G1.2).
 */
export const listAudience =
  "The people in each story, and whoever looks after them, can see it. So can anyone it's shared with.";

export const shareHint = 'They, and whoever looks after them, can read it but not change or delete it.';

/** `sharedByName`: who actually shared it (story_audience.added_by), not who wrote it. */
export function readerNote(sharedByName: string | null): string {
  const lead = sharedByName ? `${sharedByName} shared this with you to read.` : 'This was shared with you to read.';
  return `${lead} The people in it, and whoever looks after them, can change it.`;
}

/**
 * Soft delete: the words are withheld from everyone; everyone who could see it
 * sees that it was deleted; anyone who looks after someone in it can restore
 * it. True for stories with three or more people too, so it never promises the
 * story can be erased.
 */
export const deleteWarning =
  "Its words will be hidden. The people in it, whoever looks after them, and anyone it's shared with will see that it was deleted. You, or anyone who looks after the people in it, can bring it back from History.";

/** Purge erases every version at once; backup retention is still an owner decision, so not stated. */
export const purgeWarning = 'This erases the story and every version of it for everyone in Stories, now. It cannot be undone.';
