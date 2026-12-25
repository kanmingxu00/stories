import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';

import type { IncomingOffer, IncomingRequest, LiveStory, Waiting } from '@/api/contract';
import StoryScreen from '@/app/story/[id]/index';
import { Button, SectionHeader, Text } from '@/ui/components';
import { modalOptions } from '@/ui/modal';
import { WaitingList } from '@/ui/Waiting';

/**
 * VC-R2-01/02/05 (G2.3): at the largest Dynamic Type sizes, pairs of controls
 * stack instead of pushing one off screen, the modal Cancel never clips, and
 * titles stop growing before long words break mid-way.
 */

const mockUseWindowDimensions = jest.fn();
// Waiting keeps put-aside offers on the device (TAP-R4-07).
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockUseWindowDimensions(),
}));
function mockFontScale(fontScale: number) {
  mockUseWindowDimensions.mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
}

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: 's1' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', selfProfileId: 'me' }),
}));
jest.mock('@/ui/arrival', () => ({ arrive: jest.fn() }));

let mockWaiting: Waiting | undefined;
let mockStory: LiveStory;
jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(() => Promise.resolve()), error: null, isPending: false });
  return {
    useKeepOffMyPage: () => ({ mutateAsync: jest.fn(() => Promise.resolve()), isPending: false }),
    useWaiting: () => ({ data: mockWaiting }),
    useProfiles: () => ({ data: [] }),
    useRespondOffer: idle,
    useRespondRequest: idle,
    useWithdrawRequest: idle,
    useStory: () => ({ isPending: false, data: mockStory, error: null }),
    useStoryAudience: () => ({ data: [], isError: false, refetch: jest.fn() }),
    useMemories: () => ({ data: [], error: null, refetch: jest.fn() }),
    useShareStory: idle,
    useCreateStoryInvite: () => ({ mutateAsync: jest.fn(() => Promise.resolve('tok')), isPending: false }),
    useStoryInvites: () => ({ data: { open: [], joined: [] }, refetch: jest.fn() }),
    useRevokeStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
    useDeleteStory: idle,
    usePurgeStory: idle,
    useRestoreVersion: idle,
    useUnshareStory: idle,
  };
});
jest.mock('@/ui/story', () => {
  const { Text: T } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ui/story'),
    StoryMeta: () => null,
    MentionText: ({ body }: { body: string }) => <T>{body}</T>,
  };
});

const JUNE = '00000000-0000-4000-8000-000000000004';
const offer: IncomingOffer = {
  id: 'o1',
  kind: 'claim',
  profileId: JUNE,
  profileName: 'June Rivera',
  fromName: 'Sam Rivera',
  keepSender: true,
  storyCount: 1,
  expiresAt: '2027-01-01T00:00:00Z',
};
const request: IncomingRequest = {
  id: 'r1',
  kind: 'manage',
  profileId: JUNE,
  profileName: 'June Rivera',
  fromName: 'Priya Rivera',
  note: '',
  createdAt: '2026-12-01T00:00:00Z',
};
const story: LiveStory = {
  id: 's1',
  isDeleted: false,
  title: 'Fishing at the lake',
  body: 'Dad taught me to whistle.',
  occurred: null as unknown as LiveStory['occurred'],
  tellerProfileId: 'me',
  createdAt: '2026-12-01T00:00:00Z',
  createdByName: 'Alex Rivera',
  createdByMe: true,
  versionCount: 2,
  lastEditedAt: '2026-12-01T00:00:00Z',
  lastEditorName: 'Alex Rivera',
  lastEditedByMe: true,
  currentVersionId: 'v1',
  people: [{ id: 'me', displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true }],
  access: 'coowner',
  canShare: true,
  canPurge: true,
  lookedAfterBy: [],
};

const direction = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style).flexDirection;

beforeEach(() => {
  mockFontScale(1);
  mockWaiting = { offers: [offer], requests: [request], myRequests: [] };
  mockStory = story;
});

