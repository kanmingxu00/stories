import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { View, type ViewStyle } from 'react-native';

import { ApiError, type Photo as StoryPhoto, type StoryDraft } from '@/api/contract';
import type { LocalPhoto } from '@/photos/prepare';
import type { PhotoSource } from '@/photos/usePhotoSource';
import { usePhotoUrl } from '@/photos/usePhotoUrl';

import { Announced } from './Announced';
import { Button, Field, Row, Text, useStacked } from './components';
import { photoLabel } from './Photo';
import { radius, space, type, useTheme } from './theme';

/** The server's limits too (app.read_photos). */
const MOST = 4;
const MOST_WORDS = 200;

/** One photo in the composer: chosen here (`local`), or already in the story, whose id is then `key`. */
type ComposerPhoto = { key: string; caption: string; width: number; height: number; local?: LocalPhoto };

/** A photo that didn't upload, as opposed to the story not saving after it. */
export class PhotoNotSent extends Error {
  constructor(public reason: unknown) {
    super("A photo didn't upload");
  }
}

/** The line above Save when a photo didn't upload. The words are untouched, so it only says what to do. */
export function photoProblem({ reason }: PhotoNotSent, submitLabel: string): string | null {
  const kind = reason instanceof ApiError ? reason.kind : 'unknown';
  if (kind === 'closing') return null;
  if (kind === 'invalid') return (reason as Error).message;
  return kind === 'network'
    ? `Your photos didn't upload, so the story isn't saved yet. Check your connection, then tap ${submitLabel} again.`
    : `A photo didn't upload, so the story isn't saved yet. Tap ${submitLabel} to try again.`;
}

/** The server can't use a photo sent before: it was swept after a day, went to another story, or is incomplete. */
export const photosMustGoAgain = (e: unknown) =>
  e instanceof ApiError && e.kind === 'invalid' && /photo.*(isn.t available any more|didn.t finish uploading)/i.test(e.message);

/**
 * The photos of one story being written. `saved`: those it already has, for an
 * edit; undefined for a new story. Nothing leaves the phone until `send`.
 */
export function useComposerPhotos(saved: StoryPhoto[] | undefined, { pickPhotos, uploadPhoto }: Partial<PhotoSource>) {
  const [photos, setPhotos] = useState<ComposerPhoto[]>(() =>
    (saved ?? []).map(({ id, caption, width, height }) => ({ key: id, caption, width, height })),
  );
  const [getting, setGetting] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  /**
   * There has been a photo here. Until then nothing is said about photos: a try
   * before the app was closed may have saved some, and [] would take them off.
   */
  const [held, setHeld] = useState(saved !== undefined);
  const count = useRef(0);
  const choosing = useRef(false);
  /** What each photo chosen here became, so another try sends only what is missing. */
  const sent = useRef(new Map<string, string>());

  const add = async () => {
    if (!pickPhotos || choosing.current) return;
    choosing.current = true;
    setGetting(true);
    setTrouble(null);
    try {
      const { photos: more, failed } = await pickPhotos(MOST - photos.length);
      if (more.length > 0) {
        setHeld(true);
        const added = more.map((local) => ({ key: `chosen-${(count.current += 1)}`, caption: '', width: local.width, height: local.height, local }));
        setPhotos((all) => [...all, ...added]);
      }
      if (failed > 0) setTrouble(failed === 1 ? "One photo couldn't be used. Try another one." : "Some photos couldn't be used. Try other ones.");
    } catch (e) {
      setTrouble((e as Error).message);
    } finally {
      choosing.current = false;
      setGetting(false);
    }
  };

  /** Uploads what hasn't been, one at a time, and returns what the story is saved with: undefined for "as they are". */
  const send = async (onStep: (n: number, of: number) => void): Promise<StoryDraft['photos']> => {
    if (!uploadPhoto || !held) return undefined;
    const waiting = photos.filter((p) => p.local && !sent.current.has(p.key));
    for (const [i, p] of waiting.entries()) {
      onStep(i + 1, waiting.length);
      try {
        sent.current.set(p.key, await uploadPhoto(p.local!));
      } catch (e) {
        throw new PhotoNotSent(e);
      }
    }
    return photos.map((p) => ({ id: sent.current.get(p.key) ?? p.key, caption: p.caption.trim() }));
  };

  const was = saved ?? [];
  return {
    shown: !!(pickPhotos && uploadPhoto),
    photos,
    getting,
    trouble,
    add,
    describe: (key: string, caption: string) => setPhotos((all) => all.map((p) => (p.key === key ? { ...p, caption } : p))),
    remove: (key: string) => {
      setTrouble(null);
      setPhotos((all) => all.filter((p) => p.key !== key));
    },
    send,
    /** Forget what was uploaded: the next try sends every photo again. */
    sendAgain: () => sent.current.clear(),
    /** Not as the story has them: this would be lost, because the phone keeps only words. */
    changed: photos.length !== was.length || photos.some((p, i) => p.key !== was[i].id || p.caption.trim() !== was[i].caption.trim()),
    /** One the story has was taken off. */
    tookOff: was.some((s) => !photos.some((p) => p.key === s.id)),
  };
}

