import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import type { Cursor, LiveStory } from '@/api/contract';
import { keys, useProfile } from '@/api/hooks';
import { bookHtml, inBookOrder, storyHeading } from '@/domain/book';
import { formatOccurred } from '@/domain/occurred';
import { Button, Card, EmptyState, Screen, Text } from '@/ui/components';
import { CantOpen } from '@/ui/ErrorState';
import { space } from '@/ui/theme';

/** Guard against a runaway loop; far more than one person's book needs today. */
const MAX_PAGES = 40;

/** A person's stories, oldest first, as a PDF to keep, print or send. */
export default function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useApis();
  const profile = useProfile(id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Every story the caller can read, in the order it happened.
  const all = useQuery({
    queryKey: keys.book(id),
    queryFn: async () => {
      const stories: LiveStory[] = [];
      let cursor: Cursor | null = null;
      for (let i = 0; i < MAX_PAGES; i++) {
        const page = await api.listStories({ profileId: id, sort: 'occurred', direction: 'asc', cursor, limit: 50 });
        for (const s of page.items) if (!s.isDeleted) stories.push(s);
        cursor = page.nextCursor;
        if (!cursor) break;
      }
      // Stories with no date yet come last (TAP-02).
      return inBookOrder(stories);
    },
  });

  if (profile.isPending || all.isPending) {
    return (
      <Screen title="Book">
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!profile.data || !all.data) {
    return (
      <Screen title="Book">
        <CantOpen
          body={(profile.error ?? all.error)?.message ?? 'Something went wrong.'}
          onRetry={() => {
            void profile.refetch();
            void all.refetch();
          }}
        />
      </Screen>
    );
  }

  const name = profile.data.name;
  const stories = all.data;

  const make = async () => {
    try {
      setBusy(true);
      setError(null);
      const html = bookHtml({
        title: name,
        stories: stories.map((s) => ({
          title: s.title,
          body: s.body,
          occurred: s.occurred,
          tellerName: s.people.find((p) => p.isTeller)?.displayName ?? 'someone',
        })),
      });
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `${name}'s stories` });
      } else {
        await Print.printAsync({ html });
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={`${name}'s book`}>
      {stories.length === 0 ? (
        <EmptyState title="No stories yet" body="Tell one and it will be in the book." />
      ) : (
        <>
          <Card>
            <Text variant="title">{name}</Text>
            <Text muted>
              {stories.length} {stories.length === 1 ? 'story' : 'stories'}, in the order they happened
            </Text>
          </Card>
          <Button testID="save-book" label={busy ? 'Making the book…' : 'Save or share as PDF'} onPress={make} disabled={busy} />
          {error ? <Text color="danger">{error}</Text> : null}
          <View style={{ gap: space.xs }}>
            {stories.map((s) => (
              <Text
                key={s.id}
                accessibilityLabel={
                  formatOccurred(s.occurred)
                    ? `In the book: ${storyHeading(s)}, ${formatOccurred(s.occurred)}`
                    : `In the book: ${storyHeading(s)}`
                }>
                {storyHeading(s)}
                {formatOccurred(s.occurred) ? <Text muted> · {formatOccurred(s.occurred)}</Text> : null}
              </Text>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
