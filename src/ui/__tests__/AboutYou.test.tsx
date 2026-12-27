import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { LiveStory } from '@/api/contract';
import { AboutYou, aboutYouStory } from '@/ui/AboutYou';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (p: object) => <View {...p} /> };
});
/** Every photo is there, drawn from its id. */
jest.mock('@/photos/usePhotoUrl', () => ({
  usePhotoUrl: (id: string, size: string) => ({ source: { uri: `${id}/${size}` }, state: 'shown', attempt: 0, onLoad: jest.fn(), onError: jest.fn(), retry: jest.fn() }),
}));

const mockScale = { current: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockScale.current }),
}));

const mockPush = jest.fn();
const mockUseStories = jest.fn();
const mockUseMe = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a) },
}));

jest.mock('@/api/hooks', () => ({
  useMe: () => mockUseMe(),
  useStories: (...a: unknown[]) => mockUseStories(...a),
}));

const ME = '00000000-0000-4000-8000-000000000001';
const DAD = '00000000-0000-4000-8000-000000000002';
const NOW = new Date();
const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString();

function story(over: Partial<LiveStory> = {}): LiveStory {
  return {
    id: 's1',
    isDeleted: false,
    title: 'The night the lights went out',
    body: 'We found candles in the shed.',
    occurred: { from: { year: 1998 } },
    tellerProfileId: DAD,
    createdAt: ago(2),
    createdByName: 'Walter Rivera',
    createdByMe: false,
    versionCount: 1,
    lastEditedAt: ago(2),
    lastEditorName: 'Walter Rivera',
    lastEditedByMe: false,
    currentVersionId: 'v1',
    people: [
      { id: DAD, displayName: 'Walter Rivera', isTeller: true, isSelf: false, canOpen: true },
      { id: ME, displayName: 'Alex Rivera', isTeller: false, isSelf: true, canOpen: true },
    ],
    access: 'coowner',
    canShare: true,
    canChange: true,
    canPurge: false,
    ...over,
  };
}

const mine = (over: Partial<LiveStory> = {}) =>
  story({
    id: 'mine',
    title: 'My first bike',
    tellerProfileId: ME,
    createdByMe: true,
    createdByName: 'Alex Rivera',
    people: [{ id: ME, displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true }],
    ...over,
  });

function given(items: LiveStory[]) {
  mockUseStories.mockReturnValue({ data: { pages: [{ items, nextCursor: null }] } });
}

beforeEach(async () => {
  mockPush.mockReset();
  mockUseStories.mockReset();
  mockUseMe.mockReturnValue({ data: { id: 'acct-1', displayName: 'Alex Rivera', selfProfileId: ME, email: 'alex@example.test' } });
  await AsyncStorage.clear();
});

