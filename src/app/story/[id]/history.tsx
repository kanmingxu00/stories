import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert } from 'react-native';

import { useRestoreVersion, useStory, useStoryHistory } from '@/api/hooks';
import { canChangeStory } from '@/domain/authorship';
import { formatOccurred, formatTimestamp } from '@/domain/occurred';
import { Button, Card, Screen, Text } from '@/ui/components';
import { canRetry, CantOpen } from '@/ui/ErrorState';
import { MentionText } from '@/ui/story';

export default function HistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const history = useStoryHistory(id);
  const restore = useRestoreVersion();
  // Only a memory's writer restores a version of it (FN-R4-03; server: app.lock_story).
  const story = useStory(id);
  const canRestore = !!story.data && canChangeStory(story.data);

  if (history.isPending) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!history.data) {
    return (
      <Screen>
        <CantOpen
          body={history.error?.message ?? "You can't see this story's history."}
          onRetry={canRetry(history.error) ? () => history.refetch() : undefined}
        />
      </Screen>
    );
  }

  const versions = history.data;
  const currentId = versions[0]?.id;
  const who = (mine: boolean, name: string | null) => (mine ? 'You' : (name ?? 'Someone'));

  return (
    <Screen subtitle="Every change is kept. Restoring copies an old version forward.">
      {versions.map((v) => {
        const heading = `Version ${v.number}${v.id === currentId ? ' · current' : ''}`;
        if (v.kind === 'deleted') {
          return (
            <Card key={v.id}>
              <Text variant="overline" muted>
                {heading}
              </Text>
              <Text style={{ fontStyle: 'italic' }}>
                Deleted by {who(v.editedByMe, v.editorName)} on {formatTimestamp(v.createdAt)}
              </Text>
            </Card>
          );
        }
        const action = v.number === 1 ? 'Written' : v.restoredFromNumber ? `Restored from version ${v.restoredFromNumber}` : 'Edited';
        return (
          <Card key={v.id}>
            <Text variant="overline" muted>
              {heading}
            </Text>
            <Text variant="caption" muted>
              {action} by {who(v.editedByMe, v.editorName)} on {formatTimestamp(v.createdAt)}
              {v.occurred ? ` · ${formatOccurred(v.occurred)}` : ''} · Told by {v.tellerIsMe ? 'you' : (v.tellerName ?? 'someone')}
            </Text>
            {v.title ? <Text variant="heading">{v.title}</Text> : null}
            {v.body ? <MentionText body={v.body} /> : null}
            {canRestore && v.id !== currentId ? (
              <Button
                kind="secondary"
                small
                label="Restore this version"
                onPress={() =>
                  restore.mutateAsync({ storyId: id, versionId: v.id }).catch((e: Error) => Alert.alert("Couldn't restore", e.message))
                }
              />
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
