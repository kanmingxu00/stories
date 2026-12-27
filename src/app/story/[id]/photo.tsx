import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Photo } from '@/api/contract';
import { useStory } from '@/api/hooks';
import { usePhotoUrl } from '@/photos/usePhotoUrl';
import { Announced } from '@/ui/Announced';
import { Button, Text } from '@/ui/components';
import { photoLabel } from '@/ui/Photo';
import { radius, space } from '@/ui/theme';

/**
 * One of a story's photos, full screen, to look at closely (spec-photos 3.3).
 * Read from the story, so it opens for exactly those the story opens for; with
 * no such photo it goes back. Black in both colour schemes. `n` counts from 1.
 */
export default function PhotoScreen() {
  const { id, n } = useLocalSearchParams<{ id: string; n?: string }>();
  const insets = useSafeAreaInsets();
  const story = useStory(id);
  const photos = story.data?.isDeleted ? [] : (story.data?.photos ?? []);
  // Once shown it is that photo, not whichever has its place: someone may take an earlier one off meanwhile.
  const [shown, setShown] = useState<string | null>(null);
  const index = shown ? photos.findIndex((p) => p.id === shown) : Number(n) - 1;
  const photo: Photo | undefined = photos[index];
  if (photo && !shown) setShown(photo.id);

  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace(`/story/${id}`)), [id]);
  const missing = !story.isPending && !photo;
  useEffect(() => {
    if (missing) close();
  }, [missing, close]);

  return (
    <View testID="photo-screen" style={styles.screen} onAccessibilityEscape={close}>
      <StatusBar style="light" />
      {/* First, so VoiceOver finds the way out before the picture; drawn on top all the same. */}
      <Pressable
        testID="modal-cancel"
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel="Close"
        hitSlop={6}
        style={({ pressed }) => [styles.close, { top: insets.top + space.sm, opacity: pressed ? 0.6 : 1 }]}>
        <Text maxFontSizeMultiplier={1.5} style={styles.closeWord}>
          Close
        </Text>
      </Pressable>
      {photo ? <FullPhoto key={photo.id} photo={photo} index={index} total={photos.length} /> : null}
    </View>
  );
}

function FullPhoto({ photo, index, total }: { photo: Photo; index: number; total: number }) {
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const card = usePhotoUrl(photo.id, 'card');
  const full = usePhotoUrl(photo.id, 'full');
  const failed = card.state === 'failed' && full.state === 'failed';
  // What the words leave free. The picture stays out from under them: zoomed in, its lower edge couldn't be scrolled clear.
  const [free, setFree] = useState<{ width: number; height: number }>(screen);
  const fit = Math.min(free.width / photo.width, free.height / photo.height);
  const box = { width: photo.width * fit, height: photo.height * fit };

  return (
    <>
      {failed ? (
        <ScrollView
          testID="photo-failed"
          style={styles.area}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={[styles.failed, { paddingTop: insets.top + CLOSE_ROOM }]}>
          <Announced style={styles.word}>Photo didn&apos;t load.</Announced>
          <Button kind="secondary" small label="Try again" onPress={full.retry} />
        </ScrollView>
      ) : (
        <ScrollView
          testID="photo-zoom"
          style={styles.area}
          onLayout={(e) => setFree(e.nativeEvent.layout)}
          maximumZoomScale={4}
          minimumZoomScale={1}
          centerContent
          contentInsetAdjustmentBehavior="never"
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={box}>
          <View accessible accessibilityRole="image" accessibilityLabel={photoLabel(photo, index, total)} style={box}>
            {/* The small one is in memory already, so it is there at once; the sharp one is drawn over it.
                Not expo-image's placeholder: iOS always keeps that on disk. */}
            {card.source ? (
              <Image
                key={`card-${card.attempt}`}
                source={card.source}
                cachePolicy="memory"
                contentFit="contain"
                onLoad={card.onLoad}
                onError={card.onError}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            {full.source ? (
              <Image
                key={`full-${full.attempt}`}
                source={full.source}
                cachePolicy="memory"
                contentFit="contain"
                // Shrunk to the screen, it would be a blur when zoomed in.
                allowDownscaling={false}
                onLoad={full.onLoad}
                onError={full.onError}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </View>
        </ScrollView>
      )}
      {photo.caption ? (
        // The picture's own name says these words, unless there is no picture to say them.
        <View
          testID="photo-words"
          accessibilityElementsHidden={!failed}
          importantForAccessibility={failed ? 'auto' : 'no-hide-descendants'}
          style={[styles.words, { maxHeight: screen.height * 0.4 }]}>
          <ScrollView
            testID="photo-words-scroll"
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + space.lg }}
            contentInsetAdjustmentBehavior="never">
            <Text variant="body" style={styles.word}>
              {photo.caption}
            </Text>
          </ScrollView>
        </View>
      ) : null}
    </>
  );
}

/** Close and the gaps around it. */
const CLOSE_ROOM = 44 + space.sm * 2;
const OVER = 'rgba(0,0,0,0.6)';

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  close: {
    position: 'absolute',
    left: space.lg,
    zIndex: 1,
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    // Seen on black too, or its lower edge is a dark bite out of a tall picture.
    backgroundColor: 'rgba(48,48,48,0.9)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeWord: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  word: { color: '#FFFFFF' },
  area: { flex: 1 },
  words: { backgroundColor: OVER },
  failed: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.lg },
});
