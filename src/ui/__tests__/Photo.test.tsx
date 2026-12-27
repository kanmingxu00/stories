import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, type ViewProps } from 'react-native';

import type { PhotoImage } from '@/photos/usePhotoUrl';

import { Photo, photoLabel } from '../Photo';

jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (p: ViewProps) => <View testID="picture" {...p} /> };
});
const mockHook = jest.fn();
jest.mock('@/photos/usePhotoUrl', () => ({ usePhotoUrl: (...a: unknown[]) => mockHook(...a) }));

const photo = (over = {}) => ({ id: 'lake', caption: 'Dad and the boat', width: 1600, height: 1200, ...over });
const image = (over: Partial<PhotoImage> = {}): PhotoImage => ({
  source: { uri: 'https://photos.test/lake', headers: { Authorization: 'Bearer me' }, cacheKey: 'lake/card' },
  state: 'shown',
  attempt: 0,
  onLoad: jest.fn(),
  onError: jest.fn(),
  retry: jest.fn(),
  ...over,
});
const failed = (over = {}) => image({ source: null, state: 'failed', ...over });
const ratio = () => StyleSheet.flatten((screen.root as unknown as { props: ViewProps }).props.style)?.aspectRatio;
const mockWindow = jest.fn();
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockWindow() }));
const textScale = (fontScale: number) => mockWindow.mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
beforeEach(() => void textScale(1));

describe('US-MEDIA-04: what VoiceOver says for a photo', () => {
  it('US-MEDIA-04: its words, or that it has none', () => {
    expect(photoLabel(photo(), 1, 3)).toBe('Photo: Dad and the boat');
    expect(photoLabel(photo({ caption: '' }), 0, 3)).toBe('Photo 1 of 3, no description yet');
    expect(photoLabel(photo({ caption: '' }))).toBe('Photo, no description yet');
  });

  it('US-MEDIA-04: on the story page it is a button that says what it opens', async () => {
    mockHook.mockReturnValue(image());
    const open = jest.fn();
    await render(<Photo variant="page" photo={photo()} index={1} total={2} onPress={open} />);
    const button = screen.getByTestId('story-photo-2');
    expect(button.props).toMatchObject({ accessibilityLabel: 'Photo: Dad and the boat', accessibilityRole: 'imagebutton', accessibilityHint: 'Opens it full screen' });
    await fireEvent.press(button);
    expect(open).toHaveBeenCalled();
  });

  it('US-MEDIA-04: on a card it is silent, and in History an image with a name', async () => {
    mockHook.mockReturnValue(image());
    await render(<Photo variant="card" photo={photo()} />);
    expect(screen.queryByLabelText(/Photo/)).toBeNull();
    await render(<Photo variant="thumb" photo={photo()} />);
    expect(screen.getByRole('image', { name: 'Photo: Dad and the boat' })).toBeTruthy();
  });
});

describe('US-MEDIA-01: a photo on screen', () => {
  it('US-MEDIA-01: is kept in memory only, and tells how it went', async () => {
    const hook = image();
    mockHook.mockReturnValue(hook);
    await render(<Photo variant="card" photo={photo()} />);
    const picture = screen.getByTestId('picture');
    expect(picture.props).toMatchObject({ cachePolicy: 'memory', source: hook.source });
    await fireEvent(picture, 'load');
    await fireEvent(picture, 'error');
    expect(hook.onLoad).toHaveBeenCalled();
    expect(hook.onError).toHaveBeenCalled();
    expect(mockHook).toHaveBeenLastCalledWith('lake', 'card');
  });

  it('US-MEDIA-01: its space is there before the picture, with the photo’s own shape', async () => {
    mockHook.mockReturnValue(image({ source: null, state: 'loading' }));
    await render(<Photo variant="card" photo={photo()} />);
    expect(ratio()).toBeCloseTo(4 / 3);
    expect(screen.queryByTestId('picture')).toBeNull();
    expect(screen.queryByText(/load/)).toBeNull();
    await render(<Photo variant="card" photo={photo({ width: 3000, height: 500 })} />);
    expect(ratio()).toBeCloseTo(16 / 9);
    await render(<Photo variant="card" photo={photo({ width: 500, height: 3000 })} />);
    expect(ratio()).toBeCloseTo(3 / 4);
    await render(<Photo variant="page" photo={photo({ width: 3000, height: 500 })} />);
    expect(ratio()).toBeCloseTo(6);
    await render(<Photo variant="page" photo={photo({ width: 500, height: 3000 })} />);
    expect(ratio()).toBeCloseTo(1 / 1.4);
  });

  it('US-OFFLINE-01: one that didn’t load says so, with Try again on the story page only', async () => {
    const hook = failed();
    mockHook.mockReturnValue(hook);
    await render(<Photo variant="card" photo={photo()} />);
    expect(screen.getByText("Photo didn't load.")).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(ratio()).toBeCloseTo(4 / 3);
    await render(<Photo variant="page" photo={photo()} index={1} total={2} onPress={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again, photo 2' }));
    // The words under it are hidden from VoiceOver, so this says them.
    expect(screen.getByLabelText("Photo: Dad and the boat. It didn't load.")).toBeTruthy();
    expect(hook.retry).toHaveBeenCalled();
    expect(screen.queryByTestId('story-photo-2')).toBeNull();
  });

  it('US-A11Y-01: at the largest text the message has the room it needs', async () => {
    textScale(3);
    mockHook.mockReturnValue(failed());
    await render(<Photo variant="page" photo={photo()} onPress={jest.fn()} />);
    expect(ratio()).toBeUndefined();
  });
});
