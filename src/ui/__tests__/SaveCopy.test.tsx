import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import SaveCopyScreen from '@/app/save-copy';
import { SaveFileError } from '@/ui/saveFile';

const mockBack = jest.fn();
const mockSave = jest.fn();
const mockApi = { me: jest.fn(), listProfiles: jest.fn(), listStories: jest.fn() };

jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), canGoBack: () => true, replace: jest.fn() },
  Stack: { Screen: (p: { options: { headerLeft?: () => unknown } }) => p.options.headerLeft?.() ?? null },
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ api: mockApi }) }));
jest.mock('@/ui/saveFile', () => ({
  SaveFileError: class extends Error {
    problem: string;
    constructor(why: string) {
      super(why);
      this.problem = why;
    }
  },
  saveFile: (...args: unknown[]) => mockSave(...args),
}));

const say = AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock;
const button = () => screen.getByTestId('make-copy');
// Not waiting for the tap's own work, which some tests hold back.
const make = () =>
  act(async () => {
    void fireEvent.press(button());
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.me.mockResolvedValue({ id: 'a', displayName: 'Alex', email: 'alex@example.com', selfProfileId: 'me' });
  mockApi.listProfiles.mockResolvedValue([]);
  mockApi.listStories.mockResolvedValue({ items: [], nextCursor: null });
  mockSave.mockReset().mockResolvedValue(undefined);
});

describe('US-EXPORT-01: Save a copy', () => {
  it('says what is in it, what is not, and that it cannot be taken back, before anything is made', async () => {
    await render(<SaveCopyScreen />);
    expect(screen.getByRole('header', { name: 'Save a copy' })).toBeOnTheScreen();
    for (const line of [
      'Every story you can read, and the people you look after, in one file. It opens in any web browser, without Stories.',
      'Deleted stories and earlier versions of a story.',
      "Anyone's email, what you call people, and who each story is shared with.",
      "Photos. A person's book has them, if you look after that person.",
      'Anyone who has the file can read it, so keep it somewhere safe.',
      "It can include stories shared with you. A saved copy can't be taken back.",
    ]) {
      expect(screen.getByText(line)).toBeOnTheScreen();
    }
    expect(screen.getByRole('header', { name: "What isn't in it" })).toBeOnTheScreen();
    expect(button()).toHaveTextContent('Make my copy');
    expect(mockApi.listStories).not.toHaveBeenCalled();
    expect(screen.queryByText(/forever|backup/i)).toBeNull();
  });

  it('makes the file, hands it over, and says so once the sheet is closed', async () => {
    let close!: () => void;
    mockSave.mockImplementation(() => new Promise<void>((done) => (close = done)));
    await render(<SaveCopyScreen />);
    await make();
    expect(button()).toBeDisabled();
    expect(button()).toHaveTextContent('Gathering your stories…');
    expect(mockSave).toHaveBeenCalledTimes(1);
    const [name, html] = mockSave.mock.calls[0];
    expect(name).toMatch(/^Stories copy \d{4}-\d\d-\d\d\.html$/);
    expect(html).toContain('No stories yet.');
    expect(screen.queryByTestId('copy-made')).toBeNull();
    // The sheet has VoiceOver's attention while it is open.
    expect(say).not.toHaveBeenCalled();

    await act(async () => close());
    expect(screen.getByTestId('copy-made')).toHaveTextContent("Your copy was made. If you didn't save it, you can make it again.");
    expect(button()).toHaveTextContent('Make it again');
    // Nothing is left to cancel: the top button says Done too.
    expect(screen.getAllByRole('button', { name: 'Done' })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    await fireEvent.press(screen.getByTestId('copy-done'));
    expect(mockBack).toHaveBeenCalled();
  });

  it('US-OFFLINE-01: a failure part way saves nothing, says so aloud, and can be tried again', async () => {
    mockApi.listStories.mockResolvedValueOnce({ items: [], nextCursor: { k: 1, id: 'x' } }).mockRejectedValueOnce(new Error('offline'));
    await render(<SaveCopyScreen />);
    await make();
    const line = "Couldn't gather your stories. Check your connection. Nothing was saved.";
    expect(screen.getByText(line)).toBeOnTheScreen();
    expect(say).toHaveBeenCalledWith(line, { queue: true });
    expect(mockSave).not.toHaveBeenCalled();
    expect(button()).toHaveTextContent('Try again');
    await make();
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(line)).toBeNull();
    expect(screen.getByTestId('copy-made')).toBeOnTheScreen();
  });

  it.each([
    ['write', "Couldn't make the file. Your phone may be out of space."],
    ['unavailable', "Sharing isn't available on this device."],
    ['share', "Couldn't open the sharing choices. Nothing was saved."],
  ] as const)('says what went wrong with the file (%s)', async (problem, line) => {
    mockSave.mockRejectedValue(new SaveFileError(problem));
    await render(<SaveCopyScreen />);
    await make();
    expect(screen.getByText(line)).toBeOnTheScreen();
    expect(button()).toHaveTextContent('Try again');
    expect(screen.queryByTestId('copy-made')).toBeNull();
  });

  it('never opens the sheet from a screen that was closed', async () => {
    let answer!: (page: unknown) => void;
    mockApi.listStories.mockImplementation(() => new Promise((done) => (answer = done)));
    const page = await render(<SaveCopyScreen />);
    await make();
    await page.unmount();
    await act(async () => answer({ items: [], nextCursor: { k: 1, id: 'x' } }));
    expect(mockApi.listStories).toHaveBeenCalledTimes(1);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('tells the file maker when the screen was closed', async () => {
    const page = await render(<SaveCopyScreen />);
    await make();
    const isClosed = mockSave.mock.calls[0][2] as () => boolean;
    expect(isClosed()).toBe(false);
    await page.unmount();
    expect(isClosed()).toBe(true);
  });
});
