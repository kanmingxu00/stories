import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';

import type { DeletedStory, LiveStory } from '@/api/contract';
import {
  useDeleteStory,
  usePurgeStory,
  useRestoreVersion,
  useShareStory,
  useStory,
  useStoryAudience,
  useUnshareStory,
  useKeepOffMyPage,
} from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { canChangeStory } from '@/domain/authorship';
import { audienceSentence, deleteWarning, purgeWarning, readerNote, shareHint } from '@/domain/audience';
import { formatTimestamp } from '@/domain/occurred';
import { Button, Card, EmptyState, Field, Row, Screen, Text, useStacked } from '@/ui/components';
import { canRetry, CantOpen } from '@/ui/ErrorState';
import { InviteLinks } from '@/ui/InviteLinks';
import { Memories, memoryAudience, memoryAudienceWithoutOriginal, MemoryOf, MemorySavedNote } from '@/ui/Memories';
import { SavedNote } from '@/ui/NextStory';
import { MentionText, StoryMeta, StoryPersonChip } from '@/ui/story';
import { space } from '@/ui/theme';

const fail = (e: Error) => Alert.alert("Couldn't do that", e.message);

export default function StoryScreen() {
  const { id, saved, memory } = useLocalSearchParams<{ id: string; saved?: string; memory?: string }>();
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
  return story.data.isDeleted ? <DeletedStoryView story={story.data} /> : (
    <LiveStoryView story={story.data} saved={saved === '1'} addedMemory={memory === '1'} />
  );
}

function DeletedStoryView({ story }: { story: DeletedStory }) {
  const restore = useRestoreVersion();
  const purge = usePurgeStory();
  const by = story.lastEditedByMe ? 'you' : (story.lastEditorName ?? 'someone');
  if (story.access === 'reader') {
    return (
      <Screen>
        <EmptyState title="This story has been deleted." body="It was shared with you, and someone in it has deleted it." />
      </Screen>
    );
  }
  // Only whoever told a memory brings it back or erases it (FN-R4-03; server: app.lock_story).
  if (!canChangeStory(story)) {
    return (
      <Screen>
        <EmptyState title="This memory has been deleted." body={`Deleted by ${by} on ${formatTimestamp(story.lastEditedAt)}.`} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Card>
        <Text variant="title">This story has been deleted.</Text>
        <Text muted>
          Deleted by {by} on {formatTimestamp(story.lastEditedAt)}. Because you look after someone in it, you can still see
          its history and bring it back.
        </Text>
      </Card>
      <Button
        label="Restore"
        onPress={() => restore.mutateAsync({ storyId: story.id, versionId: story.currentVersionId }).catch(fail)}
      />
      <Button kind="secondary" label="View history" onPress={() => router.push(`/story/${story.id}/history`)} />
      <DangerLink
        testID="purge-story"
        label="Delete permanently"
        disabled={!story.canPurge}
        onPress={() =>
          Alert.alert('Delete permanently?', purgeWarning, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete permanently',
              style: 'destructive',
              onPress: () => purge.mutateAsync(story.id).then(() => router.back(), fail),
            },
          ])
        }
      />
      {!story.canPurge ? (
        <Text variant="caption" muted>
          Stories with three or more people need a removal request. Coming soon.
        </Text>
      ) : null}
    </Screen>
  );
}

function LiveStoryView({ story, saved, addedMemory }: { story: LiveStory; saved?: boolean; addedMemory?: boolean }) {
  const remove = useDeleteStory();
  const openable = new Set(story.people.filter((p) => p.canOpen).map((p) => p.id));
  const who = (mine: boolean, name: string | null) => (mine ? 'you' : (name ?? 'someone'));
  // A memory is how others answer a story (B7): its teller, or whoever wrote it, has Edit instead (ACT-R4-06).
  const toldIt = story.createdByMe || story.people.some((p) => p.isSelf && p.isTeller);
  const memoryRoot = story.isMemory ? (story.replyTo ?? null) : toldIt ? null : story.id;

  return (
    <Screen>
      {saved && story.createdByMe ? <SavedNote people={story.people} /> : null}
      {addedMemory && !story.isMemory ? <MemorySavedNote story={story} /> : null}
      <View style={{ gap: space.sm }}>
        {story.isMemory && story.replyTo ? <MemoryOf rootId={story.replyTo} /> : null}
        <StoryMeta story={story} />
        {story.title ? (
          <Text variant="display" accessibilityRole="header">
            {story.title}
          </Text>
        ) : null}
      </View>
      <MentionText body={story.body} openable={openable} />
      <Row style={{ flexWrap: 'wrap' }}>
        {story.people.map((p) => (
          <StoryPersonChip key={p.id} person={p} />
        ))}
      </Row>
      <Text variant="caption" muted>
        Added {formatTimestamp(story.createdAt)} by {who(story.createdByMe, story.createdByName)}
        {story.versionCount > 1
          ? ` · Last edited ${formatTimestamp(story.lastEditedAt)} by ${who(story.lastEditedByMe, story.lastEditorName)}`
          : ''}
      </Text>
      {/* The one choice meant for the person written about, before anything else and never next to Delete (TAP-R4-03). */}
      {story.people.some((p) => p.isSelf && !p.isTeller) ? <KeepOffMyPage story={story} /> : null}
      {/* ACT-04: anyone who can read it, other than its teller, may add their own memory; only the story's people will see it.
          On a memory it adds to the original (the server re-roots too), and only if the original can be opened. */}
      {memoryRoot ? (
        <Button
          testID="add-memory"
          label="Add your memory"
          onPress={() => router.push({ pathname: '/story/[id]/memory', params: { id: memoryRoot } })}
        />
      ) : null}
      {story.isMemory ? null : <Memories storyId={story.id} />}
      {story.access === 'reader' ? <ReaderNote story={story} /> : <CoownerControls story={story} remove={remove} />}
    </Screen>
  );
}

