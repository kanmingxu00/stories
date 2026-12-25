import { useUploadPhoto } from '@/api/hooks';

import { pickPhotos, type Picked } from './pick';
import type { LocalPhoto } from './prepare';

/** What a composer needs to add photos. Without these props it shows no photo section. */
export type PhotoSource = {
  /** Rejects with a sentence to show when the photos can't be opened. */
  pickPhotos: (places: number) => Promise<Picked>;
  /** Returns the uploaded photo's id, to save with the story. */
  uploadPhoto: (photo: LocalPhoto) => Promise<string>;
};

export function usePhotoSource(): PhotoSource {
  const { mutateAsync } = useUploadPhoto();
  return { pickPhotos, uploadPhoto: mutateAsync };
}
