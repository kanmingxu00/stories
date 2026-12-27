import { notifyManager, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import { ApiProvider } from '@/api/ApiProvider';
import { ApiError, type AuthApi, type StoriesApi } from '@/api/contract';
import { makeQueryClient } from '@/app/_layout';
import PersonScreen from '@/app/person/[id]/index';
import PersonSettingsScreen from '@/app/person/[id]/settings';
import HistoryScreen from '@/app/story/[id]/history';
import StoryScreen from '@/app/story/[id]/index';
import PhotoScreen from '@/app/story/[id]/photo';

// US-MEDIA-02, US-AUD-04: someone loses access while a screen is open. The
// app's own query client, the real hooks and the real photo requests, over a
// server we control: react-query keeps the last answer when a reload fails.

notifyManager.setScheduler(queueMicrotask);

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: () => mockBack(), canGoBack: () => true, replace: jest.fn() },
  Stack: Object.assign(() => null, { Screen: () => null, Protected: () => null }),
  DarkTheme: { colors: {} },
  DefaultTheme: { colors: {} },
  ThemeProvider: ({ children }: { children: unknown }) => children,
  useLocalSearchParams: () => ({ id: 'x1', n: '1' }),
  usePreventRemove: () => jest.fn(),
}));
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@/api/default', () => ({ defaultApis: {} }));
jest.mock('@/photos/pick', () => ({ pickFace: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (p: object) => <View {...p} testID="picture" /> };
});
jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', displayName: 'Alex', email: 'alex@example.com', selfProfileId: 'me' }),
}));

const at = '2026-12-01T10:00:00Z';
const photos = [
  { id: 'p1', caption: 'Dad and the boat', width: 1600, height: 1200 },
  { id: 'p2', caption: '', width: 1600, height: 1200 },
];
const story = {
  id: 'x1', isDeleted: false, title: 'Fishing', body: 'We went out.', occurred: null, tellerProfileId: 'dad', photos,
  people: [{ id: 'dad', displayName: 'Dad', canOpen: true, isSelf: false, isTeller: true, face: 'dad-face' }],
  access: 'reader', createdAt: at, createdByMe: false, createdByName: 'Sam', versionCount: 1, lastEditedAt: at, lastEditedByMe: false,
  currentVersionId: 'v1',
};
const versions = [{ id: 'v1', number: 1, kind: 'content', title: 'Fishing', body: 'We went out.', occurred: null, createdAt: at, editedByMe: true, editorName: null, photos }];
const dad = {
  id: 'x1', name: 'Walter Rivera', bio: '', label: 'Dad', role: 'manager', isGhost: true, isSelf: false, storyCount: 0,
  owner: { id: 'acc-sam', displayName: 'Sam' }, managers: [], pendingOffer: null, face: 'dad-face',
};

const api = {
  getStory: jest.fn(),
  storyHistory: jest.fn(),
  getProfile: jest.fn(),
  listStories: jest.fn(),
  listMemories: jest.fn(),
  photoRequest: jest.fn(async (id: string, size: string) => ({ uri: `${id}/${size}`, headers: {} })),
};
const reads = [api.getStory, api.storyHistory, api.getProfile, api.listStories, api.listMemories];

let client: ReturnType<typeof makeQueryClient>;
beforeEach(() => {
  jest.useFakeTimers();
  mockBack.mockClear();
  api.getStory.mockReset().mockResolvedValue(story);
  api.storyHistory.mockReset().mockResolvedValue(versions);
  api.getProfile.mockReset().mockResolvedValue(dad);
  api.listStories.mockReset().mockResolvedValue({ items: [], nextCursor: null });
  api.listMemories.mockReset().mockResolvedValue([]);
  client = makeQueryClient();
});
afterEach(() => {
  client.clear();
  jest.useRealTimers();
});

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(10_000)));
const pictures = () => screen.queryAllByTestId('picture', { includeHiddenElements: true });

async function open(Page: ComponentType) {
  await render(
    <ApiProvider value={{ api: api as unknown as StoriesApi, auth: {} as AuthApi }}>
      <QueryClientProvider client={client}><Page /></QueryClientProvider>
    </ApiProvider>,
  );
  await settle();
  await act(async () => pictures().forEach((p) => p.props.onLoad()));
}
async function reloadWith(error: ApiError) {
  reads.forEach((read) => read.mockRejectedValue(error));
  await act(async () => void client.invalidateQueries());
  await settle();
}

const screens: [string, ComponentType, number][] = [
  ['the full screen photo', PhotoScreen, 2],
  ['the story page', StoryScreen, 3],
  ['History', HistoryScreen, 2],
  ['the person page', PersonScreen, 1],
  ['a page’s settings', PersonSettingsScreen, 1],
];

describe('US-MEDIA-02: access ends while a screen is open', () => {
  describe.each(['not_found', 'forbidden'] as const)('%s', (kind) => {
    it.each(screens)('US-MEDIA-02: %s lets go of its pictures when the server refuses', async (_what, Page, count) => {
      await open(Page);
      expect(pictures()).toHaveLength(count);
      await reloadWith(new ApiError(kind, 'This isn’t available.'));
      expect(pictures()).toEqual([]);
      if (Page === PhotoScreen) expect(mockBack).toHaveBeenCalled();
      else expect(screen.getByText('This isn’t available.')).toBeTruthy();
    });
  });

  it.each(screens)('US-OFFLINE-01: %s keeps them when only the signal is lost', async (_what, Page, count) => {
    await open(Page);
    await reloadWith(new ApiError('network', "Can't reach the server."));
    expect(pictures()).toHaveLength(count);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('CL-1: a refused reload never takes the account or the people list from under a story being written', async () => {
    client.setQueryData(['me'], { id: 'acc-alex' });
    client.setQueryData(['profiles'], [dad]);
    for (const queryKey of [['me'], ['profiles']]) {
      await client.fetchQuery({ queryKey, queryFn: () => Promise.reject(new ApiError('forbidden', 'x')) }).catch(() => {});
      expect(client.getQueryData(queryKey)).toBeTruthy();
    }
  });
});