function ReaderNote({ story }: { story: LiveStory }) {
  const me = useMeOrThrow();
  const leave = useUnshareStory();
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        Shared with you
      </Text>
      <Text muted>{readerNote(story.sharedByName ?? null)}</Text>
      <Button
        testID="leave-story"
        kind="secondary"
        small
        label="Remove from my stories"
        onPress={() =>
          me.selfProfileId &&
          leave.mutateAsync({ storyId: story.id, profileId: me.selfProfileId }).then(() => router.back(), fail)
        }
      />
    </Card>
  );
}

function SharingCard({ story }: { story: LiveStory }) {
  const audience = useStoryAudience(story.id, true);
  const share = useShareStory();
  const unshare = useUnshareStory();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const members = audience.data ?? [];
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
    <Card>
      <Text variant="heading" accessibilityRole="header">
        Who can see it
      </Text>
      {/* A memory's audience comes from its people, not from replyTo, which is also empty once the original is erased (FN-R4-01). */}
      <Text muted>{story.isMemory
          ? story.replyTo
            ? memoryAudience
            : memoryAudienceWithoutOriginal(story.people)
          : audienceSentence(story.lookedAfterBy ?? [])}</Text>
      {audience.isError ? (
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Text color="danger" style={{ flexShrink: 1 }}>
            {"Couldn't load who else it's shared with."}
          </Text>
          <Button kind="secondary" small label="Try again" onPress={() => audience.refetch()} />
        </Row>
      ) : null}
      {members.length > 0 ? <Text muted>Also shared with:</Text> : null}
      {members.map((m) => (
        <Row key={m.profileId} style={{ justifyContent: 'space-between' }}>
          <Text style={{ flexShrink: 1 }}>{m.displayName}</Text>
          <Button
            kind="secondary"
            small
            label="Remove"
            onPress={() => unshare.mutateAsync({ storyId: story.id, profileId: m.profileId }).catch(fail)}
          />
        </Row>
      ))}
      {/* A memory is never shared further (server: memories_are_not_shared, create_story_invite). */}
      {story.canShare && !story.isMemory ? (
        <View style={{ gap: space.sm }}>
          <Field
            testID="share-email"
            label="Share with (their Stories email)"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="cousin@example.com"
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={send}
            hint={shareHint}
            error={error ?? undefined}
          />
          <Button
            testID="share-story"
            kind={typed ? 'primary' : 'secondary'}
            small
            label="Share"
            disabled={!typed}
            onPress={send}
          />
          <InviteLinks storyId={story.id} />
        </View>
      ) : null}
    </Card>
  );
}

function CoownerControls({ story, remove }: { story: LiveStory; remove: ReturnType<typeof useDeleteStory> }) {
  // At the largest text sizes Edit and History stack, so "History" never splits mid-word (G2.3).
  const half = useStacked() ? null : { flex: 1 };
  // Only a memory's writer edits or deletes it (FN-R4-03); others can still read its history.
  const canChange = canChangeStory(story);
  return (
    <>
      {/* Edit and History come first, so they are not a long scroll below sharing (TAP-R2-02). */}
      <Row stack testID="story-actions">
        {canChange ? (
          <View style={half}>
            <Button testID="edit-story" kind="secondary" label="Edit" onPress={() => router.push(`/story/${story.id}/edit`)} />
          </View>
        ) : null}
        <View style={canChange ? half : null}>
          <Button
            testID="story-history"
            kind="secondary"
            label={`History (${story.versionCount})`}
            onPress={() => router.push(`/story/${story.id}/history`)}
          />
        </View>
      </Row>
      <SharingCard story={story} />
      {canChange ? (
        <DangerLink
          testID="delete-story"
          label="Delete"
          onPress={() =>
            Alert.alert('Delete this story?', deleteWarning, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete story', style: 'destructive', onPress: () => remove.mutateAsync(story.id).catch(fail) },
            ])
          }
        />
      ) : null}
    </>
  );
}

/**
 * A quiet text-only destructive action, so Delete never outweighs the story or
 * the main action. TODO: move into Button as a 'ghost danger' kind (components.tsx).
 */
function DangerLink({ label, onPress, testID, disabled }: { label: string; onPress: () => void; testID?: string; disabled?: boolean }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text color={disabled ? 'textMuted' : 'danger'} style={{ fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * For someone this story is about (not its teller): keep it off their own page,
 * or put it back. The server checks the same rule (api.keep_off_my_page). The
 * teller is not told (ACT-03; US-CONSENT-03), though anyone who views that page
 * (its helpers, the teller) no longer finds it there. Memories of it leave the
 * page with it.
 */
function KeepOffMyPage({ story }: { story: LiveStory }) {
  const keep = useKeepOffMyPage();
  const kept = story.keptOffMyPage === true;
  return (
    <View testID="keep-off-my-page">
      <Card>
        <Text variant="heading" accessibilityRole="header">
          On your page
        </Text>
        <Button
          testID={kept ? 'show-on-my-page' : 'keep-off-page'}
          kind="secondary"
          small
          label={kept ? 'Show on my page' : 'Keep off my page'}
          disabled={keep.isPending}
          onPress={() => keep.mutateAsync({ storyId: story.id, hidden: !kept }).catch(fail)}
        />
        <Text muted>
          {/* The page itself changes, so its helpers no longer see the story there either (ux/F2). */}
          {kept
            ? 'This story is off your page, for you and anyone who views it. It stays everywhere else.'
            : "This story stays everywhere else. It just won't be on your page, for you or anyone who views it."}
        </Text>
      </Card>
    </View>
  );
}
