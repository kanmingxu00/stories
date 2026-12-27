import { router } from 'expo-router';
import { ActivityIndicator, Pressable, View } from 'react-native';

import type { LiveStory, Photo as StoryPhoto, Story, StoryPerson } from '@/api/contract';
import { audienceLine, list, storyAudienceLine } from '@/domain/audience';
import { parseBody, toPlainText } from '@/domain/mentions';
import { formatOccurred, formatTimestamp, spokenOccurred } from '@/domain/occurred';

import { Avatar } from './Avatar';
import { Button, Card, Chip, Row, Text, useStacked } from './components';
import { LoadError } from './ErrorState';
import { Photo } from './Photo';
import { space, useTheme } from './theme';

/** Story body with mentions highlighted; ids in `openable` are tappable. */
export function MentionText({
  body,
  numberOfLines,
  openable,
  variant = 'body',
}: {
  body: string;
  /** `reading` on a story's own page; cards keep `body`. */
  variant?: 'body' | 'reading';
  numberOfLines?: number;
  openable?: Set<string>;
}) {
  const t = useTheme();
  return (
    <Text variant={variant} numberOfLines={numberOfLines}>
      {parseBody(body).map((seg, i) => {
        if (seg.type === 'text') return seg.text;
        const canOpen = openable?.has(seg.profileId);
        return (
          <Text
            key={i}
            variant={variant}
            // Only a name that opens a profile looks like a link (G2.5).
            style={{ color: t.mention, fontWeight: '600', textDecorationLine: canOpen ? 'underline' : undefined }}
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

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Who wrote the story down, when that is not its teller (US-HOME-07): "you",
 * their name, or null. The server says whether the writer's own profile told it.
 */
export function writtenDownBy(story: LiveStory): string | null {
  if (story.writerIsTeller) return null;
  const teller = story.people.find((p) => p.isTeller);
  if (story.createdByMe) return teller?.isSelf ? null : 'you';
  if (story.writerIsTeller !== false) return null;
  // The server's name for an account that is closing; it is always said mid-sentence.
  return story.createdByName === 'Someone' ? 'someone' : story.createdByName;
}

/** "about Grandma June and you": who the story is about besides its teller, or ''. */
export function aboutLine(story: LiveStory): string {
  const about = story.people.filter((p) => !p.isTeller).map((p) => (p.isSelf ? 'you' : p.displayName));
  return about.length ? `about ${list(about)}` : '';
}

/**
 * "about Grandma June · 1962": who the story is about besides the teller, and when (RD-02).
 * An undated story says "no date yet" (US-DATE-01); a memory says it is one (US-MEMORY-01).
 */
export function storyByline(story: LiveStory): string {
  const about = aboutLine(story);
  const when = formatOccurred(story.occurred);
  if (story.isMemory) {
    // A memory's people are the original's; its own date is optional, so it is not told "no date yet".
    const of = ['a memory of a story', about].filter(Boolean).join(' ');
    return when ? `${of} · ${when}` : of;
  }
  return [about, when || 'no date yet'].filter(Boolean).join(' · ');
}

/**
 * Who told a story, at the top of its page: their name, then who wrote it down
 * and when it happened. Opens their page only when the viewer can: a name that
 * opened a request form by accident would be a surprise, so asking stays on the
 * chip that says so.
 */
export function StoryTeller({ story }: { story: LiveStory }) {
  const stacked = useStacked();
  const teller = story.people.find((p) => p.isTeller);
  const told = `Told by ${tellerName(story)}`;
  const writer = writtenDownBy(story);
  const wrote = writer ? `written down by ${writer}` : '';
  // Only the words begin a sentence: "c. 1962" stays as it is everywhere else.
  const under = [capitalise(wrote), formatOccurred(story.occurred)].filter(Boolean).join(' · ');
  const spoken = capitalise([wrote, spokenOccurred(story.occurred)].filter(Boolean).join(', '));
  const row = {
    minHeight: 44,
    flexDirection: stacked ? 'column' : 'row',
    alignItems: stacked ? 'flex-start' : 'center',
    gap: stacked ? space.sm : space.md,
  } as const;
  const content = (
    <>
      <Avatar name={teller?.displayName ?? told} photo={teller?.face} />
      <View style={{ flexShrink: 1 }}>
        <Text variant="ui" style={{ fontWeight: '700' }}>
          {told}
        </Text>
        {under ? (
          <Text variant="caption" muted>
            {under}
          </Text>
        ) : null}
      </View>
    </>
  );
  const label = spoken ? `${told}. ${spoken}` : told;
  if (!teller?.canOpen) {
    return (
      <View testID="story-teller" accessible accessibilityRole="text" accessibilityLabel={label} style={row}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID="story-teller"
      onPress={() => router.push(`/person/${teller.id}`)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={teller.isSelf ? 'Opens your page' : 'Opens their page'}
      style={({ pressed }) => [row, { opacity: pressed ? 0.6 : 1 }]}>
      {content}
    </Pressable>
  );
}

/** A feed post's header: the teller's face (or initials) and name, who wrote it down, then who it is about and when (RD-02). */
function StoryCardHeader({ story }: { story: LiveStory }) {
  // Beside the face at large text there is room for one word a line (G2.3).
  const stacked = useStacked();
  const teller = story.people.find((p) => p.isTeller);
  const name = capitalise(tellerName(story));
  const writer = writtenDownBy(story);
  return (
    <Row stack style={{ gap: stacked ? space.sm : space.md }}>
      <Avatar name={teller?.displayName ?? name} photo={teller?.face} />
      <View style={stacked ? undefined : { flex: 1 }}>
        <Text variant="ui" style={{ fontWeight: '700' }}>
          {name}
        </Text>
        {writer ? (
          <Text variant="caption" muted>
            {`written down by ${writer}`}
          </Text>
        ) : null}
        <Text variant="caption" muted>
          {storyByline(story)}
        </Text>
      </View>
    </Row>
  );
}

/** The first photo of a story on its card, and how many more opening it shows. Its words are only spoken. */
export function CardPhotos({ photos }: { photos: StoryPhoto[] | undefined }) {
  if (!photos?.length) return null;
  const more = photos.length - 1;
  return (
    <View style={{ gap: space.xs }}>
      <Photo variant="card" photo={photos[0]} />
      {more > 0 ? (
        <Text variant="caption" muted>
          {`and ${more} more ${more === 1 ? 'photo' : 'photos'}`}
        </Text>
      ) : null}
    </View>
  );
}

/** What a card's VoiceOver name says about its photos: "With 3 photos. First: the dock.", or ''. */
export function photosSpoken(photos: StoryPhoto[] | undefined): string {
  if (!photos?.length) return '';
  const words = photos[0].caption.trim();
  const first = words && (/[.!?…]$/.test(words) ? words : `${words}.`);
  if (photos.length > 1) return `With ${photos.length} photos.${first ? ` First: ${first}` : ''}`;
  return first ? `With a photo: ${first}` : 'With a photo.';
}

/** Photos on a story's own page, one under another, each with its words. `from`: the place of the first of these. */
export function PagePhotos({ story, from, to }: { story: LiveStory; from: number; to?: number }) {
  const all = story.photos ?? [];
  return all.slice(from, to).map((photo, i) => {
    const index = from + i;
    return (
      <View key={photo.id} style={{ gap: space.xs }}>
        <Photo
          variant="page"
          photo={photo}
          index={index}
          total={all.length}
          onPress={() => router.push({ pathname: '/story/[id]/photo', params: { id: story.id, n: String(index + 1) } })}
        />
        {photo.caption ? (
          // The photo's own name says them (US-MEDIA-04), so VoiceOver doesn't read them twice.
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text variant="caption" muted>
              {photo.caption}
            </Text>
          </View>
        ) : null}
      </View>
    );
  });
}

/** A full stop that ends no sentence: "Mr.", "St.", an initial, "a.m.". */
const SHORT = /(?:^|[^\p{L}\p{N}])(?:Mrs?|Ms|Mx|Dr|St|Jr|Sr|Prof|Rev|Fr|Capt|Sgt|Lt|Col|Gen|Mt|\p{L})\.$/u;

/** Up to the end of its first sentence, or all of it. */
function firstSentence(plain: string): string {
  for (const end of plain.matchAll(/[.!?…](?=["'”’)]*(\s[^a-z]|$))["'”’)]*/g)) {
    if (!SHORT.test(plain.slice(0, end.index + 1))) return plain.slice(0, end.index + end[0].length);
  }
  return plain;
}

/** How an untitled story begins, for VoiceOver: its first sentence, or about a dozen words of it. */
function firstWords(body: string): string {
  const plain = toPlainText(body).replace(/\s+/g, ' ').trim();
  if (!plain) return 'Untitled.';
  const sentence = firstSentence(plain);
  const words = sentence.split(' ');
  if (words.length > 14) return `${words.slice(0, 12).join(' ').replace(/[,;:.\-–—]+$/, '')}…`;
  return /[.!?…]["'”’)]*$/.test(sentence) ? sentence : `${sentence}.`;
}

/** A card's VoiceOver name, built from what the card shows (US-A11Y-02). Starts "Story: <title>" or "Memory: <title>". */
export function storyCardLabel(story: LiveStory): string {
  const writer = writtenDownBy(story);
  const told = `told by ${tellerName(story)}${writer ? `, written down by ${writer}` : ''}.`;
  const parts = [
    `${story.isMemory ? 'Memory' : 'Story'}: ${story.title ? `${story.title}.` : firstWords(story.body)}`,
    spokenOccurred(story.occurred) ? `${capitalise(spokenOccurred(story.occurred))}, ${told}` : capitalise(told),
    ...(story.photos?.length ? [photosSpoken(story.photos)] : []),
    storyAudienceLine(story),
  ];
  if (story.versionCount > 1) parts.push('Edited.');
  return parts.join(' ');
}

/** A person in a story: opens their page, offers to ask about them, or is just a name (D9). */
export function StoryPersonChip({ person }: { person: StoryPerson }) {
  if (person.isSelf) return <Chip label="You" />;
  if (person.canOpen) return <Chip label={person.displayName} onPress={() => router.push(`/person/${person.id}`)} />;
  return (
    <Chip
      label={`Ask about ${person.displayName}`}
      onPress={() => router.push({ pathname: '/ask/[id]', params: { id: person.id, name: person.displayName } })}
    />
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
          Added {formatTimestamp(story.createdAt)}
          {/* A reader isn't shown the history. */}
          {story.access === 'coowner' ? ' · Tap to see history' : ''}
        </Text>
      </Card>
    );
  }
  return (
    <Card onPress={open} accessibilityLabel={storyCardLabel(story)}>
      <StoryCardHeader story={story} />
      <CardPhotos photos={story.photos} />
      {story.title ? <Text variant="title">{story.title}</Text> : null}
      <View style={{ gap: space.xs }}>
        <MentionText body={story.body} numberOfLines={4} />
      </View>
      {story.access === 'reader' ? (
        <>
          <Text variant="ui" color="accent" style={{ fontWeight: '600' }}>
            {storyAudienceLine(story).replace(/\.$/, '')}
          </Text>
          {story.versionCount > 1 ? (
            <Text variant="caption" muted>
              Edited
            </Text>
          ) : null}
        </>
      ) : (
        <Text variant="caption" muted>
          {`${audienceLine(story.seenBy).replace(/\.$/, '')}${story.versionCount > 1 ? ' · Edited' : ''}`}
        </Text>
      )}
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
  nextPageFailed,
  refetch,
}: {
  pages: { items: Story[] }[] | undefined;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  empty: React.ReactNode;
  /** The query's error: the first page or a later one failed to load (US-OFFLINE-01). */
  error?: Error | null;
  /** Only "Load more" itself failed (React Query's isFetchNextPageError), not a background refresh. */
  nextPageFailed?: boolean;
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
      {hasNextPage && (nextPageFailed ?? !!error) && !isFetchingNextPage ? (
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
