import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import type { IncomingOffer } from '@/api/contract';
import { keys, useRespondOffer, useWaiting } from '@/api/hooks';
import { useInviteWaiting } from '@/auth/pendingInvite';
import { useSignOut } from '@/auth/useSignOut';
import { Announced } from '@/ui/Announced';
import { arriveWhenReady } from '@/ui/arrival';
import { Button, Card, Field, Screen, Text } from '@/ui/components';
import { space } from '@/ui/theme';
import { claimTitle, joiningNotBuilt, offerMeaning } from '@/ui/Waiting';

/**
 * First sign-in. One question: your name. If someone already added you (an
 * offer saying "this is you"), ask whether it's you, so your stories are
 * waiting instead of starting from nothing. "Not me" is a real answer: it is
 * sent to the server, so the same question doesn't come back (US-CLAIM-06).
 * After a claim the app opens on the claimed page (US-CLAIM-11).
 */
export default function WelcomeScreen() {
  const { api } = useApis();
  const { askToSignOut, busy: signingOut } = useSignOut();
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
    if (busy || !name.trim()) return;
    try {
      setBusy(true);
      setError(null);
      const me = await api.completeOnboarding(name, undefined, claim?.id);
      // A claimed offer is no longer waiting.
      await client.invalidateQueries({ queryKey: keys.waiting });
      if (claim) {
        arriveWhenReady({
          profileId: claim.profileId,
          name: name.trim().split(/\s+/)[0],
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
          {offer.nameIsNickname ? (
            <Text variant="title" accessibilityRole="header">{`${claimTitle(offer)}. Is that you?`}</Text>
          ) : (
            <>
              <Text variant="title" accessibilityRole="header">
                {claimTitle(offer)}
              </Text>
              <Text>Is that you?</Text>
            </>
          )}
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
                // "Dad" is what someone else calls them, not their name: they type it (NEW-3).
                setName(offer.nameIsNickname ? '' : offer.profileName.split(' ')[0]);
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
      {claim ? (
        <View style={{ gap: space.xs }}>
          <Text>{`You're taking over the page ${claim.fromName} kept for ${claim.nameIsNickname ? `someone they call ${claim.profileName}` : claim.profileName}.`}</Text>
          {/* Nothing is sent until Start, so a slip can still be taken back. */}
          <Button
            testID="claim-undo"
            kind="ghost"
            small
            align="start"
            label="That's not me"
            disabled={busy}
            onPress={() => {
              setClaim(null);
              setName('');
              setError(null);
            }}
          />
        </View>
      ) : null}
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
      {error ? <Announced color="danger">{error}</Announced> : null}
      <Button testID="finish-onboarding" label={busy ? 'Setting up…' : 'Start'} onPress={finish} disabled={busy || !name.trim()} />
      {/* ACT-R4-01: an invite message for someone without the app carries a code to type here.
          A code already typed can be typed again, in case of a slip (CL-3). */}
      {inviteWaiting === 'link' ? null : (
        <Button
          testID="have-a-code"
          kind="ghost"
          label={inviteWaiting === 'code' ? 'Change code' : 'Someone sent me a code'}
          onPress={() => router.push('/invite/code')}
        />
      )}
      <Button
        testID="welcome-sign-out"
        kind="ghost"
        label={signingOut ? 'Signing out…' : 'Sign out'}
        disabled={signingOut}
        onPress={askToSignOut}
      />
    </Screen>
  );
}
