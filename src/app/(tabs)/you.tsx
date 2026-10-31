import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { accessibleProfiles } from '@/domain/selectors';
import { useStore } from '@/store/StoreProvider';
import { Button, Card, Chip, Row, Screen, SectionHeader, Text } from '@/ui/components';
import { space } from '@/ui/theme';

export default function YouScreen() {
  const { state, accountId, account, switchAccount, resetDemo } = useStore();
  const { owned, managed } = accessibleProfiles(state, accountId);
  const ghostsOwned = owned.filter((p) => p.id !== account.selfProfileId);

  return (
    <Screen tab title="You" subtitle="Your account and the profiles it looks after.">
      <Card>
        <Text variant="overline" muted>
          SIGNED IN AS
        </Text>
        <Text variant="title">{account.displayName}</Text>
        <Text variant="caption" muted>
          Your account is your private login. It isn&apos;t a profile; it holds access to profiles.
        </Text>
        {account.selfProfileId ? (
          <Button kind="secondary" small label="View your profile" onPress={() => router.push(`/person/${account.selfProfileId}`)} />
        ) : null}
      </Card>

      <Card>
        <Text variant="heading">Profiles you look after</Text>
        <Text muted>
          You own {ghostsOwned.length} {ghostsOwned.length === 1 ? 'profile' : 'profiles'} besides your own and help manage{' '}
          {managed.length}.
        </Text>
        <Text variant="caption" muted>
          Successor: not set. Naming someone to inherit your profiles comes in a later version.
        </Text>
      </Card>

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Demo: switch account" />
        <Text variant="caption" muted>
          This build has no real sign-in. Switch between demo accounts to check what each can see and do.
        </Text>
        <Row style={{ flexWrap: 'wrap' }}>
          {state.accounts.map((a) => (
            <Chip key={a.id} label={a.displayName} selected={a.id === accountId} onPress={() => switchAccount(a.id)} />
          ))}
        </Row>
      </View>

      <Card>
        <Text variant="heading">Where your stories live</Text>
        <Text muted>
          In this demo, everything stays on this device. Nothing is uploaded. Deleting the app deletes the data.
        </Text>
      </Card>

      <Button
        kind="danger"
        label="Reset demo data"
        onPress={() =>
          Alert.alert('Reset demo data?', 'This replaces everything on this device with the sample family.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Reset', style: 'destructive', onPress: resetDemo },
          ])
        }
      />
    </Screen>
  );
}
