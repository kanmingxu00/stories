import { router } from 'expo-router';
import { View } from 'react-native';

import { keys, useMe, useProfiles, useWaiting } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { useSignOut } from '@/auth/useSignOut';
import { ChangeName } from '@/ui/ChangeName';
import { Button, Card, Screen, SectionHeader, Text } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
import { PeopleSection } from '@/ui/PersonRow';
import { space } from '@/ui/theme';
import { WaitingList } from '@/ui/Waiting';
import { useRefresh } from '@/ui/useRefresh';

export default function YouScreen() {
  const refresh = useRefresh();
  const me = useMeOrThrow();
  const account = useMe();
  const waiting = useWaiting();
  const profiles = useProfiles();
  const { askToSignOut, busy: signingOut } = useSignOut();
  const list = profiles.data ?? [];

  return (
    <Screen tab title="You" onRefresh={() => Promise.all([waiting.refetch(), profiles.refetch(), account.refetch(), refresh(keys.photo())])}>
      <WaitingList />
      <Card>
        <Text variant="title">{me.displayName}</Text>
        <Text muted>{me.email}</Text>
        {me.selfProfileId ? (
          <Button kind="secondary" small label="Your page" onPress={() => router.push(`/person/${me.selfProfileId}`)} />
        ) : null}
      </Card>

      {profiles.error && !profiles.data ? <LoadError what="people you look after" onRetry={() => profiles.refetch()} /> : null}
      {/* The same rows as Search; making a book is on each person's page. */}
      <PeopleSection title="People you look after" people={list.filter((p) => p.role === 'owner' && !p.isSelf)} />
      <PeopleSection title="People you help look after" people={list.filter((p) => p.role === 'manager')} />

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Account" />
        <ChangeName />
        <Button testID="save-copy" kind="secondary" label="Save a copy of your stories" onPress={() => router.push('/save-copy')} />
        {/* Always here: a second story can come with a code when Home is no longer empty (NEW-7). */}
        <Button testID="you-have-a-code" kind="ghost" small label="Someone sent me a code" onPress={() => router.push('/invite/code')} />
        <Button
          testID="sign-out"
          kind="secondary"
          label={signingOut ? 'Signing out…' : 'Sign out'}
          disabled={signingOut}
          onPress={askToSignOut}
        />
        <Button testID="close-account" kind="ghost" small label="Close my account" onPress={() => router.push('/close-account')} />
      </View>
    </Screen>
  );
}
