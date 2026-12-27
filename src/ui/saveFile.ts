import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** unavailable: this device can't share. write: the file couldn't be written. share: the share sheet didn't open. */
export type SaveProblem = 'unavailable' | 'write' | 'share';

export class SaveFileError extends Error {
  constructor(public problem: SaveProblem) {
    super(`The file wasn't saved: ${problem}`);
    this.name = 'SaveFileError';
  }
}

/** Removing something that may be gone already never matters to whoever asked. */
function remove(entry: File | Directory) {
  try {
    if (entry.exists) entry.delete();
  } catch {
    // Nothing more can be done; the next file made clears this folder first.
  }
}

/**
 * Hands an HTML file to the share sheet ("Save to Files", AirDrop, Mail…) and
 * resolves when the sheet closes, saved or not: iOS doesn't say. The app keeps
 * no copy of its own, whatever happens.
 */
export async function saveFile(name: string, html: string, isCancelled: () => boolean = () => false): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new SaveFileError('unavailable');
  const dir = new Directory(Paths.cache, 'save-copy');
  try {
    let uri: string;
    try {
      // Also clears one left behind when the app was closed while sharing.
      if (dir.exists) dir.delete();
      dir.create();
      const file = new File(dir, name);
      file.create();
      await file.write(html);
      uri = file.uri;
    } catch {
      throw new SaveFileError('write');
    }
    if (isCancelled()) return;
    await Sharing.shareAsync(uri, { mimeType: 'text/html', UTI: 'public.html', dialogTitle: 'Save a copy' }).catch(() => {
      throw new SaveFileError('share');
    });
  } finally {
    remove(dir);
  }
}

/** Gives a file the app made the name people will see when they share it. Returns where it is; the old place if it can't be. */
export function nameFile(uri: string, name: string): string {
  try {
    const file = new File(uri);
    // One left behind when the app was closed while sharing would be in the way.
    remove(new File(file.parentDirectory, name));
    file.rename(name);
    return file.uri;
  } catch {
    return uri;
  }
}

/** Removes a file the app made for sharing, such as a printed book. */
export function forgetFile(uri: string): void {
  remove(new File(uri));
}
