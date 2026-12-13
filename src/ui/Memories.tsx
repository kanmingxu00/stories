import { router } from 'expo-router';
import { View } from 'react-native';

import type { LiveStory, Story } from '@/api/contract';
import { useMemories } from '@/api/hooks';
import { toPlainText } from '@/domain/mentions';

import { Avatar } from './Avatar';
import { Card, SectionHeader, Text } from './components';
import { LoadError } from './ErrorState';
import { MentionText, tellerName } from './story';
import { space } from './theme';

/**
 * Who can see a memory (ux/F6): the original's people, and whoever looks after
 * them (the server's story_people + profile_access rule). Never shared further.
 */
export const memoryAudience =
  "Only the people in that story, and whoever looks after them, will see this. It can't be shared further.";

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