/** Between the story and its title: one quiet button, or the photos with their words. */
export function ComposerPhotos({
  photos: { photos, getting, trouble, tookOff, describe, remove },
  disabled,
  onAdd,
  inputAccessoryViewID,
}: {
  photos: ReturnType<typeof useComposerPhotos>;
  /** While saving: what is uploaded is what is saved. */
  disabled: boolean;
  onAdd: () => void;
  inputAccessoryViewID: string;
}) {
  const stacked = useStacked();
  const some = photos.length > 0;
  return (
    <View testID={some ? 'composer-photos' : undefined} style={{ gap: space.md }}>
      {some ? (
        <Text variant="overline" muted accessibilityRole="header">
          Photos
        </Text>
      ) : null}
      {photos.map((p, i) => (
        <Row key={p.key} stack style={{ alignItems: 'flex-start', gap: space.md }}>
          <Picture photo={p} index={i} total={photos.length} />
          <View style={{ flex: stacked ? undefined : 1, gap: space.xs }}>
            <Field
              testID={`photo-caption-${i + 1}`}
              label={photos.length > 1 ? `Photo ${i + 1}: who's in it, and where? (optional)` : "Who's in it, and where? (optional)"}
              placeholder="Grandma and Ray on the porch"
              value={p.caption}
              editable={!disabled}
              maxLength={MOST_WORDS}
              onChangeText={(caption) => describe(p.key, caption)}
              // Wraps like a paragraph, but Return closes the keyboard.
              multiline
              submitBehavior="blurAndSubmit"
              inputAccessoryViewID={inputAccessoryViewID}
              style={[type.ui, { minHeight: 52 }]}
            />
            <View style={{ alignItems: 'flex-start' }}>
              <Button
                testID={`photo-remove-${i + 1}`}
                kind="ghost"
                small
                align="start"
                label="Remove photo"
                accessibilityLabel={`Remove photo ${i + 1}`}
                disabled={disabled}
                onPress={() => remove(p.key)}
              />
            </View>
          </View>
        </Row>
      ))}
      {photos.length < MOST ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button
            testID="add-photos"
            kind="ghost"
            small
            align="start"
            label={getting ? 'Getting your photos…' : some ? 'Add more photos' : 'Add photos'}
            disabled={disabled || getting}
            onPress={onAdd}
          />
        </View>
      ) : (
        <Text muted>That&apos;s 4 photos, the most a story can hold.</Text>
      )}
      {trouble ? (
        <Announced testID="photos-problem" color="danger">
          {trouble}
        </Announced>
      ) : null}
      {some ? (
        <Text testID="photos-note" variant="caption" muted>
          Whoever can see the story can see its photos. Where and when they were taken is removed first.
        </Text>
      ) : null}
      {tookOff ? (
        <Text testID="photos-in-history" variant="caption" muted>
          Photos you take off stay in History for the people in the story.
        </Text>
      ) : null}
    </View>
  );
}

const SQUARE = 96;

/** Small beside its words; at large text above them, whole. */
function Picture({ photo, index, total }: { photo: ComposerPhoto; index: number; total: number }) {
  const t = useTheme();
  const stacked = useStacked();
  const box: ViewStyle = {
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: t.surfaceSunken,
    justifyContent: 'center',
    ...(stacked ? { width: '100%', aspectRatio: photo.width / photo.height } : { width: SQUARE, height: SQUARE }),
  };
  return (
    <View testID={`composer-photo-${index + 1}`} accessible accessibilityRole="image" accessibilityLabel={photoLabel(photo, index, total)} style={box}>
      {photo.local ? (
        <Image source={{ uri: photo.local.previewUri }} cachePolicy="memory" contentFit="cover" accessible={false} style={{ width: '100%', height: '100%' }} />
      ) : (
        <SavedPicture id={photo.key} />
      )}
    </View>
  );
}

/** One the story already has: opened as anywhere else, by asking the server. */
function SavedPicture({ id }: { id: string }) {
  const { source, state, attempt, onLoad, onError } = usePhotoUrl(id, 'card');
  if (state === 'failed') {
    return (
      <Text variant="caption" muted style={{ textAlign: 'center' }}>
        Photo didn&apos;t load.
      </Text>
    );
  }
  return source ? (
    <Image
      key={attempt}
      source={source}
      cachePolicy="memory"
      contentFit="cover"
      onLoad={onLoad}
      onError={onError}
      accessible={false}
      style={{ width: '100%', height: '100%' }}
    />
  ) : null;
}
