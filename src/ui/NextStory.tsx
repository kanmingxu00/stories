/**
 * The way into the next story (JOY-05, ACT-06, ACT-07): a quiet "saved" line
 * after a save, and a starter question on an empty Home. Both name a person
 * when there is one and open the composer about them. No counts, no timers.
 */
import { View } from 'react-native';

import type { ProfileSummary, StoryPerson } from '@/api/contract';
import { useHomeQuiet, useProfiles } from '@/api/hooks';
import { isQuestionId, questionAbout, type QuestionId } from '@/domain/questions';
import { Button, Card, EmptyState, Text } from '@/ui/components';
import { FullNameQuestion } from '@/ui/FullNameQuestion';
import { openWrite } from '@/ui/openWrite';

/** Prompts the composer can show, by key, so a link can never put arbitrary text on screen. */
export type PromptKey = 'starter' | QuestionId;

/** The starter question, naming the person when there is one (US-PROMPT-02). */
export function starterPrompt(name: string | null): string {
  return name ? `What did ${name} teach you?` : 'What is one thing you remember about a parent or grandparent?';
}

/** The composer's prompt line for a link's `prompt` param, or nothing. One of Home's questions needs a person. */
export function promptText(key: string | undefined, name: string | null): string | undefined {
  if (isQuestionId(key)) return name ? questionAbout(key, name) : undefined;
  return key === 'starter' ? starterPrompt(name) : undefined;
}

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
          onPress={() => openWrite({ about: who.id })}
        />
      ) : null}
      <FullNameQuestion people={people} />
    </Card>
  );
}

/**
 * Who Home doesn't bring up (US-RESURF-04): 'waiting' until that is known, and
 * 'unknown' when it couldn't be: then nobody is named.
 */
export function useQuiet(): ReadonlySet<string> | 'waiting' | 'unknown' {
  const { data, isError, fetchStatus } = useHomeQuiet();
  // A list that couldn't be had again may be missing someone who died since.
  if (isError) return 'unknown';
  if (data) return new Set(data);
  // Paused: no signal, so no answer is coming.
  return fetchStatus === 'paused' ? 'unknown' : 'waiting';
}

/** Someone you look after, to name in a starter question. */
function firstPerson(list: ProfileSummary[], quiet: ReadonlySet<string>): ProfileSummary | undefined {
  return list.find((p) => !p.isSelf && !quiet.has(p.id));
}

/**
 * Empty Home: one question Alex can answer alone, naming a person when there is one.
 * `compact` is the same question as a small card above a feed of shared stories (ACT-R4-07).
 */
export function StarterQuestion({ compact = false }: { compact?: boolean } = {}) {
  const profiles = useProfiles();
  const quiet = useQuiet();
  const people = profiles.data ?? [];
  // A name never appears and then goes away again.
  if (quiet === 'waiting' && people.some((p) => !p.isSelf)) return null;
  const person = typeof quiet === 'string' ? undefined : firstPerson(people, quiet);
  const name = person ? (person.label ?? person.name) : null;
  const button = (
    <Button
      label={name ? `Write a story about ${name}` : 'Write a story'}
      onPress={() => openWrite({ about: person?.id, prompt: 'starter' })}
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
 * number is only used to choose and is never shown (G3). Never someone Home
 * doesn't bring up (US-RESURF-04).
 */
export function nextPerson(list: ProfileSummary[], quiet: ReadonlySet<string> = new Set()): ProfileSummary | undefined {
  let best: ProfileSummary | undefined;
  for (const p of list) {
    if (p.isSelf || quiet.has(p.id)) continue;
    if (!best || p.storyCount < best.storyCount) best = p;
  }
  return best;
}

/** Populated Home: one quiet, named way into the next story. Nothing when there is nobody else yet. */
export function NextStep() {
  const profiles = useProfiles();
  const quiet = useQuiet();
  const person = typeof quiet === 'string' ? undefined : nextPerson(profiles.data ?? [], quiet);
  if (!person) return null;
  const name = person.label ?? person.name;
  return (
    <View testID="home-next-step">
      <Button kind="ghost" small label={`Write a story about ${name}`} onPress={() => openWrite({ about: person.id })} />
    </View>
  );
}
