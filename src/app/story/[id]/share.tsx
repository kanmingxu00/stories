import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';

import type { LiveStory } from '@/api/contract';
import { useShareStory, useStory, useStoryAudience, useUnshareStory } from '@/api/hooks';
import { audienceLine, audienceRows, mayHaveOtherHelpers, readerNote } from '@/domain/audience';
import { Button, Field, Row, Screen, SectionHeader, Text } from '@/ui/components';
import { canRetry, CantOpen } from '@/ui/ErrorState';
import { InviteLinks } from '@/ui/InviteLinks';
import { tellerName } from '@/ui/story';
import { space } from '@/ui/theme';

const TITLE = 'Who can see this';
const fail = (e: Error) => Alert.alert("Couldn't do that", e.message);

/** Everyone who can see a story and, for the teller's side, sharing it with more people (US-AUD-07, US-AUD-08). */
export default function ShareStoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = useStory(id);
  if (story.isPending) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!story.data) {
    return (
      <Screen>
        <CantOpen
          body={story.error?.message ?? "This story doesn't exist or you don't have access."}
          onRetry={canRetry(story.error) ? () => story.refetch() : undefined}
        />
      </Screen>
    );
  }
  const s = story.data;
  if (s.isDeleted) {
    return (
      <Screen title={TITLE}>
        <Text>This story has been deleted.</Text>
      </Screen>
    );
  }
  // Readers are told who shared it, not who else can see it (decision 2026-11-26).
  if (s.access === 'reader') {
    return (
      <Screen title={TITLE} subtitle={s.title || undefined}>
        <Text>{readerNote(s.sharedByName ?? null)}</Text>
      </Screen>
    );
  }
  return (
    <Screen title={TITLE} subtitle={s.title || undefined}>
      <InTheStory story={s} />
      {/* A memory is never shared further (server: memories_are_not_shared, create_story_invite). */}
      {s.isMemory ? null : <SharedWith story={s} />}
      {s.isMemory ? (
        <Text muted>{"A memory can't be shared further."}</Text>
      ) : s.canShare ? (
        <ShareWithSomeone story={s} />
      ) : (
        <Text muted>{`Only whoever looks after ${tellerName(s)}'s page can share this with more people.`}</Text>
      )}
    </Screen>
  );
}

/** Its people and whoever looks after them, as far as the viewer may know (story_json seenBy). */
function InTheStory({ story }: { story: LiveStory }) {
  const { seenBy } = story;
  return (
    <View style={{ gap: space.sm }}>
      <SectionHeader title="The people in it, and whoever looks after them" />
      <Text muted>
        {story.isMemory
          ? 'They can read it. Only whoever told it, and anyone who looks after their page, can change or delete it.'
          : 'They can read it, change it and delete it.'}
      </Text>
      {seenBy ? (
        audienceRows(seenBy).map((r, i) => (
          <View key={i} accessible accessibilityRole="text" testID="audience-row">
            <Text style={{ fontWeight: '600' }}>{r.name}</Text>
            {r.reason ? (
              <Text variant="caption" muted>
                {r.reason}
              </Text>
            ) : null}
          </View>
        ))
      ) : (
        <Text>{audienceLine(seenBy)}</Text>
      )}
      {seenBy && mayHaveOtherHelpers(seenBy) ? <Text muted>Anyone who helps look after their pages can see it too.</Text> : null}
    </View>
  );
}

function SharedWith({ story }: { story: LiveStory }) {
  const audience = useStoryAudience(story.id, true);
  const unshare = useUnshareStory();
  // Until the list is there, the readers the story itself names: never as if there were none (G1.2).
  const members: { profileId?: string; displayName: string }[] =
    audience.data ?? (story.seenBy?.others ?? []).filter((o) => o.kind === 'shared').map((o) => ({ displayName: o.name }));
  if (members.length === 0 && !audience.isPending && !audience.isError) return null;
  return (
    <View style={{ gap: space.sm }}>
      {members.length > 0 ? (
        <>
          <SectionHeader title="Also shared with" />
          <Text muted>They can read it, but not change or delete it. So can anyone who helps look after their page.</Text>
        </>
      ) : null}
      {members.map(({ profileId, displayName }, i) => (
        <Row key={profileId ?? i} stack style={{ justifyContent: 'space-between' }}>
          <Text style={{ flexShrink: 1, fontWeight: '600' }}>{displayName}</Text>
          {profileId ? (
            <Button
              kind="secondary"
              small
              label="Remove"
              accessibilityLabel={`Remove ${displayName}`}
              onPress={() => unshare.mutateAsync({ storyId: story.id, profileId }).catch(fail)}
            />
          ) : null}
        </Row>
      ))}
      {audience.isPending ? (
        <Row>
          <ActivityIndicator />
          <Text muted style={{ flexShrink: 1 }}>
            {"Checking who else it's shared with…"}
          </Text>
        </Row>
      ) : null}
      {audience.isError ? (
        <Row stack style={{ justifyContent: 'space-between' }}>
          <Text color="danger" style={{ flexShrink: 1 }}>
            {"Couldn't load who else it's shared with."}
          </Text>
          <Button kind="secondary" small label="Try again" onPress={() => audience.refetch()} />
        </Row>
      ) : null}
    </View>
  );
}

/** The link comes first: it works for people with and without an account. */
function ShareWithSomeone({ story }: { story: LiveStory }) {
  const share = useShareStory();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const typed = email.trim().length > 0;
  const send = () =>
    typed &&
    share.mutateAsync({ storyId: story.id, email: email.trim() }).then(
      () => {
        setEmail('');
        setError(null);
      },
      (e: Error) => setError(e.message),
    );
  return (
    <View style={{ gap: space.sm }}>
      <SectionHeader title="Share with someone" />
      <Text>{"Send a link to one person. They can read this story once they've signed up or signed in."}</Text>
      {/* The whole new reach, named before the tap (G1.5); it covers the link and the email. */}
      <Text muted>{"They, and anyone who helps look after their page, can read it. They can't change or delete it."}</Text>
      <InviteLinks storyId={story.id} />
      <Text variant="heading" accessibilityRole="header" style={{ marginTop: space.sm }}>
        Or use their Stories email
      </Text>
      <Field
        testID="share-email"
        label="Their Stories email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="cousin@example.com"
        autoComplete="email"
        returnKeyType="send"
        onSubmitEditing={send}
        error={error ?? undefined}
      />
      <Button testID="share-story" kind={typed ? 'primary' : 'secondary'} small label="Share" disabled={!typed} onPress={send} />
    </View>
  );
}
