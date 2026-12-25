import { ApiError, type ProfileSummary } from '@/api/contract';
import { useCreateProfile, useProfiles } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { LIMITS } from '@/domain/draft';

type NewPerson = { name: string; label?: string; bio?: string };
/** As the server keeps it. */
const kept = ({ name, label = '', bio = '' }: NewPerson) => ({ name: name.trim(), label: label.trim(), bio: bio.trim() });
type Kept = ReturnType<typeof kept>;

/** An add that got no clear answer: the person may have been added all the same. */
type Unsure = {
  at: number;
  /** Who already had that name before the first try. */
  before: Set<string>;
  /** What was sent, each time: only a page that says exactly this can be the one. */
  sent: Kept[];
  /** Found since; what was changed after that try is still being saved. */
  found?: string;
};
const unsure = new Map<string, Unsure>();
/** After this, the same name is somebody else. */
const RETRY_MS = 10 * 60_000;

const isWhatWasSent = (p: ProfileSummary, u: Unsure) =>
  p.id === u.found ||
  (!u.before.has(p.id) &&
    p.role === 'owner' &&
    p.isGhost &&
    !p.isSelf &&
    p.storyCount === 0 &&
    u.sent.some((s) => s.name === p.name && s.label === (p.label ?? '') && s.bio === p.bio));

/**
 * Add someone once (W 3.3): after a lost answer, trying the same name again
 * first looks whether they are there by now, so a bad connection never makes
 * two Aunt Lous. `onFound` saves what was typed since the try that got through.
 */
export function useAddPerson(onFound?: (found: ProfileSummary, now: Kept) => Promise<void>): (input: NewPerson) => Promise<string> {
  const me = useMeOrThrow();
  const profiles = useProfiles();
  const create = useCreateProfile();
  return async (input) => {
    const now = kept(input);
    const key = `${me.id}/${now.name}`;
    const last = unsure.get(key);
    const again = last && Date.now() - last.at < RETRY_MS ? last : undefined;
    let people = profiles.data;
    // Without the list there is no telling who had this name before.
    if (again || !people) {
      const fresh = await profiles.refetch();
      if (fresh.error) throw fresh.error;
      people = fresh.data ?? [];
    }
    const found = again && people.find((p) => isWhatWasSent(p, again));
    if (again && found) {
      again.found = found.id;
      await onFound?.(found, now);
      unsure.delete(key);
      return found.id;
    }
    const before = again?.before ?? new Set(people.filter((p) => p.name === now.name).map((p) => p.id));
    try {
      const id = await create.mutateAsync(input);
      unsure.delete(key);
      return id;
    } catch (e) {
      if (!(e instanceof ApiError) || e.kind === 'network' || e.kind === 'unknown')
        unsure.set(key, { at: Date.now(), before, sent: [...(again?.sent ?? []), now] });
      throw e;
    }
  };
}

/** Someone named while writing: the word typed is also what the writer calls them (NEW-3). */
export const calledPerson = (word: string) => ({ name: word, ...(word.length <= LIMITS.label ? { label: word } : {}) });

export const addPersonError = (e: unknown): string =>
  e instanceof ApiError && e.kind !== 'network' ? e.message : "Couldn't add them. Check your connection and try again.";
