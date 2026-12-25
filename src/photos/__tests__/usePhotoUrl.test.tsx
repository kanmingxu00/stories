import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/api/ApiProvider';
import { ApiError, type AuthApi, type PhotoSize, type StoriesApi } from '@/api/contract';

import { usePhotoUrl } from '../usePhotoUrl';

// US-MEDIA-02: an old request is never tried; pictures on screen don't blank.
notifyManager.setScheduler(queueMicrotask);
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const MINUTE = 60_000;

let made = 0;
/** Each one with a newer sign-in. */
const newest = async (id: string, size: PhotoSize) => {
  await new Promise((r) => setTimeout(r, 10));
  return { uri: `https://photos.test/${id}/${size}`, headers: { Authorization: `Bearer ${++made}` } };
};

function setup(photoRequest: jest.Mock = jest.fn(newest)) {
  made = 0;
  const client = new QueryClient();
  const api = { photoRequest } as unknown as StoriesApi;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ApiProvider value={{ api, auth: {} as AuthApi }}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  const show = async (id = 'lake', size: PhotoSize = 'card') =>
    (await renderHook((p: { id: string; size: PhotoSize }) => usePhotoUrl(p.id, p.size), { wrapper, initialProps: { id, size } }));
  return { client, photoRequest, show, wrapper };
}
const request = (n: number, id = 'lake') => ({ uri: `https://photos.test/${id}/card`, headers: { Authorization: `Bearer ${n}` }, cacheKey: `${id}/card` });

describe('US-MEDIA-02: opening photos', () => {
  it('US-MEDIA-02: the same photo twice on screen is asked about once', async () => {
    const { photoRequest, wrapper } = setup();
    const { result } = await renderHook(() => ['a', 'b', 'a'].map((id) => usePhotoUrl(id, 'card')), { wrapper });
    await wait(20);
    expect(photoRequest.mock.calls).toEqual([['a', 'card'], ['b', 'card']]);
    expect(result.current.every((p) => p.source)).toBe(true);
  });

  it('US-OFFLINE-01: with no signal it fails after one more try, and Try again asks again', async () => {
    const photoRequest = jest.fn().mockRejectedValue(new ApiError('network', 'x'));
    const { show } = setup(photoRequest);
    const { result } = await show();
    await wait(5_000);
    expect(photoRequest).toHaveBeenCalledTimes(2);
    expect(result.current.state).toBe('failed');
    photoRequest.mockImplementation(newest);
    await act(async () => result.current.retry());
    await wait(20);
    expect(result.current).toMatchObject({ source: request(1), state: 'loading' });
    await act(async () => result.current.onLoad());
    expect(result.current.state).toBe('shown');
  });

  it('US-MEDIA-02: coming back later, the old sign-in is not tried while a new one is fetched', async () => {
    const { show } = setup();
    const first = await show();
    await wait(20);
    expect(first.result.current.source).toEqual(request(1));
    await first.unmount();
    await wait(1.5 * MINUTE);
    const { result } = await show();
    expect(result.current).toMatchObject({ source: null, state: 'loading' });
    await wait(20);
    expect(result.current.source).toEqual(request(2));
  });

  it('US-MEDIA-02: a picture on screen stays, with the request that drew it, while sign-ins are renewed', async () => {
    const { client, show } = setup();
    const { result } = await show();
    await wait(20);
    await act(async () => result.current.onLoad());
    await act(async () => void client.invalidateQueries({ queryKey: ['photo'] }));
    expect(result.current).toMatchObject({ source: request(1), state: 'shown' });
    await wait(20);
    expect(result.current).toMatchObject({ source: request(1), state: 'shown' });
  });

  it('US-MEDIA-02: it stays with no signal too', async () => {
    const { client, photoRequest, show } = setup();
    const { result } = await show();
    await wait(20);
    await act(async () => result.current.onLoad());
    photoRequest.mockRejectedValue(new ApiError('network', 'x'));
    await act(async () => void client.invalidateQueries({ queryKey: ['photo'] }));
    await wait(5_000);
    expect(result.current).toMatchObject({ source: request(1), state: 'shown' });
  });

  it('US-MEDIA-02: a picture that fails gets one new request, then says so until Try again', async () => {
    const { photoRequest, show } = setup();
    const { result } = await show();
    await wait(20);
    await act(async () => result.current.onError());
    expect(result.current.source).toBeNull();
    await wait(20);
    expect(result.current.source).toEqual(request(2));
    await act(async () => result.current.onError());
    await wait(1_000);
    expect(photoRequest).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ source: null, state: 'failed' });
    await act(async () => result.current.retry());
    await wait(20);
    expect(result.current).toMatchObject({ source: request(3), state: 'loading' });
  });

  it('US-MEDIA-02: the second try is a new image, even when the answer is at once and the same', async () => {
    const same = { uri: 'https://photos.test/lake/card', headers: { Authorization: 'Bearer me' } };
    const { show } = setup(jest.fn(async () => same));
    const { result } = await show();
    await wait(20);
    const first = result.current.attempt;
    await act(async () => result.current.onError());
    await wait(20);
    expect(result.current).toMatchObject({ source: same, state: 'loading' });
    expect(result.current.attempt).not.toBe(first);
    const second = result.current.attempt;
    await act(async () => result.current.onLoad());
    expect(result.current).toMatchObject({ state: 'shown', attempt: second });
  });

  it('US-MEDIA-03: another photo in the same place never shows the one before', async () => {
    const { show } = setup();
    const { result, rerender } = await show();
    await wait(20);
    await act(async () => result.current.onLoad());
    await rerender({ id: 'porch', size: 'card' });
    expect(result.current).toMatchObject({ source: null, state: 'loading' });
    await wait(20);
    expect(result.current.source).toEqual(request(2, 'porch'));
  });
});
