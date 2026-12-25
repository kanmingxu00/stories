import { fireEvent, render, screen } from '@testing-library/react-native';
import { type ReactNode, useEffect } from 'react';
import { Text } from 'react-native';

import type { ProfileSummary } from '@/api/contract';
import HomeScreen from '@/app/(tabs)/index';
import { NextStep } from '@/ui/NextStory';

const mockPush = jest.fn();
const mockProfiles: { current: ProfileSummary[] } = { current: [] };
const mockItems: { current: unknown[] } = { current: [] };
/** Who Home doesn't bring up, as the query answers. */
const mockQuiet: { current: { data?: string[]; isError?: boolean; fetchStatus?: string } } = { current: { data: [] } };
/** Whether the mocked waiting banner and About-you card are showing. */
const mockShown = { banner: false, aboutYou: false };

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/api/hooks', () => ({
  useStories: () => ({
    data: { pages: [{ items: mockItems.current }] },
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: jest.fn(),
    refetch: jest.fn(),
  }),
  useProfiles: () => ({ data: mockProfiles.current }),
  useHomeQuiet: () => mockQuiet.current,
}));

/** A stand-in module that reports whether it shows, as the real ones do. */
function MockModule({ shown, label, onShownChange }: { shown: boolean; label: string; onShownChange?: (s: boolean) => void }) {
  useEffect(() => onShownChange?.(shown), [shown, onShownChange]);
  return shown ? <Text>{label}</Text> : null;
}
jest.mock('@/ui/Waiting', () => ({
  WaitingBanner: (p: { onShownChange?: (s: boolean) => void }) => (
    <MockModule shown={mockShown.banner} label="Waiting banner" onShownChange={p.onShownChange} />
  ),
}));
jest.mock('@/ui/AboutYou', () => ({
  AboutYou: (p: { onShownChange?: (s: boolean) => void }) => (
    <MockModule shown={mockShown.aboutYou} label="About you card" onShownChange={p.onShownChange} />
  ),
}));

// The card itself is tested in ThisWeek.test.tsx; here, only where it goes.
function MockWeek({ quietWhenBusy }: { quietWhenBusy: boolean }) {
  return <Text testID="this-week">{quietWhenBusy ? 'busy' : 'free'}</Text>;
}
jest.mock('@/ui/ThisWeek', () => ({ ThisWeek: (p: { quietWhenBusy: boolean }) => <MockWeek {...p} /> }));

jest.mock('@/ui/story', () => ({
  StoryList: ({ pages, empty }: { pages?: { items: unknown[] }[]; empty: ReactNode }) =>
    (pages ?? []).every((p) => p.items.length === 0) ? empty : null,
}));

const person = (over: Partial<ProfileSummary>): ProfileSummary => ({
  id: 'p',
  name: 'Someone',
  bio: '',
  label: null,
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 0,
  ...over,
});

const self = person({ id: 'me', name: 'Alex Rivera', isSelf: true });
const dad = person({ id: 'dad', name: 'Walter Rivera', label: 'Dad' });

beforeEach(() => {
  mockPush.mockReset();
  mockItems.current = [];
  mockQuiet.current = { data: [] };
  mockShown.banner = false;
  mockShown.aboutYou = false;
});

