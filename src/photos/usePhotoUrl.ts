import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useApis } from '@/api/ApiProvider';
import type { PhotoSize, StoriesApi } from '@/api/contract';
import { keys } from '@/api/hooks';

const MINUTE = 60_000;
/** Links asked for within this time go in one request: a feed of 20 cards is one, not 40. */
const GATHER_MS = 10;
const MOST_AT_ONCE = 100;

type Wanted = { id: string; size: PhotoSize; done: (url: string | null) => void; failed: (e: unknown) => void };
const waiting = new WeakMap<StoriesApi, Wanted[]>();

/** A photo's link, or null when it can't be opened (hidden and missing look the same). */
function photoUrl(api: StoriesApi, id: string, size: PhotoSize): Promise<string | null> {
  return new Promise((done, failed) => {
    const queue = waiting.get(api);
    if (queue) {
      queue.push({ id, size, done, failed });
      return;
    }
    waiting.set(api, [{ id, size, done, failed }]);
    setTimeout(() => {
      const all = waiting.get(api) ?? [];
      waiting.delete(api);
      void send(api, all);
    }, GATHER_MS);
  });
}

async function send(api: StoriesApi, all: Wanted[]) {
  const once = [...new Map(all.map((w) => [`${w.id}/${w.size}`, { id: w.id, size: w.size }])).entries()];
  for (let at = 0; at < once.length; at += MOST_AT_ONCE) {
    const group = new Map(once.slice(at, at + MOST_AT_ONCE));
    const asked = all.filter((w) => group.has(`${w.id}/${w.size}`));
    try {
      const urls = await api.photoUrls([...group.values()]);
      asked.forEach((w) => w.done(urls[`${w.id}/${w.size}`] ?? null));
    } catch (e) {
      asked.forEach((w) => w.failed(e));
    }
  }
}

export type PhotoImage = {
  /** For expo-image, with cachePolicy="memory": photos are never kept on the phone's disk. */
  source: { uri: string; cacheKey: string } | null;
  /** loading: no picture yet. shown: it is on screen. failed: it couldn't be opened or drawn. */
  state: 'loading' | 'shown' | 'failed';
  onLoad: () => void;
  onError: () => void;
  /** "Try again": every photo's link is asked for again. */
  retry: () => void;
};

/**
 * A photo's link and what became of it. Links stop working after 5 minutes
 * (US-MEDIA-02), so an old one is never tried; but a picture already on screen
 * stays there while links are renewed, and goes only when the server says the
 * viewer can't open it any more. A picture that fails gets one new link first.
 */
export function usePhotoUrl(id: string, size: PhotoSize): PhotoImage {
  const { api } = useApis();
  const client = useQueryClient();
  const cacheKey = `${id}/${size}`;
  const link = useQuery({
    queryKey: keys.photo(id, size),
    queryFn: () => photoUrl(api, id, size),
    staleTime: 4 * MINUTE,
    gcTime: 5 * MINUTE,
    retry: 1,
  });
  /** The link that drew the picture. */
  const [drawn, setDrawn] = useState<{ cacheKey: string; url: string } | null>(null);
  /** A link whose picture failed: `last` when a new link had been tried already. */
  const [broken, setBroken] = useState<{ cacheKey: string; at: number; last: boolean } | null>(null);

  const refused = link.data === null;
  // Another photo, or this one can't be opened any more: let go of the old picture.
  if (drawn && (refused || drawn.cacheKey !== cacheKey)) setDrawn(null);
  if (broken && broken.cacheKey !== cacheKey) setBroken(null);

  const fresh = link.isFetching || link.isError ? null : (link.data ?? null);
  const kept = drawn && !refused && drawn.cacheKey === cacheKey ? drawn.url : null;
  const gaveUp = broken?.cacheKey === cacheKey && broken.last && broken.at === link.dataUpdatedAt;
  const url = kept ?? (gaveUp ? null : fresh);

  return {
    source: url ? { uri: url, cacheKey } : null,
    state: kept ? 'shown' : link.isFetching || link.isPending || url ? 'loading' : 'failed',
    onLoad: () => {
      if (url) setDrawn({ cacheKey, url });
      setBroken(null);
    },
    onError: () => {
      const last = Boolean(broken && !broken.last);
      setDrawn(null);
      setBroken({ cacheKey, at: link.dataUpdatedAt, last });
      if (!last) void link.refetch();
    },
    retry: () => void client.invalidateQueries({ queryKey: keys.photo() }),
  };
}
