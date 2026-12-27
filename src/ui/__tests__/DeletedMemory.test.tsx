import { render, screen } from '@testing-library/react-native';

import type { DeletedStory, StoryVersion } from '@/api/contract';
import HistoryScreen from '@/app/story/[id]/history';
import StoryScreen from '@/app/story/[id]/index';

// What api.get_story answers for a deleted memory, as supabase/tests/database/story_life.test.sql
// checks it ("US-MEMORY-01: a deleted memory still tells its writer that it is theirs").
// isTeller is true only on a page of the memory's own teller's side.

const mockStory: { current: DeletedStory | null } = { current: null };
const mockHistory: { current: StoryVersion[] } = { current: [] };

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: 'm-dev' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({ useMeOrThrow: () => ({ id: 'acc-dev', selfProfileId: 'p-dev' }) }));

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutateAsync: jest.fn(() => Promise.resolve()), isPending: false });
  return {
    ...jest.requireActual('@/api/hooks'),
    useStory: () => ({ isPending: false, data: mockStory.current, error: null, refetch: jest.fn() }),
    useStoryHistory: () => ({ isPending: false, data: mockHistory.current, error: null, refetch: jest.fn() }),
    useRestoreVersion: idle,
    useDeleteStory: idle,
    useCancelPurge: idle,
    usePurgeStory: idle,
  };
});

const dev = { id: 'p-dev', displayName: 'Dev Marsh', isTeller: true, isSelf: true, canOpen: true };
const anna = { id: 'p-anna', displayName: 'Anna Marsh', isTeller: false, isSelf: false, canOpen: false };
const bea = { id: 'p-bea', displayName: 'Bea', isTeller: false, isSelf: false, canOpen: false };

const deleted = (over: Partial<DeletedStory>): DeletedStory => ({
  id: 'm-dev',
  isDeleted: true,
  title: null,
  body: null,
  occurred: null,
  tellerProfileId: null,
  createdAt: '2026-12-01T00:00:00Z',
  createdByName: 'Dev',
  createdByMe: true,
  versionCount: 2,
  lastEditedAt: '2026-12-02T00:00:00Z',
  lastEditorName: 'Dev',
  lastEditedByMe: true,
  currentVersionId: 'v1',
  people: [dev, anna, bea],
  access: 'coowner',
  canShare: false,
  canChange: true,
  canPurge: true,
  isMemory: true,
  replyTo: 's-root',
  ...over,
});

const content: StoryVersion = {
  id: 'v1', number: 1, kind: 'content', createdAt: '2026-12-01T00:00:00Z', editorName: 'Dev', editedByMe: true,
  title: '', body: 'I dropped it.', occurred: null, tellerProfileId: 'p-dev', tellerName: 'Dev Marsh', tellerIsMe: true, restoredFromNumber: null,
};
const deletion: StoryVersion = {
  ...content, id: 'v2', number: 2, kind: 'deleted', createdAt: '2026-12-02T00:00:00Z', title: null, body: null, tellerProfileId: null, tellerName: null, tellerIsMe: false,
};

describe('US-MEMORY-01 a deleted memory', () => {
  it('US-MEMORY-01: its writer can restore it, open its history and erase it', async () => {
    mockStory.current = deleted({});
    await render(<StoryScreen />);
    expect(screen.getByRole('button', { name: 'Restore' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'View history' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Delete permanently' })).toBeEnabled();
  });

  it('US-MEMORY-01: its writer can restore an earlier version from History', async () => {
    mockStory.current = deleted({});
    mockHistory.current = [deletion, content];
    await render(<HistoryScreen />);
    expect(screen.getByRole('button', { name: 'Restore this version, version 1' })).toBeTruthy();
  });

  it("US-MEMORY-01: the original's people, who are not told who told it, are offered none of that", async () => {
    mockStory.current = deleted({
      createdByMe: false,
      lastEditedByMe: false,
      canChange: false,
      canPurge: false,
      people: [{ ...anna, isSelf: true, canOpen: true }, bea, { ...dev, isTeller: false, isSelf: false, canOpen: false }],
    });
    await render(<StoryScreen />);
    expect(screen.getByText('This memory has been deleted.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete permanently' })).toBeNull();
  });
});