describe('Home with no stories', () => {
  it('US-HOME-05 asks a starter question instead of a deficit label', async () => {
    mockProfiles.current = [self];
    await render(<HomeScreen />);
    expect(screen.queryByText('No stories yet')).toBeNull();
    expect(screen.getByText('What is one thing you remember about a parent or grandparent?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Write a story' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { prompt: 'starter' } });
  });

  it('US-HOME-05 / US-PROMPT-02 names a person you look after and opens the composer about them', async () => {
    mockProfiles.current = [self, dad];
    await render(<HomeScreen />);
    expect(screen.queryByText('No stories yet')).toBeNull();
    expect(screen.getByText('What did Dad teach you?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Write a story about Dad' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'dad', prompt: 'starter' } });
  });

  const GENERAL = 'What is one thing you remember about a parent or grandparent?';

  it('US-RESURF-04 names somebody else, or nobody, when Home doesn’t bring that person up', async () => {
    mockProfiles.current = [self, dad, person({ id: 'june', name: 'June Rivera', label: 'Grandma' })];
    mockQuiet.current = { data: ['dad'] };
    const view = await render(<HomeScreen />);
    expect(screen.getByText('What did Grandma teach you?')).toBeTruthy();
    mockQuiet.current = { data: ['dad', 'june'] };
    await view.rerender(<HomeScreen />);
    expect(screen.getByText(GENERAL)).toBeTruthy();
  });

  it('US-RESURF-04 names nobody when the choice can’t be had, and shows no name while it loads', async () => {
    mockProfiles.current = [self, dad];
    mockQuiet.current = { fetchStatus: 'fetching' };
    const view = await render(<HomeScreen />);
    expect(screen.queryByTestId('starter-question')).toBeNull();
    for (const failed of [{ isError: true }, { fetchStatus: 'paused' }]) {
      mockQuiet.current = failed;
      await view.rerender(<HomeScreen />);
      expect(screen.getByText(GENERAL)).toBeTruthy();
    }
    // With nobody to name there is nothing to wait for.
    mockProfiles.current = [self];
    mockQuiet.current = { fetchStatus: 'fetching' };
    await view.rerender(<HomeScreen />);
    expect(screen.getByText(GENERAL)).toBeTruthy();
  });
});

describe('Home with stories', () => {
  const grandma = person({ id: 'june', name: 'June Rivera', label: 'Grandma', storyCount: 1 });

  it('US-HOME-05 / ACT-06 offers one named next step, with no numbers or urgency', async () => {
    mockProfiles.current = [self, { ...dad, storyCount: 4 }, grandma];
    await render(<NextStep />);
    const next = screen.getByTestId('home-next-step');
    expect(screen.getAllByRole('button', { name: /^Write a story about/ })).toHaveLength(1);
    const btn = screen.getByRole('button', { name: 'Write a story about Grandma' });
    expect(next).toHaveTextContent(/^[^0-9]*$/);
    await fireEvent.press(btn);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'june' } });
  });

  it('shows no next step when there is nobody else yet', async () => {
    mockProfiles.current = [self];
    await render(<NextStep />);
    expect(screen.queryByTestId('home-next-step')).toBeNull();
  });

  it('US-RESURF-04 the next step leaves out someone Home doesn’t bring up', async () => {
    mockProfiles.current = [self, { ...dad, storyCount: 4 }, grandma];
    mockQuiet.current = { data: ['june'] };
    const view = await render(<NextStep />);
    expect(screen.getByRole('button', { name: 'Write a story about Dad' })).toBeTruthy();
    for (const answer of [{ data: ['june', 'dad'] }, { isError: true }, { fetchStatus: 'fetching' }]) {
      mockQuiet.current = answer;
      await view.rerender(<NextStep />);
      expect(screen.queryByTestId('home-next-step')).toBeNull();
    }
  });
});

describe('Home with shared stories but nobody of your own (ACT-R4-07)', () => {
  it('US-PROMPT-02: an invited reader with one shared story sees a starter', async () => {
    mockItems.current = [{ id: 'shared' }];
    mockProfiles.current = [self];
    await render(<HomeScreen />);
    expect(screen.getByTestId('starter-question')).toBeTruthy();
    expect(screen.getByText('What is one thing you remember about a parent or grandparent?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Write a story' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { prompt: 'starter' } });
  });

  it('US-PROMPT-02: the starter sits beside the About-you card, so the reader can become a teller', async () => {
    mockItems.current = [{ id: 'shared' }];
    mockProfiles.current = [self];
    mockShown.aboutYou = true;
    await render(<HomeScreen />);
    expect(screen.getByText('About you card')).toBeTruthy();
    expect(screen.getByTestId('starter-question')).toBeTruthy();
  });

  it('shows no starter while profiles are still loading', async () => {
    mockItems.current = [{ id: 'shared' }];
    mockProfiles.current = undefined as unknown as ProfileSummary[];
    await render(<HomeScreen />);
    expect(screen.queryByTestId('starter-question')).toBeNull();
  });
});

