import { router } from 'expo-router';
import { useState } from 'react';

import { useAcceptStoryInviteCode } from '@/api/hooks';
import { INVITE_CODE_LENGTH, normaliseInviteCode, rememberInviteCode } from '@/auth/pendingInvite';
import { useSession } from '@/auth/SessionProvider';
import { Button, Field, Screen, Text } from '@/ui/components';

/**
 * ACT-R4-01: the short code from an invite message, typed after installing
 * (owner decision 2026-12-13). Case, dashes and spaces don't matter. Set up:
 * accept it and open the story. Signed out, or before the name step: keep it on
 * the device like a link, and it opens once the account is ready. The server decides
 * everything and says one neutral sentence when a code doesn't work.
 */
export default function InviteCodeScreen() {
  const session = useSession();
  const accept = useAcceptStoryInviteCode();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = normaliseInviteCode(code).length >= INVITE_CODE_LENGTH;

  const done = async () => {
    if (!ready || busy) return;
    const typed = normaliseInviteCode(code);
    setError(null);
    if (session.status !== 'ready') {
      await rememberInviteCode(typed);
      router.dismissTo(session.status === 'signedOut' ? '/sign-in' : '/welcome');
      return;
    }
    setBusy(true);
    try {
      const storyId = await accept.mutateAsync(typed);
      router.replace(`/story/${storyId}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Someone sent me a code">
      <Text muted>If someone sent you a story with a code, type it here.</Text>
      <Field
        testID="invite-code"
        label="Code"
        value={code}
        onChangeText={(v) => {
          setCode(v);
          setError(null);
        }}
        placeholder="K7QM-3XTP"
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void done()}
        error={error ?? undefined}
      />
      <Button testID="invite-code-done" label={busy ? 'Opening…' : 'Done'} disabled={!ready || busy} onPress={() => void done()} />
    </Screen>
  );
}
