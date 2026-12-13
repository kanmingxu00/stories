import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useStories } from '@/api/hooks';
import { AboutYou } from '@/ui/AboutYou';
import { Button, Screen, Text } from '@/ui/components';
import { NextStep, StarterQuestion } from '@/ui/NextStory';
import { StoryList } from '@/ui/story';
import { radius, space, useTheme } from '@/ui/theme';
import { WaitingBanner } from '@/ui/Waiting';

/** Field-like button at the top of the feed; finding a person or a story lives in Search (RD-01). */
function SearchButton() {
  const t = useTheme();
  return (
    <Pressable
      testID="home-search"
      accessibilityRole="button"
      accessibilityLabel="Search people and stories"
      // Opens Search with the field focused, so typing can start at once (TAP-R4-05).
      onPress={() => router.navigate({ pathname: '/people', params: { focus: '1' } })}
      style={({ pressed }) => ({
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: space.md,
        paddingVertical: space.sm,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: t.inputBorder,
        backgroundColor: t.surfaceSunken,
        opacity: pressed ? 0.85 : 1,
      })}>
      <Text variant="ui" muted>
        Search people and stories
      </Text>
    </Pressable>
  );
}

/** Home: one feed of the stories you can read, newest first (RD-01). */
export default function HomeScreen() {
  const stories = useStories({ sort: 'created', direction: 'desc' });

  return (
    <Screen tab title="Stories" subtitle="Memories of the people in your life." onRefresh={() => stories.refetch()}>
      <SearchButton />
      <WaitingBanner />
      <AboutYou />
      {stories.data?.pages.some((p) => p.items.length > 0) ? <NextStep /> : null}
      <StoryList
        pages={stories.data?.pages}
        hasNextPage={stories.hasNextPage}
        isFetchingNextPage={stories.isFetchingNextPage}
        fetchNextPage={() => stories.fetchNextPage()}
        error={stories.error}
        nextPageFailed={stories.isFetchNextPageError}
        refetch={() => stories.refetch()}
        empty={
          <View>
            <StarterQuestion />
            {/* ACT-R4-01: a quiet way in for someone sent a story with a code. */}
            <Button testID="home-have-a-code" kind="ghost" small label="Have a code?" onPress={() => router.push('/invite/code')} />
          </View>
        }
      />
    </Screen>
  );
}