describe('NEW-5: a reader with nobody of their own is asked for their memory of the story', () => {
  const shared = (over: object = {}) => ({
    id: 's-lake',
    isDeleted: false,
    access: 'reader',
    title: 'Fishing at the lake',
    body: 'Dad taught me to whistle.',
    occurred: null,
    createdByMe: false,
    ...over,
  });
  beforeEach(() => {
    mockProfiles.current = [self];
  });

  it('US-MEMORY-01 points at the newest story shared with them, in place of the starter question', async () => {
    mockItems.current = [shared({ id: 'own', access: 'coowner', title: 'Mine' }), shared(), shared({ id: 'older', title: 'The kite' })];
    await render(<HomeScreen />);
    expect(screen.getByRole('header', { name: 'Were you there too? Add your memory to “Fishing at the lake”.' })).toBeTruthy();
    expect(screen.queryByTestId('starter-question')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Add your memory' }));
    expect(mockPush).toHaveBeenCalledWith('/story/s-lake/memory');
  });

  it('US-MEMORY-01 names an untitled story by its first words, and skips deleted stories and memories', async () => {
    mockItems.current = [shared({ id: 'gone', isDeleted: true, title: null, body: null }), shared({ id: 'm', isMemory: true }), shared({ title: '' })];
    await render(<HomeScreen />);
    expect(screen.getByText('Were you there too? Add your memory to “Dad taught me to whistle”.')).toBeTruthy();
  });

  it('US-MEMORY-01 does not ask again once they have added one: the starter question comes back', async () => {
    mockItems.current = [shared({ id: 'mine', isMemory: true, createdByMe: true, replyTo: 's-lake', access: 'coowner' }), shared()];
    await render(<HomeScreen />);
    expect(screen.queryByTestId('reader-next')).toBeNull();
    expect(screen.getByTestId('starter-question')).toBeTruthy();
  });

  it('US-MEMORY-01 moves on to an older shared story they have not added to', async () => {
    mockItems.current = [
      shared({ id: 'mine', isMemory: true, createdByMe: true, replyTo: 's-lake', access: 'coowner' }),
      shared(),
      shared({ id: 's-kite', title: 'The kite' }),
    ];
    await render(<HomeScreen />);
    expect(screen.getByText('Were you there too? Add your memory to “The kite”.')).toBeTruthy();
    expect(screen.queryByTestId('starter-question')).toBeNull();
  });

  it('US-HOME-05 is not shown to someone who has people of their own, or beside two other modules', async () => {
    mockItems.current = [shared()];
    mockProfiles.current = [self, dad];
    const own = await render(<HomeScreen />);
    expect(screen.getByTestId('this-week')).toBeTruthy();
    expect(screen.queryByTestId('reader-next')).toBeNull();
    await own.unmount();
    mockProfiles.current = [self];
    mockShown.banner = true;
    mockShown.aboutYou = true;
    await render(<HomeScreen />);
    expect(screen.queryByTestId('reader-next')).toBeNull();
  });
});

describe('At most two modules before the feed (VC-R4-10)', () => {
  const people = () => [self, dad];

  it.each([
    ['nothing else', false, false, 'free'],
    ['the waiting banner', true, false, 'busy'],
    ['About you', false, true, 'busy'],
  ])('US-PROMPT-01: this week’s card shows beside %s, and is told', async (_what, banner, aboutYou, told) => {
    mockItems.current = [{ id: 's1' }];
    mockProfiles.current = people();
    Object.assign(mockShown, { banner, aboutYou });
    await render(<HomeScreen />);
    expect(screen.getByTestId('this-week')).toHaveTextContent(told);
  });

  it('US-PROMPT-01: no card while the waiting banner and About you both show, nor above an empty feed', async () => {
    mockItems.current = [{ id: 's1' }];
    mockProfiles.current = people();
    Object.assign(mockShown, { banner: true, aboutYou: true });
    const both = await render(<HomeScreen />);
    expect(screen.queryByTestId('this-week')).toBeNull();
    await both.unmount();
    mockItems.current = [];
    Object.assign(mockShown, { banner: false, aboutYou: false });
    await render(<HomeScreen />);
    expect(screen.queryByTestId('this-week')).toBeNull();
    expect(screen.getByTestId('starter-question')).toBeTruthy();
  });

  it('no starter either while the waiting banner and About-you card both show', async () => {
    mockItems.current = [{ id: 'shared' }];
    mockProfiles.current = [self];
    mockShown.banner = true;
    mockShown.aboutYou = true;
    await render(<HomeScreen />);
    expect(screen.queryByTestId('starter-question')).toBeNull();
  });
});
