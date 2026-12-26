import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { newKey } from '../newKey';
import { begin, closing, get, list, pause, put, remove, setSending, sweep, wipe, type Draft } from '../store';
import { useDraft, useDrafts, type DraftContent } from '../useDraft';
import { useSaveKey } from '../useSaveKey';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const content = (over: Partial<DraftContent> = {}): DraftContent => ({
  saveKey: 'k1',
  tellerProfileId: 'me',
  title: 'The kite',
  plain: 'Dad built a kite.',
  mentions: [],
  about: [{ profileId: 'dad', display: 'Dad' }],
  occurred: { from: { year: 1962 }, circa: true },
  ...over,
});
const draft = (id: string, savedAt = 1, over: Partial<DraftContent> = {}): Draft => ({ v: 1, id, savedAt, ...content(over) });
const raw = async () => [...(await AsyncStorage.getAllKeys())].sort();

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  await begin('alex');
});
afterEach(() => jest.restoreAllMocks());

describe('US-OFFLINE-02: drafts on this phone', () => {
  it('US-OFFLINE-02: come back whole, newest first, only for their own account', async () => {
    const old = draft('new:k1', 1);
    const newer = draft('memory:s1', 2, { storyTitle: 'Fishing' });
    await put('alex', old);
    await put('alex', newer);
    expect(await list('alex')).toEqual([newer, old]);
    expect(await get('alex', 'new:k1')).toEqual(old);
    expect(await list('sam')).toEqual([]);
    expect(await put('sam', old)).toBe(false);
    expect(await get('alex', 'new:none')).toBeNull();
  });

  it('US-OFFLINE-02: signing in deletes what another account left', async () => {
    await put('alex', draft('new:k1'));
    await begin('sam');
    expect(await raw()).toEqual([]);
  });

  it('US-OFFLINE-02: after signing out nothing is written, not even by a late change', async () => {
    await put('alex', draft('new:k1'));
    pause();
    const late = put('alex', draft('new:k2'));
    await wipe('alex');
    expect(await late).toBe(false);
    expect(await put('alex', draft('new:k3'))).toBe(false);
    expect(await raw()).toEqual([]);
    await begin('alex');
    expect(await put('alex', draft('new:k3'))).toBe(true);
  });

  it('US-OFFLINE-02: a write started first never lands after a remove', async () => {
    void put('alex', draft('new:k1'));
    await remove('alex', 'new:k1');
    expect(await raw()).toEqual([]);
  });

  it('US-OFFLINE-02: one that cannot be read is skipped and left alone', async () => {
    await put('alex', draft('new:k1'));
    await AsyncStorage.setItem('stories.draft.v1/alex/new:bad', '{"v":1,');
    await AsyncStorage.setItem('stories.draft.v1/alex/new:shape', '{"v":1,"id":"new:shape"}');
    expect((await list('alex')).map((d) => d.id)).toEqual(['new:k1']);
    expect(await raw()).toHaveLength(3);
  });

  it('US-SELF-07: closing keeps them out of reach; keeping the account brings them back', async () => {
    await put('alex', draft('new:k1'));
    await closing('alex', '2999-01-01T00:00:00Z');
    expect(await put('alex', draft('new:k2'))).toBe(false);
    await sweep();
    await begin('alex');
    expect((await list('alex')).map((d) => d.id)).toEqual(['new:k1']);
    // The date went too, so nothing deletes them later.
    expect(await raw()).toEqual(['stories.draft.v1/alex/new:k1']);
  });

  it('US-SELF-07: once the date has passed, opening the app deletes them', async () => {
    await put('alex', draft('new:k1'));
    await closing('alex', '2020-01-01T00:00:00Z');
    await sweep();
    expect(await raw()).toEqual([]);
  });

  it('US-SELF-07: whoever is signed in is left alone: their account may have been kept on another phone', async () => {
    await put('alex', draft('new:k1'));
    await closing('alex', '2020-01-01T00:00:00Z');
    await sweep('alex');
    await begin('alex');
    expect((await list('alex')).map((d) => d.id)).toEqual(['new:k1']);
  });

  it('US-OFFLINE-02: one being saved is not offered as unfinished until that ends', async () => {
    await put('alex', draft('new:k1'));
    const { result } = await renderHook(() => useDrafts('alex'));
    const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))));
    await settle();
    expect(result.current).toHaveLength(1);
    await act(async () => setSending('new:k1', true));
    await settle();
    expect(result.current).toEqual([]);
    await act(async () => setSending('new:k1', false));
    await settle();
    expect(result.current).toHaveLength(1);
  });

  it('US-OFFLINE-06: another story gets another key: once emptied, or written over in one go', async () => {
    const { result } = await renderHook(() => useSaveKey('k1'));
    const key = (plain: string, title = '') => result.current({ title, plain });
    expect(key('')).toBe('k1');
    expect(key('Dad built a kite for me.')).toBe('k1');
    expect(key('Dad built a kite for me. Twice.')).toBe('k1');
    expect(key('', 'The kite')).toBe('k1');
    const second = key('  ');
    expect(second).not.toBe('k1');
    expect(key('Grandma sang in the kitchen.')).toBe(second);
    expect(key('We moved to Ohio')).not.toBe(second);
  });

  it('never stops the app when the phone refuses', async () => {
    (AsyncStorage.getAllKeys as jest.Mock).mockRejectedValueOnce(new Error('disk')).mockRejectedValueOnce(new Error('disk'));
    await expect(begin('alex')).resolves.toBeUndefined();
    await expect(sweep()).resolves.toBeUndefined();
  });

  it('US-OFFLINE-06: save keys are v4 uuids, each different', () => {
    const keys = Array.from({ length: 50 }, newKey);
    for (const k of keys) expect(k).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(new Set(keys).size).toBe(50);
  });
});

