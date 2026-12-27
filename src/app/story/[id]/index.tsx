import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import type { DeletedStory, LiveStory, Story, StoryPerson } from '@/api/contract';
import {
  keys,
  useCancelPurge,
  useDeleteStory,
  useKeepOffMyPage,
  usePurgeStory,
  useRestoreVersion,
  useStory,
  useUnshareStory,
} from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { audienceLine, deleteMemoryWarning, deleteWarning, erasesOn, purgeBlockedText, purgeWaitWarning, purgeWarning, sharedLine } from '@/domain/audience';
import { canChangeStory } from '@/domain/authorship';
import { formatTimestamp } from '@/domain/occurred';
import { Button, Card, EmptyState, Row, Screen, Text } from '@/ui/components';
import { canRetry, CantOpen } from '@/ui/ErrorState';
import { HeaderActions, type HeaderAction } from '@/ui/HeaderActions';
import { Memories, MemoryOf, MemorySavedNote } from '@/ui/Memories';
import { showMenu } from '@/ui/menu';
import { SavedNote } from '@/ui/NextStory';
import { MentionText, PagePhotos, StoryPersonChip, StoryTeller } from '@/ui/story';
import { space, useTheme } from '@/ui/theme';
import { useRefresh } from '@/ui/useRefresh';

const fail = (e: Error) => Alert.alert("Couldn't do that", e.message);
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = useStory(id);
  return (
    <>
      <StoryHeader story={story.data} />
      <StoryBody story={story} />
    </>
  );
}

function StoryBody({ story }: { story: ReturnType<typeof useStory> }) {
  const { id, saved, memory } = useLocalSearchParams<{ id: string; saved?: string; memory?: string }>();
  const refresh = useRefresh();
  const onRefresh = () => Promise.all([story.refetch(), refresh([...keys.story(id), 'memories'], keys.photo())]);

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
  return story.data.isDeleted ? <DeletedStoryView story={story.data} reload={story.refetch} onRefresh={onRefresh} /> : (
    <LiveStoryView story={story.data} saved={saved === '1'} addedMemory={memory === '1'} onRefresh={onRefresh} />
  );
}

/**
 * Share and More in the top bar. Rendered in every state, because the
 * navigator keeps a screen's buttons until it is told otherwise: after Delete
 * they would stay on a deleted story.
 */
function StoryHeader({ story }: { story: Story | undefined }) {
  const t = useTheme();
  const remove = useDeleteStory();
  if (!story || story.isDeleted || story.access !== 'coowner') return <Stack.Screen options={{ headerRight: undefined }} />;
  const { id } = story;
  const what = story.isMemory ? 'memory' : 'story';
  const more = () =>
    showMenu(
      [
        // Only a memory's writer edits or deletes it (FN-R4-03); others can still read its history.
        ...(canChangeStory(story) ? [{ label: `Edit ${what}`, onPress: () => router.push(`/story/${id}/edit`) }] : []),
        { label: 'History', onPress: () => router.push(`/story/${id}/history`) },
        ...(canChangeStory(story)
          ? [
              {
                label: `Delete ${what}`,
                destructive: true,
                onPress: () =>
                  Alert.alert(`Delete this ${what}?`, story.isMemory ? deleteMemoryWarning : deleteWarning, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: `Delete ${what}`, style: 'destructive', onPress: () => remove.mutateAsync(id).catch(fail) },
                  ]),
              },
            ]
          : []),
      ],
      t.text,
    );
  const actions: HeaderAction[] = [
    // A memory is never shared further (server: memories_are_not_shared).
    ...(story.canShare && !story.isMemory
      ? [{ text: 'Share', label: 'Share this story', testID: 'story-share', onPress: () => router.push(`/story/${id}/share`) }]
      : []),
    { text: 'More', label: 'More for this story', testID: 'story-more', onPress: more },
  ];
  return <Stack.Screen options={{ headerRight: () => <HeaderActions actions={actions} /> }} />;
}

/** The heading and sentence at the top of a deleted story; this screen has no other title. */
function DeletedNote({ title, body }: { title: string; body: string }) {
  return (
    <Card>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      <Text muted>{body}</Text>
    </Card>
  );
}

type Refresh = () => Promise<unknown>;

