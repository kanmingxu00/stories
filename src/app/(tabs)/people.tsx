import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import type { ProfileSummary } from '@/api/contract';
import { useProfiles } from '@/api/hooks';
import { Button, Card, EmptyState, Field, Row, Screen, SectionHeader, Text } from '@/ui/components';
import { space } from '@/ui/theme';

function PersonRow({ profile }: { profile: ProfileSummary }) {
  const title = profile.isSelf ? 'You' : (profile.label ?? profile.name);
  const subtitle = [profile.label || profile.isSelf ? profile.name : null, profile.isGhost ? 'No account yet' : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card onPress={() => router.push(`/person/${profile.id}`)} accessibilityLabel={title}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading">{title}</Text>
          {subtitle ? (
            <Text variant="caption" muted>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Text variant="caption" muted>
          {profile.storyCount} {profile.storyCount === 1 ? 'story' : 'stories'}
        </Text>
      </Row>
    </Card>
  );
}

export default function PeopleScreen() {
  const profiles = useProfiles();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const all = (profiles.data ?? []).filter(
    (p) => !q || p.name.toLowerCase().includes(q) || (p.label ?? '').toLowerCase().includes(q),
  );
  const owned = all.filter((p) => p.role === 'owner');
  const managed = all.filter((p) => p.role === 'manager');

  return (
    <Screen tab title="People" subtitle="Everyone whose stories you help keep." onRefresh={() => profiles.refetch()}>
      <Button label="Add a person" onPress={() => router.push('/person/new')} />
      <Field label="Search" value={query} onChangeText={setQuery} placeholder="Name or relationship" />
      {profiles.isPending ? <ActivityIndicator /> : null}
      {owned.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title="Profiles you own" />
          {owned.map((p) => (
            <PersonRow key={p.id} profile={p} />
          ))}
        </View>
      ) : null}
      {managed.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title="You help manage" />
          {managed.map((p) => (
            <PersonRow key={p.id} profile={p} />
          ))}
        </View>
      ) : null}
      {profiles.data && profiles.data.length <= 1 && !q ? (
        <EmptyState title="Just you so far" body="Add the people whose stories you want to keep, even if they never sign up." />
      ) : null}
    </Screen>
  );
}