describe('US-OFFLINE-02: useDraft keeps words as they are written', () => {
  const setItem = () => AsyncStorage.setItem as jest.Mock;
  const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const open = (known: Draft | null = null) => renderHook(() => useDraft('alex', 'new:k1', known));

  it('US-OFFLINE-02: after a pause, once', async () => {
    const { result } = await open();
    await act(async () => result.current.change(content({ plain: 'D' })));
    await pass(300);
    await act(async () => result.current.change(content({ plain: 'Da' })));
    await pass(300);
    expect(setItem()).not.toHaveBeenCalled();
    await pass(200);
    expect(setItem()).toHaveBeenCalledTimes(1);
    expect((await list('alex'))[0].plain).toBe('Da');
    expect(result.current.kept).toBe(true);
  });

  it('US-OFFLINE-02: at least every two seconds while someone dictates without a pause', async () => {
    const { result } = await open();
    for (let i = 0; i < 50; i += 1) {
      await act(async () => result.current.change(content({ plain: `word ${i}` })));
      await pass(100);
    }
    expect(setItem().mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('US-OFFLINE-02: at once when the app is left, or the screen closes', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    const { result, unmount } = await open();
    await act(async () => result.current.change(content({ plain: 'First' })));
    await act(async () => listen.mock.calls[0][1]('inactive'));
    expect((await list('alex'))[0].plain).toBe('First');
    await act(async () => result.current.change(content({ plain: 'Second' })));
    await unmount();
    expect((await list('alex'))[0].plain).toBe('Second');
  });

  it('US-MEDIA-01: "it had photos" stays until photos are added again, or the page is emptied', async () => {
    const known = draft('new:k1', 1, { hadPhotos: true });
    const { result } = await open(known);
    const kept = async (next: DraftContent | null) => {
      await act(async () => result.current.change(next));
      await act(async () => void (await result.current.flush()));
      return (await list('alex'))[0]?.hadPhotos;
    };
    expect(await kept(content({ plain: 'More words, no photos yet.' }))).toBe(true);
    expect(await kept(content({ hadPhotos: true }))).toBe(true);
    // Added again and taken off by the writer: there is nothing to add again.
    expect(await kept(content())).toBeUndefined();
    await kept(content({ hadPhotos: true }));
    expect(await kept(null)).toBeUndefined();
    expect(await kept(content())).toBeUndefined();
  });

  it('US-OFFLINE-02: emptied means removed; finished means gone, even after more changes', async () => {
    const { result, unmount } = await open();
    await act(async () => result.current.change(content()));
    await act(async () => void (await result.current.flush()));
    await act(async () => result.current.change(null));
    await pass(500);
    expect(await raw()).toEqual([]);
    expect(result.current.kept).toBe(false);
    await act(async () => result.current.change(content()));
    await act(async () => void (await result.current.finish()));
    await act(async () => result.current.change(content()));
    await unmount();
    await pass(3_000);
    expect(await raw()).toEqual([]);
  });

  it('US-OFFLINE-02: says when the phone refuses, and tries again', async () => {
    const { result } = await open();
    setItem().mockRejectedValueOnce(new Error('disk full'));
    await act(async () => result.current.change(content()));
    await pass(500);
    expect(result.current.failed).toBe(true);
    let kept: boolean | undefined;
    await act(async () => void (kept = await result.current.flush()));
    expect(kept).toBe(true);
    expect(result.current.failed).toBe(false);
  });

  it('US-OFFLINE-02: asking to write while a write is under way waits for it', async () => {
    const { result } = await open();
    let done: () => void = () => {};
    setItem().mockImplementationOnce(() => new Promise<void>((resolve) => (done = resolve)));
    await act(async () => result.current.change(content()));
    await pass(500);
    let kept: boolean | undefined;
    await act(async () => void result.current.flush().then((k) => (kept = k)));
    expect(kept).toBeUndefined();
    await act(async () => done());
    expect(kept).toBe(true);
  });

  it('US-OFFLINE-02: finds what was there when it is not told', async () => {
    await put('alex', draft('new:k1'));
    const { result } = await renderHook(() => useDraft('alex', 'new:k1'));
    await pass(0);
    expect(result.current.loading).toBe(false);
    expect(result.current.initial?.plain).toBe('Dad built a kite.');
  });
});
