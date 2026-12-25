import type { StoriesApi } from '@/api/contract';

/** Characters a call can take as arguments at once; the picture is turned into text this much at a time. */
const CHUNK = 0x8000;

function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += CHUNK) text += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(text);
}

async function load(api: Pick<StoriesApi, 'photoRequest'>, id: string): Promise<string> {
  const { uri, headers } = await api.photoRequest(id, 'card');
  const response = await fetch(uri, { headers });
  if (!response.ok) throw new Error('That photo could not be opened.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('That is not a photo.');
  return `data:image/jpeg;base64,${toBase64(bytes)}`;
}

/**
 * A photo as a data: address, to put the picture itself inside a document. The
 * request for it carries the account's own sign-in (US-MEDIA-02), so neither
 * its address nor its headers may go anywhere but `fetch`. Tried twice.
 */
export function photoData(api: Pick<StoriesApi, 'photoRequest'>, id: string): Promise<string> {
  return load(api, id).catch(() => load(api, id));
}
