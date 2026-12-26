import { forgetAfter, forgetRequests, forgetTraces } from '../diskTraces';

/** Every file on the phone, by address. A folder is there while something is in it. */
const mockDisk = new Set<string>();
/** Folders iOS or Expo Go won't let the app look into, and files it won't delete. */
const mockRefused = new Set<string>();
let mockCache = '';

jest.mock('expo-file-system', () => {
  const under = (dir: string) => [...mockDisk].filter((f) => f.startsWith(`${dir}/`));
  class Entry {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri).replace(/\/$/, '')).join('/');
    }
    get name() {
      return this.uri.split('/').pop()!;
    }
    get exists() {
      return mockDisk.has(this.uri) || under(this.uri).length > 0;
    }
    delete() {
      if (mockRefused.has(this.uri) || !this.exists) throw new Error('Unable to delete');
      for (const f of under(this.uri)) mockDisk.delete(f);
      mockDisk.delete(this.uri);
    }
  }
  class File extends Entry {}
  class Directory extends Entry {
    list() {
      if (mockRefused.has(this.uri) || !this.exists) throw new Error('Missing permission');
      const names = new Set(under(this.uri).map((f) => f.slice(this.uri.length + 1).split('/')[0]));
      return [...names].map((n) => (mockDisk.has(`${this.uri}/${n}`) ? new File(this.uri, n) : new Directory(this.uri, n)));
    }
  }
  return {
    Directory,
    File,
    Paths: {
      get cache() {
        return new Directory(mockCache);
      },
    },
  };
});

const HOME = 'file:///data/Application/A1';
const CACHES = `${HOME}/Library/Caches`;
const SCOPED = `${CACHES}/ExponentExperienceData/@anonymous/stories-1`;

const has = (...files: string[]) => files.forEach((f) => mockDisk.add(f));
const left = () => [...mockDisk].sort();
const urlCache = (app: string) => [`${CACHES}/${app}/Cache.db`, `${CACHES}/${app}/Cache.db-wal`, `${CACHES}/${app}/Cache.db-shm`, `${CACHES}/${app}/fsCachedData/77AF`];

beforeEach(() => {
  mockDisk.clear();
  mockRefused.clear();
  mockCache = `${CACHES}/`;
});

describe("US-PRIVACY-11: what iOS keeps of the app's requests", () => {
  it.each([
    ['the installed app', 'com.example.stories', `${CACHES}/`],
    ['Expo Go, where the app has a folder of its own further down', 'host.exp.Exponent', `${SCOPED}/`],
  ])('goes, in %s', (_, app, cache) => {
    mockCache = cache;
    // Expo Go refuses a look at the folder that holds every project's own.
    mockRefused.add(`${CACHES}/ExponentExperienceData`);
    has(...urlCache(app));
    forgetRequests();
    expect(left()).toEqual([]);
  });

  it('nothing else goes with it: a photo being added or a file being shared is still needed', () => {
    const inUse = [`${CACHES}/ImageManipulator/a.jpg`, `${CACHES}/com.example.stories/com.apple.metal/x`, `${CACHES}/save-copy/Stories.html`, `${HOME}/tmp/CFNetworkDownload_1.tmp`].sort();
    has(...inUse, ...urlCache('com.example.stories'));
    forgetRequests();
    expect(left()).toEqual(inUse);
  });

  it('one file that will not go does not save the others', () => {
    const files = urlCache('com.example.stories');
    has(...files);
    mockRefused.add(files[0]);
    expect(() => forgetRequests()).not.toThrow();
    expect(left()).toEqual([files[0]]);
  });

  it('a phone with no such place, or a new app with nothing in it, is fine', () => {
    expect(() => forgetTraces()).not.toThrow();
    mockCache = 'file:///data/user/0/com.example.stories/cache/';
    has('file:///data/user/0/com.example.stories/cache/Cache.db');
    expect(() => forgetRequests()).not.toThrow();
    expect(left()).toHaveLength(1);
  });
});

describe('US-PRIVACY-11: a phone where iOS starts its file only with the first request', () => {
  const answer = new Response('{}');
  const [db] = urlCache('com.example.stories');
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('forgets soon after an answer, and after a request that failed or was stopped', async () => {
    const send = jest.fn(async () => {
      has(db);
      return answer;
    });
    const init = { signal: new AbortController().signal };
    expect(await forgetAfter(send)('http://localhost/x', init)).toBe(answer);
    expect(send).toHaveBeenCalledWith('http://localhost/x', init);
    jest.advanceTimersByTime(2_000);
    expect(left()).toEqual([]);

    const lost = new TypeError('Network request failed');
    send.mockImplementation(async () => {
      has(db);
      throw lost;
    });
    await expect(forgetAfter(send)('http://localhost/x')).rejects.toBe(lost);
    jest.advanceTimersByTime(2_000);
    expect(left()).toEqual([]);
  });

  it('many answers at once are one look, and a steady stream does not put it off', async () => {
    const send = forgetAfter(async () => answer);
    has(db);
    for (let n = 0; n < 5; n++) {
      await send('http://localhost/x');
      expect(jest.getTimerCount()).toBeLessThanOrEqual(1);
      jest.advanceTimersByTime(500);
    }
    expect(left()).toEqual([]);
  });
});

describe('US-PRIVACY-11: files the app was working on when it was closed', () => {
  // Where the libraries really put them: in Expo Go the photo picker and the
  // printer use the folder all projects share, and the rest the app's own.
  it.each([
    ['the installed app', CACHES],
    ['Expo Go', SCOPED],
  ])('go when it opens again or someone signs out, in %s', (_, own) => {
    mockCache = `${own}/`;
    const kept = [`${HOME}/Documents/RCTAsyncLocalStorage/manifest.json`, `${own}/else/kept`, `${CACHES}/com.hackemist.SDImageCache/icon`, `${HOME}/tmp/other`];
    has(
      ...kept,
      `${CACHES}/ImagePicker/a.heic`,
      `${CACHES}/Print/Walter's stories.pdf`,
      `${own}/save-copy/Stories.html`,
      `${own}/book-photos/1.jpg`,
      `${own}/ImageManipulator/b.jpg`,
      // A photo or story that was still arriving.
      `${HOME}/tmp/CFNetworkDownload_1.tmp`,
      ...urlCache('com.example.stories'),
    );
    forgetTraces();
    expect(left()).toEqual(kept.sort());
  });
});
