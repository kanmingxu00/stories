import { router } from 'expo-router';
import { Alert } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import { useProfiles } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { Button, Card, Screen, Text } from '@/ui/components';
import { WaitingList } from '@/ui/Waiting';

export default function YouScreen() {
  const me = useMeOrThrow();
  const { auth } = useApis();
  const profiles = useProfiles();
  const list = profiles.data ?? [];
  const ownedOthers = list.filter((p) => p.role === 'owner' && !p.isSelf).length;
  const managed = list.filter((p) => p.role === 'manager').length;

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

      <Card>
        <Text variant="heading">People you look after</Text>
        <Text muted>
          {ownedOthers} you own · {managed} you help with
        </Text>
      </Card>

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
    </Screen>
  );
}
