import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import type { ProfileSummary } from '@/api/contract';
import { useProfiles } from '@/api/hooks';
import { Button, Card, EmptyState, Field, Screen, SectionHeader, Text } from '@/ui/components';
import { rememberedLine } from '@/ui/Remembered';
import { LoadError } from '@/ui/ErrorState';
import { space } from '@/ui/theme';

function PersonRow({ profile }: { profile: ProfileSummary }) {
  const title = profile.isSelf ? 'You' : (profile.label ?? profile.name);
  const named = profile.label || profile.isSelf ? profile.name : null;
  const remembered = rememberedLine(profile);
  const subtitle = named && remembered ? `${named} · ${remembered}` : (named ?? remembered);
  return (
    // The label carries everything the row shows, since it replaces the children for VoiceOver (US-A11Y-02).
    <Card onPress={() => router.push(`/person/${profile.id}`)} accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}>
      <View style={{ gap: 2 }}>
        <Text variant="heading">{title}</Text>
        {subtitle ? (
          <Text variant="caption" muted>
            {subtitle}
          </Text>
        ) : null}
      </View>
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
      {profiles.error && !profiles.data ? <LoadError what="people" onRetry={() => profiles.refetch()} /> : null}
      {q && profiles.data && all.length === 0 ? <Text muted>No one matches “{query.trim()}”.</Text> : null}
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
        <EmptyState title="Who would you like to write about?" body="Add the people whose stories you want to keep, even if they never sign up." />
      ) : null}
    </Screen>
  );
}
