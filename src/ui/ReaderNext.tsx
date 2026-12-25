import { router } from 'expo-router';
import { View } from 'react-native';

import type { LiveStory, Story } from '@/api/contract';
import { storyHeading } from '@/domain/book';

import { Button, Card, Text } from './components';

/**
 * The newest story shared with me that I could add my own memory to (NEW-5).
 * None once I've added one to it, so Home doesn't ask again. `stories` is the
 * feed, newest first.
 */
export function storyToAddTo(stories: Story[]): LiveStory | null {
  const story = stories.find((s): s is LiveStory => !s.isDeleted && s.access === 'reader' && !s.isMemory);
  if (!story) return null;
  return stories.some((s) => s.isMemory && s.createdByMe && s.replyTo === story.id) ? null : story;
}

/**
 * Home for someone who reads shared stories and has nobody of their own yet
 * (NEW-5). A starter question here led them to make a second page for a person
 * the story is already about, which its writer never sees. A memory added to
 * the story reaches the people in it.
 */
export function ReaderNext({ story }: { story: LiveStory }) {
  // An untitled story lends its first words, which may end in a full stop of their own.
  const name = storyHeading(story).replace(/\.$/, '');
  return (
    <View testID="reader-next">
      <Card>
        <Text variant="heading" accessibilityRole="header">
          {`Were you there too? Add your memory to “${name}”.`}
        </Text>
        <Button label="Add your memory" onPress={() => router.push(`/story/${story.id}/memory`)} />
      </Card>
    </View>
  );
}
