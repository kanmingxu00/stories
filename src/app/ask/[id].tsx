import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import type { RequestKind } from '@/api/contract';
import { useRequestProfile } from '@/api/hooks';
import { Button, Field, Screen, Segmented, Text } from '@/ui/components';

/** Ask the owner of someone you can see in a story: "this is me" or "let me help". */
export default function AskScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const ask = useRequestProfile();
  const [kind, setKind] = useState<RequestKind>('manage');
  const [note, setNote] = useState('');
  const who = name ?? 'them';

  return (
    <Screen title={`Ask about ${who}`} subtitle="Whoever looks after this profile will see your request and can say yes or no.">
      <Segmented
        label="What you're asking"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'manage', label: 'Let me help' },
          { value: 'claim', label: 'This is me' },
        ]}
      />
      <Field
        testID="ask-note"
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder={kind === 'claim' ? "It's me, I go by Walt now" : "I'm his daughter"}
      />
      {ask.error ? <Text color="danger">{ask.error.message}</Text> : null}
      {ask.isSuccess ? (
        <>
          <Text>Sent. You’ll see their answer under You.</Text>
          <Button testID="ask-done" label="Done" onPress={() => router.back()} />
        </>
      ) : (
        <Button
          testID="send-ask"
          label={ask.isPending ? 'Sending…' : 'Send request'}
          disabled={ask.isPending}
          onPress={() => ask.mutateAsync({ profileId: id, kind, note }).catch(() => {})}
        />
      )}
    </Screen>
  );
}
