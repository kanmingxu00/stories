import { ApiError } from '@/api/contract';
import { useCreateProfile, useProfiles } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { LIMITS } from '@/domain/draft';

/**
 * Names whose add got no clear answer, by account, with the people who already
 * had that name. The person may have been added all the same.
 */
const unsure = new Map<string, Set<string>>();

/**
 * Add someone once (W 3.3): after a lost answer, trying the same name again
 * first looks whether they are there by now, so a bad connection never makes
 * two Aunt Lous.
 */
export function useAddPerson(): (input: { name: string; label?: string; bio?: string }) => Promise<string> {
  const me = useMeOrThrow();
  const profiles = useProfiles();
  const create = useCreateProfile();
  return async (input) => {
    const name = input.name.trim();
    const key = `${me.id}/${name}`;
    const before = unsure.get(key);
    if (before) {
      const now = await profiles.refetch();
      if (now.error) throw now.error;
      const found = now.data?.find((p) => p.name === name && !before.has(p.id));
      if (found) {
        unsure.delete(key);
        return found.id;
      }
    }
    const same = before ?? new Set((profiles.data ?? []).filter((p) => p.name === name).map((p) => p.id));
    try {
      const id = await create.mutateAsync(input);
      unsure.delete(key);
      return id;
    } catch (e) {
      if (!(e instanceof ApiError) || e.kind === 'network' || e.kind === 'unknown') unsure.set(key, same);
      throw e;
    }
  };
}

/** Someone named while writing: the word typed is also what the writer calls them (NEW-3). */
export const calledPerson = (word: string) => ({ name: word, ...(word.length <= LIMITS.label ? { label: word } : {}) });

export const addPersonError = (e: unknown): string =>
  e instanceof ApiError && e.kind !== 'network' ? e.message : "Couldn't add them. Check your connection and try again.";
