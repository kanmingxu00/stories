import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, View } from 'react-native';

import type { DeletedStory, LiveStory } from '@/api/contract';
import { useDeleteStory, usePurgeStory, useRestoreVersion, useStory } from '@/api/hooks';
import { formatTimestamp } from '@/domain/occurred';
import { Button, Card, Chip, EmptyState, Row, Screen, Text } from '@/ui/components';
import { MentionText, StoryMeta } from '@/ui/story';
import { space } from '@/ui/theme';

const fail = (e: Error) => Alert.alert("Couldn't do that", e.message);

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = useStory(id);

  if (story.isPending) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!story.data) {
    return (
      <Screen>
        <EmptyState title="Not available" body={story.error?.message ?? "This story doesn't exist or you don't have access."} />
      </Screen>
    );
  }
  return story.data.isDeleted ? <DeletedStoryView story={story.data} /> : <LiveStoryView story={story.data} />;
}

function DeletedStoryView({ story }: { story: DeletedStory }) {
  const restore = useRestoreVersion();
  const purge = usePurgeStory();
  const by = story.lastEditedByMe ? 'you' : (story.lastEditorName ?? 'someone');
  return (
    <Screen>
      <Card>
        <Text variant="title">This story has been deleted.</Text>
        <Text muted>
          Deleted by {by} on {formatTimestamp(story.lastEditedAt)}. As an owner or manager of someone in it, you can still see
          its history and restore it.
        </Text>
      </Card>
      <Button
        label="Restore"
        onPress={() => restore.mutateAsync({ storyId: story.id, versionId: story.currentVersionId }).catch(fail)}
      />
      <Button kind="secondary" label="View history" onPress={() => router.push(`/story/${story.id}/history`)} />
      <Button
        kind="danger"
        label="Delete permanently"
        disabled={!story.canPurge}
        onPress={() =>
          Alert.alert('Delete permanently?', 'This erases the story and every version of it for everyone. It cannot be undone.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete forever',
              style: 'destructive',
              onPress: () => purge.mutateAsync(story.id).then(() => router.back(), fail),
            },
          ])
        }
      />
      {!story.canPurge ? (
        <Text variant="caption" muted>
          Stories with three or more people need a removal request. Coming soon.
        </Text>
      ) : null}
    </Screen>
  );
}

function LiveStoryView({ story }: { story: LiveStory }) {
  const remove = useDeleteStory();
  const openable = new Set(story.people.filter((p) => p.canOpen).map((p) => p.id));
  const who = (mine: boolean, name: string | null) => (mine ? 'you' : (name ?? 'someone'));

  return (
    <Screen>
      <View style={{ gap: space.sm }}>
        <StoryMeta story={story} />
        {story.title ? <Text variant="display">{story.title}</Text> : null}
      </View>
      <MentionText body={story.body} openable={openable} />
      <Row style={{ flexWrap: 'wrap' }}>
        {story.people.map((p) => (
          <Chip
            key={p.id}
            label={p.isSelf ? 'You' : p.displayName}
            onPress={p.canOpen ? () => router.push(`/person/${p.id}`) : undefined}
          />
        ))}
      </Row>
      <Text variant="caption" muted>
        Added {formatTimestamp(story.createdAt)} by {who(story.createdByMe, story.createdByName)}
        {story.versionCount > 1
          ? ` · Last edited ${formatTimestamp(story.lastEditedAt)} by ${who(story.lastEditedByMe, story.lastEditorName)}`
          : ''}
      </Text>
      <View style={{ gap: space.sm }}>
        <Button testID="edit-story" kind="secondary" label="Edit" onPress={() => router.push(`/story/${story.id}/edit`)} />
        <Button kind="secondary" label={`History (${story.versionCount})`} onPress={() => router.push(`/story/${story.id}/history`)} />
        <Button
          kind="danger"
          label="Delete"
          onPress={() =>
            Alert.alert(
              'Delete this story?',
              'Everyone will see that it was deleted. Owners and managers of the people in it can restore it from history.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete story', style: 'destructive', onPress: () => remove.mutateAsync(story.id).catch(fail) },
              ],
            )
          }
        />
      </View>
    </Screen>
  );
}
