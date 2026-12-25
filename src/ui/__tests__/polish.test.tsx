import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { DeletedStory, LiveStory, ProfileDetail, ProfileSummary } from '@/api/contract';
import CreateScreen from '@/app/(tabs)/create';
import AskScreen from '@/app/ask/[id]';
import GiveProfileScreen from '@/app/person/[id]/give';
import PersonScreen from '@/app/person/[id]/index';
import PersonSettingsScreen from '@/app/person/[id]/settings';
import StoryScreen from '@/app/story/[id]/index';
import { occurredFromTimestamp } from '@/domain/occurred';
import { StoryComposer } from '@/ui/StoryComposer';
import { palettes } from '@/ui/theme';

/**
 * Round-2 small polish (audit 2026-12-12): TAP-R2-01, TAP-R2-03, FN-R2-03,
 * VC-R2-07, VC-R2-08, JOY-R2-03, VC-R2-09, TAP-07.
 */

const mockParams: { current: Record<string, string> } = { current: {} };
const mockProfile: { current: ProfileDetail } = { current: undefined as unknown as ProfileDetail };
const mockProfiles: { current: ProfileSummary[] } = { current: [] };
const mockStory: { current: LiveStory | DeletedStory } = { current: undefined as unknown as LiveStory };
const mockOffer = jest.fn();
const mockStories = jest.fn();
const mockAsk: { current: Record<string, unknown> } = { current: {} };

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), setParams: jest.fn(), canGoBack: () => true },
  Stack: { Screen: () => null },
  usePreventRemove: () => jest.fn(),
  useLocalSearchParams: () => mockParams.current,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', displayName: 'Alex Rivera', email: 'alex@example.com', selfProfileId: 'me' }),
}));

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(() => Promise.resolve()), error: null, isPending: false, isSuccess: false });
  return {
    useKeepOffMyPage: () => ({ mutateAsync: jest.fn(() => Promise.resolve()), isPending: false }),
    useProfile: () => ({ isPending: false, data: mockProfile.current, error: null }),
    useProfiles: () => ({ data: mockProfiles.current, isPending: false, error: null, refetch: jest.fn() }),
    useStories: (args: unknown) => {
      mockStories(args);
      return { data: { pages: [] }, hasNextPage: false, isFetchingNextPage: false, fetchNextPage: jest.fn(), refetch: jest.fn() };
    },
    useOfferProfile: () => ({ mutateAsync: (args: unknown) => mockOffer(args), error: null, isPending: false }),
    useRequestProfile: () => mockAsk.current,
    useIsRemembered: () => ({ data: false }),
    useStory: () => ({ isPending: false, data: mockStory.current, error: null }),
    useStoryAudience: () => ({ data: [], isError: false, refetch: jest.fn() }),
    useMemories: () => ({ data: [], error: null, refetch: jest.fn() }),
    useShareStory: idle,
    useCreateStoryInvite: () => ({ mutateAsync: jest.fn(() => Promise.resolve('tok')), isPending: false }),
    useStoryInvites: () => ({ data: { open: [], joined: [] }, refetch: jest.fn() }),
    useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useUnshareStory: idle,
    useDeleteStory: idle,
    usePurgeStory: idle,
    useRestoreVersion: idle,
    useCancelOffer: idle,
    useGrantManager: idle,
    useRevokeManager: idle,
    useSetLabel: idle,
    useTransferOwnership: idle,
    useUpdateProfile: idle,
    useSetRemembered: idle,
    useCreateProfile: idle,
    useConnections: () => ({ data: [] }),
    useCreateStory: idle,
  };
});

jest.mock('@/ui/story', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ui/story'),
    StoryList: () => null,
    StoryMeta: () => null,
    MentionText: ({ body }: { body: string }) => <Text>{body}</Text>,
  };
});

const walter = (over: Partial<ProfileDetail> = {}): ProfileDetail => ({
  id: 'dad',
  name: 'Walter Rivera',
  bio: '',
  label: 'Dad',
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 2,
  isRemembered: false,
  passedYear: null,
  owner: { id: 'acc-alex', displayName: 'Alex Rivera' },
  managers: [],
  pendingOffer: null,
  ...over,
});

