import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, type RefObject, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';

import type { Story } from '@/api/contract';
import { keys, useProfiles, useSearchStoriesPage } from '@/api/hooks';
import { toPlainText } from '@/domain/mentions';
import { Button, EmptyState, Screen, SectionHeader, Text } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
import { PeopleSection, PersonRow } from '@/ui/PersonRow';
import { StoryCard } from '@/ui/story';
import { radius, space, type, useTheme } from '@/ui/theme';
import { useRefresh } from '@/ui/useRefresh';

/**
 * The Search tab (RD-03). The route stays /people so links keep working.
 * Empty: your people, as before. Typing: matching people (on this device,
 * by name or relationship) and matching stories (from the server, RD-04).
 * Opened from Home's search button with ?focus=1, the field takes focus.
 */

const SEARCH_DELAY_MS = 250;

function useDebounced(value: string, ms: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** Roughly what a card's four body lines hold; a match past this is out of sight on the card. */
const CARD_PREVIEW_CHARS = 120;
const EXCERPT_LEAD = 30;
const EXCERPT_TAIL = 60;

/**
 * The words around a match the card does not already show (VC-R4-16): null when
 * the title or the start of the body has it, or the body does not contain it.
 */
function matchExcerpt(story: Story, query: string): { before: string; match: string; after: string } | null {
  if (story.isDeleted || !query) return null;
  const q = query.toLowerCase();
  if (story.title.toLowerCase().includes(q)) return null;
  const plain = toPlainText(story.body).replace(/\s+/g, ' ').trim();
  const at = plain.toLowerCase().indexOf(q);
  if (at < CARD_PREVIEW_CHARS) return null;
  const from = plain.lastIndexOf(' ', at - EXCERPT_LEAD) + 1;
  const end = at + q.length;
  const cut = plain.indexOf(' ', end + EXCERPT_TAIL);
  const to = cut === -1 ? plain.length : cut;
  return {
    before: `…${plain.slice(from, at)}`,
    match: plain.slice(at, end),
    after: `${plain.slice(end, to)}${to < plain.length ? '…' : ''}`,
  };
}

function MatchExcerpt({ story, query }: { story: Story; query: string }) {
  const excerpt = matchExcerpt(story, query);
  if (!excerpt) return null;
  return (
    <Text testID="search-excerpt" variant="caption" muted numberOfLines={2}>
      {excerpt.before}
      <Text variant="caption" style={{ fontWeight: '700' }}>
        {excerpt.match}
      </Text>
      {excerpt.after}
    </Text>
  );
}

/**
 * Matching stories, a page at a time, ending as every list does (REL-11).
 * `settled` is false while the debounce waits, so "No stories match" never shows for an older query.
 * `refetchRef` lets the screen's pull to refresh reach this search too (FN-R4-09).
 */
function StoryResults({
  query,
  settled,
  refetchRef,
}: {
  query: string;
  settled: boolean;
  refetchRef: RefObject<(() => Promise<unknown>) | null>;
}) {
  const stories = useSearchStoriesPage(query);
  const items = stories.data?.pages.flatMap((p) => p.items) ?? [];
  // While the results are still those of the words before, there is nothing more to load for these ones.
  const current = settled && !!stories.data && !stories.isPlaceholderData;
  const run = stories.refetch;
  useEffect(() => {
    refetchRef.current = query.length >= 2 ? () => run() : null;
    return () => {
      refetchRef.current = null;
    };
  }, [query, run, refetchRef]);
  return (
    <View style={{ gap: space.sm }}>
      <SectionHeader title="Stories" />
      {stories.error && !stories.data ? <LoadError what="stories" onRetry={() => stories.refetch()} /> : null}
      {!stories.data && !stories.error ? <ActivityIndicator accessibilityLabel="Looking for stories" /> : null}
      {current && items.length === 0 ? <Text muted>No stories match “{query}”.</Text> : null}
      {items.map((s) => (
        <View key={s.id} style={{ gap: space.xs }}>
          <StoryCard story={s} />
          <MatchExcerpt story={s} query={query} />
        </View>
      ))}
      {current && items.length > 0 ? <ResultsEnd stories={stories} /> : null}
    </View>
  );
}

/** The end of the results, in the words StoryList uses: more to load, a page that failed, or no more. */
function ResultsEnd({ stories }: { stories: ReturnType<typeof useSearchStoriesPage> }) {
  if (stories.hasNextPage && stories.isFetchNextPageError && !stories.isFetchingNextPage) {
    return <LoadError what="more stories" onRetry={() => stories.fetchNextPage()} />;
  }
  if (stories.hasNextPage) {
    return (
      <Button
        kind="secondary"
        label={stories.isFetchingNextPage ? 'Loading…' : 'Load more'}
        disabled={stories.isFetchingNextPage}
        onPress={() => stories.fetchNextPage()}
      />
    );
  }
  return (
    <Text variant="caption" muted style={{ textAlign: 'center' }}>
      That&apos;s every story for now.
    </Text>
  );
}

export default function SearchScreen() {
  const refresh = useRefresh();
  const t = useTheme();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const wantsFocus = focus === '1';
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const profiles = useProfiles();
  const [query, setQuery] = useState('');
  const typed = query.trim();
  const q = typed.toLowerCase();
  const storyQuery = useDebounced(typed, SEARCH_DELAY_MS);
  const refetchStories = useRef<(() => Promise<unknown>) | null>(null);
  const searchingStories = typed.length >= 2;

  // Home's search button opens this tab with ?focus=1. The tab may already be
  // mounted, so focus on the param, then clear it so coming back stays calm.
  useEffect(() => {
    if (!wantsFocus) return;
    field.current?.focus();
    router.setParams({ focus: undefined });
  }, [wantsFocus]);

  const all = profiles.data ?? [];
  const matches = all.filter((p) => p.name.toLowerCase().includes(q) || (p.label ?? '').toLowerCase().includes(q));

  return (
    <Screen
      tab
      title="Search"
      onRefresh={() => Promise.all([profiles.refetch(), refetchStories.current?.(), refresh(keys.photo())])}>
      <TextInput
        ref={field}
        testID="search-field"
        value={query}
        onChangeText={setQuery}
        autoFocus={wantsFocus}
        placeholder="Search people and stories"
        accessibilityLabel="Search people and stories"
        placeholderTextColor={t.textMuted}
        returnKeyType="search"
        autoCorrect={false}
        clearButtonMode="while-editing"
        style={[
          {
            // No line height: it would push the words to the bottom of the field at large text (VIS-6).
            fontSize: type.ui.fontSize,
            minHeight: 44,
            borderWidth: 1,
            borderRadius: radius.pill,
            paddingHorizontal: space.lg,
            paddingVertical: space.sm,
            color: t.text,
            backgroundColor: t.surface,
            borderColor: t.inputBorder,
          },
        ]}
      />
      {profiles.isPending ? <ActivityIndicator /> : null}
      {profiles.error && !profiles.data ? <LoadError what="people" onRetry={() => profiles.refetch()} /> : null}

      {q ? (
        <>
          <View style={{ gap: space.sm }}>
            <SectionHeader title="People" />
            {profiles.data && matches.length === 0 ? <Text muted>No one matches “{typed}”.</Text> : null}
            {matches.map((p) => (
              <PersonRow key={p.id} profile={p} />
            ))}
          </View>
          {searchingStories ? <StoryResults query={storyQuery} settled={storyQuery === typed} refetchRef={refetchStories} /> : null}
        </>
      ) : (
        <>
          <Button label="Add a person" onPress={() => router.push('/person/new')} />
          <PeopleSection title="People you look after" people={all.filter((p) => p.role === 'owner')} />
          <PeopleSection title="People you help look after" people={all.filter((p) => p.role === 'manager')} />
          {profiles.data && profiles.data.length <= 1 ? (
            <EmptyState
              title="Who would you like to write about?"
              body="Add the people whose stories you want to keep, even if they never sign up."
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}
