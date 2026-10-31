import { router } from 'expo-router';
import { useState } from 'react';

import { sortStories, visibleStories, type StorySort } from '@/domain/selectors';
import { useStore } from '@/store/StoreProvider';
import { Button, EmptyState, Screen, Segmented } from '@/ui/components';
import { StoryCard } from '@/ui/story';

export default function HomeScreen() {
  const { state, accountId } = useStore();
  const [sort, setSort] = useState<StorySort>('created');
  const stories = sortStories(visibleStories(state, accountId), sort, 'desc');

  return (
    <Screen tab title="Stories" subtitle="Memories of the people in your life.">
      <Segmented
        label="Sort stories"
        value={sort}
        onChange={setSort}
        options={[
          { value: 'created', label: 'Recently added' },
          { value: 'occurred', label: 'When it happened' },
        ]}
      />
      {stories.length === 0 ? (
        <EmptyState
          title="No stories yet"
          body="Start with someone you love. Every story here is about another person."
          action={<Button label="Write a story" onPress={() => router.push('/create')} />}
        />
      ) : (
        stories.map((s) => <StoryCard key={s.id} story={s} />)
      )}
    </Screen>
  );
}
