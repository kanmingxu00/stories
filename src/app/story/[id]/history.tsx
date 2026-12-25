import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, View } from 'react-native';

import { useRestoreVersion, useStory, useStoryHistory } from '@/api/hooks';
import { canChangeStory } from '@/domain/authorship';
import { formatOccurred, formatTimestamp } from '@/domain/occurred';
import { Button, Card, Row, Screen, Text } from '@/ui/components';
import { canRetry, CantOpen } from '@/ui/ErrorState';
import { Photo } from '@/ui/Photo';
import { MentionText } from '@/ui/story';
import { space } from '@/ui/theme';

export default function HistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const history = useStoryHistory(id);
  const restore = useRestoreVersion();
  // Only a memory's writer restores a version of it (FN-R4-03; server: app.lock_story).
  const story = useStory(id);
  // While someone else's permanent delete waits, only they may restore (SEC-6; server: api.restore_version).
  const going = !!story.data?.erasesAt && !story.data.erasesByMe;
  const canRestore = !!story.data && canChangeStory(story.data) && !going;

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
        // Numbers may have gaps: versions from before the viewer was in the story aren't sent (SEC-5).
        const heading = (
          <Row style={{ flexWrap: 'wrap', gap: space.xs }}>
            <Text variant="overline" muted accessibilityRole="header">
              {`Version ${v.number}`}
            </Text>
            {v.id === currentId ? (
              <Text variant="overline" muted>
                · current
              </Text>
            ) : null}
          </Row>
        );
        if (v.kind === 'deleted') {
          return (
            <Card key={v.id}>
              {heading}
              <Text style={{ fontStyle: 'italic' }}>
                Deleted by {who(v.editedByMe, v.editorName)} on {formatTimestamp(v.createdAt)}
              </Text>
            </Card>
          );
        }
        const action = v.number === 1 ? 'Written' : v.restoredFromNumber ? `Restored from version ${v.restoredFromNumber}` : 'Edited';
        return (
          <Card key={v.id}>
            {heading}
            <Text variant="caption" muted>
              {action} by {who(v.editedByMe, v.editorName)} on {formatTimestamp(v.createdAt)}
              {v.occurred ? ` · ${formatOccurred(v.occurred)}` : ''} · Told by {v.tellerIsMe ? 'you' : (v.tellerName ?? 'someone')}
            </Text>
            {v.title ? <Text variant="heading">{v.title}</Text> : null}
            {v.photos?.length ? (
              <Row style={{ flexWrap: 'wrap' }}>
                {v.photos.map((p, i, all) => {
                  const thumb = <Photo key={p.id} variant="thumb" photo={p} index={i} total={all.length} />;
                  if (!p.caption) return thumb;
                  // On a line of its own: restoring brings its words back too, so a version where only they changed must look it.
                  return (
                    <Row key={p.id} stack style={{ width: '100%' }}>
                      {thumb}
                      {/* The photo's own name says them. */}
                      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexShrink: 1 }}>
                        <Text variant="caption" muted>
                          {p.caption}
                        </Text>
                      </View>
                    </Row>
                  );
                })}
              </Row>
            ) : null}
            {v.body ? <MentionText body={v.body} /> : null}
            {canRestore && v.id !== currentId ? (
              <Button
                kind="secondary"
                small
                label="Restore this version"
                accessibilityLabel={`Restore this version, version ${v.number}`}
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
