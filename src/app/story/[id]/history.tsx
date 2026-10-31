import { useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { restoreVersion } from '@/domain/commands';
import { formatOccurred, formatTimestamp } from '@/domain/occurred';
import { canViewHistory, latestVersion } from '@/domain/policy';
import { accountName, displayName } from '@/domain/selectors';
import { useStore } from '@/store/StoreProvider';
import { Button, Card, EmptyState, Screen, Text } from '@/ui/components';
import { MentionText } from '@/ui/story';

export default function HistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, accountId, account, run } = useStore();
  const story = state.stories.find((s) => s.id === id);

  if (!story || !canViewHistory(state, accountId, story).ok) {
    return (
      <Screen>
        <EmptyState title="Not available" body="You can't see this story's history." />
      </Screen>
    );
  }

  const current = latestVersion(story);
  const who = (acc: string) => (acc === accountId ? 'You' : accountName(state, acc));

  return (
    <Screen subtitle="Every change is kept. Restoring copies an old version forward.">
      {[...story.versions].reverse().map((v) => {
        const isCurrent = v.id === current.id;
        const heading = `Version ${v.number}${isCurrent ? ' · current' : ''}`;
        if (v.kind === 'deleted') {
          return (
            <Card key={v.id}>
              <Text variant="overline" muted>
                {heading.toUpperCase()}
              </Text>
              <Text style={{ fontStyle: 'italic' }}>Deleted by {who(v.editorAccountId)} on {formatTimestamp(v.createdAt)}</Text>
            </Card>
          );
        }
        const restoredFrom = v.restoredFromVersionId
          ? story.versions.find((x) => x.id === v.restoredFromVersionId)?.number
          : undefined;
        return (
          <Card key={v.id}>
            <Text variant="overline" muted>
              {heading.toUpperCase()}
            </Text>
            <Text variant="caption" muted>
              {v.number === 1 ? 'Written' : restoredFrom ? `Restored from version ${restoredFrom}` : 'Edited'} by{' '}
              {who(v.editorAccountId)} on {formatTimestamp(v.createdAt)} · {formatOccurred(v.occurred)} · Told by{' '}
              {v.tellerProfileId === account.selfProfileId ? 'you' : displayName(state, accountId, v.tellerProfileId)}
            </Text>
            {v.title ? <Text variant="heading">{v.title}</Text> : null}
            <MentionText body={v.body} />
            {!isCurrent ? (
              <Button
                kind="secondary"
                small
                label="Restore this version"
                onPress={() => {
                  const r = run((s, ctx, a) => restoreVersion(s, ctx, a, id, v.id));
                  if (!r.ok) Alert.alert("Couldn't restore", r.reason);
                }}
              />
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
