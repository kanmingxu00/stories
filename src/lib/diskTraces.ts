import { Directory, Paths } from 'expo-file-system';

/**
 * What iPhone and the app's own tools leave on the phone's disk that nobody
 * chose to keep there (US-PRIVACY-11).
 *
 * iOS writes every request made with `fetch`, and its answer, to
 * Library/Caches/<app>/Cache.db and fsCachedData: sign-in tokens, email codes
 * and the words of stories. It does so whatever Cache-Control says, on the
 * request or the answer. An installed app switches that off before its first
 * request (modules/no-url-cache). Expo Go can't be given native code, so there
 * the files are deleted instead. Deleted while the app runs, they don't come
 * back until it is started again: iOS goes on writing to files that no longer
 * have a name, and those are gone when the app ends. That works once iOS has
 * opened them, which it may do only with the first request, so they are looked
 * for again after every answer. An installed app has none to find.
 */

const URL_CACHE = /^(Cache\.db.*|fsCachedData)$/;

/**
 * A copy or book being shared, pictures being added. In the app's own cache
 * folder, except that in Expo Go the printer and the photo picker use the one
 * all projects share. Clearing it there takes other projects' files with it.
 */
const WORKING_FOLDERS = ['save-copy', 'book-photos', 'Print', 'ImagePicker', 'ImageManipulator'];

/** A download that hadn't finished when the app was closed. */
const DOWNLOAD = /^CFNetworkDownload_/;

type Entry = ReturnType<Directory['list']>[number];

/** What is in a folder. Nothing, if it isn't there or the app may not look. */
function inside(...path: ConstructorParameters<typeof Directory>): Entry[] {
  try {
    return new Directory(...path).list();
  } catch {
    return [];
  }
}

function remove(entries: Entry[]) {
  for (const entry of entries) {
    try {
      entry.delete();
    } catch {
      // Gone already, or it can't be: the others still must go.
    }
  }
}

/** The app's home folder on iPhone, which in Expo Go is far above `Paths.cache`. Null on other phones. */
function home(): string | null {
  return /^(.*?)\/Library\/Caches(\/|$)/.exec(Paths.cache.uri)?.[1] ?? null;
}

/** Deletes what iOS kept of requests and answers. Safe at any moment. */
export function forgetRequests(): void {
  const at = home();
  if (!at) return;
  for (const folder of inside(`${at}/Library/Caches`))
    if (folder instanceof Directory) remove(inside(folder).filter((entry) => URL_CACHE.test(entry.name)));
}

/** How long after an answer. iOS makes its files at once and fills them a little later. */
const SOON_MS = 2_000;
let due: ReturnType<typeof setTimeout> | undefined;

/** `fetch`, with what iOS kept of it deleted soon after it ends, however it ends. */
export function forgetAfter(send: typeof fetch): typeof fetch {
  return async (input, init) => {
    try {
      return await send(input, init);
    } finally {
      due ??= setTimeout(() => {
        due = undefined;
        forgetRequests();
      }, SOON_MS);
    }
  };
}

/**
 * That, and files the app was working on. Only when nothing can be in use:
 * before the app has opened, or once someone has signed out.
 */
export function forgetTraces(): void {
  forgetRequests();
  const working = (entry: Entry) => WORKING_FOLDERS.includes(entry.name);
  remove(inside(Paths.cache).filter(working));
  const at = home();
  if (!at) return;
  remove(inside(`${at}/Library/Caches`).filter(working));
  remove(inside(`${at}/tmp`).filter((entry) => DOWNLOAD.test(entry.name)));
}