const base = {
  id: 's1',
  createdAt: '2026-12-01T00:00:00Z',
  createdByName: 'Alex Rivera',
  createdByMe: true,
  versionCount: 2,
  lastEditedAt: '2026-12-01T00:00:00Z',
  lastEditorName: 'Alex Rivera',
  lastEditedByMe: true,
  currentVersionId: 'v2',
  people: [
    { id: 'me', displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true },
    { id: 'dad', displayName: 'Dad', isTeller: false, isSelf: false, canOpen: true },
  ],
  access: 'coowner' as const,
  canShare: true,
  canPurge: true,
  lookedAfterBy: [],
};

const live = (): LiveStory =>
  ({ ...base, isDeleted: false, title: 'Fishing at the lake', body: 'Dad taught me to whistle.', occurred: null, tellerProfileId: 'me' }) as unknown as LiveStory;
const deleted = (): DeletedStory =>
  ({ ...base, isDeleted: true, title: null, body: null, occurred: null, tellerProfileId: null }) as unknown as DeletedStory;

const summary = (over: Partial<ProfileSummary>): ProfileSummary => ({ ...walter(), ...over }) as unknown as ProfileSummary;

beforeEach(() => {
  mockParams.current = {};
  mockOffer.mockReset().mockResolvedValue(undefined);
  mockStories.mockReset();
  mockAsk.current = { isSuccess: false, isPending: false, error: null, mutateAsync: jest.fn(async () => 'r1') };
});

describe('TAP-R2-01: the give sheet sends on Return', () => {
  it('the email field has a Send key that sends the offer', async () => {
    mockParams.current = { id: 'dad' };
    mockProfile.current = walter();
    await render(<GiveProfileScreen />);
    const email = screen.getByTestId('give-email');
    expect(email.props.returnKeyType).toBe('send');
    await fireEvent.changeText(email, 'walter@example.com');
    await fireEvent(screen.getByTestId('give-email'), 'submitEditing');
    await waitFor(() => expect(mockOffer).toHaveBeenCalledWith(expect.objectContaining({ profileId: 'dad', email: 'walter@example.com' })));
  });

  it('Return on an empty email sends nothing', async () => {
    mockParams.current = { id: 'dad' };
    mockProfile.current = walter();
    await render(<GiveProfileScreen />);
    await fireEvent(screen.getByTestId('give-email'), 'submitEditing');
    expect(mockOffer).not.toHaveBeenCalled();
  });
});

describe('TAP-R2-03: Save rides on the keyboard from the title too', () => {
  it('title and story share the keyboard bar', async () => {
    await render(
      <StoryComposer
        initial={{ tellerProfileId: 'me', title: '', plain: '', mentions: [], occurred: occurredFromTimestamp('2026-12-01T00:00:00Z') }}
        profiles={[summary({ id: 'me', isSelf: true, name: 'Alex Rivera', label: null })]}
        submitLabel="Save story"
        onCreatePerson={async () => 'x'}
        onSubmit={async () => {}}
      />,
    );
    const title = screen.getByTestId('story-title').props.inputAccessoryViewID;
    expect(title).toBeTruthy();
    expect(screen.getByTestId('story-body').props.inputAccessoryViewID).toBe(title);
  });
});

