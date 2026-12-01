import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';

import type { DeletedStory, LiveStory } from '@/api/contract';
import {
  useDeleteStory,
  usePurgeStory,
  useRestoreVersion,
  useShareStory,
  useStory,
  useStoryAudience,
  useUnshareStory,
} from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { formatTimestamp } from '@/domain/occurred';
import { Button, Card, Chip, EmptyState, Field, Row, Screen, Text } from '@/ui/components';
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
  if (story.access === 'reader') {
    return (
      <Screen>
        <EmptyState title="This story has been deleted." body="It was shared with you, and someone in it has deleted it." />
      </Screen>
    );
  }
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
            onPress={
              p.canOpen
                ? () => router.push(`/person/${p.id}`)
                : p.isSelf
                  ? undefined
                  : () => router.push({ pathname: '/ask/[id]', params: { id: p.id, name: p.displayName } })
            }
          />
        ))}
      </Row>
      <Text variant="caption" muted>
        Added {formatTimestamp(story.createdAt)} by {who(story.createdByMe, story.createdByName)}
        {story.versionCount > 1
          ? ` · Last edited ${formatTimestamp(story.lastEditedAt)} by ${who(story.lastEditedByMe, story.lastEditorName)}`
          : ''}
      </Text>
      {story.access === 'reader' ? <ReaderNote story={story} /> : <CoownerControls story={story} remove={remove} />}
    </Screen>
  );
}

function ReaderNote({ story }: { story: LiveStory }) {
  const me = useMeOrThrow();
  const leave = useUnshareStory();
  return (
    <Card>
      <Text variant="heading">Shared with you</Text>
      <Text muted>
        {story.createdByName ?? 'Someone'} shared this with you. You can read it; only the people in it can change it.
      </Text>
      <Button
        testID="leave-story"
        kind="secondary"
        small
        label="Remove from my stories"
        onPress={() =>
          me.selfProfileId &&
          leave.mutateAsync({ storyId: story.id, profileId: me.selfProfileId }).then(() => router.back(), fail)
        }
      />
    </Card>
  );
}

function SharingCard({ story }: { story: LiveStory }) {
  const audience = useStoryAudience(story.id, true);
  const share = useShareStory();
  const unshare = useUnshareStory();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const members = audience.data ?? [];
  return (
    <Card>
      <Text variant="heading">Shared with</Text>
      {members.length === 0 ? <Text muted>Only the people in this story can see it.</Text> : null}
      {members.map((m) => (
        <Row key={m.profileId} style={{ justifyContent: 'space-between' }}>
          <Text>{m.displayName}</Text>
          <Button
            kind="ghost"
            small
            label="Remove"
            onPress={() => unshare.mutateAsync({ storyId: story.id, profileId: m.profileId }).catch(fail)}
          />
        </Row>
      ))}
      {story.canShare ? (
        <View style={{ gap: space.sm }}>
          <Field
            testID="share-email"
            label="Share with (their Stories email)"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="cousin@example.com"
            hint="They can read it, but not change or delete it."
            error={error ?? undefined}
          />
          <Button
            testID="share-story"
            small
            label="Share"
            disabled={!email.trim()}
            onPress={() =>
              share.mutateAsync({ storyId: story.id, email: email.trim() }).then(
                () => {
                  setEmail('');
                  setError(null);
                },
                (e: Error) => setError(e.message),
              )
            }
          />
        </View>
      ) : null}
    </Card>
  );
}

function CoownerControls({ story, remove }: { story: LiveStory; remove: ReturnType<typeof useDeleteStory> }) {
  return (
    <>
      <SharingCard story={story} />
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
    </>
  );
}
