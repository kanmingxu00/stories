import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ApiError, type RequestKind } from '@/api/contract';
import { useIsRemembered, useProfiles, useRequestProfile } from '@/api/hooks';
import { Announced } from '@/ui/Announced';
import { Button, Field, Screen, Segmented, Text } from '@/ui/components';
import { noteLeftBehind, photoLeftBehind } from '@/ui/leftBehind';
import { CloseWithDone } from '@/ui/modal';
import { useLeaveGuard } from '@/ui/useLeaveGuard';
import { space, type } from '@/ui/theme';

/**
 * Ask the owner of someone you can see in a story: "this is me" or "let me
 * help". Nothing is chosen for them unless they came through "Is one of these
 * people you?" (NEW-8): asking to help look after yourself is an easy mistake.
 */
export default function AskScreen() {
  const { id, name, kind: from } = useLocalSearchParams<{ id: string; name?: string; kind?: string }>();
  const ask = useRequestProfile();
  const [kind, setKind] = useState<RequestKind | ''>(from === 'claim' || from === 'manage' ? from : '');
  const [note, setNote] = useState('');
  const who = name ?? 'them';
  // Someone remembered can't be claimed (US-MEMORIAL-01), so only "let me help" is offered.
  const marker = useIsRemembered(id);
  const mine = useProfiles().data;
  const left = [photoLeftBehind(mine), noteLeftBehind(mine)];
  const remembered = marker.data === true;
  const asking = remembered ? 'manage' : kind;
  useLeaveGuard({
    when: note.trim() !== '' && !ask.isSuccess,
    title: 'Leave without sending?',
    body: "What you typed won't be kept.",
    stay: 'Stay',
    leave: 'Leave',
  });

  return (
    <Screen title={`Ask about ${who}`} subtitle="Whoever looks after this page will see your request and can say yes or no.">
      {remembered ? (
        <View style={{ gap: space.xs }}>
          {/* They said "this is me", which can't be asked here: say so before saying what will be sent instead. */}
          {kind === 'claim' ? <Text>{`${name ?? 'This person'} is remembered here, so nobody can say this page is theirs.`}</Text> : null}
          <Text>{`You're asking to help look after ${name ? `${name}'s` : 'their'} page.`}</Text>
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          <Text variant="heading" accessibilityRole="header">
            What are you asking?
          </Text>
          <Segmented<RequestKind | ''>
            label="What are you asking?"
            value={kind}
            onChange={setKind}
            disabled={ask.isSuccess}
            options={[
              { value: 'claim', label: 'This is me' },
              { value: 'manage', label: 'Let me help look after them' },
            ]}
          />
          {kind === 'claim' ? left.map((line) => line && <Text key={line} muted>{`If they say yes, ${line}`}</Text>) : null}
        </View>
      )}
      <Field
        testID="ask-note"
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        editable={!ask.isSuccess}
        // On one line, large text cut off what they had written. Return still closes the keyboard.
        multiline
        submitBehavior="blurAndSubmit"
        style={[type.ui, { minHeight: 52 }]}
        placeholder={asking === 'claim' ? "It's me, I go by Walt now" : "I'm family"}
      />
      {ask.error ? (
        <Announced color="danger">
          {ask.error instanceof ApiError && ask.error.kind === 'network' ? "Couldn't send. Check your connection and try again." : ask.error.message}
        </Announced>
      ) : null}
      {ask.isSuccess ? (
        <>
          <CloseWithDone />
          <Text>Sent. You&apos;ll see their answer under You.</Text>
          <Button testID="ask-done" label="Done" onPress={() => router.back()} />
        </>
      ) : (
        <Button
          testID="send-ask"
          label={ask.isPending ? 'Sending…' : 'Send request'}
          // Until it's known whether they are remembered, what is asked could still change under the tap.
          disabled={ask.isPending || marker.isPending || !asking}
          onPress={() => asking && ask.mutateAsync({ profileId: id, kind: asking, note }).catch(() => {})}
        />
      )}
    </Screen>
  );
}
