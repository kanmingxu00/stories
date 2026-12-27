import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import type { PageNeedingHome } from '@/api/contract';
import { useAccountClosure, useErasePage, useRequestAccountClosure } from '@/api/hooks';
import { peopleUnsaved, photosUnsaved, wordsUnsaved } from '@/drafts/unsaved';
import { Announced } from '@/ui/Announced';
import { Button, Card, Row, Screen, Text } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
import { space } from '@/ui/theme';

/**
 * Close my account (US-SELF-07). Says plainly what stays and what goes, lists
 * the pages nobody else helps look after (each needs a home first), and closes
 * only after a final confirmation. The server refuses too while a page needs a
 * home; this screen only makes that visible. Your own page is never erased
 * here: you can choose to have it erased when the account closes (the server
 * does it then, and keeping the account keeps it).
 */
export default function CloseAccountScreen() {
  const closure = useAccountClosure();
  const request = useRequestAccountClosure();
  const erase = useErasePage();
  const [eraseOwn, setEraseOwn] = useState(false);
  const needsHome = closure.data?.needsHome ?? [];
  const ready = closure.data !== undefined && needsHome.every((p) => p.isSelf && eraseOwn);

  const confirmClose = () => {
    // The closing screen replaces everything, Write too. Stories kept on the phone come back if the account is kept.
    const body = [
      'It closes in 14 days. Until then, sign in and choose Keep my account to stay.',
      wordsUnsaved() && "The story this phone couldn't keep a copy of is lost right away.",
      peopleUnsaved() && "Your choice of people for a story isn't kept.",
      photosUnsaved() && "Photos you've added or changed but not saved are lost right away.",
    ];
    Alert.alert('Close your account?', body.filter(Boolean).join(' '), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Yes, close my account', style: 'destructive', onPress: () => request.mutate(eraseOwn) },
    ]);
  };

  // Says exactly what api.erase_page does (CL-1).
  const confirmErase = (page: PageNeedingHome) =>
    page.isSelf
      ? Alert.alert(
          'Erase your page when your account closes?',
          'Nothing is erased now. When your account closes, your page and the stories only you can see that are just about you are erased. Any other story stays, with you in it as a name only. If you keep your account, your page stays.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Yes, when it closes', style: 'destructive', onPress: () => setEraseOwn(true) },
          ],
        )
      : Alert.alert(
          `Erase ${page.name}'s page?`,
          `Stories only you can see that are just about ${page.name} are erased now, for everyone in Stories. Any other story stays, with ${page.name} in it as a name only.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Yes, erase', style: 'destructive', onPress: () => erase.mutate(page.profileId) },
          ],
        );

  return (
    <Screen title="Close your account" onRefresh={() => closure.refetch()}>
      <Card>
        <Text variant="heading" accessibilityRole="header">
          What stays
        </Text>
        <Text>Stories you told stay with the people in them, shown as told by you.</Text>
        <Text>Pages you look after with a helper pass to the person who has helped longest.</Text>
      </Card>
      <Card>
        <Text variant="heading" accessibilityRole="header">
          What goes
        </Text>
        <Text>Your sign-in, name, email and connections. You stop helping with other people&apos;s pages.</Text>
        <Text>
          Right away, anything waiting for an answer, to or from you, ends, and so do invite links nobody has used yet.
          Until you keep your account, others see you as Someone.
        </Text>
      </Card>
      <Text>You have 14 days to change your mind.</Text>
      <Text>Save a copy first if you want one. While your account is closing, you can&apos;t.</Text>
      <Button kind="secondary" small label="Save a copy" onPress={() => router.push('/save-copy')} />

      {closure.error && !closure.data ? <LoadError what="your pages" onRetry={() => closure.refetch()} /> : null}
      {needsHome.length > 0 ? (
        <Card>
          <Text variant="heading" accessibilityRole="header">
            These pages need a home first
          </Text>
          <Text muted>Nobody else helps look after them. Hand each one over, or erase it.</Text>
          {needsHome.map((page) => (
            <PageRow
              key={page.profileId}
              page={page}
              erasedAtClose={page.isSelf && eraseOwn}
              onErase={() => confirmErase(page)}
              onKeep={() => setEraseOwn(false)}
            />
          ))}
        </Card>
      ) : null}

      {erase.error ? <Announced color="danger">{erase.error.message}</Announced> : null}
      {request.error ? <Announced color="danger">{request.error.message}</Announced> : null}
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

function PageRow({
  page,
  erasedAtClose,
  onErase,
  onKeep,
}: {
  page: PageNeedingHome;
  erasedAtClose: boolean;
  onErase: () => void;
  onKeep: () => void;
}) {
  const whose = page.isSelf ? 'your page' : `${page.name}'s page`;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="ui" style={{ fontWeight: '600' }}>
        {page.name}
      </Text>
      {page.offerPending ? <Text muted>Waiting for them to say yes.</Text> : null}
      {erasedAtClose ? <Text muted>Your page is erased when your account closes.</Text> : null}
      <Row style={{ flexWrap: 'wrap', gap: space.sm }}>
        {page.isSelf ? (
          <Button
            kind="secondary"
            small
            label="Ask someone to help"
            accessibilityLabel="Ask someone to help with your page"
            // Where someone is asked to help: their page itself only shows it.
            onPress={() => router.push(`/person/${page.profileId}/settings`)}
          />
        ) : (
          <Button
            kind="secondary"
            small
            label="Hand over"
            accessibilityLabel={`Hand over ${whose}`}
            onPress={() => router.push(`/person/${page.profileId}/give`)}
          />
        )}
        {erasedAtClose ? (
          <Button kind="secondary" small label="Keep my page" accessibilityLabel="Keep your page" onPress={onKeep} />
        ) : (
          <Button
            kind="secondary"
            small
            label="Erase this page"
            accessibilityLabel={page.isSelf ? 'Erase your page when your account closes' : `Erase ${whose}`}
            onPress={onErase}
          />
        )}
      </Row>
    </View>
  );
}
