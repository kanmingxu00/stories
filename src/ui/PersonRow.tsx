import { router } from 'expo-router';
import { View } from 'react-native';

import type { ProfileSummary } from '@/api/contract';

import { Avatar } from './Avatar';
import { Card, SectionHeader, Text } from './components';
import { rememberedLine } from './Remembered';
import { space } from './theme';

/** Someone you look after: opens their page. The same row in Search and on You. */
export function PersonRow({ profile }: { profile: ProfileSummary }) {
  const title = profile.isSelf ? 'You' : (profile.label ?? profile.name);
  const named = profile.label || profile.isSelf ? profile.name : null;
  const remembered = rememberedLine(profile);
  const subtitle = named && remembered ? `${named} · ${remembered}` : (named ?? remembered);
  return (
    // The label carries everything the row shows, since it replaces the children for VoiceOver (US-A11Y-02).
    <Card onPress={() => router.push(`/person/${profile.id}`)} accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {/* What you call them, as in the feed, so one person has one badge everywhere (VIS-9). */}
        <Avatar name={profile.label ?? profile.name} photo={profile.face} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading">{title}</Text>
          {subtitle ? (
            <Text variant="caption" muted>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

/** A titled list of people, or nothing when there are none. */
export function PeopleSection({ title, people }: { title: string; people: ProfileSummary[] }) {
  if (people.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <SectionHeader title={title} />
      {people.map((p) => (
        <PersonRow key={p.id} profile={p} />
      ))}
    </View>
  );
}
