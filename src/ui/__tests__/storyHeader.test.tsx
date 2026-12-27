import { act, screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { useState } from 'react';

import type { Story } from '@/api/contract';
import StoryScreen from '@/app/story/[id]/index';

// The real navigator keeps a screen's top-bar buttons until it is told
// otherwise, so a mocked one can't show that Share and More go (spec-reading 3.1).

let mockSet: (s: Story) => void;
const live = {
  id: 's1', isDeleted: false, title: 'Fishing', body: 'We went out.', occurred: null, tellerProfileId: 'me', createdAt: '2026-12-01T12:00:00Z',
  createdByName: 'Alex', createdByMe: true, versionCount: 1, lastEditedAt: '2026-12-01T12:00:00Z', lastEditorName: 'Alex', lastEditedByMe: true,
  currentVersionId: 'v1', people: [{ id: 'me', displayName: 'Alex', isTeller: true, isSelf: true, canOpen: true }], access: 'coowner', canShare: true, canChange: true, canPurge: true,
} as Story;
const mockLive = live;

jest.mock('@/auth/SessionProvider', () => ({ useMeOrThrow: () => ({ id: 'acc', selfProfileId: 'me' }) }));
jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutateAsync: jest.fn(), isPending: false });
  return {
    useStory: () => {
      const [data, set] = mockUseState<Story>(mockLive);
      mockSet = set;
      return { isPending: false, data, error: null };
    },
    useMemories: () => ({ data: [], error: null }),
    useDeleteStory: idle,
    usePurgeStory: idle,
    useCancelPurge: idle,
    useRestoreVersion: idle,
    useUnshareStory: idle,
    useKeepOffMyPage: idle,
  };
});
const mockUseState = useState;

describe('the real top bar of a story', () => {
  it.each([
    ['deleted', { ...live, isDeleted: true, title: null, body: null, occurred: null, tellerProfileId: null } as Story],
    ['only shared with you', { ...live, access: 'reader', canShare: false, canChange: false } as Story],
  ])('US-DELETE-01: loses Share and More once the story is %s', async (_what, after) => {
    await renderRouter({ _layout: () => <Stack />, index: () => null, 'story/[id]/index': StoryScreen }, { initialUrl: '/story/s1' });
    await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
    expect(screen.getByTestId('story-share')).toBeOnTheScreen();
    expect(screen.getByTestId('story-more')).toBeOnTheScreen();
    await act(async () => mockSet(after));
    await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
    expect(screen.queryByTestId('story-share')).toBeNull();
    expect(screen.queryByTestId('story-more')).toBeNull();
  });
});
