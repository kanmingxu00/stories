import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import type { AccountClosure } from '@/api/contract';
import CloseAccountScreen from '@/app/close-account';
import YouScreen from '@/app/(tabs)/you';
import { useUnsavedPeople, useUnsavedPhotos, useUnsavedWords } from '@/drafts/unsaved';

const mockPush = jest.fn();
const mockRequest = jest.fn();
const mockErase = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', displayName: 'Alex Rivera', email: 'alex@example.com', selfProfileId: 'me' }),
}));
jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ auth: { signOut: jest.fn() } }) }));
jest.mock('@/ui/Waiting', () => ({ WaitingList: () => null }));

let mockClosure: AccountClosure;
jest.mock('@/api/hooks', () => ({
  useMe: () => ({ data: undefined, refetch: jest.fn() }),
  useWaiting: () => ({ data: undefined, refetch: jest.fn() }),
  useProfiles: () => ({ data: [], isPending: false, refetch: jest.fn() }),
  useAccountClosure: () => ({ data: mockClosure, error: null, isPending: false, refetch: jest.fn() }),
  useRequestAccountClosure: () => ({ mutate: (eraseOwn: boolean) => mockRequest(eraseOwn), error: null, isPending: false }),
  useErasePage: () => ({ mutate: (id: string) => mockErase(id), error: null, isPending: false }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockClosure = { needsHome: [] };
});

describe('US-SELF-07 closing an account', () => {
  it('You offers a quiet way to close the account', async () => {
    await render(<YouScreen />);
    expect(screen.queryByText("Closing your account isn't built yet.")).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Close my account' }));
    expect(mockPush).toHaveBeenCalledWith('/close-account');
  });

  it('lists a page that needs a home, with its choices, and blocks closing until it has one', async () => {
    mockClosure = {
      needsHome: [{ profileId: 'june', name: 'Grandma', isSelf: false, offerPending: false }],
    };
    await render(<CloseAccountScreen />);
    expect(screen.getByText('Grandma')).toBeOnTheScreen();
    const close = screen.getByTestId('close-account-confirm');
    expect(close).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: "Hand over Grandma's page" }));
    expect(mockPush).toHaveBeenCalledWith('/person/june/give');

    const alert = jest.spyOn(Alert, 'alert');
    await fireEvent.press(screen.getByRole('button', { name: "Erase Grandma's page" }));
    const [title, body, buttons] = alert.mock.calls[0];
    expect(title).toBe("Erase Grandma's page?");
    // CL-1: says exactly what the server does; a story that names someone else stays.
    expect(body).toBe(
      'Stories only you can see that are just about Grandma are erased now, for everyone in Stories. ' +
        'Any other story stays, with Grandma in it as a name only.',
    );
    buttons!.find((b) => b.text === 'Yes, erase')!.onPress!();
    expect(mockErase).toHaveBeenCalledWith('june');
    alert.mockRestore();
  });

  it('asks for a helper, not a hand-over, for your own page', async () => {
    mockClosure = { needsHome: [{ profileId: 'me', name: 'Alex Rivera', isSelf: true, offerPending: false }] };
    await render(<CloseAccountScreen />);
    expect(screen.queryByRole('button', { name: /Hand over/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ask someone to help with your page' }));
    expect(mockPush).toHaveBeenCalledWith('/person/me/settings');
  });

  it('AC-4: your own page is erased only when the account closes, never now', async () => {
    mockClosure = { needsHome: [{ profileId: 'me', name: 'Alex Rivera', isSelf: true, offerPending: false }] };
    await render(<CloseAccountScreen />);
    const close = screen.getByTestId('close-account-confirm');
    expect(close).toBeDisabled();

    const alert = jest.spyOn(Alert, 'alert');
    await fireEvent.press(screen.getByRole('button', { name: 'Erase your page when your account closes' }));
    const [title, body, buttons] = alert.mock.calls[0];
    expect(title).toBe('Erase your page when your account closes?');
    expect(body).toMatch(/^Nothing is erased now\./);
    expect(body).toMatch(/If you keep your account, your page stays\./);
    await act(async () => buttons!.find((b) => b.text === 'Yes, when it closes')!.onPress!());
    expect(mockErase).not.toHaveBeenCalled();
    expect(screen.getByText('Your page is erased when your account closes.')).toBeOnTheScreen();
    expect(close).not.toBeDisabled();

    await fireEvent.press(close);
    alert.mock.calls[1][2]!.find((b) => b.text === 'Yes, close my account')!.onPress!();
    expect(mockRequest).toHaveBeenCalledWith(true);
    alert.mockRestore();
  });

  it('CL-6: section headings are headers for VoiceOver', async () => {
    mockClosure = { needsHome: [{ profileId: 'june', name: 'Grandma', isSelf: false, offerPending: false }] };
    await render(<CloseAccountScreen />);
    for (const name of ['What stays', 'What goes', 'These pages need a home first']) {
      expect(screen.getByRole('header', { name })).toBeOnTheScreen();
    }
  });

  it('CL-3: says that waiting offers and requests end at once, and how others see you', async () => {
    await render(<CloseAccountScreen />);
    expect(screen.getByText(/Right away, anything waiting for an answer, to or from you, ends/)).toBeOnTheScreen();
    expect(screen.getByText(/others see you as Someone/)).toBeOnTheScreen();
  });

  it('closes only after a final confirmation once every page has a home', async () => {
    await render(<CloseAccountScreen />);
    const close = screen.getByTestId('close-account-confirm');
    expect(close).not.toBeDisabled();
    const alert = jest.spyOn(Alert, 'alert');
    await fireEvent.press(close);
    expect(mockRequest).not.toHaveBeenCalled();
    const [title, body, buttons] = alert.mock.calls[0];
    expect(title).toBe('Close your account?');
    expect(body).toMatch(/14 days/);
    buttons!.find((b) => b.text === 'Yes, close my account')!.onPress!();
    expect(mockRequest).toHaveBeenCalledWith(false);
    alert.mockRestore();
  });

  it('US-SELF-07: says first that what is open and not on the phone is lost, since closing takes it off the screen', async () => {
    const Open = (has: { photos?: boolean; words?: boolean; people?: boolean }) => {
      useUnsavedPeople(!!has.people);
      useUnsavedPhotos(!!has.photos);
      useUnsavedWords(!!has.words);
      return <CloseAccountScreen />;
    };
    await render(<Open />);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const asked = async (has: { photos?: boolean; words?: boolean; people?: boolean } = {}) => {
      await screen.rerender(<Open {...has} />);
      await fireEvent.press(screen.getByTestId('close-account-confirm'));
      return alert.mock.calls.at(-1)![1];
    };
    const plain = await asked();
    expect(plain).not.toMatch(/lost/);
    const PHOTOS = "Photos you've added or changed but not saved are lost right away.";
    expect(await asked({ photos: true })).toBe(`${plain} ${PHOTOS}`);
    expect(await asked({ photos: true, words: true })).toBe(`${plain} The story this phone couldn't keep a copy of is lost right away. ${PHOTOS}`);
    expect(await asked({ words: true })).toBe(`${plain} The story this phone couldn't keep a copy of is lost right away.`);
    expect(await asked({ people: true })).toBe(`${plain} Your choice of people for a story isn't kept.`);
    alert.mockRestore();
  });

  it('US-EXPORT-04: offers a copy first, since a closing account can’t make one', async () => {
    await render(<CloseAccountScreen />);
    expect(screen.getByText("Save a copy first if you want one. While your account is closing, you can't.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Save a copy' }));
    expect(mockPush).toHaveBeenCalledWith('/save-copy');
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('never promises anything about backups or "forever"', async () => {
    await render(<CloseAccountScreen />);
    expect(screen.queryByText(/forever|backup/i)).toBeNull();
  });
});
