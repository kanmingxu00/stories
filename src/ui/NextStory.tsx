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

/** Prompts the composer can show, by key, so a link can never put arbitrary text on screen. */
export type PromptKey = 'starter';

/** The starter question, naming the person when there is one (US-PROMPT-02). */
export function starterPrompt(name: string | null): string {
  return name ? `What did ${name} teach you?` : 'What is one thing you remember about a parent or grandparent?';
}

/** The composer's prompt line for a link's `prompt` param, or nothing. */
export function promptText(key: string | undefined, name: string | null): string | undefined {
  return key === 'starter' ? starterPrompt(name) : undefined;
}

/** Composer link for a story about this person, or a plain one, optionally carrying a prompt. */
export const writeAbout = (id?: string, prompt?: PromptKey) => {
  const params = { ...(id ? { about: id } : {}), ...(prompt ? { prompt } : {}) };
  return Object.keys(params).length ? router.push({ pathname: '/create', params }) : router.push('/create');
};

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

/**
 * Empty Home: one question Alex can answer alone, naming a person when there is one.
 * `compact` is the same question as a small card above a feed of shared stories (ACT-R4-07).
 */
export function StarterQuestion({ compact = false }: { compact?: boolean } = {}) {
  const profiles = useProfiles();
  const person = firstPerson(profiles.data ?? []);
  const name = person ? (person.label ?? person.name) : null;
  const button = (
    <Button
      label={name ? `Write a story about ${name}` : 'Write a story'}
      onPress={() => writeAbout(person?.id, 'starter')}
    />
  );
  if (compact) {
    return (
      <View testID="starter-question">
        <Card>
          <Text variant="heading" accessibilityRole="header">
            {starterPrompt(name)}
          </Text>
          {button}
        </Card>
      </View>
    );
  }
  return (
    <View testID="starter-question">
      <EmptyState
        title={starterPrompt(name)}
        body="Start with someone you love. Every story here is about another person."
        action={button}
      />
    </View>
  );
}

/**
 * Who a populated Home suggests next (ACT-06): the person with the fewest
 * stories, so nobody is left out; ties keep the list's order (by name). The
 * number is only used to choose and is never shown (G3).
 */
export function nextPerson(list: ProfileSummary[]): ProfileSummary | undefined {
  let best: ProfileSummary | undefined;
  for (const p of list) {
    if (p.isSelf) continue;
    if (!best || p.storyCount < best.storyCount) best = p;
  }
  return best;
}

/** Populated Home: one quiet, named way into the next story. Nothing when there is nobody else yet. */
export function NextStep() {
  const profiles = useProfiles();
  const person = nextPerson(profiles.data ?? []);
  if (!person) return null;
  const name = person.label ?? person.name;
  return (
    <View testID="home-next-step">
      <Button kind="ghost" small label={`Write a story about ${name}`} onPress={() => writeAbout(person.id)} />
    </View>
  );
}
