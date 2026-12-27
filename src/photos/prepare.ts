import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';

import type { PhotoFiles } from '@/api/contract';

import { stripJpegMetadata } from './stripJpegMetadata';

/** A photo chosen on this phone, made smaller and cleaned. Nothing has left the phone yet. */
export type LocalPhoto = PhotoFiles & { previewUri: string };

/** The bucket's limit too (supabase/migrations/20261225020000_photos.sql). */
const JPEG_LIMIT = 3 * 1024 * 1024;

async function save(image: ImageRef, quality: number) {
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: quality });
  return { uri: out.uri, bytes: stripJpegMetadata(await new File(out.uri).arrayBuffer()) };
}

/**
 * The picture made to fit a square of `edge` px, never enlarged. It is shrunk
 * while it is decoded, so a 48-megapixel picture never fills memory, and the
 * camera's rotation is applied: width and height are as seen.
 */
async function fit<T>(source: string | ImageRef, edge: number, then: (image: ImageRef) => Promise<T>): Promise<T> {
  const work = ImageManipulator.manipulate(source, { maxWidth: edge, maxHeight: edge });
  try {
    const image = await work.renderAsync();
    try {
      return await then(image);
    } finally {
      image.release();
    }
  } finally {
    work.release();
  }
}

/** Both files of a story's photo. Do one at a time: several large ones at once can fill an older phone's memory. */
export function preparePhoto(uri: string): Promise<LocalPhoto> {
  return fit(uri, 2048, async (large) => {
    const card = await fit(large, 1080, (small) => save(small, 0.75));
    let full = await save(large, 0.8);
    if (full.bytes.byteLength > JPEG_LIMIT) full = await save(large, 0.55);
    if (full.bytes.byteLength > JPEG_LIMIT) throw new Error('Photo too large');
    return { width: large.width, height: large.height, card: card.bytes, full: full.bytes, previewUri: card.uri };
  });
}

/** A face: one small file. */
export function prepareFace(uri: string): Promise<LocalPhoto> {
  return fit(uri, 512, async (image) => {
    const card = await save(image, 0.8);
    return { width: image.width, height: image.height, card: card.bytes, full: null, previewUri: card.uri };
  });
}
