import { fireEvent, render, screen } from '@testing-library/react-native';

import type { AudienceMember, DeletedStory, LiveStory, Story } from '@/api/contract';
import ShareScreen from '@/app/story/[id]/share';

// "Who can see this": the full list, and sharing with more people (spec-reading 4).

const mockUnshare = jest.fn();
const mockRefetch = jest.fn();
const mockStory: { current: Story } = { current: undefined as unknown as Story };
const mockAudience: { current: { data?: AudienceMember[]; isError: boolean; isPending?: boolean } } = { current: { data: [], isError: false } };

jest.mock('expo-router', () => ({ router: { back: jest.fn(), canGoBack: () => true }, useLocalSearchParams: () => ({ id: 's1' }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/api/hooks', () => ({
  useStory: () => ({ isPending: false, data: mockStory.current, error: null, refetch: jest.fn() }),
  useStoryAudience: () => ({ ...mockAudience.current, refetch: mockRefetch }),
  useUnshareStory: () => ({ mutateAsync: async (a: unknown) => mockUnshare(a) }),
  useShareStory: () => ({ mutateAsync: jest.fn(async () => undefined) }),
  useCreateStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useStoryInvites: () => ({ data: { open: [], joined: [] }, isError: false, refetch: jest.fn() }),
  useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

const story = (over: Partial<LiveStory> = {}): LiveStory => ({
  id: 's1',
  isDeleted: false,
  title: 'Fishing at the lake',
  body: 'We went out early.',
  occurred: null,
  tellerProfileId: 'me',
  createdAt: '2026-12-01T12:00:00Z',
  createdByName: 'Alex Rivera',
  createdByMe: true,
  versionCount: 1,
  lastEditedAt: '2026-12-01T12:00:00Z',
  lastEditorName: 'Alex Rivera',
  lastEditedByMe: true,
  currentVersionId: 'v1',
  people: [{ id: 'dad', displayName: 'Dad', isTeller: true, isSelf: false, canOpen: true }],
  access: 'coowner',
  canShare: true,
  canChange: true,
  canPurge: false,
  seenBy: {
    people: [{ name: 'Sam', pages: ['Dad'], helpsYou: false, readOnly: false }],
    others: [{ name: 'Priya Shah', kind: 'person' }, { name: 'June Rivera', kind: 'page' }],
  },
  ...over,
});
const show = async (s: Story) => {
  mockStory.current = s;
  await render(<ShareScreen />);
};
const noSharing = () => {
  expect(screen.queryByTestId('invite-link')).toBeNull();
  expect(screen.queryByTestId('share-email')).toBeNull();
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAudience.current = { data: [], isError: false };
});

describe('US-AUD-07: who can see it', () => {
  it('US-AUD-07: lists everyone in it and whoever looks after them, with why', async () => {
    await show(story());
    expect(screen.getByRole('header', { name: 'Who can see this' })).toBeTruthy();
    expect(screen.getByText('Fishing at the lake')).toBeTruthy();
    expect(screen.getByText('They can read it, change it and delete it.')).toBeTruthy();
    expect(screen.getAllByTestId('audience-row').map((r) => r.props.accessible)).toEqual([true, true, true, true]);
    for (const text of ['You', 'Sam', "Looks after Dad's page", 'Priya Shah', 'In this story', 'June Rivera, if they use Stories, and whoever looks after their page', 'Anyone who helps look after their pages can see it too.']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.queryByText('Also shared with')).toBeNull();
  });

  it('US-AUD-07: a server that sends no list gets the whole rule instead of an empty one', async () => {
    await show(story({ seenBy: undefined }));
    expect(screen.queryAllByTestId('audience-row')).toHaveLength(0);
    expect(screen.getByText("The people in it, whoever looks after them, and anyone it's shared with can see this.")).toBeTruthy();
  });

  it('US-AUD-08: readers are listed apart, each with a Remove that says whom', async () => {
    mockAudience.current = { data: [{ profileId: 'rhea', displayName: 'Rhea', addedAt: '' }, { profileId: 'ray', displayName: 'Ray', addedAt: '' }], isError: false };
    await show(story());
    expect(screen.getByRole('header', { name: 'Also shared with' })).toBeTruthy();
    expect(screen.getByText('They can read it, but not change or delete it. So can anyone who helps look after their page.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Remove Rhea' }));
    expect(mockUnshare).toHaveBeenCalledWith({ storyId: 's1', profileId: 'rhea' });
  });

  it("US-OFFLINE-01: says when it couldn't load who else, and tries again", async () => {
    mockAudience.current = { isError: true };
    await show(story());
    expect(screen.getByText("Couldn't load who else it's shared with.")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(mockRefetch).toHaveBeenCalled();
  });
});

describe('while the shared list is not there yet', () => {
  const rhea = { people: [], others: [{ name: 'Rhea', kind: 'shared' as const }] };

  it('US-AUD-07: names the readers already known and says it is still checking', async () => {
    mockAudience.current = { isError: false, isPending: true };
    mockStory.current = story({ seenBy: rhea });
    const { rerender } = await render(<ShareScreen />);
    expect(screen.getByRole('header', { name: 'Also shared with' })).toBeTruthy();
    expect(screen.getByText('Rhea')).toBeTruthy();
    expect(screen.getByText("Checking who else it's shared with…")).toBeTruthy();
    // Remove needs the list.
    expect(screen.queryByRole('button', { name: 'Remove Rhea' })).toBeNull();
    mockAudience.current = { data: [{ profileId: 'rhea', displayName: 'Rhea', addedAt: '' }], isError: false };
    await rerender(<ShareScreen />);
    expect(screen.getAllByText('Rhea')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Remove Rhea' })).toBeTruthy();
    expect(screen.queryByText(/^Checking/)).toBeNull();
  });

  it('US-AUD-07: says it is checking even when no reader is known, and names known ones when it fails', async () => {
    mockAudience.current = { isError: false, isPending: true };
    await show(story());
    expect(screen.getByText("Checking who else it's shared with…")).toBeTruthy();
    mockAudience.current = { isError: true };
    await show(story({ seenBy: rhea }));
    expect(screen.getByText('Rhea')).toBeTruthy();
    expect(screen.getByText("Couldn't load who else it's shared with.")).toBeTruthy();
  });
});

describe('sharing with someone', () => {
  it('US-AUD-08, US-INVITE-01: names the whole new reach first, then the link, then the email', async () => {
    await show(story());
    const tree = JSON.stringify(screen.toJSON());
    const at = ["They, and anyone who helps look after their page, can read it. They can't change or delete it.", '"invite-link"', 'Or use their Stories email', '"share-email"'].map((x) => tree.indexOf(x));
    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it("US-AUD-09: is not offered to someone who isn't on the teller's side, who is told who can", async () => {
    await show(story({ canShare: false }));
    noSharing();
    expect(screen.getByText("Only whoever looks after Dad's page can share this with more people.")).toBeTruthy();
  });

  it('US-AUD-04: a reader who opens the link sees only who shared it', async () => {
    mockAudience.current = { data: [{ profileId: 'rhea', displayName: 'Rhea', addedAt: '' }], isError: false };
    await show(story({ access: 'reader', canShare: false, canChange: false, sharedByName: 'Sam Rivera', seenBy: null }));
    expect(screen.getByText(/^Sam Rivera shared this with you to read\./)).toBeTruthy();
    expect(screen.queryByText('You')).toBeNull();
    expect(screen.queryByText('Rhea')).toBeNull();
    noSharing();
  });

  it('US-DELETE-02: a deleted story says only that', async () => {
    await show({ ...story(), isDeleted: true, title: null, body: null, occurred: null, tellerProfileId: null } as DeletedStory);
    expect(screen.getByText('This story has been deleted.')).toBeTruthy();
    expect(screen.queryByText('You')).toBeNull();
    noSharing();
  });
});
