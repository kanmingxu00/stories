import { router } from 'expo-router';
import { useState } from 'react';

import type { StorySort } from '@/api/contract';
import { useStories } from '@/api/hooks';
import { Button, EmptyState, Screen, Segmented } from '@/ui/components';
import { StoryList } from '@/ui/story';
import { WaitingBanner } from '@/ui/Waiting';

export default function HomeScreen() {
  const [sort, setSort] = useState<StorySort>('created');
  const stories = useStories({ sort, direction: 'desc' });

  return (
    <Screen tab title="Stories" subtitle="Memories of the people in your life." onRefresh={() => stories.refetch()}>
      <WaitingBanner />
      <Segmented
        label="Sort stories"
        value={sort}
        onChange={setSort}
        options={[
          { value: 'created', label: 'Recently added' },
          { value: 'occurred', label: 'When it happened' },
        ]}
      />
      <StoryList
        pages={stories.data?.pages}
        hasNextPage={stories.hasNextPage}
        isFetchingNextPage={stories.isFetchingNextPage}
        fetchNextPage={() => stories.fetchNextPage()}
        error={stories.error}
        refetch={() => stories.refetch()}
        empty={
          <EmptyState
            title="No stories yet"
            body="Start with someone you love. Every story here is about another person."
            action={<Button label="Write a story" onPress={() => router.push('/create')} />}
          />
        }
      />
    </Screen>
  );
}
