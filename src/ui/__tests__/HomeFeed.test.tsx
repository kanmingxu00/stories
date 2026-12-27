import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { LiveStory } from '@/api/contract';
import HomeScreen from '@/app/(tabs)/index';
import { StoryCard, storyCardLabel } from '@/ui/story';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockUseStories = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    navigate: (...a: unknown[]) => mockNavigate(...a),
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/api/hooks', () => ({
  useStories: (...a: unknown[]) => mockUseStories(...a),
  useProfiles: () => ({ data: [] }),
  useHomeQuiet: () => ({ data: [] }),
}));

jest.mock('@/ui/Waiting', () => ({ WaitingBanner: () => null }));
jest.mock('@/ui/AboutYou', () => ({ AboutYou: () => null }));

const DAD = '00000000-0000-4000-8000-000000000002';
const JUNE = '00000000-0000-4000-8000-000000000004';

function story(over: Partial<LiveStory> = {}): LiveStory {
  return {
    id: 's1',
    isDeleted: false,
    title: 'Saturday biscuits',
    body: `Every Saturday my mother @[Grandma June](p:${JUNE}) baked.`,
    occurred: { from: { year: 1962 } },
    tellerProfileId: DAD,
    createdAt: '2026-01-01T00:00:00Z',
    createdByName: 'Alex Rivera',
    createdByMe: true,
    versionCount: 1,
    lastEditedAt: '2026-01-01T00:00:00Z',
    lastEditorName: 'Alex Rivera',
    lastEditedByMe: true,
    currentVersionId: 'v1',
    people: [
      { id: DAD, displayName: 'Walter Rivera', isTeller: true, isSelf: false, canOpen: true },
      { id: JUNE, displayName: 'Grandma June', isTeller: false, isSelf: false, canOpen: true },
    ],
    access: 'coowner',
    canShare: true,
    canChange: true,
    canPurge: true,
    ...over,
  };
}

beforeEach(() => {
  mockPush.mockReset();
  mockNavigate.mockReset();
  mockUseStories.mockReset();
  mockUseStories.mockReturnValue({
    data: { pages: [{ items: [story()] }] },
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: jest.fn(),
    refetch: jest.fn(),
  });
});

describe('RD-01: Home is one feed, newest first', () => {
  it('has no sort control', async () => {
    await render(<HomeScreen />);
    expect(screen.queryByText('Recently added')).toBeNull();
    expect(screen.queryByText('When it happened')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
  });

  it('lists stories by when they were added, newest first', async () => {
    await render(<HomeScreen />);
    expect(mockUseStories).toHaveBeenCalled();
    for (const call of mockUseStories.mock.calls) {
      expect(call[0]).toEqual({ sort: 'created', direction: 'desc' });
    }
  });

  it('US-HOME-01: a search button in the header opens the Search tab with the field focused', async () => {
    await render(<HomeScreen />);
    const search = screen.getByTestId('home-search');
    // Its own name, not the Search tab's (TAP-R4-05, VC-R4-07).
    expect(screen.getByRole('button', { name: 'Search people and stories' })).toBe(search);
    expect(screen.queryByRole('button', { name: 'Search' })).toBeNull();
    fireEvent.press(search);
    expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/people', params: { focus: '1' } });
  });

  it('US-HOME-01: the button is a 44 pt circle beside the title, and the subtitle is gone', async () => {
    await render(<HomeScreen />);
    const style = StyleSheet.flatten(screen.getByTestId('home-search').props.style);
    expect(style).toMatchObject({ width: 44, height: 44, borderRadius: 22 });
    // On the title's row, so it doesn't push the first story down.
    expect(within(screen.getByRole('header', { name: 'Stories' }).parent!).getByTestId('home-search')).toBeTruthy();
    expect(screen.queryByText('Memories of the people in your life.')).toBeNull();
  });

  it('keeps the story cards in the feed', async () => {
    await render(<HomeScreen />);
    expect(screen.getByRole('button', { name: /^Story: Saturday biscuits\./ })).toBeTruthy();
  });
});

describe('RD-02: a feed card reads like a post', () => {
  const textOrder = () => JSON.stringify(screen.toJSON());

  it('shows the teller with an avatar before the title, then who it is about and when', async () => {
    await render(<StoryCard story={story()} />);
    // The avatar is decorative, so it is hidden from VoiceOver (and from default queries).
    expect(screen.getByText('WR', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText('WR')).toBeNull();
    expect(screen.getByText('Walter Rivera')).toBeTruthy();
    expect(screen.getByText('about Grandma June · 1962')).toBeTruthy();
    const json = textOrder();
    expect(json.indexOf('"WR"')).toBeLessThan(json.indexOf('"Walter Rivera"'));
    expect(json.indexOf('"Walter Rivera"')).toBeLessThan(json.indexOf('"Saturday biscuits"'));
  });

  it('says "You" when you told it, and "about you" when it is about you', async () => {
    await render(
      <StoryCard
        story={story({
          people: [
            { id: DAD, displayName: 'Walter Rivera', isTeller: true, isSelf: false, canOpen: true },
            { id: 'me', displayName: 'Alex Rivera', isTeller: false, isSelf: true, canOpen: true },
          ],
        })}
      />,
    );
    expect(screen.getByText('about you · 1962')).toBeTruthy();
    await render(
      <StoryCard
        story={story({
          people: [
            { id: 'me', displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true },
            { id: JUNE, displayName: 'Grandma June', isTeller: false, isSelf: false, canOpen: true },
          ],
        })}
      />,
    );
    expect(screen.getByText('You')).toBeTruthy();
  });

  it('keeps its VoiceOver name, and the avatar is hidden from VoiceOver', async () => {
    const s = story({ access: 'reader', canShare: false, canChange: false });
    await render(<StoryCard story={s} />);
    const card = screen.getByRole('button', { name: /^Story: Saturday biscuits\./ });
    expect(card.props.accessibilityLabel).toBe(storyCardLabel(s));
    expect(card.props.accessibilityLabel).toBe('Story: Saturday biscuits. 1962, told by Walter Rivera, written down by you. Shared with you.');
    expect(screen.getByText('Shared with you')).toBeTruthy();
    fireEvent.press(card);
    expect(mockPush).toHaveBeenCalledWith('/story/s1');
  });

  it('shows no counts or engagement', async () => {
    await render(<StoryCard story={story({ versionCount: 3 })} />);
    expect(screen.queryByText(/\d+ (likes?|comments?|views?|stories)/i)).toBeNull();
  });
});
