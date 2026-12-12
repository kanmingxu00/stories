import { fireEvent, render, screen } from '@testing-library/react-native';

import GiveProfileScreen from '@/app/person/[id]/give';

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: '00000000-0000-4000-8000-000000000002' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/api/hooks', () => ({
  useProfile: () => ({
    isPending: false,
    error: null,
    data: { id: '00000000-0000-4000-8000-000000000002', name: 'Walter Rivera', label: 'Dad' },
  }),
  useOfferProfile: () => ({ mutateAsync: jest.fn(async () => {}), error: null, isPending: false }),
}));

describe('Give sheet (US-CLAIM-06, US-CLAIM-01)', () => {
  it('opens with the keyboard on the email, its only required field', async () => {
    await render(<GiveProfileScreen />);
    expect(screen.getByTestId('give-email').props.autoFocus).toBe(true);
  });

  it('names the hand-over without a pronoun and offers Dad or someone to look after him', async () => {
    await render(<GiveProfileScreen />);
    expect(screen.getAllByText("Hand over Dad's page").length).toBeGreaterThan(0);
    expect(screen.queryByText(/their profile|themselves|Someone else/)).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Someone to look after Dad' }));
    expect(screen.getByRole('tab', { name: 'Someone to look after Dad' })).toBeSelected();
  });
});
