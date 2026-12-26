import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import type { LiveStory } from '@/api/contract';
import { keys, useProfile } from '@/api/hooks';
import { bookHtml, storyHeading, type BookPhoto } from '@/domain/book';
import { gatherStories } from '@/domain/copy';
import { inTime } from '@/domain/inTime';
import { formatOccurred } from '@/domain/occurred';
import { photoData } from '@/photos/photoData';
import { Announced } from '@/ui/Announced';
import { Button, Card, EmptyState, Screen, Text } from '@/ui/components';
import { CantOpen } from '@/ui/ErrorState';
import { forgetFile, nameFile } from '@/ui/saveFile';
import { space } from '@/ui/theme';

/** In points (22 and 20 mm). expo-print on iPhone takes no notice of the page's own @page rule. */
const MARGINS = { top: 62, bottom: 62, left: 57, right: 57 };
const STORIES_FAILED = "Couldn't get the latest stories, so the book isn't made yet. Check your connection and try again.";
const PHOTOS_FAILED = "Some photos didn't load, so the book isn't made yet. Check your connection and try again.";
const BOOK_FAILED = "Couldn't make the book. Please try again.";

/** A person's stories, oldest first, as a PDF to keep, print or send. */
export default function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useApis();
  const client = useQueryClient();
  const profile = useProfile(id);
  const [busy, setBusy] = useState<'photos' | 'book' | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The try that failed had photos, so one without them may work. */
  const [triedPhotos, setTriedPhotos] = useState(false);
  // The share sheet must never open over whatever comes after this screen.
  const open = useRef(new AbortController());
  useEffect(() => {
    const screen = new AbortController();
    open.current = screen;
    return () => screen.abort();
  }, []);

  // Every story the caller can read, in the order it happened; those with no date yet come last (TAP-02).
  const all = useQuery({
    queryKey: keys.book(id),
    queryFn: () => gatherStories(api, { profileId: id }),
  });

  // Stories someone keeps off their own page aren't in its book (US-CONSENT-03).
  // My own book looks for them. For someone else with an account it says the
  // same whether there are any or not: that they keep one off is not told.
  const isMine = profile.data?.isSelf === true;
  const keptOff = useQuery({
    queryKey: [...keys.book(id), 'kept-off'],
    queryFn: async () => {
      const withMe = await gatherStories(api, { withProfileId: id });
      const onPage = new Set((await gatherStories(api, { profileId: id })).map((s) => s.id));
      return withMe.filter((s) => !onPage.has(s.id));
    },
    enabled: isMine,
  });

  if (profile.isPending || all.isPending) {
    return (
      <Screen title="Book">
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!profile.data || !all.data) {
    return (
      <Screen title="Book">
        <CantOpen
          body={(profile.error ?? all.error)?.message ?? 'Something went wrong.'}
          onRetry={() => {
            void profile.refetch();
            void all.refetch();
          }}
        />
      </Screen>
    );
  }

  const name = profile.data.name;
  const stories = all.data;
  const missing = isMine
    ? keptOff.data?.length
      ? "Stories you keep off your page, and memories of them, aren't in this book."
      : keptOff.isPending || keptOff.error
        ? "Any stories you keep off your page, and memories of them, aren't in this book."
        : null
    : profile.data.isGhost === false
      ? `Any stories ${name} keeps off their page, and memories of them, aren't in this book.`
      : null;

  const make = async (withPhotos: boolean) => {
    const closed = open.current.signal;
    const hasPhotos = (face: string | null | undefined, list: LiveStory[]) => withPhotos && Boolean(face || list.some((s) => s.photos?.length));
    setError(null);
    setTriedPhotos(false);
    setBusy(hasPhotos(profile.data?.face, stories) ? 'photos' : 'book');

    // Asked for afresh every time: since this screen opened a story can have been deleted, added, or no longer shared.
    let inBook: LiveStory[];
    let name: string;
    let face: string | null | undefined;
    try {
      const [who, list] = await Promise.all([
        inTime(() => api.getProfile(id), closed),
        gatherStories(api, { profileId: id }, { isCancelled: () => closed.aborted }),
      ]);
      if (closed.aborted) return;
      client.setQueryData(keys.profile(id), who);
      client.setQueryData(keys.book(id), list);
      ({ name, face } = who);
      inBook = list;
    } catch {
      setBusy(null);
      setError(STORIES_FAILED);
      return;
    }
    // The screen now says there are no stories.
    if (inBook.length === 0) return setBusy(null);

    const pictures = new Map<string, string>();
    if (hasPhotos(face, inBook)) {
      setBusy('photos');
      setTriedPhotos(true);
      try {
        // One after another: they are all held in memory until the book is made.
        for (const photo of [...(face ? [face] : []), ...inBook.flatMap((s) => (s.photos ?? []).map((p) => p.id))]) {
          if (!pictures.has(photo)) pictures.set(photo, await photoData(api, photo, closed));
          if (closed.aborted) return;
        }
      } catch {
        setBusy(null);
        setError(PHOTOS_FAILED);
        return;
      }
    }

    setBusy('book');
    let file: string | null = null;
    try {
      const html = bookHtml({
        title: name,
        face: face ? pictures.get(face) : undefined,
        stories: inBook.map((s) => ({
          title: s.title,
          body: s.body,
          occurred: s.occurred,
          tellerName: s.people.find((p) => p.isTeller)?.displayName ?? 'someone',
          writerName: s.writerIsTeller === false ? s.createdByName : null,
          photos: (s.photos ?? []).flatMap((p): BookPhoto[] => {
            const src = pictures.get(p.id);
            return src ? [{ src, caption: p.caption }] : [];
          }),
        })),
      });
      file = (await Print.printToFileAsync({ html, margins: MARGINS })).uri;
      file = nameFile(file, `${name.replace(/[/:\\]/g, '-')}'s stories.pdf`);
      const canShare = await Sharing.isAvailableAsync();
      if (closed.aborted) return;
      if (canShare) {
        await Sharing.shareAsync(file, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `${name}'s stories` });
      } else {
        await Print.printAsync({ html });
      }
      setTriedPhotos(false);
    } catch {
      setError(BOOK_FAILED);
    } finally {
      // The app keeps no copy of its own.
      if (file) forgetFile(file);
      setBusy(null);
    }
  };

  return (
    <Screen title={`${name}'s book`}>
      {stories.length === 0 && isMine && keptOff.isPending ? (
        <ActivityIndicator testID="book-loading" />
      ) : stories.length === 0 ? (
        <EmptyState title={missing ? 'No stories in this book' : 'No stories yet'} body={missing ?? 'Tell one and it will be in the book.'} />
      ) : (
        <>
          <Card>
            <Text variant="title">{name}</Text>
            <Text muted>
              {stories.length} {stories.length === 1 ? 'story' : 'stories'}, in the order they happened
            </Text>
            {missing ? (
              <Text testID="kept-off" muted>
                {missing}
              </Text>
            ) : null}
          </Card>
          <Button
            testID="save-book"
            label={busy === 'photos' ? 'Gathering photos…' : busy === 'book' ? 'Making the book…' : 'Save or share as PDF'}
            onPress={() => make(true)}
            disabled={busy !== null}
          />
          {error ? <Announced color="danger">{error}</Announced> : null}
          {error && triedPhotos ? (
            <Button testID="book-without-photos" kind="secondary" label="Make it without photos" onPress={() => make(false)} />
          ) : null}
          <View style={{ gap: space.xs }}>
            {stories.map((s) => (
              <Text
                key={s.id}
                accessibilityLabel={
                  formatOccurred(s.occurred)
                    ? `In the book: ${storyHeading(s)}, ${formatOccurred(s.occurred)}`
                    : `In the book: ${storyHeading(s)}`
                }>
                {storyHeading(s)}
                {formatOccurred(s.occurred) ? <Text muted> · {formatOccurred(s.occurred)}</Text> : null}
              </Text>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