describe('ACT-05: About you on Home', () => {
  it('asks for stories about your own profile, newest first', async () => {
    given([]);
    await render(<AboutYou />);
    await act(async () => {});
    expect(mockUseStories).toHaveBeenCalledWith({ profileId: ME, sort: 'created', direction: 'desc' });
  });

  it('shows the latest story about you by someone else, and opens it', async () => {
    given([mine({ createdAt: ago(1) }), story({ id: 'new', title: 'Fishing at the lake', createdAt: ago(1) }), story()]);
    await render(<AboutYou />);
    await act(async () => {});
    expect(screen.getByText('Walter Rivera wrote about you: Fishing at the lake')).toBeTruthy();
    expect(screen.queryByText(/lights went out/)).toBeNull();
    await fireEvent.press(screen.getByText('Read it'));
    expect(mockPush).toHaveBeenCalledWith('/story/new');
  });

  it.each([[1, 'row'], [3.5, 'column']])('US-A11Y-01: at text size %s the face and the words make a %s', async (scale, direction) => {
    mockScale.current = scale;
    given([story()]);
    await render(<AboutYou />);
    await act(async () => {});
    mockScale.current = 1;
    expect(StyleSheet.flatten(screen.getByText(/^Walter Rivera wrote about you/).parent!.props.style).flexDirection).toBe(direction);
  });

  it('hides stories you wrote yourself', async () => {
    given([mine()]);
    await render(<AboutYou />);
    await act(async () => {});
    expect(screen.queryByTestId('about-you')).toBeNull();
  });

  it('hides a story after Got it, and remembers that', async () => {
    given([story()]);
    const first = await render(<AboutYou />);
    await act(async () => {});
    expect(screen.getByTestId('about-you')).toBeTruthy();
    await fireEvent.press(screen.getByText('Got it'));
    await act(async () => {});
    expect(screen.queryByTestId('about-you')).toBeNull();
    await first.unmount();

    await render(<AboutYou />);
    await act(async () => {});
    expect(screen.queryByTestId('about-you')).toBeNull();
  });

  it('shows nothing older than 14 days', async () => {
    given([story({ createdAt: ago(15) })]);
    await render(<AboutYou />);
    await act(async () => {});
    expect(screen.queryByTestId('about-you')).toBeNull();
  });

  it('shows nothing without a profile of your own', async () => {
    mockUseMe.mockReturnValue({ data: { id: 'acct-1', displayName: 'Alex', selfProfileId: null, email: 'a@example.test' } });
    given([story()]);
    await render(<AboutYou />);
    await act(async () => {});
    expect(screen.queryByTestId('about-you')).toBeNull();
  });

  it('shows at most one card and never a number (G3)', async () => {
    given([story({ id: 'a', title: 'Fishing' }), story({ id: 'b', title: 'Kites' }), story({ id: 'c', title: 'Snow' })]);
    await render(<AboutYou />);
    await act(async () => {});
    expect(screen.getByTestId('about-you')).toBeTruthy();
    expect(screen.getAllByText(/wrote about you/)).toHaveLength(1);
    expect(screen.getByText('Walter Rivera wrote about you: Fishing')).toBeTruthy();
    const words = screen
      .getAllByText(/./)
      .map((n) => String(n.props.children))
      .join(' ');
    expect(words).not.toMatch(/\d/);
    expect(words).not.toMatch(/new stories/i);
  });
});

describe('aboutYouStory', () => {
  it('skips deleted stories and stories told by your own profile', () => {
    const deleted = { ...story({ id: 'd' }), isDeleted: true, title: null, body: null, occurred: null, tellerProfileId: null } as never;
    const toldAsMe = story({ id: 't', createdByMe: false, tellerProfileId: ME });
    expect(aboutYouStory([deleted, toldAsMe], ME, new Set(), NOW)).toBeNull();
  });
});

// ux/F4, merge/C4 (decision review 2026-12-12): only a story that is really
// about you, and never a bare colon when it has no title.
describe('About you: memories and untitled stories', () => {
  it('skips a memory someone added to a story you are in', () => {
    const memory = story({ id: 'm', title: 'Grandpa and the radio', isMemory: true, replyTo: 's-root' });
    expect(aboutYouStory([memory], ME, new Set(), NOW)).toBeNull();
  });

  it('skips a story where your profile is there only as its teller', () => {
    const asTeller = story({
      id: 't2',
      people: [
        { id: ME, displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true },
        { id: DAD, displayName: 'Walter Rivera', isTeller: false, isSelf: false, canOpen: true },
      ],
    });
    expect(aboutYouStory([asTeller], ME, new Set(), NOW)).toBeNull();
  });

  it('an untitled story shows its first words instead of an empty title', async () => {
    given([story({ id: 'u', title: '', body: 'We found candles in the shed.' })]);
    await render(<AboutYou />);
    await act(async () => {});
    expect(screen.getByText('Walter Rivera wrote about you: We found candles in the shed.')).toBeTruthy();
    expect(screen.queryByText(/about you: $/)).toBeNull();
  });
});

