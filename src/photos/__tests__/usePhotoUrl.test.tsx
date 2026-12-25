import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/api/ApiProvider';
import { ApiError, type AuthApi, type PhotoSize, type StoriesApi } from '@/api/contract';

import { usePhotoUrl } from '../usePhotoUrl';

// US-MEDIA-02: links stop working after 5 minutes; pictures on screen don't blank.
notifyManager.setScheduler(queueMicrotask);
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const MINUTE = 60_000;

type Wanted = { id: string; size: PhotoSize }[];
let made = 0;
const everyLink = async (wanted: Wanted) => Object.fromEntries(wanted.map((w) => [`${w.id}/${w.size}`, `https://photos.test/${w.id}/${w.size}?n=${++made}`]));

function setup(photoUrls: jest.Mock = jest.fn(everyLink)) {
  made = 0;
  const client = new QueryClient();
  const api = { photoUrls } as unknown as StoriesApi;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ApiProvider value={{ api, auth: {} as AuthApi }}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  const show = async (id = 'lake', size: PhotoSize = 'card') =>
    (await renderHook((p: { id: string; size: PhotoSize }) => usePhotoUrl(p.id, p.size), { wrapper, initialProps: { id, size } }));
  return { client, photoUrls, show, wrapper };
}
const link = (n: number, id = 'lake') => ({ uri: `https://photos.test/${id}/card?n=${n}`, cacheKey: `${id}/card` });

describe('US-MEDIA-02: links for photos', () => {
  it('US-MEDIA-02: forty photos on screen ask once, and the same one twice only once', async () => {
    const { photoUrls, wrapper } = setup();
    const ids = Array.from({ length: 40 }, (_, n) => `p${n % 39}`);
    const { result } = await renderHook(() => ids.map((id) => usePhotoUrl(id, 'card')), { wrapper });
    await wait(20);
    expect(photoUrls).toHaveBeenCalledTimes(1);
    expect(photoUrls.mock.calls[0][0]).toHaveLength(39);
    expect(result.current.every((p) => p.source)).toBe(true);
  });

  it('US-MEDIA-02: more than a hundred go in several requests', async () => {
    const { photoUrls, wrapper } = setup();
    await renderHook(() => Array.from({ length: 150 }, (_, n) => `p${n}`).map((id) => usePhotoUrl(id, 'card')), { wrapper });
    await wait(20);
    expect(photoUrls.mock.calls.map(([w]) => w.length)).toEqual([100, 50]);
  });

  it('US-MEDIA-02: a photo that can’t be opened has failed, whatever the reason', async () => {
    const { show } = setup(jest.fn(async () => ({})));
    const { result } = await show();
    expect(result.current).toMatchObject({ source: null, state: 'loading' });
    await wait(20);
    expect(result.current).toMatchObject({ source: null, state: 'failed' });
  });

  it('US-OFFLINE-01: with no signal it fails after one more try, and Try again asks again', async () => {
    const photoUrls = jest.fn().mockRejectedValue(new ApiError('network', 'x'));
    const { show } = setup(photoUrls);
    const { result } = await show();
    await wait(5_000);
    expect(photoUrls).toHaveBeenCalledTimes(2);
    expect(result.current.state).toBe('failed');
    photoUrls.mockImplementation(everyLink);
    await act(async () => result.current.retry());
    await wait(20);
    expect(result.current).toMatchObject({ source: link(1), state: 'loading' });
    await act(async () => result.current.onLoad());
    expect(result.current.state).toBe('shown');
  });

  it('US-MEDIA-02: coming back later, the old link is not tried while a new one is fetched', async () => {
    const { show } = setup();
    const first = await show();
    await wait(20);
    expect(first.result.current.source).toEqual(link(1));
    await first.unmount();
    await wait(4.5 * MINUTE);
    const { result } = await show();
    expect(result.current).toMatchObject({ source: null, state: 'loading' });
    await wait(20);
    expect(result.current.source).toEqual(link(2));
  });

  it('US-MEDIA-02: a picture on screen stays, with the link that drew it, while links are renewed', async () => {
    const { client, show } = setup();
    const { result } = await show();
    await wait(20);
    await act(async () => result.current.onLoad());
    await act(async () => void client.invalidateQueries({ queryKey: ['photo'] }));
    expect(result.current).toMatchObject({ source: link(1), state: 'shown' });
    await wait(20);
    expect(result.current).toMatchObject({ source: link(1), state: 'shown' });
  });

  it('US-MEDIA-02: it stays with no signal too', async () => {
    const { client, photoUrls, show } = setup();
    const { result } = await show();
    await wait(20);
    await act(async () => result.current.onLoad());
    photoUrls.mockRejectedValue(new ApiError('network', 'x'));
    await act(async () => void client.invalidateQueries({ queryKey: ['photo'] }));
    await wait(5_000);
    expect(result.current).toMatchObject({ source: link(1), state: 'shown' });
  });

  it('US-MEDIA-02: it goes when the server says it can’t be opened any more', async () => {
    const { client, photoUrls, show } = setup();
    const { result } = await show();
    await wait(20);
    await act(async () => result.current.onLoad());
    photoUrls.mockResolvedValue({});
    await act(async () => void client.invalidateQueries({ queryKey: ['photo'] }));
    await wait(20);
    expect(result.current).toMatchObject({ source: null, state: 'failed' });
    // Shared again: a new link, never the first one.
    photoUrls.mockImplementation(everyLink);
    await act(async () => result.current.retry());
    await wait(20);
    expect(result.current.source).toEqual(link(2));
  });

  it('US-MEDIA-02: a picture that fails gets one new link, then says so until links are asked for again', async () => {
    const { photoUrls, show } = setup();
    const { result } = await show();
    await wait(20);
    await act(async () => result.current.onError());
    expect(result.current.source).toBeNull();
    await wait(20);
    expect(result.current.source).toEqual(link(2));
    await act(async () => result.current.onError());
    await wait(1_000);
    expect(photoUrls).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ source: null, state: 'failed' });
    await act(async () => result.current.retry());
    await wait(20);
    expect(result.current).toMatchObject({ source: link(3), state: 'loading' });
  });

  it('US-MEDIA-03: another photo in the same place never shows the one before', async () => {
    const { show } = setup();
    const { result, rerender } = await show();
    await wait(20);
    await act(async () => result.current.onLoad());
    await rerender({ id: 'porch', size: 'card' });
    expect(result.current).toMatchObject({ source: null, state: 'loading' });
    await wait(20);
    expect(result.current.source).toEqual(link(2, 'porch'));
  });
});
