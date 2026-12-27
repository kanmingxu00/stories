import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import type { ProfileSummary, Story } from '@/api/contract';
import TabsLayout from '@/app/(tabs)/_layout';
import SearchScreen from '@/app/(tabs)/people';
import { type } from '@/ui/theme';

/**
 * RD-03 / RD-04: the People tab is now Search. An empty query lists your
 * people; a query shows matching people and matching stories from the server.
 * No counts anywhere (G3).
 */

const mockProfiles: { current: ProfileSummary[] } = { current: [] };
const mockStories: { current: Story[] } = { current: [] };
const mockSearch = jest.fn();
const mockProfilesRefetch = jest.fn();
const mockSearchRefetch = jest.fn();
const mockFetchNext = jest.fn();
const mockPaging: { current: Record<string, unknown> } = { current: {} };
const mockParams: { current: Record<string, string> } = { current: {} };

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), setParams: jest.fn() },
  useLocalSearchParams: () => mockParams.current,
}));

jest.mock('expo-router/native-tabs', () => {
  const { Text: RNText, View } = jest.requireActual('react-native');
  const NativeTabs = ({ children }: { children: ReactNode }) => <View>{children}</View>;
  NativeTabs.Trigger = Object.assign(({ children }: { children: ReactNode }) => <View>{children}</View>, {
    Label: ({ children }: { children: ReactNode }) => <RNText>{children}</RNText>,
    Icon: ({ sf }: { sf: { default: string } }) => <RNText testID={`icon-${sf.default}`} />,
  });
  return { NativeTabs };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/api/hooks', () => ({
  keys: { photo: () => ['photo'] },
  useProfiles: () => ({ data: mockProfiles.current, isPending: false, refetch: mockProfilesRefetch }),
  useSearchStoriesPage: (query: string) => {
    mockSearch(query);
    const on = query.trim().length >= 2;
    return {
      data: on ? { pages: [{ items: mockStories.current }] } : undefined,
      error: null,
      refetch: mockSearchRefetch,
      fetchNextPage: mockFetchNext,
      hasNextPage: false,
      isFetchingNextPage: false,
      isFetchNextPageError: false,
      isPlaceholderData: false,
      ...mockPaging.current,
    };
  },
}));

// The card itself belongs to the feed; here only its VoiceOver name matters.
jest.mock('@/ui/story', () => {
  const { Text: RNText } = jest.requireActual('react-native');
  return { StoryCard: ({ story }: { story: { title: string } }) => <RNText>{`Story: ${story.title}`}</RNText> };
});

const person = (over: Partial<ProfileSummary>): ProfileSummary => ({
  id: 'p-x',
  name: 'Someone Rivera',
  bio: '',
  label: null,
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 0,
  ...over,
});

const self = person({ id: 'p-self', name: 'Alex Rivera', isGhost: false, isSelf: true });
const dad = person({ id: 'p-dad', name: 'Walter Rivera', label: 'Dad', storyCount: 5 });
const grandma = person({ id: 'p-grandma', name: 'June Rivera', label: 'Grandma', storyCount: 1 });
const ray = person({ id: 'p-ray', name: 'Ray Rivera', label: 'Uncle Ray', role: 'manager', isGhost: false, storyCount: 2 });

const lake = { id: 's-lake', title: 'The lake house', isDeleted: false } as unknown as Story;

const countLike = /\b\d+\s+(stor(y|ies)|people|persons?|results?|match(es)?)\b/i;

beforeEach(() => {
  jest.clearAllMocks();
  mockProfiles.current = [self, dad, grandma, ray];
  mockStories.current = [];
  mockParams.current = {};
  mockPaging.current = {};
});

