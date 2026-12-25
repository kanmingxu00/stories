import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { usePhotoUrl } from '@/photos/usePhotoUrl';

import { avatarType, type, useTheme, type AvatarSize } from './theme';

/** First letters of the first and last words of a name: "Walter Rivera" -> "WR". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toLocaleUpperCase();
}

/**
 * A round badge for a person, used in the feed, search and on profile pages:
 * the photo of their page (`photo`, a photo id) when the viewer has one, and
 * their initials until it is there, or if it never comes. Decorative: the name
 * is always shown or spoken next to it, so it is hidden from VoiceOver.
 */
export function Avatar({ name, size = 40, photo }: { name: string; size?: AvatarSize; photo?: string | null }) {
  const t = useTheme();
  const { fontSize, lineHeight } = type[avatarType[size]];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        backgroundColor: t.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        allowFontScaling={false}
        style={{ color: t.mention, fontWeight: '700', fontSize, lineHeight }}
      >
        {initials(name)}
      </Text>
      {photo ? <Face id={photo} /> : null}
    </View>
  );
}

/** Drawn over the initials, so they show through until it is there. */
function Face({ id }: { id: string }) {
  const { source, attempt, onLoad, onError } = usePhotoUrl(id, 'card');
  if (!source) return null;
  return (
    <Image
      key={attempt}
      testID="avatar-photo"
      source={source}
      cachePolicy="memory"
      contentFit="cover"
      onLoad={onLoad}
      onError={onError}
      style={StyleSheet.absoluteFill}
    />
  );
}