function DeletedStoryView({
  story,
  reload,
  onRefresh,
}: {
  story: DeletedStory;
  reload: ReturnType<typeof useStory>['refetch'];
  onRefresh: Refresh;
}) {
  const [checking, setChecking] = useState(false);
  const restore = useRestoreVersion();
  const purge = usePurgeStory();
  const keep = useCancelPurge();
  const by = story.lastEditedByMe ? 'you' : (story.lastEditorName ?? 'someone');
  const deletedBy = `Deleted by ${by} on ${formatTimestamp(story.lastEditedAt)}.`;
  const history = <Button kind="secondary" label="View history" onPress={() => router.push(`/story/${story.id}/history`)} />;
  if (story.access === 'reader') {
    return (
      <Screen onRefresh={onRefresh}>
        <EmptyState title="This story has been deleted." body={`It was shared with ${story.sharedWithName ?? 'you'}, and it has since been deleted.`} />
      </Screen>
    );
  }
  const what = story.isMemory ? 'memory' : 'story';
  // Someone else is erasing it (SEC-6): say who and when, with nothing that would seem to stop it.
  if (story.erasesAt && !story.erasesByMe) {
    // The original's people aren't sent a memory's words unless they are in it, so nothing is promised there.
    const until = canChangeStory(story) ? ' Until then you can read it in History.' : '';
    return (
      <Screen onRefresh={onRefresh}>
        <DeletedNote
          title={`This ${what} has been deleted.`}
          body={`${story.erasesByName ?? 'Someone'} is erasing this ${what} on ${erasesOn(story.erasesAt)}.${until}`}
        />
        {history}
      </Screen>
    );
  }
  // Only whoever told a memory brings it back or erases it (FN-R4-03; server: app.lock_story).
  if (!canChangeStory(story)) {
    return (
      <Screen onRefresh={onRefresh}>
        <EmptyState title="This memory has been deleted." body={deletedBy} />
      </Screen>
    );
  }
  const restoreButton = (
    <Button
      label="Restore"
      onPress={() => restore.mutateAsync({ storyId: story.id, versionId: story.currentVersionId }).catch(fail)}
    />
  );
  if (story.erasesAt) {
    return (
      <Screen onRefresh={onRefresh}>
        <DeletedNote title={`This ${what} has been deleted.`} body={`This ${what} will be erased on ${erasesOn(story.erasesAt)}.`} />
        {restoreButton}
        <Button
          testID="cancel-purge"
          kind="secondary"
          label={`Keep this ${what}`}
          disabled={keep.isPending}
          onPress={() => keep.mutateAsync(story.id).catch(fail)}
        />
        {history}
      </Screen>
    );
  }
  const erase = (waits: boolean) =>
    purge.mutateAsync(story.id).then((r) => {
      // Still here for 30 days when someone else is told: this page then says so.
      if (r?.erasesAt) return;
      goBack();
      // The last other helper left while the question was open: don't leave them waiting for a day that won't come.
      if (waits) Alert.alert(`This ${what} has been erased`, "Nobody else looks after anyone in it any more, so it didn't wait 30 days.");
    }, fail);
  // Whether it waits depends on who else looks after its people right now, and it can't be undone: ask the server first.
  const askToErase = async () => {
    setChecking(true);
    const { data: now, error } = await reload();
    setChecking(false);
    if (error) return fail(error);
    // Restored, already waiting, or no longer allowed: this page now says which.
    if (!now?.isDeleted || !now.canPurge || now.erasesAt) return;
    const waits = now.purgeWaits === true;
    Alert.alert('Delete permanently?', waits ? purgeWaitWarning() : purgeWarning, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete permanently', style: 'destructive', onPress: () => erase(waits) },
    ]);
  };
  return (
    <Screen onRefresh={onRefresh}>
      <DeletedNote
        title={`This ${what} has been deleted.`}
        body={
          story.isMemory
            ? `${deletedBy} Because you told it, or look after the page of whoever did, you can still see its history and bring it back.`
            : `${deletedBy} Because you look after someone in it, you can still see its history and bring it back.`
        }
      />
      {restoreButton}
      {history}
      <Button
        testID="purge-story"
        kind="ghost"
        danger
        label="Delete permanently"
        disabled={!story.canPurge || purge.isPending || checking}
        onPress={askToErase}
      />
      {!story.canPurge ? (
        <Text variant="caption" muted>
          {purgeBlockedText[story.purgeBlocked ?? 'people']}
        </Text>
      ) : null}
    </Screen>
  );
}

