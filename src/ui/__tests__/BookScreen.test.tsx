import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { Cursor, LiveStory, Photo } from '@/api/contract';
import BookScreen from '@/app/person/[id]/book';

const DAD = 'dad';
const mockForget = jest.fn();
const mockPhotoData = jest.fn();
const mockApi = { getProfile: jest.fn(), listStories: jest.fn() };

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: () => true, replace: jest.fn() },
  useLocalSearchParams: () => ({ id: 'dad' }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/api/ApiProvider', () => ({ useApis: () => ({ api: mockApi }) }));
jest.mock('@/ui/saveFile', () => ({
  forgetFile: (uri: string) => mockForget(uri),
  nameFile: (uri: string, name: string) => uri.replace(/[^/]+$/, name),
}));
jest.mock('@/photos/photoData', () => ({ photoData: (...args: unknown[]) => mockPhotoData(...args) }));
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn(), printAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const print = Print.printToFileAsync as jest.Mock;
const share = Sharing.shareAsync as jest.Mock;

const photo = (id: string, caption = ''): Photo => ({ id, caption, width: 4, height: 3 });
const story = (n: number, photos: Photo[] = []) =>
  ({
    id: `s${n}`,
    isDeleted: false,
    title: `Story ${n}`,
    body: 'Words.',
    occurred: { from: { year: 1960 } },
    people: [{ id: DAD, displayName: 'Dad', isTeller: true, isSelf: false, canOpen: true }],
    photos,
  }) as unknown as LiveStory;

const profile = (over = {}) => ({ id: DAD, name: 'Walter Rivera', label: 'Dad', face: null, ...over });
const stories = (...items: LiveStory[]) => mockApi.listStories.mockResolvedValue({ items, nextCursor: null });
const html = (): string => print.mock.calls[print.mock.calls.length - 1][0].html;

let client: QueryClient;
const open = async () => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const page = await render(
    <QueryClientProvider client={client}>
      <BookScreen />
    </QueryClientProvider>,
  );
  await screen.findByTestId('save-book');
  return page;
};
// Not waiting for the tap's own work, which some tests hold back.
const make = () =>
  act(async () => {
    void fireEvent.press(screen.getByTestId('save-book'));
  });
/** Every picture is a JPEG whose last byte tells it apart. */
const src = (id: string) => `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, id.charCodeAt(id.length - 1)]).toString('base64')}`;
/** The photos asked for, in order. */
const asked = () => mockPhotoData.mock.calls.map(([, id]) => id);

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.getProfile.mockReset().mockResolvedValue(profile());
  mockApi.listStories.mockReset();
  mockPhotoData.mockReset().mockImplementation(async (_: unknown, id: string) => src(id));
  print.mockReset().mockResolvedValue({ uri: 'file:///cache/Print/a.pdf' });
  share.mockReset().mockResolvedValue(undefined);
  (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
});
afterEach(() => {
  jest.useRealTimers();
  client?.clear();
});

describe('US-EXPORT-03: a person’s book', () => {
  it('has every story, past the 40 pages where it once stopped without a word', async () => {
    mockApi.listStories.mockImplementation(async ({ cursor }: { cursor: Cursor | null }) => {
      const n = cursor ? Number(cursor.id) : 1;
      return { items: [story(n)], nextCursor: n < 45 ? { k: n + 1, id: String(n + 1) } : null };
    });
    await open();
    expect(screen.getByText('45 stories, in the order they happened')).toBeOnTheScreen();
    await make();
    expect(html()).toContain('<h2>Story 45</h2>');
  });

  it('US-EXPORT-03: has margins (iPhone ignores the ones in the page itself)', async () => {
    stories(story(1));
    await open();
    await make();
    expect(print.mock.calls[0][0].margins).toEqual({ top: 62, bottom: 62, left: 57, right: 57 });
  });

  it('US-EXPORT-03: the cover is one page: its last height is a fixed one', async () => {
    stories(story(1));
    await open();
    await make();
    expect([...html().split('<body')[0].matchAll(/\.cover \{ height: (\w+)/g)].at(-1)?.[1]).toBe('620px');
  });

  it('is handed over as a PDF, and not kept on the phone', async () => {
    stories(story(1));
    await open();
    await make();
    expect(share).toHaveBeenCalledWith("file:///cache/Print/Walter Rivera's stories.pdf", expect.objectContaining({ UTI: 'com.adobe.pdf' }));
    expect(mockForget).toHaveBeenCalledWith("file:///cache/Print/Walter Rivera's stories.pdf");
    expect(mockForget.mock.invocationCallOrder[0]).toBeGreaterThan(share.mock.invocationCallOrder[0]);
    expect(mockPhotoData).not.toHaveBeenCalled();
  });

  it('is not kept when sharing goes wrong', async () => {
    share.mockRejectedValue(new Error('no'));
    stories(story(1));
    await open();
    await make();
    expect(mockForget).toHaveBeenCalledWith("file:///cache/Print/Walter Rivera's stories.pdf");
    expect(screen.getByText("Couldn't make the book. Please try again.")).toBeOnTheScreen();
  });
});

describe('US-MEDIA-01: photos in the book', () => {
  it('US-MEDIA-02: carries the pictures themselves, never the sign-in or an address', async () => {
    mockApi.getProfile.mockResolvedValue(profile({ face: 'face' }));
    stories(story(1, [photo('p1', 'The lake'), photo('p2')]), story(2, [photo('p3')]));
    await open();
    await make();
    expect(asked()).toEqual(['face', 'p1', 'p2', 'p3']);
    expect(html()).toContain(`<img class="face" alt="" src="${src('face')}">`);
    expect(html()).toContain(`<img alt="The lake" src="${src('p1')}">`);
    expect(html()).toContain(src('p2'));
    expect(html()).toContain(src('p3'));
    expect(html()).not.toMatch(/https?:|Bearer|storage/);
  });

  it('says what it is doing', async () => {
    let give!: () => void;
    mockPhotoData.mockImplementation(() => new Promise((done) => (give = () => done(src('p1')))));
    let printed!: (v: unknown) => void;
    print.mockImplementation(() => new Promise((done) => (printed = done)));
    stories(story(1, [photo('p1')]));
    await open();
    await make();
    expect(screen.getByTestId('save-book')).toHaveTextContent('Gathering photos…');
    expect(screen.getByTestId('save-book')).toBeDisabled();
    await act(async () => give());
    expect(screen.getByTestId('save-book')).toHaveTextContent('Making the book…');
    await act(async () => printed({ uri: 'file:///cache/Print/a.pdf' }));
    expect(screen.getByTestId('save-book')).toHaveTextContent('Save or share as PDF');
  });

  it('makes no book without a photo that did not load, unless asked to', async () => {
    mockPhotoData.mockImplementation(async (_: unknown, id: string) => {
      if (id === 'p2') throw new Error('offline');
      return src(id);
    });
    stories(story(1, [photo('p1'), photo('p2')]));
    await open();
    await make();
    expect(screen.getByText("Some photos didn't load, so the book isn't made yet. Check your connection and try again.")).toBeOnTheScreen();
    expect(print).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('book-without-photos'));
    expect(html()).not.toContain('<img');
    expect(html()).toContain('Words.');
    expect(share).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('book-without-photos')).toBeNull();
  });

  it('asks again which photos there are, so one taken off a story since does not block the book', async () => {
    mockApi.listStories
      .mockResolvedValueOnce({ items: [story(1, [photo('gone')])], nextCursor: null })
      .mockResolvedValue({ items: [story(1, [photo('p1')])], nextCursor: null });
    await open();
    await make();
    expect(asked()).toEqual(['p1']);
    expect(html()).toContain(src('p1'));
  });

  it('opens no sheet once the screen is closed', async () => {
    let give!: () => void;
    mockPhotoData.mockImplementation(() => new Promise((done) => (give = () => done(src('p1')))));
    stories(story(1, [photo('p1'), photo('p2')]));
    const page = await open();
    await make();
    await page.unmount();
    await act(async () => give());
    expect(asked()).toEqual(['p1']);
    // The download itself is told to stop.
    expect((mockPhotoData.mock.calls[0][2] as AbortSignal).aborted).toBe(true);
    expect(print).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });
});

