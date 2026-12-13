import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import type { IncomingOffer } from '@/api/contract';
import { keys, useRespondOffer, useWaiting } from '@/api/hooks';
import { useInviteWaiting } from '@/auth/pendingInvite';
import { arriveWhenReady } from '@/ui/arrival';
import { Button, Card, Field, Screen, Text } from '@/ui/components';
import { space } from '@/ui/theme';
import { joiningNotBuilt, offerMeaning } from '@/ui/Waiting';

/**
 * First sign-in. One question: your name. If someone already added you (an
 * offer saying "this is you"), ask whether it's you, so your stories are
 * waiting instead of starting from nothing. "Not me" is a real answer: it is
 * sent to the server, so the same question doesn't come back (US-CLAIM-06).
 * After a claim the app opens on the claimed page (US-CLAIM-11).
 */
export default function WelcomeScreen() {
  const { api, auth } = useApis();
  const client = useQueryClient();
  const waiting = useWaiting();
  const respond = useRespondOffer();
  const inviteWaiting = useInviteWaiting();
  const [name, setName] = useState('');
  const [claim, setClaim] = useState<IncomingOffer | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [declineFailed, setDeclineFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const offer = waiting.data?.offers.find((o) => o.kind === 'claim' && !skipped.includes(o.id));

  const finish = async () => {
    try {
      setBusy(true);
      setError(null);
      const me = await api.completeOnboarding(name, undefined, claim?.id);
      // A claimed offer is no longer waiting.
      await client.invalidateQueries({ queryKey: keys.waiting });
      if (claim) {
        arriveWhenReady({
          profileId: claim.profileId,
          firstName: name.trim().split(/\s+/)[0],
          fromName: claim.fromName,
          keepSender: claim.keepSender,
        });
      }
      client.setQueryData(keys.me, me);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (waiting.isPending) {
    return (
      <Screen tab title="Welcome">
        <ActivityIndicator />
      </Screen>
    );
  }

  if (offer && !claim) {
    return (
      <Screen tab title="Welcome">
        <Card>
          <Text variant="title">
            {offer.fromName} has been keeping stories about {offer.profileName}
          </Text>
          <Text>Is that you?</Text>
          {offer.selfHasStories ? <Text>{joiningNotBuilt(offer)}</Text> : <Text muted>{offerMeaning(offer)}</Text>}
        </Card>
        <View style={{ gap: space.sm }}>
          {offer.selfHasStories ? null : (
            <Button
              testID="claim-yes"
              kind="secondary"
              label="That's me"
              onPress={() => {
                setClaim(offer);
                setName(offer.profileName.split(' ')[0]);
              }}
            />
          )}
          <Button
            testID="claim-no"
            kind="secondary"
            label="Not me"
            onPress={() => {
              setSkipped((s) => [...s, offer.id]);
              setDeclineFailed(false);
              // Hidden here either way; only say it's remembered once the server has it.
              respond.mutateAsync({ offerId: offer.id, accept: false }).catch(() => setDeclineFailed(true));
            }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen tab title="Welcome">
      {/* An invite opened before sign-up: it opens after this step. Nothing about the story (G1.8).
          A typed code is only checked after this step, so it promises no story yet (CL-3). */}
      {inviteWaiting === 'link' ? <Text>Someone shared a story with you. Add your name to read it.</Text> : null}
      {inviteWaiting === 'code' ? <Text>Add your name and we&apos;ll check your code.</Text> : null}
      {skipped.length > 0 && !claim ? (
        <Text muted>
          {declineFailed
            ? "Got it. We couldn't save that just now, so you may be asked again later."
            : "Got it. We won't ask you about this again."}
        </Text>
      ) : null}
      <Field
        testID="display-name"
        label="Your name"
        value={name}
        onChangeText={setName}
        placeholder="Alex"
        autoFocus
        onSubmitEditing={finish}
      />
      {error ? <Text color="danger">{error}</Text> : null}
      <Button testID="finish-onboarding" label={busy ? 'Setting up…' : 'Start'} onPress={finish} disabled={busy || !name.trim()} />
      {/* ACT-R4-01: an invite message for someone without the app carries a code to type here.
          A code already typed can be typed again, in case of a slip (CL-3). */}
      {inviteWaiting === 'link' ? null : (
        <Button
          testID="have-a-code"
          kind="ghost"
          label={inviteWaiting === 'code' ? 'Change code' : 'Have a code?'}
          onPress={() => router.push('/invite/code')}
        />
      )}
      <Button kind="ghost" label="Sign out" onPress={() => auth.signOut()} />
    </Screen>
  );
}