// JOY-R4-02: the teller is never named as the writer, least of all someone who has died.
describe('US-MEMORIAL-03: a remembered teller is not named as the writer', () => {
  const JUNE = '00000000-0000-4000-8000-000000000004';
  const toldByJune = () =>
    story({
      id: 'june',
      title: 'The summer of the flood',
      tellerProfileId: JUNE,
      createdByName: 'Sam Rivera',
      writerIsTeller: false,
      people: [
        { id: JUNE, displayName: 'Grandma', isTeller: true, isSelf: false, canOpen: true },
        { id: ME, displayName: 'Alex Rivera', isTeller: false, isSelf: true, canOpen: true },
      ],
    });

  it('says who wrote it down and whose story it is', async () => {
    given([toldByJune()]);
    await render(<AboutYou />);
    await act(async () => {});
    expect(screen.getByText('Sam Rivera wrote down a story Grandma told about you: The summer of the flood')).toBeTruthy();
    expect(screen.queryByText(/Grandma wrote about you/)).toBeNull();
  });

  it('a story its teller wrote down themself keeps "wrote about you"', async () => {
    given([story({ writerIsTeller: true })]);
    await render(<AboutYou />);
    await act(async () => {});
    expect(screen.getByText('Walter Rivera wrote about you: The night the lights went out')).toBeTruthy();
  });
});

// FN-R4-07: the card looks past the first page while stories are still within 14 days.
describe('US-CONSENT-01: About you finds a story beyond the first 20', () => {
  const ownTwenty = Array.from({ length: 20 }, (_, i) => mine({ id: `mine-${i}`, createdAt: ago(1) }));

  it('asks for the next page, then shows the story found there', async () => {
    const fetchNextPage = jest.fn();
    mockUseStories.mockReturnValue({
      data: { pages: [{ items: ownTwenty, nextCursor: { k: 'x', id: 'mine-19' } }] },
      hasNextPage: true,
      isFetchingNextPage: false,
      fetchNextPage,
    });
    const view = await render(<AboutYou />);
    await act(async () => {});
    expect(screen.queryByTestId('about-you')).toBeNull();
    expect(fetchNextPage).toHaveBeenCalled();

    mockUseStories.mockReturnValue({
      data: {
        pages: [
          { items: ownTwenty, nextCursor: { k: 'x', id: 'mine-19' } },
          { items: [story({ id: 'later', title: 'Fishing at the lake', createdAt: ago(3) })], nextCursor: null },
        ],
      },
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage,
    });
    await view.rerender(<AboutYou />);
    await act(async () => {});
    expect(screen.getByText('Walter Rivera wrote about you: Fishing at the lake')).toBeTruthy();
  });

  it('stops once the stories are older than 14 days', async () => {
    const fetchNextPage = jest.fn();
    mockUseStories.mockReturnValue({
      data: { pages: [{ items: [mine({ createdAt: ago(15) })], nextCursor: { k: 'x', id: 'mine' } }] },
      hasNextPage: true,
      isFetchingNextPage: false,
      fetchNextPage,
    });
    await render(<AboutYou />);
    await act(async () => {});
    expect(fetchNextPage).not.toHaveBeenCalled();
  });
});

describe('US-SELF-04: the face beside About you', () => {
  const FACED = [
    { id: DAD, displayName: 'Walter Rivera', isTeller: true, isSelf: false, canOpen: true, face: 'dad-face' },
    { id: ME, displayName: 'Alex Rivera', isTeller: false, isSelf: true, canOpen: true, face: 'my-face' },
  ];
  const face = async () => {
    await render(<AboutYou />);
    await act(async () => {});
    return screen.queryByTestId('avatar-photo', { includeHiddenElements: true })?.props.source.uri;
  };

  it('US-SELF-04: is the teller’s, whom the line names first', async () => {
    given([story({ people: FACED })]);
    expect(await face()).toBe('dad-face/card');
  });

  it('US-SELF-04: is nobody’s when the line names the writer first', async () => {
    given([story({ people: FACED, writerIsTeller: false, createdByName: 'Sam Rivera' })]);
    expect(await face()).toBeUndefined();
    expect(screen.getByText('SR', { includeHiddenElements: true })).toBeTruthy();
  });
});