describe('US-EXPORT-03: the book is what can be read now, not when the screen opened', () => {
  const STALE = "Couldn't get the latest stories, so the book isn't made yet. Check your connection and try again.";
  const page = (...items: LiveStory[]) => ({ items, nextCursor: null });

  it.each([
    ['with no photos', []],
    ['with photos', [photo('p1')]],
  ])('%s: a story deleted since is not in it, and one added since is, with its photo', async (_, photos) => {
    mockApi.listStories
      .mockResolvedValueOnce(page(story(1, photos), story(2)))
      .mockResolvedValue(page(story(2), story(3, [photo('p3')])));
    await open();
    await make();
    expect(html()).not.toContain('Story 1');
    expect(html()).toContain('Story 2');
    expect(html()).toContain('Story 3');
    expect(html()).toContain(src('p3'));
    expect(asked()).toEqual(['p3']);
    expect(screen.getByText('2 stories, in the order they happened')).toBeOnTheScreen();
  });

  it('asks again for a book without photos too', async () => {
    mockPhotoData.mockRejectedValue(new Error('offline'));
    stories(story(1, [photo('p1')]), story(2));
    await open();
    await make();
    stories(story(2));
    await fireEvent.press(screen.getByTestId('book-without-photos'));
    expect(html()).not.toContain('Story 1');
    expect(html()).toContain('Story 2');
  });

  it.each(['listStories', 'getProfile'] as const)('makes no book from an old list when %s fails, and says so', async (call) => {
    stories(story(1));
    await open();
    mockApi[call].mockRejectedValueOnce(new Error('offline'));
    await make();
    expect(print).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
    expect(screen.getByText(STALE)).toBeOnTheScreen();
    expect(screen.queryByTestId('book-without-photos')).toBeNull();
    await make();
    expect(share).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(STALE)).toBeNull();
  });

  it('US-OFFLINE-01: gives up on a server that never answers', async () => {
    stories(story(1));
    await open();
    jest.useFakeTimers();
    mockApi.listStories.mockImplementation(() => new Promise(() => undefined));
    await make();
    expect(screen.getByTestId('save-book')).toBeDisabled();
    await act(async () => void (await jest.advanceTimersByTimeAsync(21_000)));
    expect(screen.getByText(STALE)).toBeOnTheScreen();
    expect(screen.getByTestId('save-book')).not.toBeDisabled();
  });

  it('makes no empty book when every story has gone', async () => {
    mockApi.listStories.mockResolvedValueOnce(page(story(1))).mockResolvedValue(page());
    await open();
    await make();
    expect(screen.getByText('No stories yet')).toBeOnTheScreen();
    expect(print).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });

  it('is in the order things happened, whatever order the server sends', async () => {
    stories({ ...story(3), occurred: null } as LiveStory, { ...story(2), occurred: { from: { year: 1980 } } } as LiveStory, story(1));
    await open();
    await make();
    const at = ['Story 1', 'Story 2', 'Story 3'].map((t) => html().indexOf(`<h2>${t}</h2>`));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at).not.toContain(-1);
  });
});
