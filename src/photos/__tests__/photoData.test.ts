import type { PhotoRequest, PhotoSize } from '@/api/contract';

import { photoData } from '../photoData';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2, 3, 250]);

/** What is on the phone, by path. */
const mockDisk = new Map<string, Buffer | null>();
type Asked = { url: string; to: string; options: { headers: Record<string, string>; sessionType: string; signal: AbortSignal } };
const mockAsked: Asked[] = [];
/** What the server sends: a picture, an error, or nothing for as long as it is waited for. */
let mockAnswer: (url: string) => Promise<Buffer>;

jest.mock('expo-file-system', () => {
  class Entry {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get exists() {
      return mockDisk.has(this.uri);
    }
    create() {
      mockDisk.set(this.uri, null);
    }
    delete() {
      if (!this.exists) throw new Error('not there');
      for (const path of [...mockDisk.keys()]) if (path === this.uri || path.startsWith(`${this.uri}/`)) mockDisk.delete(path);
    }
    async base64() {
      return mockDisk.get(this.uri)!.toString('base64');
    }
    static createDownloadTask(url: string, to: Entry, options: Asked['options']) {
      return {
        downloadAsync: async () => {
          mockAsked.push({ url, to: to.uri, options });
          const stopped = new Promise<never>((_, reject) => options.signal.addEventListener('abort', () => reject(new Error('aborted'))));
          mockDisk.set(to.uri, await Promise.race([mockAnswer(url), stopped]));
          return to;
        },
      };
    }
  }
  return { Directory: Entry, File: Entry, Paths: { cache: { uri: 'file:///cache' } } };
});
jest.mock('expo-sharing', () => ({}));

const files = () => [...mockDisk.entries()].filter(([, bytes]) => bytes !== null);
const mockFetch = jest.fn();
const realFetch = globalThis.fetch;

let n = 0;
const photoRequest = jest.fn(
  async (id: string, size: PhotoSize): Promise<PhotoRequest> => ({ uri: `http://localhost/${id}/${size}.jpg`, headers: { Authorization: `Bearer token-${++n}` } }),
);
const open = () => new AbortController().signal;

beforeEach(() => {
  n = 0;
  jest.clearAllMocks();
  mockDisk.clear();
  mockAsked.length = 0;
  mockAnswer = async () => JPEG;
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});
afterEach(() => jest.useRealTimers());
afterAll(() => {
  globalThis.fetch = realFetch;
});

describe('US-MEDIA-02: a photo as part of a document', () => {
  it('is asked for as the signed-in person, and comes back as the picture alone', async () => {
    const src = await photoData({ photoRequest }, 'p1', open());
    expect(photoRequest).toHaveBeenCalledWith('p1', 'card');
    expect(mockAsked).toEqual([expect.objectContaining({ url: 'http://localhost/p1/card.jpg' })]);
    expect(mockAsked[0].options.headers).toEqual({ Authorization: 'Bearer token-1' });
    expect(src).toBe(`data:image/jpeg;base64,${JPEG.toString('base64')}`);
  });

  it('US-PRIVACY-10: leaves neither the picture nor the sign-in on the phone', async () => {
    await photoData({ photoRequest }, 'p1', open());
    expect(files()).toEqual([]);
    // fetch, and a download in the default (background) session, both write to the phone's disk.
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockAsked[0].options.sessionType).toBe('foreground');
  });

  it('clears away one left behind when the app was closed half way', async () => {
    await photoData({ photoRequest }, 'p1', open());
    const folder = mockAsked[0].to.replace(/\/[^/]+$/, '');
    mockDisk.set(folder, null).set(`${folder}/left.jpg`, JPEG);
    await photoData({ photoRequest }, 'p2', open());
    expect(files()).toEqual([]);
  });

  it('is tried once more, with a new request', async () => {
    let tries = 0;
    mockAnswer = async () => {
      if (++tries === 1) throw new Error('offline');
      return JPEG;
    };
    await photoData({ photoRequest }, 'p1', open());
    expect(mockAsked.map((a) => a.options.headers.Authorization)).toEqual(['Bearer token-1', 'Bearer token-2']);
  });

  it.each([
    ['a refusal', async () => Promise.reject(new Error('server returned HTTP 400'))],
    ['something that is not a photo', async () => Buffer.from('{"error":"no"}')],
  ])('%s twice is a failure, and nothing is kept', async (_, answer) => {
    mockAnswer = answer;
    await expect(photoData({ photoRequest }, 'p1', open())).rejects.toThrow();
    expect(mockAsked).toHaveLength(2);
    expect(files()).toEqual([]);
  });

  it('US-OFFLINE-01: a server that never answers is given up on, twice, and the download stopped', async () => {
    jest.useFakeTimers();
    mockAnswer = () => new Promise(() => undefined);
    const got = photoData({ photoRequest }, 'p1', open()).then(
      () => 'picture',
      () => 'gave up',
    );
    await jest.advanceTimersByTimeAsync(41_000);
    await expect(Promise.race([got, Promise.resolve('waiting')])).resolves.toBe('gave up');
    expect(mockAsked.map((a) => a.options.signal.aborted)).toEqual([true, true]);
  });

  it('stops at once when nobody wants it any more, and does not try again', async () => {
    const stop = new AbortController();
    mockAnswer = () => new Promise(() => undefined);
    const got = photoData({ photoRequest }, 'p1', stop.signal);
    got.catch(() => undefined);
    await new Promise((done) => setImmediate(done));
    stop.abort();
    await expect(got).rejects.toThrow();
    expect(mockAsked).toHaveLength(1);
    expect(mockAsked[0].options.signal.aborted).toBe(true);
  });
});
