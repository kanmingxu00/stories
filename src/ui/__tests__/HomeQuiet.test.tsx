import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, Text, type AlertButton } from 'react-native';

import type { ProfileDetail } from '@/api/contract';
import PersonSettingsScreen from '@/app/person/[id]/settings';
import { HomeQuiet } from '@/ui/HomeQuiet';

const mockQuiet: { current: string[] | undefined } = { current: [] };
const mockMutate = jest.fn();
const mockState: { current: { isPending: boolean; error: Error | null } } = { current: { isPending: false, error: null } };
jest.mock('@/api/hooks', () => ({
  useHomeQuiet: () => ({ data: mockQuiet.current }),
  useSetHomeQuiet: () => ({ mutate: (args: unknown) => mockMutate(args), ...mockState.current }),
  useProfile: () => ({ data: mockPage(), isPending: false, error: null, refetch: jest.fn() }),
}));
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ id: 'june' }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
/** The other sections have their own tests; here, only the order. */
function MockSection({ name }: { name: string }) {
  return <Text testID="section">{name}</Text>;
}
jest.mock('@/ui/Remembered', () => ({ RememberControl: () => null }));
jest.mock('@/ui/PageSettings', () => ({
  settingsTitle: () => 'Settings',
  SettingsLeaveGuard: ({ children }: { children: unknown }) => children,
  WhatYouCallThem: () => <MockSection name="what you call them" />,
  ChangeFace: () => <MockSection name="photo" />,
  NameAndNote: () => <MockSection name="name and note" />,
  WhoLooksAfter: () => null,
  HandOver: () => null,
}));

const page = (over: Partial<ProfileDetail> = {}) => ({ id: 'june', name: 'June Rivera', label: 'Grandma', isSelf: false, ...over }) as ProfileDetail;
const mockPage = page;

let alert: jest.SpyInstance;
beforeEach(() => {
  mockQuiet.current = [];
  mockMutate.mockReset();
  mockState.current = { isPending: false, error: null };
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => alert.mockRestore());

describe('US-RESURF-04: "Don\'t bring up Grandma on Home"', () => {
  it('US-RESURF-04: asks first, says who sees it, and does it', async () => {
    await render(<HomeQuiet profile={page()} />);
    expect(screen.queryByText(/doesn't bring up/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: "Don't bring up Grandma on Home" }));
    const [title, body, buttons] = alert.mock.calls[0] as [string, string, AlertButton[]];
    expect(title).toBe("Don't bring up Grandma on Home?");
    expect(body).toBe(
      "Home won't ask about Grandma or bring back older stories. New stories still show, and only you see this change.",
    );
    expect(buttons.map((b) => b.text)).toEqual(['Cancel', "Don't bring up"]);
    expect(mockMutate).not.toHaveBeenCalled();
    buttons[1].onPress!();
    expect(mockMutate).toHaveBeenCalledWith({ profileId: 'june', quiet: true });
  });

  it('US-RESURF-04: when Home is quiet it says so, and one tap undoes it', async () => {
    mockQuiet.current = ['june'];
    await render(<HomeQuiet profile={page({ label: null })} />);
    expect(screen.getByText("Home doesn't bring up June Rivera.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Bring up June Rivera again' }));
    expect(alert).not.toHaveBeenCalled();
    expect(mockMutate).toHaveBeenCalledWith({ profileId: 'june', quiet: false });
  });

  it('US-RESURF-04: is in the page’s Settings, right after what you call them', async () => {
    await render(<PersonSettingsScreen />);
    const order = screen.getAllByText(/what you call them|on Home|^photo$|name and note/).map((n) => n.props.children);
    expect(order).toEqual(['what you call them', "Don't bring up Grandma on Home", 'photo', 'name and note']);
  });

  it('US-RESURF-04: nothing on my own page, or while the choice isn’t known', async () => {
    const view = await render(<HomeQuiet profile={page({ isSelf: true })} />);
    expect(screen.toJSON()).toBeNull();
    mockQuiet.current = undefined;
    await view.rerender(<HomeQuiet profile={page()} />);
    expect(screen.toJSON()).toBeNull();
  });

  it('US-RESURF-04: waits while it saves, and says why it couldn’t', async () => {
    mockState.current = { isPending: true, error: null };
    const view = await render(<HomeQuiet profile={page()} />);
    expect(screen.getByTestId('home-quiet-on')).toBeDisabled();
    mockState.current = { isPending: false, error: new Error("Can't reach the server. Check your connection.") };
    await view.rerender(<HomeQuiet profile={page()} />);
    expect(screen.getByText("Can't reach the server. Check your connection.")).toBeOnTheScreen();
    expect(screen.getByTestId('home-quiet-on')).toBeEnabled();
  });
});
