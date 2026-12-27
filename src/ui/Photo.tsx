import { Image } from 'expo-image';
import { Pressable, View, type ViewStyle } from 'react-native';

import type { Photo as StoryPhoto, PhotoSize } from '@/api/contract';
import { usePhotoUrl } from '@/photos/usePhotoUrl';

import { Button, Text, useStacked } from './components';
import { radius, space, useTheme } from './theme';

/** What VoiceOver says for a photo: its words, or that it has none yet. */
export function photoLabel(photo: Pick<StoryPhoto, 'caption'>, index = 0, total = 1): string {
  if (photo.caption) return `Photo: ${photo.caption}`;
  return total > 1 ? `Photo ${index + 1} of ${total}, no description yet` : 'Photo, no description yet';
}

const THUMB = 72;
/** Taller than this times its width, a photo is shown whole inside the box instead of filling a screen. */
const TALLEST = 1.4;

/**
 * One saved photo. The space is there before the picture is, so nothing jumps.
 *
 * - `card`: on a feed card. Cropped a little if it is very tall or wide. Says
 *   nothing to VoiceOver: the card is one button and its label tells.
 * - `page`: on the story's own page. The whole picture; `onPress` opens it full screen.
 * - `thumb`: a small square in History. An image with a name, not a button.
 *
 * `index` counts from 0. The words under a photo belong to whoever shows it.
 */
export function Photo({
  photo,
  variant,
  size = 'card',
  index = 0,
  total = 1,
  onPress,
}: {
  photo: StoryPhoto;
  variant: 'card' | 'page' | 'thumb';
  /** Which file. */
  size?: PhotoSize;
  index?: number;
  total?: number;
  onPress?: () => void;
}) {
  const t = useTheme();
  const roomy = useStacked();
  const { source, state, attempt, onLoad, onError, retry } = usePhotoUrl(photo.id, size);
  const failed = state === 'failed';
  const label = photoLabel(photo, index, total);
  const shape = photo.width / photo.height;

  const box: ViewStyle = {
    borderRadius: variant === 'thumb' ? radius.sm : radius.md,
    overflow: 'hidden',
    backgroundColor: t.surfaceSunken,
    ...(variant === 'thumb'
      ? { width: THUMB, height: THUMB }
      : { width: '100%', aspectRatio: variant === 'card' ? Math.min(Math.max(shape, 3 / 4), 16 / 9) : Math.max(shape, 1 / TALLEST) }),
  };

  if (failed && variant !== 'thumb') {
    // At large text the message may need more room than the picture has.
    return (
      <View style={{ ...box, ...(roomy ? { aspectRatio: undefined } : null), alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.lg }}>
        {/* On the page the words under it are hidden from VoiceOver, because the photo's name says them. */}
        <Text muted accessibilityLabel={variant === 'page' ? `${label}. It didn't load.` : undefined} style={{ textAlign: 'center' }}>
          Photo didn&apos;t load.
        </Text>
        {variant === 'page' ? (
          <Button kind="secondary" small label="Try again" accessibilityLabel={total > 1 ? `Try again, photo ${index + 1}` : undefined} onPress={retry} />
        ) : null}
      </View>
    );
  }

  const picture = source ? (
    <Image
      key={attempt}
      source={source}
      // In memory only, so a photo someone can no longer open doesn't stay on their phone.
      cachePolicy="memory"
      contentFit={variant === 'page' ? 'contain' : 'cover'}
      onLoad={onLoad}
      onError={onError}
      accessible={false}
      style={{ width: '100%', height: '100%' }}
    />
  ) : null;

  if (variant === 'page' && onPress) {
    return (
      <Pressable
        testID={`story-photo-${index + 1}`}
        onPress={onPress}
        accessibilityRole="imagebutton"
        accessibilityLabel={label}
        accessibilityHint="Opens it full screen"
        style={({ pressed }) => [box, pressed && { opacity: 0.8 }]}>
        {picture}
      </Pressable>
    );
  }
  if (variant === 'card') return <View style={box}>{picture}</View>;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={failed ? `${label}. It didn't load.` : label} style={box}>
      {picture}
    </View>
  );
}
