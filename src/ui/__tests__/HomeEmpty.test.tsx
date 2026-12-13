import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { ProfileSummary } from '@/api/contract';
import HomeScreen from '@/app/(tabs)/index';

const mockPush = jest.fn();
const mockProfiles: { current: ProfileSummary[] } = { current: [] };
const mockItems: { current: unknown[] } = { current: [] };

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

jest.mock('@/ui/Waiting', () => ({ WaitingBanner: () => null }));
jest.mock('@/ui/AboutYou', () => ({ AboutYou: () => null }));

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
