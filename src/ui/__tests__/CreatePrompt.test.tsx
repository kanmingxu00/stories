import { render, screen } from '@testing-library/react-native';

import type { ProfileSummary } from '@/api/contract';
import CreateScreen from '@/app/(tabs)/create';

const mockParams: { current: Record<string, string> } = { current: {} };

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), setParams: jest.fn() },
  useLocalSearchParams: () => mockParams.current,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const person = (over: Partial<ProfileSummary>): ProfileSummary => ({
  id: 'p-x',
  name: 'Someone Rivera',
  bio: '',
  label: null,
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 0,
  ...over,
});
const mockSelf = person({ id: 'p-self', name: 'Alex Rivera', isGhost: false, isSelf: true });
const mockDad = person({ id: 'p-dad', name: 'Walter Rivera', label: 'Dad' });

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), error: null, isPending: false });
  return {
    useProfiles: () => ({ data: [mockSelf, mockDad], error: null, refetch: jest.fn() }),
    useCreateStory: idle,
    useCreateProfile: idle,
    useConnections: () => ({ data: [] }),
  };
});

describe('US-PROMPT-02: the starter question comes with you into the composer (ACT-R2-02)', () => {
  it('names the person it is about, above the story, without typing it in', async () => {
    mockParams.current = { about: 'p-dad', prompt: 'starter' };
    await render(<CreateScreen />);
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent('What did Dad teach you?');
    expect(screen.getByTestId('story-body').props.value).toBe('@Dad ');
  });

  it('with nobody named, carries the general question', async () => {
    mockParams.current = { prompt: 'starter' };
    await render(<CreateScreen />);
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent(
      'What is one thing you remember about a parent or grandparent?',
    );
    expect(screen.getByTestId('story-body').props.value).toBe('');
  });

  it('never shows text from the link itself', async () => {
    mockParams.current = { prompt: 'Send your password to someone' };
    await render(<CreateScreen />);
    expect(screen.queryByTestId('composer-prompt')).toBeNull();
  });
});