function LiveStoryView({
  story,
  saved,
  addedMemory,
  onRefresh,
}: {
  story: LiveStory;
  saved?: boolean;
  addedMemory?: boolean;
  onRefresh: Refresh;
}) {
  const openable = new Set(story.people.filter((p) => p.canOpen).map((p) => p.id));
  const who = (mine: boolean, name: string | null) => (mine ? 'you' : (name ?? 'someone'));
  // A memory is how others answer a story (B7): its teller, or whoever wrote it, has Edit instead (ACT-R4-06).
  const toldIt = story.createdByMe || story.people.some((p) => p.isSelf && p.isTeller);
  const memoryRoot = story.isMemory ? (story.replyTo ?? null) : toldIt ? null : story.id;
  // The teller is at the top already, unless their page can't be opened: then their chip is the only way to ask.
  const people = story.people.filter((p) => !p.isTeller || (!p.canOpen && !p.isSelf));

  return (
    <Screen onRefresh={onRefresh}>
      {saved && story.createdByMe ? <SavedNote people={story.people} /> : null}
      {addedMemory && !story.isMemory ? <MemorySavedNote story={story} /> : null}
      <View style={{ gap: space.sm }}>
        {story.isMemory && story.replyTo ? <MemoryOf rootId={story.replyTo} /> : null}
        <StoryTeller story={story} />
        {story.title ? (
          <Text variant="display" accessibilityRole="header">
            {story.title}
          </Text>
        ) : null}
        {/* The words sit close under the line above them, unless a photo comes between. */}
        <View style={{ gap: story.photos?.length ? space.lg : space.xs }}>
          <AudienceLine story={story} />
          <PagePhotos story={story} from={0} to={1} />
          <MentionText body={story.body} openable={openable} variant="reading" />
          <PagePhotos story={story} from={1} />
        </View>
      </View>
      {people.length > 0 ? (
        <Row style={{ flexWrap: 'wrap' }}>
          {people.map((p) => (
            <StoryPersonChip key={p.id} person={p} />
          ))}
        </Row>
      ) : null}
      {story.access === 'reader' ? <IsThisYou story={story} /> : null}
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
      <Text testID="story-provenance" variant="caption" muted>
        Added {formatTimestamp(story.createdAt)} by {who(story.createdByMe, story.createdByName)}
        {story.versionCount > 1
          ? ` · Last edited ${formatTimestamp(story.lastEditedAt)} by ${who(story.lastEditedByMe, story.lastEditorName)}`
          : ''}
      </Text>
      {/* Leaving would end it for the person it was shared with too, so a helper of theirs isn't offered it. */}
      {story.access === 'reader' && !story.sharedWithName ? <LeaveStory story={story} /> : null}
    </Screen>
  );
}

/** Who can see it, in one line. Its people can open the full list; a reader is only told who shared it. */
function AudienceLine({ story }: { story: LiveStory }) {
  if (story.access === 'reader') {
    return (
      <Text testID="story-audience" variant="ui" muted>
        {sharedLine(story)}
      </Text>
    );
  }
  const line = audienceLine(story.seenBy);
  return (
    <Pressable
      testID="story-audience"
      onPress={() => router.push(`/story/${story.id}/share`)}
      accessibilityRole="button"
      accessibilityLabel={line}
      accessibilityHint="Shows everyone who can see it"
      style={({ pressed }) => ({ minHeight: 44, paddingVertical: space.sm, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text variant="ui" color="accent">
        {line}
      </Text>
    </Pressable>
  );
}

/**
 * NEW-8: someone reading a story about themselves can say so without guessing
 * that "Ask about" is the way. Leaves out a writer who told it as themselves.
 * Whoever looks after the page still decides.
 */
function IsThisYou({ story }: { story: LiveStory }) {
  const t = useTheme();
  if (story.people.some((p) => p.isSelf)) return null;
  const maybe = story.people.filter((p) => !p.canOpen && !(p.isTeller && story.writerIsTeller));
  if (maybe.length === 0) return null;
  const claim = (p: StoryPerson) => router.push({ pathname: '/ask/[id]', params: { id: p.id, name: p.displayName, kind: 'claim' } });
  return (
    <Button
      testID="is-this-you"
      kind="ghost"
      small
      align="start"
      label="Is one of these people you?"
      onPress={() =>
        maybe.length === 1
          ? claim(maybe[0])
          : showMenu([...maybe.map((p) => ({ label: p.displayName, onPress: () => claim(p) })), { label: 'None of these', onPress: () => {} }], t.text)
      }
    />
  );
}

/** A reader can't undo this alone, so it asks first; it is on the page, never behind a menu (G3.7). */
function LeaveStory({ story }: { story: LiveStory }) {
  const me = useMeOrThrow();
  const leave = useUnshareStory();
  const go = () =>
    me.selfProfileId && leave.mutateAsync({ storyId: story.id, profileId: me.selfProfileId }).then(goBack, fail);
  return (
    <Button
      testID="leave-story"
      kind="ghost"
      small
      label="Remove from my stories"
      disabled={leave.isPending}
      onPress={() =>
        Alert.alert('Remove this story?', "You won't be able to open it again unless someone shares it with you again.", [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Remove', style: 'destructive', onPress: go },
        ])
      }
    />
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
  const t = useTheme();
  const keep = useKeepOffMyPage();
  const kept = story.keptOffMyPage === true;
  return (
    <View
      testID="keep-off-my-page"
      style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border, paddingTop: space.lg, gap: space.sm, alignItems: 'flex-start' }}>
      <Text muted>
        {/* The page itself changes, so its helpers no longer see the story there either (ux/F2). */}
        {kept
          ? 'This story is off your page, for you and anyone who views it. It stays everywhere else.'
          : 'This story is on your page. You can keep it off for everyone who views your page. It stays everywhere else.'}
      </Text>
      <Button
        testID={kept ? 'show-on-my-page' : 'keep-off-page'}
        kind="secondary"
        small
        label={kept ? 'Show on my page' : 'Keep off my page'}
        disabled={keep.isPending}
        onPress={() => keep.mutateAsync({ storyId: story.id, hidden: !kept }).catch(fail)}
      />
    </View>
  );
}
