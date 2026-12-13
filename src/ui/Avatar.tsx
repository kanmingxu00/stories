import { Text, View } from 'react-native';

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
 * A round initials badge for a person, used in the feed, search and on profile
 * pages. Decorative: the name is always shown or spoken next to it, so it is
 * hidden from VoiceOver. No photos yet (privacy-first MVP).
 */
export function Avatar({ name, size = 40 }: { name: string; size?: AvatarSize }) {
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
    </View>
  );
}
