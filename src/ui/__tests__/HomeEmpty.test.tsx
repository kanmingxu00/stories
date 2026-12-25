import { fireEvent, render, screen } from '@testing-library/react-native';
import { type ReactNode, useEffect } from 'react';
import { Text } from 'react-native';

import type { ProfileSummary } from '@/api/contract';
import HomeScreen from '@/app/(tabs)/index';

const mockPush = jest.fn();
const mockProfiles: { current: ProfileSummary[] } = { current: [] };
const mockItems: { current: unknown[] } = { current: [] };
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
});

describe('Home with stories', () => {
  const grandma = person({ id: 'june', name: 'June Rivera', label: 'Grandma', storyCount: 1 });

  it('US-HOME-05 / ACT-06 offers one named next step, with no numbers or urgency', async () => {
    mockItems.current = [{ id: 's1' }];
    mockProfiles.current = [self, { ...dad, storyCount: 4 }, grandma];
    await render(<HomeScreen />);
    const next = screen.getByTestId('home-next-step');
    expect(screen.getAllByRole('button', { name: /^Write a story about/ })).toHaveLength(1);
    const btn = screen.getByRole('button', { name: 'Write a story about Grandma' });
    expect(next).toHaveTextContent(/^[^0-9]*$/);
    await fireEvent.press(btn);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'june' } });
  });

  it('shows no next step when there is nobody else yet', async () => {
    mockItems.current = [{ id: 's1' }];
    mockProfiles.current = [self];
    await render(<HomeScreen />);
    expect(screen.queryByTestId('home-next-step')).toBeNull();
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

  it('US-HOME-05: no next step while the About-you card shows', async () => {
    mockItems.current = [{ id: 's1' }];
    mockProfiles.current = people();
    mockShown.aboutYou = true;
    await render(<HomeScreen />);
    expect(screen.getByText('About you card')).toBeTruthy();
    expect(screen.queryByTestId('home-next-step')).toBeNull();
  });

  it('US-HOME-05: no next step while the waiting banner shows', async () => {
    mockItems.current = [{ id: 's1' }];
    mockProfiles.current = people();
    mockShown.banner = true;
    await render(<HomeScreen />);
    expect(screen.getByText('Waiting banner')).toBeTruthy();
    expect(screen.queryByTestId('home-next-step')).toBeNull();
  });

  it('US-HOME-05: the next step shows when neither does', async () => {
    mockItems.current = [{ id: 's1' }];
    mockProfiles.current = people();
    await render(<HomeScreen />);
    expect(screen.getByTestId('home-next-step')).toBeTruthy();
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
