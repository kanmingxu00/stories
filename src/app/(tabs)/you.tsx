import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import type { ProfileSummary } from '@/api/contract';
import { useProfiles } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { Button, Card, Row, Screen, Text } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
import { space } from '@/ui/theme';
import { WaitingList } from '@/ui/Waiting';

export default function YouScreen() {
  const me = useMeOrThrow();
  const { auth } = useApis();
  const profiles = useProfiles();
  const list = profiles.data ?? [];
  const owned = list.filter((p) => p.role === 'owner' && !p.isSelf);
  const managed = list.filter((p) => p.role === 'manager');

  return (
    <Screen tab title="You">
      <WaitingList />
      <Card>
        <Text variant="title">{me.displayName}</Text>
        <Text muted>{me.email}</Text>
        {me.selfProfileId ? (
          <Button kind="secondary" small label="Your profile" onPress={() => router.push(`/person/${me.selfProfileId}`)} />
        ) : null}
      </Card>

      {profiles.error && !profiles.data ? <LoadError what="people you look after" onRetry={() => profiles.refetch()} /> : null}
      {owned.length + managed.length > 0 ? (
        <Card>
          <Text variant="heading">People you look after</Text>
          {owned.map((p) => (
            <BookRow key={p.id} profile={p} />
          ))}
          {managed.length > 0 ? (
            <View style={{ gap: space.sm }}>
              <Text variant="caption" muted>
                You help with
              </Text>
              {managed.map((p) => (
                <BookRow key={p.id} profile={p} />
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}

      <Button
        testID="sign-out"
        kind="secondary"
        label="Sign out"
        onPress={() =>
          Alert.alert('Sign out?', undefined, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Yes, sign out', style: 'destructive', onPress: () => auth.signOut() },
          ])
        }
      />
      <Text testID="closing-account" muted>
        {"Closing your account isn't built yet. Ask us and we'll do it by hand."}
      </Text>
    </Screen>
  );
}

/** A person you look after, with their book one tap away. */
function BookRow({ profile }: { profile: ProfileSummary }) {
  return (
    <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <Text style={{ flexShrink: 1 }}>{profile.label ?? profile.name}</Text>
      <Button
        testID={`you-book-${profile.id}`}
        kind="secondary"
        small
        label="Make a book"
        onPress={() => router.push(`/person/${profile.id}/book`)}
      />
    </Row>
  );
}
