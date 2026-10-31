import { router, useLocalSearchParams } from 'expo-router';
import { Alert, View } from 'react-native';

import { deleteStory, purgeStory, restoreVersion } from '@/domain/commands';
import { formatTimestamp } from '@/domain/occurred';
import {
  canDeleteStory,
  canEditStory,
  canPurgeStory,
  canViewProfile,
  canViewStory,
  isDeleted,
  latestContent,
  latestVersion,
} from '@/domain/policy';
import { accountName, displayName } from '@/domain/selectors';
import { useStore } from '@/store/StoreProvider';
import { Button, Card, Chip, EmptyState, Row, Screen, Text } from '@/ui/components';
import { MentionText, StoryMeta } from '@/ui/story';
import { space } from '@/ui/theme';

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, accountId, account, run } = useStore();
  const story = state.stories.find((s) => s.id === id);

  if (!story || !canViewStory(state, accountId, story).ok) {
    return (
      <Screen>
        <EmptyState title="Not available" body="This story doesn't exist or you don't have access." />
      </Screen>
    );
  }

  const content = latestContent(story)!;
  const last = latestVersion(story);
  const who = (acc: string) => (acc === accountId ? 'you' : accountName(state, acc));
  const alertFail = (r: { ok: boolean; reason?: string }) => {
    if (!r.ok) Alert.alert("Couldn't do that", r.reason);
  };

  if (isDeleted(story)) {
    const purge = canPurgeStory(state, accountId, story);
    return (
      <Screen>
        <Card>
          <Text variant="title">This story has been deleted.</Text>
          <Text muted>
            Deleted by {who(last.editorAccountId)} on {formatTimestamp(last.createdAt)}. As an owner or manager of someone
            in it, you can still see its history and restore it.
          </Text>
        </Card>
        <Button label="Restore" onPress={() => alertFail(run((s, ctx, a) => restoreVersion(s, ctx, a, id, content.id)))} />
        <Button kind="secondary" label="View history" onPress={() => router.push(`/story/${id}/history`)} />
        <Button
          kind="danger"
          label="Delete permanently"
          disabled={!purge.ok}
          onPress={() =>
            Alert.alert(
              'Delete permanently?',
              'This erases the story and every version of it for everyone. It cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete forever',
                  style: 'destructive',
                  onPress: () => {
                    const r = run((s, ctx, a) => purgeStory(s, ctx, a, id));
                    if (r.ok) router.back();
                    else alertFail(r);
                  },
                },
              ],
            )
          }
        />
        {!purge.ok ? (
          <Text variant="caption" muted>
            {purge.reason}
          </Text>
        ) : null}
      </Screen>
    );
  }

  const people = [content.tellerProfileId, ...content.mentionedProfileIds];
  return (
    <Screen>
      <View style={{ gap: space.sm }}>
        <StoryMeta story={story} />
        {content.title ? <Text variant="display">{content.title}</Text> : null}
      </View>
      <MentionText body={content.body} linked />
      <Row style={{ flexWrap: 'wrap' }}>
        {people.map((p) => (
          <Chip
            key={p}
            label={p === account.selfProfileId ? 'You' : displayName(state, accountId, p)}
            onPress={canViewProfile(state, accountId, p).ok ? () => router.push(`/person/${p}`) : undefined}
          />
        ))}
      </Row>
      <Text variant="caption" muted>
        Added {formatTimestamp(story.createdAt)} by {who(story.createdByAccountId)}
        {story.versions.length > 1 ? ` · Last edited ${formatTimestamp(last.createdAt)} by ${who(last.editorAccountId)}` : ''}
      </Text>
      <View style={{ gap: space.sm }}>
        {canEditStory(state, accountId, story).ok ? (
          <Button kind="secondary" label="Edit" onPress={() => router.push(`/story/${id}/edit`)} />
        ) : null}
        <Button kind="secondary" label={`History (${story.versions.length})`} onPress={() => router.push(`/story/${id}/history`)} />
        {canDeleteStory(state, accountId, story).ok ? (
          <Button
            kind="danger"
            label="Delete"
            onPress={() =>
              Alert.alert(
                'Delete this story?',
                "Everyone will see that it was deleted. Owners and managers of the people in it can restore it from history.",
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => alertFail(run((s, ctx, a) => deleteStory(s, ctx, a, id))) },
                ],
              )
            }
          />
        ) : null}
      </View>
    </Screen>
  );
}
