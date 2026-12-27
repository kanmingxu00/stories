import {
  launchImageLibraryAsync,
  UIImagePickerPreferredAssetRepresentationMode,
  type ImagePickerOptions,
  type ImagePickerResult,
} from 'expo-image-picker';

import { prepareFace, preparePhoto, type LocalPhoto } from './prepare';

/** failed: how many of the chosen photos couldn't be used. */
export type Picked = { photos: LocalPhoto[]; failed: number };

const common: ImagePickerOptions = {
  mediaTypes: ['images'],
  // Copies the file as it is. Otherwise the picker decodes every chosen
  // picture at full size first, which can fill an older phone's memory.
  quality: 1,
  preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Current,
  exif: false,
  base64: false,
};

/** The picker rejects the whole choice when one picture can't be fetched, typically one kept only in iCloud. */
async function open(options: ImagePickerOptions, sentence: string): Promise<ImagePickerResult> {
  try {
    return await launchImageLibraryAsync({ ...common, ...options });
  } catch {
    throw new Error(sentence);
  }
}

/**
 * Choose photos for a story, at most `places`, in the order they are tapped.
 * iOS shows its own picker outside the app, so no permission is asked.
 * Cancelled: no photos. Rejects with a sentence to show when it can't open them.
 */
export async function pickPhotos(places: number): Promise<Picked> {
  if (places < 1) return { photos: [], failed: 0 }; // 0 means "no limit" to the picker
  const chosen = await open(
    { allowsMultipleSelection: true, orderedSelection: true, selectionLimit: places },
    "Those photos couldn't be opened. Check your connection and try again, or choose them one at a time.",
  );
  const picked: Picked = { photos: [], failed: 0 };
  for (const asset of chosen.assets?.slice(0, places) ?? []) {
    try {
      picked.photos.push(await preparePhoto(asset.uri));
    } catch {
      picked.failed += 1;
    }
  }
  return picked;
}

/** Choose and crop one square photo for a page. null: cancelled. Rejects with a sentence to show. */
export async function pickFace(): Promise<LocalPhoto | null> {
  const chosen = await open(
    { allowsEditing: true, aspect: [1, 1] },
    "That photo couldn't be opened. Check your connection and try again.",
  );
  const asset = chosen.assets?.[0];
  if (!asset) return null;
  try {
    return await prepareFace(asset.uri);
  } catch {
    throw new Error("That photo couldn't be used. Try another one.");
  }
}
