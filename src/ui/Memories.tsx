import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { LiveStory, Story } from '@/api/contract';
import { useMemories, useStory } from '@/api/hooks';
import { toPlainText } from '@/domain/mentions';

import { Avatar } from './Avatar';
import { Card, SectionHeader, Text } from './components';
import { LoadError } from './ErrorState';
import { MentionText, tellerName } from './story';
import { space, useTheme } from './theme';

/**
 * Who can see a memory (ux/F6): the original's people, and whoever looks after
 * them (the server's story_people + profile_access rule). Never shared further.
 */
export const memoryAudience =
  "Only the people in that story, and whoever looks after them, will see this. It can't be shared further.";

/** The same rule, said under the list of memories (VC-R4-03): narrower than the story's own readers. */
export const memoryAudienceForList = 'Only the people in this story, and whoever looks after them, see these memories.';

/**
 * Who can see a memory once its original can't be opened (purged, FN-R4-01):
 * it keeps the people it already had (decision 2026-12-12, memory_fixes), so
 * say "only you" only when its teller is the one person left in it (G1.2).
 */
export function memoryAudienceWithoutOriginal(people: LiveStory['people']): string {
  const teller = people.find((p) => p.isTeller);
  if (!teller || people.some((p) => !p.isTeller)) {
    return "Only the people in it, and whoever looks after them, can see this. It can't be shared further.";
  }
  return teller.isSelf
    ? 'Only you, and whoever looks after your page, can see this now.'
    : `Only ${teller.displayName}, and whoever looks after their page, can see this now.`;
}

/** "A", "A and B", "A, B and C". */
function listNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Said once after adding a memory (JOY-R4-01): where it went, and by name who will see it. No counts. */
export function memorySavedText(people: LiveStory['people']): string {
  const others = listNames(people.filter((p) => !p.isSelf).map((p) => p.displayName));
  return others
    ? `Your memory is under the story. Only ${others}, and whoever looks after them, will see it.`
    : 'Your memory is under the story. Only the people in it, and whoever looks after them, will see it.';
}

/**
 * The one quiet line above a story you just added a memory to. Shown only when
 * the list really holds a memory of yours, so a link alone can't make it say so.
 */
export function MemorySavedNote({ story }: { story: LiveStory }) {
  const memories = useMemories(story.id);
  if (!(memories.data ?? []).some((m) => !m.isDeleted && m.createdByMe)) return null;
  return (
    <View testID="memory-saved-note" accessible accessibilityRole="text">
      <Text variant="ui" muted>
        {memorySavedText(story.people)}
      </Text>
    </View>
  );
}

/** On a memory's own page (VC-R4-05): what it is a memory of, opening the original. */
export function MemoryOf({ rootId }: { rootId: string }) {
  const t = useTheme();
  const root = useStory(rootId);
  const title = root.data && !root.data.isDeleted && root.data.title ? root.data.title : 'a story';
  const label = `A memory of ${title}`;
  return (
    <Pressable
      testID="memory-of"
      onPress={() => router.push(`/story/${rootId}`)}
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint="Opens the story"
      hitSlop={6}
      style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text variant="ui" style={{ color: t.accent, fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Memories others added to a story (ACT-04, decision B7): compact cards under
 * the story, oldest first. Only the original's people (and whoever told each
 * one) can see them; the server decides which are listed. No counts.
 */
export function Memories({ storyId }: { storyId: string }) {
  const memories = useMemories(storyId);
  if (memories.error) return <LoadError what="memories" onRetry={() => memories.refetch()} />;
  const live = (memories.data ?? []).filter((m: Story): m is LiveStory => !m.isDeleted);
  if (live.length === 0) return null;
  return (
    <View testID="memories" style={{ gap: space.sm }}>
      <SectionHeader title="Memories" />
      <Text variant="ui" muted>
        {memoryAudienceForList}
      </Text>
      {live.map((m) => (
        <MemoryCard key={m.id} memory={m} />
      ))}
    </View>
  );
}

function MemoryCard({ memory }: { memory: LiveStory }) {
  const teller = memory.people.find((p) => p.isTeller);
  const who = tellerName(memory);
  return (
    <Card
      onPress={() => router.push(`/story/${memory.id}`)}
      accessibilityLabel={`Memory from ${who}: ${memory.title ? `${memory.title}. ` : ''}${toPlainText(memory.body)}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Avatar name={teller?.displayName ?? who} size={32} />
        <Text variant="ui" style={{ fontWeight: '700', flexShrink: 1 }}>
          {capitalise(who)}
        </Text>
      </View>
      {memory.title ? <Text variant="heading">{memory.title}</Text> : null}
      <MentionText body={memory.body} numberOfLines={6} />
    </Card>
  );
}