describe.each([
  [1, 'row'],
  [3, 'column'],
])('at fontScale %d, pairs of actions lay out as a %s', (scale, dir) => {
  beforeEach(() => mockFontScale(scale));

  it('the accept / no thanks pairs under Waiting for you', async () => {
    await render(<WaitingList />);
    expect(direction('offer-actions-June Rivera')).toBe(dir);
    expect(direction('request-actions-Priya Rivera')).toBe(dir);
  });

  it('the Edit / History row on a story', async () => {
    await render(<StoryScreen />);
    expect(direction('story-actions')).toBe(dir);
    // No fixed width that would split "History" mid-word.
    for (const id of ['edit-story', 'story-history']) {
      for (let n = screen.getByTestId(id).parent; n; n = n.parent) {
        const s = n.props.style;
        if (s && typeof s !== 'function') expect(StyleSheet.flatten(s).flexBasis).toBeUndefined();
      }
    }
  });

  it('a section header with an action', async () => {
    await render(<SectionHeader testID="stories-header" title="Stories" action={<Button small kind="ghost" label="Sort and filter" onPress={() => {}} />} />);
    expect(direction('stories-header')).toBe(dir);
  });
});

describe('TAP-R2-02: Edit and History come before sharing; Delete stays last', () => {
  it('orders Edit, then Who can see it, then Delete', async () => {
    await render(<StoryScreen />);
    const order: string[] = [];
    type Node = { props?: { testID?: unknown }; children?: unknown[] | null };
    const walk = (n: unknown) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) return n.forEach(walk);
      const node = n as Node;
      if (typeof node.props?.testID === 'string') order.push(node.props.testID);
      node.children?.forEach(walk);
    };
    walk(screen.toJSON());
    const at = (id: string) => order.indexOf(id);
    expect(at('edit-story')).toBeGreaterThanOrEqual(0);
    expect(at('edit-story')).toBeLessThan(at('share-email'));
    expect(at('share-email')).toBeLessThan(at('delete-story'));
  });
});

describe('text that must not clip or split mid-word', () => {
  it('the modal Cancel label has a capped text size', async () => {
    const headerLeft = modalOptions('Ask').headerLeft as (props: object) => ReactElement;
    await render(headerLeft({}));
    const max = screen.getByText('Cancel').props.maxFontSizeMultiplier as number;
    expect(max).toBeGreaterThanOrEqual(1.4);
    expect(max).toBeLessThanOrEqual(1.6);
  });

  it('display and title text cap their growth; body text stays fully scalable', async () => {
    await render(
      <>
        <Text variant="display">Mornings</Text>
        <Text variant="title">Granddaughter</Text>
        <Text variant="body">Body text</Text>
        <Text>Plain text</Text>
      </>,
    );
    // Capped, but never below the size body text reaches at the largest setting (~17 pt x 3.1).
    const sizes = { Mornings: 32, Granddaughter: 22 } as const;
    for (const [t, size] of Object.entries(sizes)) {
      const max = screen.getByText(t).props.maxFontSizeMultiplier as number;
      expect(max).toBeLessThanOrEqual(2.5);
      expect(size * max).toBeGreaterThanOrEqual(17 * 3.1);
    }
    for (const t of ['Body text', 'Plain text']) {
      expect(screen.getByText(t).props.maxFontSizeMultiplier).toBeUndefined();
    }
  });
});

describe('buttons at large text', () => {
  it('use rounded corners, not a pill, so a wrapped label stays inside the fill (G2.3)', async () => {
    const rn = jest.requireActual('react-native');
    const spy = jest.spyOn(rn, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 3 });
    await render(<Button testID="b" label="Let them help" onPress={() => {}} />);
    const flat = rn.StyleSheet.flatten(screen.getByTestId('b').props.style);
    expect(flat.borderRadius).toBeLessThan(100);
    spy.mockRestore();
  });
});

describe('US-A11Y-01: sections with an action at large text', () => {
  it('the action lines up under the title once they stack', async () => {
    mockFontScale(3);
    await render(
      <SectionHeader title="Stories" action={<Button small kind="ghost" align="end" label="Sort and filter" onPress={() => {}} />} />,
    );
    const s = StyleSheet.flatten(screen.getByRole('button', { name: 'Sort and filter' }).props.style);
    expect(s.marginLeft).toBe(-16);
    expect(s.marginRight).toBeUndefined();
  });
});
