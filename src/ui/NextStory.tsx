/**
 * The way into the next story (JOY-05, ACT-06, ACT-07): a quiet "saved" line
 * after a save, and a starter question on an empty Home. Both name a person
 * when there is one and open the composer about them. No counts, no timers.
 */
import { router } from 'expo-router';
import { View } from 'react-native';

import type { ProfileSummary, StoryPerson } from '@/api/contract';
import { useProfiles } from '@/api/hooks';
import { Button, Card, EmptyState, Text } from '@/ui/components';

/** Composer link for a story about this person, or a plain one. */
export const writeAbout = (id?: string) =>
  id ? router.push({ pathname: '/create', params: { about: id } }) : router.push('/create');

/** The story's first person other than you, preferring one you can open. */
export function storySubject(people: StoryPerson[]): StoryPerson | undefined {
  const others = people.filter((p) => !p.isSelf);
  return others.find((p) => p.canOpen) ?? others[0];
}

/** Shown once, right after "Save story": where it went and what could come next. */
export function SavedNote({ people }: { people: StoryPerson[] }) {
  const who = storySubject(people);
  const canWrite = !!who?.canOpen;
  return (
    <Card>
      <View testID="saved-note" accessible accessibilityRole="text">
        <Text variant="heading">{who ? `Saved to ${who.displayName}'s stories.` : 'Saved.'}</Text>
      </View>
      {who && canWrite ? (
        <Button
          testID="write-another"
          label={`Write another story about ${who.displayName}`}
          onPress={() => writeAbout(who.id)}
        />
      ) : null}
    </Card>
  );
}

/** Someone you look after, to name in a starter question. */
function firstPerson(list: ProfileSummary[]): ProfileSummary | undefined {
  return list.find((p) => !p.isSelf);
}

/** Empty Home: one question Alex can answer alone, naming a person when there is one. */
export function StarterQuestion() {
  const profiles = useProfiles();
  const person = firstPerson(profiles.data ?? []);
  const name = person ? (person.label ?? person.name) : null;
  return (
    <View testID="starter-question">
      <EmptyState
        title={name ? `What did ${name} teach you?` : 'What is one thing you remember about a parent or grandparent?'}
        body="Start with someone you love. Every story here is about another person."
        action={
          <Button label={name ? `Write a story about ${name}` : 'Write a story'} onPress={() => writeAbout(person?.id)} />
        }
      />
    </View>
  );
}
