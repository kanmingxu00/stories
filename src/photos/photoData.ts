import { Directory, File, Paths } from 'expo-file-system';

import type { StoriesApi } from '@/api/contract';
import { inTime } from '@/domain/inTime';
import { forgetFile } from '@/ui/saveFile';

let count = 0;

/** An empty place for one picture. Also clears one left behind when the app was closed half way. */
function place(): File {
  const dir = new Directory(Paths.cache, 'book-photos');
  if (dir.exists) dir.delete();
  dir.create({ idempotent: true });
  return new File(dir, `${++count}.jpg`);
}

/**
 * Not `fetch`: on iPhone that stores the picture, and the request with the
 * account's sign-in, in the app's cache on disk, where they stay. A download
 * task in a *foreground* session has no such cache (the default one is handed
 * to the system to finish). The picture is a file only until it has been read.
 */
async function load(api: Pick<StoriesApi, 'photoRequest'>, id: string, signal: AbortSignal): Promise<string> {
  const { uri, headers } = await api.photoRequest(id, 'card');
  if (signal.aborted) throw new Error('Stopped.');
  const file = place();
  try {
    await File.createDownloadTask(uri, file, { headers, sessionType: 'foreground', signal }).downloadAsync();
    const picture = await file.base64();
    // How every JPEG starts: FF D8 FF.
    if (!picture.startsWith('/9j/')) throw new Error('That is not a photo.');
    return `data:image/jpeg;base64,${picture}`;
  } finally {
    forgetFile(file.uri);
  }
}

/**
 * A photo as a data: address, to put the picture itself inside a document. The
 * request for it carries the account's own sign-in (US-MEDIA-02), so neither
 * its address nor its headers may go anywhere but the download. Tried twice,
 * for 20 seconds each, unless `stop` says nobody wants it any more.
 */
export async function photoData(api: Pick<StoriesApi, 'photoRequest'>, id: string, stop: AbortSignal): Promise<string> {
  const attempt = () => inTime((signal) => load(api, id, signal), stop);
  try {
    return await attempt();
  } catch (e) {
    if (stop.aborted) throw e;
    return attempt();
  }
}
