import { router } from 'expo-router';
import { View } from 'react-native';

import { parseBody } from '@/domain/mentions';
import { formatOccurred, formatTimestamp } from '@/domain/occurred';
import { canViewProfile, isDeleted, latestContent } from '@/domain/policy';
import { displayName } from '@/domain/selectors';
import type { Story } from '@/domain/types';
import { useStore } from '@/store/StoreProvider';

import { Card, Text } from './components';
import { space, useTheme } from './theme';

/** Story body with mentions highlighted; tappable when `linked`. */
export function MentionText({
  body,
  numberOfLines,
  linked,
}: {
  body: string;
  numberOfLines?: number;
  linked?: boolean;
}) {
  const t = useTheme();
  const { state, accountId } = useStore();
  return (
    <Text variant="body" numberOfLines={numberOfLines}>
      {parseBody(body).map((seg, i) => {
        if (seg.type === 'text') return seg.text;
        const canOpen = linked && canViewProfile(state, accountId, seg.profileId).ok;
        return (
          <Text
            key={i}
            variant="body"
            style={{ color: t.mention, fontWeight: '600' }}
            accessibilityRole={canOpen ? 'link' : undefined}
            onPress={canOpen ? () => router.push(`/person/${seg.profileId}`) : undefined}>
            {seg.display}
          </Text>
        );
      })}
    </Text>
  );
}

export function StoryMeta({ story }: { story: Story }) {
  const { state, accountId } = useStore();
  const v = latestContent(story);
  if (!v) return null;
  const teller =
    state.accounts.find((a) => a.id === accountId)?.selfProfileId === v.tellerProfileId
      ? 'you'
      : displayName(state, accountId, v.tellerProfileId);
  return (
    <Text variant="caption" muted>
      {formatOccurred(v.occurred)} · Told by {teller}
    </Text>
  );
}

export function StoryCard({ story }: { story: Story }) {
  const t = useTheme();
  const v = latestContent(story);
  const open = () => router.push(`/story/${story.id}`);
  if (isDeleted(story) || !v) {
    return (
      <Card onPress={open} accessibilityLabel="Deleted story" style={{ backgroundColor: t.surfaceSunken }}>
        <Text muted style={{ fontStyle: 'italic' }}>
          This story has been deleted.
        </Text>
        <Text variant="caption" muted>
          Added {formatTimestamp(story.createdAt)} · Tap to see history
        </Text>
      </Card>
    );
  }
  return (
    <Card onPress={open} accessibilityLabel={`Story: ${v.title || 'Untitled'}`}>
      <StoryMeta story={story} />
      {v.title ? <Text variant="title">{v.title}</Text> : null}
      <View style={{ gap: space.xs }}>
        <MentionText body={v.body} numberOfLines={4} />
      </View>
      {story.versions.length > 1 ? (
        <Text variant="caption" muted>
          Edited
        </Text>
      ) : null}
    </Card>
  );
}
