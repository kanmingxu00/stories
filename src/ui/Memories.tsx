import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { LiveStory, SeenBy, Story } from '@/api/contract';
import { useMemories, useStory } from '@/api/hooks';
import { list, storyAudienceLine } from '@/domain/audience';
import { toPlainText } from '@/domain/mentions';

import { Avatar } from './Avatar';
import { Card, Row, SectionHeader, Text, useStacked } from './components';
import { LoadError } from './ErrorState';
import { CardPhotos, MentionText, photosSpoken, tellerName, writtenDownBy } from './story';
import { space, useTheme } from './theme';

/**
 * Who can see a memory (ux/F6), before it is saved: the original's people, its
 * teller, and whoever looks after any of them. A teller's own helpers count
 * too, when the story was shared with that page in the ordinary way (SEC-3).
 * Never shared further.
 */
export const memoryAudience =
  "Only the people in that story and whoever tells this memory, and anyone who looks after their pages, will see it. It can't be shared further.";

/**
 * Said once after adding a memory (JOY-R4-01): where it went, and by name who
 * will see it, with anyone who looks after your own page (`seenBy` of the
 * memory). No counts.
 */
export function memorySavedText(people: LiveStory['people'], seenBy?: SeenBy | null): string {
  const others = list(people.filter((p) => !p.isSelf).map((p) => p.displayName)) || 'the people in it';
  const helpers = (seenBy?.people ?? []).filter((p) => p.helpsYou && !p.readOnly).map((p) => (p.name === 'Someone' ? 'someone' : p.name));
  const mine = helpers.length ? ` ${capitalise(list(helpers))}, who ${helpers.length > 1 ? 'look' : 'looks'} after your page, will see it too.` : '';
  return `Your memory is under the story. Only ${others}, and whoever looks after them, will see it.${mine}`;
}

/**
 * The one quiet line above a story you just added a memory to. Shown only when
 * the list really holds a memory of yours, so a link alone can't make it say so.
 */
export function MemorySavedNote({ story }: { story: LiveStory }) {
  const memories = useMemories(story.id);
  const mine = (memories.data ?? []).filter((m) => !m.isDeleted && m.createdByMe).at(-1);
  if (!mine) return null;
  return (
    <View testID="memory-saved-note" accessible accessibilityRole="text">
      <Text variant="ui" muted>
        {memorySavedText(story.people, mine.seenBy)}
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
 * one) can see them; the server decides which are listed, and each card says
 * who can see it. No counts.
 */
export function Memories({ storyId }: { storyId: string }) {
  const memories = useMemories(storyId);
  if (memories.error) return <LoadError what="memories" onRetry={() => memories.refetch()} />;
  const live = (memories.data ?? []).filter((m: Story): m is LiveStory => !m.isDeleted);
  if (live.length === 0) return null;
  return (
    <View testID="memories" style={{ gap: space.sm }}>
      <SectionHeader title="Memories" />
      {live.map((m) => (
        <MemoryCard key={m.id} memory={m} />
      ))}
    </View>
  );
}

function MemoryCard({ memory }: { memory: LiveStory }) {
  const stacked = useStacked();
  const teller = memory.people.find((p) => p.isTeller);
  const who = tellerName(memory);
  const writer = writtenDownBy(memory);
  const audience = storyAudienceLine(memory);
  const words = toPlainText(memory.body);
  const photos = photosSpoken(memory.photos);
  return (
    <Card
      onPress={() => router.push(`/story/${memory.id}`)}
      accessibilityLabel={`Memory from ${who}${writer ? `, written down by ${writer}` : ''}: ${memory.title ? `${memory.title}. ` : ''}${words}${/[.!?…]$/.test(words) ? '' : '.'} ${photos ? `${photos} ` : ''}${audience}`}>
      {/* Beside the face at large text there is room for one word a line (G2.3). */}
      <Row stack style={{ gap: stacked ? space.sm : space.md }}>
        <Avatar name={teller?.displayName ?? who} size={32} photo={teller?.face} />
        <View style={{ flexShrink: 1 }}>
          <Text variant="ui" style={{ fontWeight: '700' }}>
            {capitalise(who)}
          </Text>
          {writer ? (
            <Text variant="caption" muted>
              {`written down by ${writer}`}
            </Text>
          ) : null}
        </View>
      </Row>
      <CardPhotos photos={memory.photos} />
      {memory.title ? <Text variant="heading">{memory.title}</Text> : null}
      <MentionText body={memory.body} numberOfLines={6} />
      <Text variant="caption" muted>
        {audience}
      </Text>
    </Card>
  );
}
