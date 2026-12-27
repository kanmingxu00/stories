import { AuthRetryableFetchError, StorageApiError, type SupabaseClient } from '@supabase/supabase-js';

import type { StoryDraft } from '../contract';
import { createSupabaseApi, toApiError } from '../supabase';

// US-MEDIA-01/02: what the app sends to Storage and to the server for photos.

function setup() {
  const rpc = jest.fn((fn: string, _args: Record<string, unknown>) => {
    const answer = Promise.resolve({ data: fn === 'start_photo' ? 'p1' : 'ok', error: null });
    return Object.assign(answer, { abortSignal: () => answer });
  });
  const upload = jest.fn(async (..._: unknown[]): Promise<{ error: Error | null }> => ({ error: null }));
  const getSession = jest.fn();
  const getPublicUrl = (path: string) => ({ data: { publicUrl: `https://stories.test/storage/v1/object/public/photos/${path}` } });
  const from = jest.fn(() => ({ upload, getPublicUrl }));
  const api = createSupabaseApi({ schema: () => ({ rpc }), storage: { from }, auth: { getSession } } as unknown as SupabaseClient);
  return { api, rpc, upload, getSession, from };
}
const card = new ArrayBuffer(1);
const full = new ArrayBuffer(2);
const story: StoryDraft = { tellerProfileId: 't', title: '', body: 'b', occurred: null };

describe('US-MEDIA-01: uploading a photo', () => {
  it('US-MEDIA-01: starts it, then sends both files; a face has one', async () => {
    const { api, rpc, upload, from } = setup();
    expect(await api.uploadPhoto({ width: 4, height: 3, card, full })).toBe('p1');
    expect(rpc).toHaveBeenCalledWith('start_photo', { p_width: 4, p_height: 3 });
    expect(from).toHaveBeenCalledWith('photos');
    const options = { contentType: 'image/jpeg', cacheControl: '0' };
    expect(upload.mock.calls).toEqual([['p1/card.jpg', card, options], ['p1/full.jpg', full, options]]);
    upload.mockClear();
    await api.uploadPhoto({ width: 4, height: 3, card, full: null });
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('US-OFFLINE-01: no signal, and no answer within a minute, both say so, and the second file isn’t sent late', async () => {
    const { api, upload } = setup();
    upload.mockResolvedValueOnce({ error: Object.assign(new Error('The request timed out.'), { name: 'StorageUnknownError' }) });
    await expect(api.uploadPhoto({ width: 4, height: 3, card, full })).rejects.toMatchObject({ kind: 'network' });

    jest.useFakeTimers();
    let answer = (_: { error: null }) => undefined as void;
    upload.mockClear();
    upload.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    const outcome = api.uploadPhoto({ width: 4, height: 3, card, full }).catch((e) => e.kind);
    await jest.advanceTimersByTimeAsync(59_000);
    expect(upload).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1_500);
    expect(await outcome).toBe('network');
    answer({ error: null });
    await jest.advanceTimersByTimeAsync(10);
    expect(upload).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('US-MEDIA-01: a file Storage refuses is not called a connection problem', () => {
    expect(toApiError(new StorageApiError('new row violates row-level security policy', 400, '403')).kind).toBe('unknown');
  });
});

describe('US-MEDIA-02: opening a photo', () => {
  it('US-MEDIA-02: asks for the file itself with one’s own sign-in, never for a link that works without it', async () => {
    const { api, getSession } = setup();
    getSession.mockResolvedValue({ data: { session: { access_token: 'mine' } }, error: null });
    expect(await api.photoRequest('a', 'full')).toEqual({
      uri: 'https://stories.test/storage/v1/object/authenticated/photos/a/full.jpg',
      headers: { Authorization: 'Bearer mine' },
    });
  });

  it('US-OFFLINE-01: a sign-in that can’t be renewed for want of signal is a connection problem', async () => {
    const { api, getSession } = setup();
    getSession.mockResolvedValueOnce({ data: { session: null }, error: new AuthRetryableFetchError('Network request failed', 0) });
    await expect(api.photoRequest('a', 'card')).rejects.toMatchObject({ kind: 'network' });
    getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    await expect(api.photoRequest('a', 'card')).rejects.toMatchObject({ kind: 'unauthenticated' });
  });
});

describe('US-MEDIA-03: saving with photos', () => {
  const photos = [{ id: 'p1', caption: 'x' }];
  it.each([
    ['a story', 'create_story', (api: ReturnType<typeof setup>['api'], d: StoryDraft) => api.createStory(d)],
    ['a memory', 'add_memory', (api: ReturnType<typeof setup>['api'], d: StoryDraft) => api.createStory({ ...d, replyTo: 's' })],
    ['an edit', 'edit_story', (api: ReturnType<typeof setup>['api'], d: StoryDraft) => api.editStory('s', d)],
  ])('US-MEDIA-03: %s sends its photos, an empty list to take them off, and nothing to leave them alone', async (_, fn, save) => {
    const { api, rpc } = setup();
    const sent = async (d: StoryDraft) => {
      rpc.mockClear();
      await save(api, d);
      expect(rpc.mock.calls[0][0]).toBe(fn);
      return rpc.mock.calls[0][1];
    };
    expect(await sent({ ...story, photos })).toMatchObject({ p_photos: photos });
    expect(await sent({ ...story, photos: [] })).toMatchObject({ p_photos: [] });
    expect(await sent(story)).not.toHaveProperty('p_photos');
  });
});
