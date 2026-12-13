import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import type { PageNeedingHome } from '@/api/contract';
import { useAccountClosure, useErasePage, useRequestAccountClosure } from '@/api/hooks';
import { Button, Card, Row, Screen, Text } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
import { space } from '@/ui/theme';

/**
 * Close my account (US-SELF-07). Says plainly what stays and what goes, lists
 * the pages nobody else helps look after (each needs a home first), and closes
 * only after a final confirmation. The server refuses too while a page needs a
 * home; this screen only makes that visible.
 */
export default function CloseAccountScreen() {
  const closure = useAccountClosure();
  const request = useRequestAccountClosure();
  const erase = useErasePage();
  const needsHome = closure.data?.needsHome ?? [];
  const ready = closure.data !== undefined && needsHome.length === 0;

  const confirmClose = () =>
    Alert.alert('Close your account?', 'It closes in 14 days. Until then, sign in and choose Keep my account to stay.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Yes, close my account', style: 'destructive', onPress: () => request.mutate() },
    ]);

  const confirmErase = (page: PageNeedingHome) =>
    Alert.alert(
      page.isSelf ? 'Erase your page?' : `Erase ${page.name}'s page?`,
      'The page and the stories on it that only you can see are erased now, for everyone in Stories. Stories other people can see stay with them.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Yes, erase', style: 'destructive', onPress: () => erase.mutate(page.profileId) },
      ],
    );

  return (
    <Screen title="Close your account" onRefresh={() => closure.refetch()}>
      <Card>
        <Text variant="heading">What stays</Text>
        <Text>Stories you told stay with the people in them, shown as told by you.</Text>
        <Text>Pages you look after with a helper pass to the person who has helped longest.</Text>
      </Card>
      <Card>
        <Text variant="heading">What goes</Text>
        <Text>Your sign-in, name, email and connections. You stop helping with other people&apos;s pages.</Text>
      </Card>
      <Text>You have 14 days to change your mind.</Text>

      {closure.error && !closure.data ? <LoadError what="your pages" onRetry={() => closure.refetch()} /> : null}
      {needsHome.length > 0 ? (
        <Card>
          <Text variant="heading">These pages need a home first</Text>
          <Text muted>Nobody else helps look after them. Hand each one over, or erase it.</Text>
          {needsHome.map((page) => (
            <PageRow key={page.profileId} page={page} onErase={() => confirmErase(page)} />
          ))}
        </Card>
      ) : null}

      {erase.error ? <Text color="danger">{erase.error.message}</Text> : null}
      {request.error ? <Text color="danger">{request.error.message}</Text> : null}
      <Button
        testID="close-account-confirm"
        kind="danger"
        label="Close my account"
        disabled={!ready || request.isPending}
        onPress={confirmClose}
      />
    </Screen>
  );
}

function PageRow({ page, onErase }: { page: PageNeedingHome; onErase: () => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="ui" style={{ fontWeight: '600' }}>
        {page.name}
      </Text>
      {page.offerPending ? <Text muted>Waiting for them to say yes.</Text> : null}
      <Row style={{ flexWrap: 'wrap', gap: space.sm }}>
        {page.isSelf ? (
          <Button kind="secondary" small label="Ask someone to help" onPress={() => router.push(`/person/${page.profileId}`)} />
        ) : (
          <Button kind="secondary" small label="Hand over" onPress={() => router.push(`/person/${page.profileId}/give`)} />
        )}
        <Button kind="secondary" small label="Erase this page" onPress={onErase} />
      </Row>
    </View>
  );
}
