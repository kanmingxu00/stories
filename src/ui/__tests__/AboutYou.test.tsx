import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { LiveStory } from '@/api/contract';
import { AboutYou, aboutYouStory } from '@/ui/AboutYou';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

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
