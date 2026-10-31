import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useApis } from '@/api/ApiProvider';
import { keys } from '@/api/hooks';
import { Button, Card, Field, Screen, Text } from '@/ui/components';

/** First sign-in: create the account and the profile that represents you. */
export default function WelcomeScreen() {
  const { api, auth } = useApis();
  const client = useQueryClient();
  const [displayName, setDisplayName] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = async () => {
    try {
      setBusy(true);
      setError(null);
      const me = await api.completeOnboarding(displayName, fullName || displayName);
      client.setQueryData(keys.me, me);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen tab title="Welcome" subtitle="One step before your first story.">
      <Field testID="display-name" label="What should we call you?" value={displayName} onChangeText={setDisplayName} placeholder="Alex" autoFocus />
      <Field
        testID="full-name"
        label="Your full name"
        value={fullName}
        onChangeText={setFullName}
        placeholder="Alex Rivera"
        hint="Shown on your own profile, so others can tell stories about you too."
      />
      <Card>
        <Text variant="heading">How Stories works</Text>
        <Text muted>
          Your account is your private login. You can add the people in your life as profiles, even if they never sign
          up, and hand a profile over if they join later.
        </Text>
      </Card>
      {error ? <Text color="danger">{error}</Text> : null}
      <Button testID="finish-onboarding" label={busy ? 'Setting up…' : 'Start'} onPress={finish} disabled={busy || !displayName.trim()} />
      <Button kind="ghost" label="Sign out" onPress={() => auth.signOut()} />
    </Screen>
  );
}
