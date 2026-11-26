import { router } from 'expo-router';
import { Alert } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import { useProfiles } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { Button, Card, Screen, Text } from '@/ui/components';

export default function YouScreen() {
  const me = useMeOrThrow();
  const { auth } = useApis();
  const profiles = useProfiles();
  const list = profiles.data ?? [];
  const ownedOthers = list.filter((p) => p.role === 'owner' && !p.isSelf).length;
  const managed = list.filter((p) => p.role === 'manager').length;

  return (
    <Screen tab title="You" subtitle="Your account and the profiles it looks after.">
      <Card>
        <Text variant="overline" muted>
          SIGNED IN AS
        </Text>
        <Text variant="title">{me.displayName}</Text>
        <Text muted>{me.email}</Text>
        <Text variant="caption" muted>
          Your account is your private login. It isn&apos;t a profile; it holds access to profiles.
        </Text>
        {me.selfProfileId ? (
          <Button kind="secondary" small label="View your profile" onPress={() => router.push(`/person/${me.selfProfileId}`)} />
        ) : null}
      </Card>

      <Card>
        <Text variant="heading">Profiles you look after</Text>
        <Text muted>
          You own {ownedOthers} {ownedOthers === 1 ? 'profile' : 'profiles'} besides your own and help manage {managed}.
        </Text>
        <Text variant="caption" muted>
          Successor: not set. Naming someone to inherit your profiles comes in a later version.
        </Text>
      </Card>

      <Card>
        <Text variant="heading">Where your stories live</Text>
        <Text muted>
          Stories are stored on the Stories server and only shown to people who own or manage someone in them. Backups and
          export come in a later version.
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
