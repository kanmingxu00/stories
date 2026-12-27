import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useApis } from '@/api/ApiProvider';
import { useInviteWaiting } from '@/auth/pendingInvite';
import { Announced } from '@/ui/Announced';
import { Button, Field, Screen, Text } from '@/ui/components';
import { space } from '@/ui/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email + 6-digit code. The same flow creates an account on first use. */
export default function SignInScreen() {
  const { auth } = useApis();
  // An invite link opened before sign-up: say a story waits, and nothing about it (G1.8).
  // A typed code waits too, but isn't checked until after sign-in (CL-3).
  const inviteWaiting = useInviteWaiting();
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
  const verify = (value = code) => run(() => auth.verifyCode(email, value));

  // Sign in as soon as the 6th digit arrives (typed or from the iOS code
  // suggestion); the Sign in button stays for a retry after an error.
  const onCodeChange = (text: string) => {
    const next = text.replace(/\D/g, '').slice(0, 6);
    setCode(next);
    if (next.length === 6 && next !== code && !busy) verify(next);
  };

  // The code step drops the tagline so the code field sits near the top at large text.
  return (
    <Screen
      tab
      title="Stories"
      subtitle={
        step !== 'email'
          ? undefined
          : inviteWaiting === 'link'
            ? 'Someone shared a story with you. Sign in to read it.'
            : inviteWaiting === 'code'
              ? // Only checked once signed in, so no promise of a story yet (CL-3).
                "Sign in and we'll check your code."
              : 'Keep the stories of the people you love.'
      }>
      {step === 'email' ? (
        <View style={{ gap: space.lg }}>
          <Field
            testID="email"
            label="Email"
            autoFocus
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
          {/* The message with an invite code sends people here first (NEW-6). The code waits on
              this phone and is only checked after sign-in, so nothing here promises a story. */}
          {inviteWaiting === 'link' ? null : (
            <Button
              testID="have-a-code"
              kind="ghost"
              label={inviteWaiting === 'code' ? 'Change code' : 'Someone sent me a code'}
              onPress={() => router.push('/invite/code')}
            />
          )}
        </View>
      ) : (
        <View style={{ gap: space.lg }}>
          <Text>We sent a 6-digit code to {email.trim()}.</Text>
          <Field
            testID="code"
            label="Code from your email"
            autoFocus
            value={code}
            onChangeText={onCodeChange}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            placeholder="123456"
            onSubmitEditing={() => verify()}
          />
          <Button testID="verify-code" label={busy ? 'Checking…' : 'Sign in'} onPress={() => verify()} disabled={busy || code.length !== 6} />
          <Button kind="ghost" label="Use a different email" onPress={() => { setStep('email'); setCode(''); }} />
        </View>
      )}
      {error ? (
        <Announced color="danger">{error}</Announced>
      ) : null}
    </Screen>
  );
}
