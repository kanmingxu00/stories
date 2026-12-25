import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useApis } from '@/api/ApiProvider';
import type { PhotoRequest, PhotoSize } from '@/api/contract';
import { keys } from '@/api/hooks';

const MINUTE = 60_000;

export type PhotoImage = {
  /** For expo-image, with cachePolicy="memory": photos are never kept on the phone's disk. */
  source: (PhotoRequest & { cacheKey: string }) | null;
  /** loading: no picture yet. shown: it is on screen. failed: it couldn't be opened or drawn. */
  state: 'loading' | 'shown' | 'failed';
  /** The image's `key`: a second try may have the very same source, and must still be a new image. */
  attempt: number;
  onLoad: () => void;
  onError: () => void;
  /** "Try again", for every photo that isn't on screen. */
  retry: () => void;
};

/**
 * How to open a photo, and what became of it. The request carries the
 * account's own sign-in and the server checks it each time (US-MEDIA-02): there
 * is no link that would go on working. A sign-in runs out, so an old request is
 * never tried. A picture already on screen stays until the story or page that
 * shows it no longer has it. One that fails gets one new request first.
 */
export function usePhotoUrl(id: string, size: PhotoSize): PhotoImage {
  const { api } = useApis();
  const client = useQueryClient();
  const cacheKey = `${id}/${size}`;
  const request = useQuery({
    queryKey: keys.photo(id, size),
    queryFn: () => api.photoRequest(id, size),
    // A sign-in handed out by photoRequest has more than a minute left.
    staleTime: MINUTE,
    gcTime: MINUTE,
    retry: 1,
  });
  /** The request that drew the picture. */
  const [drawn, setDrawn] = useState<PhotoImage['source']>(null);
  /** A request whose picture failed: `last` when a new one had been tried already. */
  const [broken, setBroken] = useState<{ cacheKey: string; at: number; last: boolean } | null>(null);

  const [attempt, setAttempt] = useState(0);

  // Another photo: let go of the old picture.
  if (drawn && drawn.cacheKey !== cacheKey) setDrawn(null);
  if (broken && broken.cacheKey !== cacheKey) setBroken(null);

  const kept = drawn?.cacheKey === cacheKey ? drawn : null;
  const gaveUp = broken?.cacheKey === cacheKey && broken.last && broken.at === request.dataUpdatedAt;
  const fresh = request.data && !request.isFetching && !request.isError && !gaveUp ? { ...request.data, cacheKey } : null;
  const source = kept ?? fresh;

  return {
    source,
    state: kept ? 'shown' : request.isFetching || request.isPending || source ? 'loading' : 'failed',
    attempt,
    onLoad: () => {
      if (source) setDrawn(source);
      setBroken(null);
    },
    onError: () => {
      const last = Boolean(broken && !broken.last);
      setDrawn(null);
      setAttempt((n) => n + 1);
      setBroken({ cacheKey, at: request.dataUpdatedAt, last });
      if (!last) void request.refetch();
    },
    retry: () => void client.invalidateQueries({ queryKey: keys.photo() }),
  };
}
