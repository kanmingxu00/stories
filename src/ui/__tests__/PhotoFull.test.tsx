import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { Story } from '@/api/contract';
import PhotoScreen from '@/app/story/[id]/photo';
import type { PhotoImage } from '@/photos/usePhotoUrl';

// One photo, full screen (spec-photos 3.3).

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);
const mockN: { current: string | undefined } = { current: '2' };
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), canGoBack: () => mockCanGoBack(), replace: (to: unknown) => mockReplace(to) },
  useLocalSearchParams: () => ({ id: 's1', n: mockN.current }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 50, bottom: 34, left: 0, right: 0 }) }));
const mockBar = jest.fn((_p: object) => null);
jest.mock('expo-status-bar', () => ({ StatusBar: (p: object) => mockBar(p) }));
jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (p: object) => <View testID="picture" {...p} /> };
});
const mockStory: { current: object } = { current: {} };
jest.mock('@/api/hooks', () => ({ useStory: () => mockStory.current }));
const mockPhotos: Record<string, Partial<PhotoImage>> = {};
const mockRetry = jest.fn();
jest.mock('@/photos/usePhotoUrl', () => ({
  usePhotoUrl: (id: string, size: string) => ({
    source: { uri: `${id}/${size}` }, state: 'shown', attempt: 0, onLoad: jest.fn(), onError: jest.fn(), retry: mockRetry, ...mockPhotos[size],
  }),
}));

const photos = [
  { id: 'p1', caption: '', width: 1600, height: 1200 },
  { id: 'p2', caption: 'Grandma and Ray on the porch', width: 1200, height: 1600 },
];
const has = (over: object) => ({ isPending: false, data: { id: 's1', isDeleted: false, photos, ...over } as unknown as Story });
const failed = { source: null, state: 'failed' as const };
const pictures = () => screen.queryAllByTestId('picture');

beforeEach(() => {
  jest.clearAllMocks();
  mockCanGoBack.mockReturnValue(true);
  mockN.current = '2';
  mockStory.current = has({});
  delete mockPhotos.card;
  delete mockPhotos.full;
});

describe('US-MEDIA-01: a photo full screen', () => {
  it('US-MEDIA-01: the sharp file is drawn over the one already here, whole, and only in memory', async () => {
    await render(<PhotoScreen />);
    expect(pictures().map((p) => p.props.source.uri)).toEqual(['p2/card', 'p2/full']);
    for (const p of pictures()) expect(p.props).toMatchObject({ cachePolicy: 'memory', contentFit: 'contain' });
    // Zoomed in it must not be a blur; a placeholder would be kept on disk.
    expect(pictures()[1].props.allowDownscaling).toBe(false);
    expect(pictures()[1].props.placeholder).toBeUndefined();
    const zoom = screen.getByTestId('photo-zoom').props;
    expect(zoom).toMatchObject({ maximumZoomScale: 4, minimumZoomScale: 1, centerContent: true });
  });

  it('US-MEDIA-04: has its words, read once, on black in both colour schemes', async () => {
    await render(<PhotoScreen />);
    expect(screen.getByRole('image', { name: 'Photo: Grandma and Ray on the porch' })).toBeTruthy();
    expect(screen.queryByText('Grandma and Ray on the porch')).toBeNull();
    expect(screen.getByText('Grandma and Ray on the porch', { includeHiddenElements: true })).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByTestId('photo-screen').props.style).backgroundColor).toBe('#000000');
    expect(mockBar).toHaveBeenCalledWith(expect.objectContaining({ style: 'light' }));
  });

  it('US-MEDIA-04: one with no words says which it is, and shows no empty box', async () => {
    mockN.current = '1';
    await render(<PhotoScreen />);
    expect(screen.getByRole('image', { name: 'Photo 1 of 2, no description yet' })).toBeTruthy();
    expect(screen.queryByTestId('photo-words', { includeHiddenElements: true })).toBeNull();
  });

  it('US-A11Y-01: Close is easy to hit and goes back', async () => {
    await render(<PhotoScreen />);
    const close = screen.getByRole('button', { name: 'Close' });
    expect(close.props.testID).toBe('modal-cancel');
    const { minHeight, minWidth } = StyleSheet.flatten(close.props.style);
    expect([minHeight, minWidth]).toEqual([44, 44]);
    await fireEvent.press(close);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

describe('US-OFFLINE-01: when a file does not load', () => {
  it('US-OFFLINE-01: only the sharp one: the other stays and nothing is said', async () => {
    mockPhotos.full = failed;
    await render(<PhotoScreen />);
    expect(pictures().map((p) => p.props.source.uri)).toEqual(['p2/card']);
    expect(screen.queryByText(/load/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('US-OFFLINE-01: both: says so, with its words still readable, and can try again', async () => {
    mockPhotos.full = failed;
    mockPhotos.card = failed;
    await render(<PhotoScreen />);
    expect(screen.getByText("Photo didn't load.")).toBeTruthy();
    expect(screen.getByText('Grandma and Ray on the porch')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(mockRetry).toHaveBeenCalled();
  });
});

describe('US-MEDIA-02: it opens only what the story shows', () => {
  it.each([
    ['a number past the last', '3', has({})],
    ['no number', undefined, has({})],
    ['nonsense', 'x', has({})],
    ['zero', '0', has({})],
    ['a story deleted meanwhile', '2', has({ isDeleted: true, photos: [] })],
    ['a story that can’t be opened', '2', { isPending: false, data: undefined }],
  ] as const)('US-MEDIA-02: %s goes back', async (_what, n, story) => {
    mockN.current = n;
    mockStory.current = story;
    await render(<PhotoScreen />);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(pictures()).toEqual([]);
  });

  it('US-MEDIA-02: opened by a link, with nothing behind it, it goes to the story', async () => {
    mockCanGoBack.mockReturnValue(false);
    mockN.current = '9';
    await render(<PhotoScreen />);
    expect(mockReplace).toHaveBeenCalledWith('/story/s1');
  });

  it('US-MEDIA-02: waits while the story loads', async () => {
    mockStory.current = { isPending: true, data: undefined };
    await render(<PhotoScreen />);
    expect(mockBack).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
  });
});