describe('FN-R2-03: an applied filter stays visible when the options are closed', () => {
  it('shows what is applied, and Clear puts it back', async () => {
    mockParams.current = { id: 'dad' };
    mockProfile.current = walter();
    await render(<PersonScreen />);
    expect(screen.queryByTestId('story-options-summary')).toBeNull();
    await fireEvent.press(screen.getByTestId('story-options'));
    await fireEvent.press(screen.getByRole('tab', { name: 'With you' }));
    await fireEvent.press(screen.getByTestId('story-options'));
    expect(screen.queryByRole('tab', { name: 'With you' })).toBeNull();
    expect(screen.getByTestId('story-options-summary')).toHaveTextContent(/with you/i);
    expect(mockStories).toHaveBeenLastCalledWith(expect.objectContaining({ withProfileId: 'me' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByTestId('story-options-summary')).toBeNull();
    expect(mockStories).toHaveBeenLastCalledWith(expect.objectContaining({ withProfileId: undefined, sort: 'created' }));
  });

  it('a non-default sort is shown too', async () => {
    mockParams.current = { id: 'dad' };
    mockProfile.current = walter();
    await render(<PersonScreen />);
    await fireEvent.press(screen.getByTestId('story-options'));
    await fireEvent.press(screen.getByRole('tab', { name: 'When it happened' }));
    await fireEvent.press(screen.getByTestId('story-options'));
    expect(screen.getByTestId('story-options-summary')).toHaveTextContent(/when it happened/i);
  });
});

describe('VC-R2-07: one destructive style', () => {
  const look = (testID: string, text: string) => {
    const pressable = StyleSheet.flatten(screen.getByTestId(testID).props.style) ?? {};
    const label = StyleSheet.flatten(screen.getByText(text).props.style) ?? {};
    return { background: pressable.backgroundColor ?? 'transparent', color: label.color, weight: label.fontWeight };
  };

  it('Delete and Delete permanently look the same', async () => {
    mockParams.current = { id: 's1' };
    mockStory.current = live();
    const first = await render(<StoryScreen />);
    const liveDelete = look('delete-story', 'Delete');
    await first.unmount();
    mockStory.current = deleted();
    await render(<StoryScreen />);
    const purge = look('purge-story', 'Delete permanently');
    expect(purge).toEqual(liveDelete);
    expect(liveDelete.color).toBe(palettes.light.danger);
  });
});

describe('VC-R2-08 / JOY-R2-03: one gentle phrasing for remembering', () => {
  it('marking and undoing say "remembered", never "marker" or "passed away"', async () => {
    mockParams.current = { id: 'dad' };
    mockProfile.current = walter();
    const first = await render(<PersonSettingsScreen />);
    const mark = screen.getByTestId('mark-remembered');
    expect(mark).toHaveTextContent('Mark as remembered');
    await fireEvent.press(mark);
    expect(screen.getByTestId('confirm-remembered')).toHaveTextContent('Mark as remembered');
    await first.unmount();

    mockProfile.current = walter({ isRemembered: true });
    await render(<PersonSettingsScreen />);
    expect(screen.getByTestId('clear-remembered')).toHaveTextContent('Undo remembered');
    expect(screen.queryByText(/marker|Mark as passed away/i)).toBeNull();
  });
});

describe('VC-R2-09: after an ask is sent only Done stays active', () => {
  it('the choice and the note are read-only', async () => {
    mockParams.current = { id: 'dad', name: 'Walter Rivera' };
    mockAsk.current = { ...mockAsk.current, isSuccess: true };
    await render(<AskScreen />);
    expect(screen.getByTestId('ask-note').props.editable).toBe(false);
    for (const name of ['Let me help', 'This is me']) {
      expect(screen.getByRole('tab', { name })).toBeDisabled();
    }
    expect(screen.getByRole('button', { name: 'Done' })).toBeEnabled();
  });

  it('before sending they can be changed', async () => {
    mockParams.current = { id: 'dad', name: 'Walter Rivera' };
    await render(<AskScreen />);
    expect(screen.getByTestId('ask-note').props.editable).not.toBe(false);
    expect(screen.getByRole('tab', { name: 'This is me' })).toBeEnabled();
  });
});

describe('TAP-07: writing down a story someone told opens with the cursor in the story', () => {
  const people = () => [
    summary({ id: 'me', isSelf: true, isGhost: false, name: 'Alex Rivera', label: null }),
    summary({ id: 'june', name: 'June Rivera', label: 'Grandma' }),
  ];

  it('from "Write down a story Grandma told"', async () => {
    mockProfiles.current = people();
    mockParams.current = { teller: 'june' };
    await render(<CreateScreen />);
    expect(screen.getByTestId('story-body').props.autoFocus).toBe(true);
  });

  it('not on a bare switch to the Create tab', async () => {
    mockProfiles.current = people();
    mockParams.current = {};
    await render(<CreateScreen />);
    expect(screen.getByTestId('story-body').props.autoFocus).toBe(false);
  });
});
