import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import type { LiveStory, Story } from '@/api/contract';
import { parseBody } from '@/domain/mentions';
import { formatOccurred, formatTimestamp } from '@/domain/occurred';

import { Button, Card, Text } from './components';
import { LoadError } from './ErrorState';
import { space, useTheme } from './theme';

/** Story body with mentions highlighted; ids in `openable` are tappable. */
export function MentionText({
  body,
  numberOfLines,
  openable,
}: {
  body: string;
  numberOfLines?: number;
  openable?: Set<string>;
}) {
  const t = useTheme();
  return (
    <Text variant="body" numberOfLines={numberOfLines}>
      {parseBody(body).map((seg, i) => {
        if (seg.type === 'text') return seg.text;
        const canOpen = openable?.has(seg.profileId);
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

export function tellerName(story: LiveStory): string {
  const teller = story.people.find((p) => p.isTeller);
  if (!teller) return 'someone';
  return teller.isSelf ? 'you' : teller.displayName;
}

export function StoryMeta({ story }: { story: LiveStory }) {
  return (
    <Text variant="caption" muted>
      {formatOccurred(story.occurred)} · Told by {tellerName(story)}
    </Text>
  );
}

export function StoryCard({ story }: { story: Story }) {
  const t = useTheme();
  const open = () => router.push(`/story/${story.id}`);
  if (story.isDeleted) {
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
    <Card onPress={open} accessibilityLabel={`Story: ${story.title || 'Untitled'}`}>
      {story.access === 'reader' ? (
        <Text variant="caption" color="accent" style={{ fontWeight: '600' }}>
          Shared with you
        </Text>
      ) : null}
      <StoryMeta story={story} />
      {story.title ? <Text variant="title">{story.title}</Text> : null}
      <View style={{ gap: space.xs }}>
        <MentionText body={story.body} numberOfLines={4} />
      </View>
      {story.versionCount > 1 ? (
        <Text variant="caption" muted>
          Edited
        </Text>
      ) : null}
    </Card>
  );
}

/** Paged story list with a "Load more" footer. */
export function StoryList({
  pages,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  empty,
  error,
  refetch,
}: {
  pages: { items: Story[] }[] | undefined;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  empty: React.ReactNode;
  /** The query's error: the first page or a later one failed to load (US-OFFLINE-01). */
  error?: Error | null;
  refetch?: () => void;
}) {
  const stories = pages?.flatMap((p) => p.items) ?? [];
  if (!pages && error && refetch) return <LoadError what="stories" onRetry={refetch} />;
  if (!pages) return <ActivityIndicator />;
  if (stories.length === 0) return <>{empty}</>;
  return (
    <>
      {stories.map((s) => (
        <StoryCard key={s.id} story={s} />
      ))}
      {hasNextPage && error && !isFetchingNextPage ? (
        <LoadError what="more stories" onRetry={fetchNextPage} />
      ) : hasNextPage ? (
        <Button
          kind="secondary"
          label={isFetchingNextPage ? 'Loading…' : 'Load more'}
          disabled={isFetchingNextPage}
          onPress={fetchNextPage}
        />
      ) : (
        <Text variant="caption" muted style={{ textAlign: 'center' }}>
          That&apos;s every story for now.
        </Text>
      )}
    </>
  );
}
