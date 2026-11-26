import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import type { IncomingOffer } from '@/api/contract';
import { keys, useWaiting } from '@/api/hooks';
import { Button, Card, Field, Screen, Text } from '@/ui/components';
import { space } from '@/ui/theme';

/**
 * First sign-in. One question: your name. If someone already added you (an
 * offer saying "this is you"), ask whether it's you, so your stories are
 * waiting instead of starting from nothing.
 */
export default function WelcomeScreen() {
  const { api, auth } = useApis();
  const client = useQueryClient();
  const waiting = useWaiting();
  const [name, setName] = useState('');
  const [claim, setClaim] = useState<IncomingOffer | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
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
            {offer.fromName} added you as {offer.profileName}
          </Text>
          <Text muted>
            {offer.storyCount} {offer.storyCount === 1 ? 'story' : 'stories'} so far. Is that you?
          </Text>
        </Card>
        <View style={{ gap: space.sm }}>
          <Button
            testID="claim-yes"
            label="That's me"
            onPress={() => {
              setClaim(offer);
              setName(offer.profileName.split(' ')[0]);
            }}
          />
          <Button testID="claim-no" kind="ghost" label="Not me" onPress={() => setSkipped((s) => [...s, offer.id])} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen tab title="Welcome">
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
      <Button kind="ghost" label="Sign out" onPress={() => auth.signOut()} />
    </Screen>
  );
}
