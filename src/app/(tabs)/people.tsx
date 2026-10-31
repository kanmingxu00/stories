import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { isGhost } from '@/domain/policy';
import { accessibleProfiles, labelFor, storiesForProfile } from '@/domain/selectors';
import type { Profile } from '@/domain/types';
import { useStore } from '@/store/StoreProvider';
import { Button, Card, EmptyState, Field, Row, Screen, SectionHeader, Text } from '@/ui/components';
import { space } from '@/ui/theme';

function PersonRow({ profile }: { profile: Profile }) {
  const { state, accountId, account } = useStore();
  const label = labelFor(state, accountId, profile.id);
  const count = storiesForProfile(state, accountId, profile.id).length;
  const isMe = profile.id === account.selfProfileId;
  return (
    <Card onPress={() => router.push(`/person/${profile.id}`)} accessibilityLabel={label ?? profile.name}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading">{isMe ? 'You' : (label ?? profile.name)}</Text>
          <Text variant="caption" muted>
            {[label || isMe ? profile.name : null, isGhost(state, profile.id) ? 'No account yet' : null]
              .filter(Boolean)
              .join(' · ') || ' '}
          </Text>
        </View>
        <Text variant="caption" muted>
          {count} {count === 1 ? 'story' : 'stories'}
        </Text>
      </Row>
    </Card>
  );
}

export default function PeopleScreen() {
  const { state, accountId } = useStore();
  const [query, setQuery] = useState('');
  const { owned, managed } = accessibleProfiles(state, accountId);
  const q = query.trim().toLowerCase();
  const match = (p: Profile) =>
    !q || p.name.toLowerCase().includes(q) || (labelFor(state, accountId, p.id) ?? '').toLowerCase().includes(q);

  return (
    <Screen tab title="People" subtitle="Everyone whose stories you help keep.">
      <Button label="Add a person" onPress={() => router.push('/person/new')} />
      <Field label="Search" value={query} onChangeText={setQuery} placeholder="Name or relationship" />
      <View style={{ gap: space.sm }}>
        <SectionHeader title="Profiles you own" />
        {owned.filter(match).map((p) => (
          <PersonRow key={p.id} profile={p} />
        ))}
      </View>
      {managed.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title="You help manage" />
          {managed.filter(match).map((p) => (
            <PersonRow key={p.id} profile={p} />
          ))}
        </View>
      ) : null}
      {owned.length + managed.length === 0 ? (
        <EmptyState title="No one here yet" body="Add the people whose stories you want to keep, even if they never sign up." />
      ) : null}
    </Screen>
  );
}