describe('Search tab (RD-03)', () => {
  it('is labelled Search with a magnifying glass', async () => {
    await render(<TabsLayout />);
    expect(screen.getByText('Search')).toBeOnTheScreen();
    expect(screen.queryByText('People')).toBeNull();
    expect(screen.getByTestId('icon-magnifyingglass')).toBeOnTheScreen();
  });

  it('with an empty query lists your people, with Add a person and no counts', async () => {
    await render(<SearchScreen />);
    expect(screen.getByTestId('search-field')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('Search people and stories')).toBeOnTheScreen();
    expect(screen.getByText('Add a person')).toBeOnTheScreen();
    expect(screen.getByText('People you look after')).toBeOnTheScreen();
    expect(screen.getByText('People you help look after')).toBeOnTheScreen();
    expect(screen.getByText('Walter Rivera')).toBeOnTheScreen();
    expect(screen.getByLabelText('Dad, Walter Rivera')).toBeOnTheScreen();
    expect(screen.queryByText('Stories')).toBeNull();
    expect(screen.queryByText(/\d/)).toBeNull();
  });

  it('does not take focus unless opened from Home with a param', async () => {
    await render(<SearchScreen />);
    expect(screen.getByTestId('search-field').props.autoFocus).toBeFalsy();
    mockParams.current = { focus: '1' };
    await render(<SearchScreen />);
    expect(screen.getAllByTestId('search-field').some((f) => f.props.autoFocus)).toBe(true);
  });

  it('typing shows a People section and a Stories section', async () => {
    mockStories.current = [lake];
    await render(<SearchScreen />);
    await fireEvent.changeText(screen.getByTestId('search-field'), 'la');
    expect(screen.getByText('People')).toBeOnTheScreen();
    expect(screen.getByText('Stories')).toBeOnTheScreen();
    // Stories come from the server after a short pause in typing.
    await waitFor(() => expect(screen.getByText('Story: The lake house')).toBeOnTheScreen());
    expect(mockSearch).toHaveBeenLastCalledWith('la');
    expect(screen.queryByText('People you look after')).toBeNull();
    expect(screen.queryByText(countLike)).toBeNull();
    expect(screen.queryByText(/^\d+$/)).toBeNull();
  });

  it('matches people by name or relationship', async () => {
    await render(<SearchScreen />);
    await fireEvent.changeText(screen.getByTestId('search-field'), 'grand');
    expect(screen.getByLabelText('Grandma, June Rivera')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Dad, Walter Rivera')).toBeNull();
  });

  it('says plainly when nothing matches, without counts', async () => {
    await render(<SearchScreen />);
    await fireEvent.changeText(screen.getByTestId('search-field'), 'zz');
    expect(screen.getByText(/No one matches/)).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByText(/No stories match/)).toBeOnTheScreen());
    expect(screen.queryByText(countLike)).toBeNull();
  });

  it('does not search stories for a single letter', async () => {
    await render(<SearchScreen />);
    await fireEvent.changeText(screen.getByTestId('search-field'), 'w');
    expect(screen.getByText('People')).toBeOnTheScreen();
    expect(screen.queryByText('Stories')).toBeNull();
    expect(screen.queryByText(/No stories match/)).toBeNull();
  });

  it('US-PEOPLE-02: names itself Search (VC-R4-17)', async () => {
    await render(<SearchScreen />);
    expect(screen.getByRole('header', { name: 'Search' })).toBeOnTheScreen();
  });

  it('US-PEOPLE-02: pull to refresh refetches the story results too (FN-R4-09)', async () => {
    mockStories.current = [lake];
    await render(<SearchScreen />);
    await fireEvent.changeText(screen.getByTestId('search-field'), 'lake');
    await waitFor(() => expect(screen.getByText('Story: The lake house')).toBeOnTheScreen());
    // The Screen's ScrollView carries the RefreshControl; find it in the host tree.
    type Node = { props: Record<string, unknown>; children: (Node | string)[] };
    const withRefresh = (n: Node): Node | null =>
      n.props.refreshControl ? n : (n.children.filter((c): c is Node => typeof c !== 'string').map(withRefresh).find(Boolean) ?? null);
    const scroll = withRefresh(screen.root as unknown as Node);
    const refresh = (scroll?.props.refreshControl as { props: { onRefresh: () => Promise<void> } }).props.onRefresh;
    await act(async () => {
      await refresh();
    });
    expect(mockProfilesRefetch).toHaveBeenCalled();
    expect(mockSearchRefetch).toHaveBeenCalled();
  });

  it('US-PEOPLE-02: no general line about who can see them over the results: each card has its own', async () => {
    mockStories.current = [{ ...lake, access: 'coowner', body: 'We swam every morning.' } as unknown as Story];
    await render(<SearchScreen />);
    await fireEvent.changeText(screen.getByTestId('search-field'), 'lake');
    await waitFor(() => expect(screen.getByText('Story: The lake house')).toBeOnTheScreen());
    expect(screen.queryByTestId('list-audience')).toBeNull();
  });

  describe('US-PEOPLE-02: older matches can be reached (REL-11)', () => {
    const search = async (paging: Record<string, unknown>) => {
      mockStories.current = [lake];
      mockPaging.current = paging;
      await render(<SearchScreen />);
      await fireEvent.changeText(screen.getByTestId('search-field'), 'lake');
      await waitFor(() => expect(screen.getByText('Story: The lake house')).toBeOnTheScreen());
      await waitFor(() => expect(mockSearch).toHaveBeenLastCalledWith('lake'));
    };

    it('US-PEOPLE-02: loads more when there are more, and does not claim to be the end', async () => {
      await search({ hasNextPage: true });
      expect(screen.queryByText("That's every story for now.")).toBeNull();
      await fireEvent.press(screen.getByRole('button', { name: 'Load more' }));
      expect(mockFetchNext).toHaveBeenCalledTimes(1);
    });

    it('US-PEOPLE-02: says when that is all of them', async () => {
      await search({});
      expect(screen.getByText("That's every story for now.")).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    });

    it('US-OFFLINE-01: a page that fails keeps the results and can be tried again', async () => {
      await search({ hasNextPage: true, isFetchNextPageError: true, error: new Error('offline') });
      expect(screen.getByText(/Couldn't load more stories/)).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
      expect(mockFetchNext).toHaveBeenCalledTimes(1);
    });

    it('US-PEOPLE-02: offers nothing more while the results are still those of the words before', async () => {
      await search({ hasNextPage: true, isPlaceholderData: true });
      expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    });
  });

  it('US-A11Y-01: the field has no line height, so its words stay centred at large text (VIS-6)', async () => {
    await render(<SearchScreen />);
    const style = StyleSheet.flatten(screen.getByTestId('search-field').props.style);
    expect(style.lineHeight).toBeUndefined();
    expect(style.fontSize).toBe(type.ui.fontSize);
  });

  it('US-PEOPLE-02: shows the matching words when they are deep in the story (VC-R4-16)', async () => {
    const opening = 'Every summer we drove north with the windows down and the radio on. '.repeat(3);
    const body = `${opening}Then @[Uncle Ray](p:p-ray) found the old canoe under the porch.`;
    mockStories.current = [{ ...lake, access: 'coowner', body } as unknown as Story];
    await render(<SearchScreen />);
    await fireEvent.changeText(screen.getByTestId('search-field'), 'canoe');
    const excerpt = await screen.findByTestId('search-excerpt');
    expect(excerpt).toHaveTextContent(/Uncle Ray found the old canoe under the porch/);
    expect(excerpt).not.toHaveTextContent(/@\[/);
    expect(screen.getByText('canoe')).toBeOnTheScreen();
  });

  it('US-PEOPLE-02: no excerpt when the match already shows at the top of the card', async () => {
    mockStories.current = [{ ...lake, access: 'coowner', body: 'The canoe was green.' } as unknown as Story];
    await render(<SearchScreen />);
    await fireEvent.changeText(screen.getByTestId('search-field'), 'canoe');
    await waitFor(() => expect(screen.getByText('Story: The lake house')).toBeOnTheScreen());
    expect(screen.queryByTestId('search-excerpt')).toBeNull();
  });
});
