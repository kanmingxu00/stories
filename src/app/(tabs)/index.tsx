import { useState } from 'react';

import type { StorySort } from '@/api/contract';
import { useStories } from '@/api/hooks';
import { Screen, Segmented } from '@/ui/components';
import { NextStep, StarterQuestion } from '@/ui/NextStory';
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
      {stories.data?.pages.some((p) => p.items.length > 0) ? <NextStep /> : null}
      <StoryList
        pages={stories.data?.pages}
        hasNextPage={stories.hasNextPage}
        isFetchingNextPage={stories.isFetchingNextPage}
        fetchNextPage={() => stories.fetchNextPage()}
        error={stories.error}
        nextPageFailed={stories.isFetchNextPageError}
        refetch={() => stories.refetch()}
        empty={<StarterQuestion />}
      />
    </Screen>
  );
}
