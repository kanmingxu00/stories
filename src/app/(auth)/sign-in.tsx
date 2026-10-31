import { useState } from 'react';
import { View } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import { Button, Field, Screen, Text } from '@/ui/components';
import { space } from '@/ui/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email + 6-digit code. The same flow creates an account on first use. */
export default function SignInScreen() {
  const { auth } = useApis();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    try {
      setBusy(true);
      setError(null);
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      await auth.sendCode(email);
      setStep('code');
    });

  // On success the session changes and the router moves on by itself.
  const verify = () => run(() => auth.verifyCode(email, code));

  return (
    <Screen tab title="Stories" subtitle="Keep the stories of the people you love.">
      {step === 'email' ? (
        <View style={{ gap: space.lg }}>
          <Field
            testID="email"
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder="you@example.com"
            onSubmitEditing={sendCode}
          />
          <Button testID="send-code" label={busy ? 'Sending…' : 'Email me a code'} onPress={sendCode} disabled={busy || !EMAIL.test(email.trim())} />
          <Text variant="caption" muted>
            New here? The same code creates your account. No passwords.
          </Text>
        </View>
      ) : (
        <View style={{ gap: space.lg }}>
          <Text>We sent a 6-digit code to {email.trim()}.</Text>
          <Field
            testID="code"
            label="Code"
            value={code}
            onChangeText={(c) => setCode(c.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            placeholder="123456"
            onSubmitEditing={verify}
          />
          <Button testID="verify-code" label={busy ? 'Checking…' : 'Sign in'} onPress={verify} disabled={busy || code.length !== 6} />
          <Button kind="ghost" label="Use a different email" onPress={() => { setStep('email'); setCode(''); }} />
        </View>
      )}
      {error ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}
