import { useEffect, useState } from 'react';
import { View } from 'react-native';

import type { ProfileSummary, StoryPerson } from '@/api/contract';
import { useProfiles, useUpdateProfile } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { LIMITS } from '@/domain/draft';
import { foldName } from '@/domain/mentions';
import { saysRelation } from '@/domain/people';

import { Announced } from './Announced';
import { Button, Field, Row, Text } from './components';
import { space } from './theme';

type Storage = typeof import('@react-native-async-storage/async-storage').default;
/** Loaded on first use, like the drafts, so tests don't need the native module. */
const storage = async (): Promise<Storage> => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const m = require('@react-native-async-storage/async-storage') as { default?: Storage };
  return m.default ?? (m as Storage);
};
const keyOf = (accountId: string) => `stories.fullName.later/${accountId}`;
const readLater = async (accountId: string): Promise<string[]> => {
  const ids: unknown = JSON.parse((await (await storage()).getItem(keyOf(accountId))) ?? '[]');
  return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
};

const plainly = (name: string) => foldName(name).trim().toLowerCase();
/**
 * The page's name is still only what the writer calls them. Never someone with
 * an account: their name is their own. "Walter Rivera" is a full name already,
 * whoever typed it; "Aunt Lou" isn't.
 */
const onlyANickname = (p: ProfileSummary) =>
  p.isGhost &&
  !p.isSelf &&
  p.label !== null &&
  plainly(p.label) === plainly(p.name) &&
  (!/\S\s+\S/.test(p.name.trim()) || saysRelation(p.name));

/**
 * Someone added while writing is called what the writer calls them, and so
 * does everyone else see them: ask once for their name (NEW-3). Optional; "Not
 * now" is remembered on this phone for that person. At most one person per
 * saved story: whatever they answer, that was the question.
 */
export function FullNameQuestion({ people }: { people: StoryPerson[] }) {
  const me = useMeOrThrow();
  /** Those put off before; undefined until read, or when that can't be read: then don't ask again. */
  const [later, setLater] = useState<string[] | undefined>();
  useEffect(() => {
    let live = true;
    readLater(me.id).then(
      (ids) => live && setLater(ids),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [me.id]);
  if (!later) return null;
  const putOff = (id: string) => {
    setLater([...later, id]);
    readLater(me.id)
      .then(async (ids) => (await storage()).setItem(keyOf(me.id), JSON.stringify([...new Set([...ids, id])])))
      .catch(() => undefined);
  };
  return <Question ids={people.filter((p) => !p.isSelf && p.canOpen && !later.includes(p.id)).map((p) => p.id)} onLater={putOff} />;
}

function Question({ ids, onLater }: { ids: string[]; onLater: (id: string) => void }) {
  const profiles = useProfiles();
  const [asked, setAsked] = useState<string | null>(null);
  const person = profiles.data?.find((p) => (asked === null || p.id === asked) && ids.includes(p.id) && onlyANickname(p));
  if (person && asked === null) setAsked(person.id);
  return person ? <Ask key={person.id} person={person} onLater={() => onLater(person.id)} /> : null;
}

function Ask({ person, onLater }: { person: ProfileSummary; onLater: () => void }) {
  const update = useUpdateProfile();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      // The note isn't shown here, so it isn't sent: somebody may have written another since.
      await update.mutateAsync({ id: person.id, name: name.trim() });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View testID="full-name-question" style={{ gap: space.sm }}>
      <Text>
        {`What's ${person.label}'s full name? Others will see it.`}
      </Text>
      <Field
        testID="full-name"
        label="Full name"
        value={name}
        onChangeText={setName}
        maxLength={LIMITS.name}
        autoCapitalize="words"
        hint={`Others in Stories see "${person.label}" until you add it.`}
      />
      {error ? (
        <Announced color="danger">{error}</Announced>
      ) : null}
      <Row stack>
        <Button testID="full-name-save" kind="secondary" small label={busy ? 'Saving…' : 'Save'} disabled={busy || !name.trim()} onPress={save} />
        <Button testID="full-name-later" kind="ghost" small label="Not now" disabled={busy} onPress={onLater} />
      </Row>
    </View>
  );
}
