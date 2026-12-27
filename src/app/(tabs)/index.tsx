import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { keys, useProfiles, useStories } from '@/api/hooks';
import { AboutYou } from '@/ui/AboutYou';
import { Button, Screen } from '@/ui/components';
import { StarterQuestion } from '@/ui/NextStory';
import { ReaderNext, storyToAddTo } from '@/ui/ReaderNext';
import { StoryList } from '@/ui/story';
import { useTheme } from '@/ui/theme';
import { ThisWeek } from '@/ui/ThisWeek';
import { WaitingBanner } from '@/ui/Waiting';
import { useRefresh } from '@/ui/useRefresh';

/** Beside the title; finding a person or a story lives in Search (RD-01). */
function SearchButton() {
  const t = useTheme();
  return (
    <Pressable
      testID="home-search"
      accessibilityRole="button"
      accessibilityLabel="Search people and stories"
      accessibilityShowsLargeContentViewer
      accessibilityLargeContentTitle="Search people and stories"
      // Opens Search with the field focused, so typing can start at once (TAP-R4-05).
      onPress={() => router.navigate({ pathname: '/people', params: { focus: '1' } })}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 22,
        borderWidth: 1,
        borderColor: t.inputBorder,
        backgroundColor: t.surfaceSunken,
        opacity: pressed ? 0.85 : 1,
      })}>
      <SymbolView name="magnifyingglass" size={20} tintColor={t.text} />
    </Pressable>
  );
}

/** Home: one feed of the stories you can read, newest first (RD-01). */
export default function HomeScreen() {
  const refresh = useRefresh();
  const stories = useStories({ sort: 'created', direction: 'desc' });
  const profiles = useProfiles();
  const [bannerShown, setBannerShown] = useState(false);
  const [aboutYouShown, setAboutYouShown] = useState(false);
  const hasStories = !!stories.data?.pages.some((p) => p.items.length > 0);
  // Someone who arrived by invite reads shared stories but has nobody of their
  // own yet: they are asked for their memory of the newest one, or, once they've
  // added it, get a way into a first story (NEW-5, ACT-R4-07).
  const nobodyYet = !!profiles.data && !profiles.data.some((p) => !p.isSelf);
  // At most two modules before the feed (VC-R4-10), so one place is left for
  // this: it gives way only to the waiting banner and About you together. A
  // request that waits for weeks doesn't switch the question off.
  const toAddTo = storyToAddTo(stories.data?.pages.flatMap((p) => p.items) ?? []);
  let next = null;
  if (hasStories && !(bannerShown && aboutYouShown)) {
    if (!nobodyYet) next = <ThisWeek quietWhenBusy={bannerShown || aboutYouShown} />;
    else next = toAddTo ? <ReaderNext story={toAddTo} /> : <StarterQuestion compact />;
  }

  return (
    <Screen tab title="Stories" titleAction={<SearchButton />} onRefresh={() => Promise.all([stories.refetch(), refresh(keys.photo())])}>
      <WaitingBanner onShownChange={setBannerShown} />
      <AboutYou onShownChange={setAboutYouShown} />
      {next}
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
            <Button testID="home-have-a-code" kind="ghost" small label="Someone sent me a code" onPress={() => router.push('/invite/code')} />
          </View>
        }
      />
    </Screen>
  );
}
