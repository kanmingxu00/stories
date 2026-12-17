import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';

import type { ProfileSummary, Story } from '@/api/contract';
import { useProfiles, useSearchStories } from '@/api/hooks';
import { listAudience } from '@/domain/audience';
import { toPlainText } from '@/domain/mentions';
import { Avatar } from '@/ui/Avatar';
import { Button, Card, EmptyState, Screen, SectionHeader, Text } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
import { rememberedLine } from '@/ui/Remembered';
import { StoryCard } from '@/ui/story';
import { radius, space, type, useTheme } from '@/ui/theme';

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

function PersonRow({ profile }: { profile: ProfileSummary }) {
  const title = profile.isSelf ? 'You' : (profile.label ?? profile.name);
  const named = profile.label || profile.isSelf ? profile.name : null;
  const remembered = rememberedLine(profile);
  const subtitle = named && remembered ? `${named} · ${remembered}` : (named ?? remembered);
  return (
    // The label carries everything the row shows, since it replaces the children for VoiceOver (US-A11Y-02).
    <Card onPress={() => router.push(`/person/${profile.id}`)} accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Avatar name={profile.name} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading">{title}</Text>
          {subtitle ? (
            <Text variant="caption" muted>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

function PeopleSection({ title, people }: { title: string; people: ProfileSummary[] }) {
  if (people.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <SectionHeader title={title} />
      {people.map((p) => (
        <PersonRow key={p.id} profile={p} />
      ))}
    </View>
  );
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
 * `settled` is false while the debounce waits, so "No stories match" never shows for an older query.
 * The query lives in the screen, so pull to refresh can refetch it too (FN-R4-09).
 */
function StoryResults({
  query,
  settled,
  stories,
}: {
  query: string;
  settled: boolean;
  stories: ReturnType<typeof useSearchStories>;
}) {
  const items = stories.data ?? [];
  // Said once, as on Home; readers are only told "Shared with you" (VC-R4-04).
  const canChangeAny = items.some((s) => s.access !== 'reader');
  return (
    <View style={{ gap: space.sm }}>
      <SectionHeader title="Stories" />
      {canChangeAny ? (
        <Text testID="list-audience" variant="ui" muted>
          {listAudience}
        </Text>
      ) : null}
      {stories.error && !stories.data ? <LoadError what="stories" onRetry={() => stories.refetch()} /> : null}
      {!stories.data && !stories.error ? <ActivityIndicator accessibilityLabel="Looking for stories" /> : null}
      {settled && stories.data && !stories.isPlaceholderData && items.length === 0 ? (
        <Text muted>No stories match “{query}”.</Text>
      ) : null}
      {items.map((s) => (
        <View key={s.id} style={{ gap: space.xs }}>
          <StoryCard story={s} />
          <MatchExcerpt story={s} query={query} />
        </View>
      ))}
    </View>
  );
}

export default function SearchScreen() {
  const t = useTheme();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const wantsFocus = focus === '1';
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const profiles = useProfiles();
  const [query, setQuery] = useState('');
  const typed = query.trim();
  const q = typed.toLowerCase();
  const storyQuery = useDebounced(typed, SEARCH_DELAY_MS);
  const stories = useSearchStories(storyQuery);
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
      onRefresh={() =>
        Promise.all([profiles.refetch(), searchingStories && storyQuery.length >= 2 ? stories.refetch() : null])
      }>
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
          type.ui,
          {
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
          {searchingStories ? <StoryResults query={storyQuery} settled={storyQuery === typed} stories={stories} /> : null}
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
