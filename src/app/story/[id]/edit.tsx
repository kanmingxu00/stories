import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';

import { ApiError, type LiveStory, type ProfileSummary, type StoryDraft } from '@/api/contract';
import { useConnections, useEditStory, useProfiles, useStory } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { audienceSentence } from '@/domain/audience';
import { canChangeStory, notTheWriter } from '@/domain/authorship';
import { sameOccurred } from '@/domain/draft';
import { deserialize, serialize } from '@/domain/mentions';
import { composeBody, openBody } from '@/domain/people';
import { useDraft } from '@/drafts/useDraft';
import { usePhotoSource } from '@/photos/usePhotoSource';
import { calledPerson, useAddPerson } from '@/ui/addPerson';
import { EmptyState, Screen } from '@/ui/components';
import { KeptWords } from '@/ui/DraftList';
import { LoadError } from '@/ui/ErrorState';
import { memoryAudience } from '@/ui/Memories';
import { mentionableConnections, StoryComposer, type ComposerContent, type ComposerInitial, type ComposerReplyTo } from '@/ui/StoryComposer';
import { useComposerGuard } from '@/ui/useComposerGuard';

/**
 * Each part is held on to once it has loaded: a reload behind the sheet, or
 * someone else's change, never swaps the text or closes it (US-OFFLINE-05).
 */
export default function EditStoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = useStory(id);
  const profiles = useProfiles();
  const [opened, setOpened] = useState<{ story: LiveStory; profiles: ProfileSummary[] } | null>(null);

  if (opened) {
    const rootId = opened.story.isMemory ? opened.story.replyTo : null;
    return (
      <>
        {opened.story.isMemory ? <Stack.Screen options={{ title: 'Edit memory' }} /> : null}
        {rootId ? <EditMemoryWithOriginal {...opened} rootId={rootId} /> : <EditForm {...opened} original={null} />}
      </>
    );
  }
  if (story.isPending || profiles.isPending) return <Loading />;
  if (!story.data || story.data.isDeleted) return <CantEdit id={id} body="This story can't be edited right now." />;
  // Only whoever told a memory changes it (FN-R4-03; server: app.lock_story).
  if (!canChangeStory(story.data)) return <CantEdit id={id} body={notTheWriter} />;
  if (!profiles.data) {
    return (
      <Screen>
        <LoadError what="your people" onRetry={() => profiles.refetch()} />
      </Screen>
    );
  }
  setOpened({ story: story.data, profiles: profiles.data });
  return null;
}

function Loading() {
  return (
    <Screen>
      <ActivityIndicator />
    </Screen>
  );
}

/** A memory whose original the editor can open: show the original's title and people (merge/C1). */
function EditMemoryWithOriginal({ rootId, ...rest }: { story: LiveStory; profiles: ProfileSummary[]; rootId: string }) {
  const root = useStory(rootId);
  const [original, setOriginal] = useState<LiveStory | null | undefined>();
  if (original !== undefined) return <EditForm {...rest} original={original} />;
  if (root.isPending) return <Loading />;
  setOriginal(root.data && !root.data.isDeleted ? root.data : null);
  return null;
}

/** Why it can't be edited, and any changes written before (US-OFFLINE-02). */
function CantEdit({ id, body }: { id: string; body: string }) {
  const me = useMeOrThrow();
  const { initial, finish } = useDraft(me.id, `edit:${id}`);
  const [gone, setGone] = useState(false);
  return (
    <Screen>
      <EmptyState title="Can't edit" body={body} />
      {initial && !gone ? (
        <KeptWords
          draft={initial}
          onDelete={() => {
            setGone(true);
            void finish();
          }}
        />
      ) : null}
    </Screen>
  );
}

const DELETED = "This story has been deleted, so it can't be changed.";

/** Someone else saved while this was being written: ask whose is shown. */
function askWhose(now: LiveStory): Promise<boolean> {
  const body = now.lastEditedByMe
    ? 'You changed it somewhere else while you were writing. If you save, this one is shown and the other stays in History.'
    : `${now.lastEditorName ?? 'Someone'} changed it while you were writing. If you save, yours is shown and theirs stays in History.`;
  return new Promise((resolve) =>
    Alert.alert('This story has changed', body, [
      { text: 'Keep writing', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Save mine', onPress: () => resolve(true) },
    ]),
  );
}

/** In the same order, with the same words. Undefined: they stay as they are. */
const samePhotos = (mine: StoryDraft['photos'], theirs: LiveStory['photos'] = []) =>
  !mine || (mine.length === theirs.length && mine.every((p, i) => p.id === theirs[i].id && p.caption === theirs[i].caption.trim()));

const ids = (c: Pick<ComposerInitial, 'about' | 'mentions' | 'tellerProfileId'>) =>
  [...new Set([...(c.about ?? []), ...c.mentions].map((p) => p.profileId))].filter((id) => id !== c.tellerProfileId).sort().join();

function EditForm({ story: s, profiles, original }: { story: LiveStory; profiles: ProfileSummary[]; original: LiveStory | null }) {
  const me = useMeOrThrow();
  const live = useStory(s.id);
  const edit = useEditStory();
  const addPerson = useAddPerson();
  const connections = useConnections();
  const draft = useDraft(me.id, `edit:${s.id}`);
  const photoSource = usePhotoSource();
  const { change, flush, finish } = draft;

  // The saved story as this composer shows it, and what that saves as again.
  const [start] = useState(() => {
    const view = s.isMemory ? { ...deserialize(s.body), about: [] } : openBody(s.body, s.tellerProfileId);
    const body = s.isMemory ? serialize(view.plain, view.mentions) : composeBody(view.plain, view.mentions, view.about);
    return { tellerProfileId: s.tellerProfileId, title: s.title, occurred: s.occurred, photos: s.photos, ...view, body };
  });
  const baseVersionId = draft.initial?.baseVersionId ?? s.currentVersionId;

  const [now, setNow] = useState<ComposerContent | null>(null);
  const [photos, setPhotos] = useState(false);
  const [busy, setBusy] = useState(false);
  const isNew = (c: ComposerContent) => c.title.trim() !== start.title.trim() || c.plain.trim() !== start.plain.trim();
  const words = !!now && isNew(now);
  const other =
    !!now && (now.tellerProfileId !== start.tellerProfileId || !sameOccurred(now.occurred, start.occurred) || (!s.isMemory && ids(now) !== ids(start)));
  const leaveNow = useComposerGuard({ busy, words, other, photos, kept: !draft.failed, onDelete: () => void finish() });

  if (draft.loading) return <Loading />;

  const named = [...(original?.people ?? []), ...s.people];
  const knownNames = Object.fromEntries(named.map((p) => [p.id, p.isSelf ? 'you' : p.displayName]));
  // A memory needs no mention and stays with the original's people (ACT-04). Without
  // an original to open, its own people stand in for them.
  const replyTo: ComposerReplyTo | undefined = s.isMemory
    ? {
        heading: 'A memory of',
        title: original?.title ?? '',
        people: (original ?? s).people.map((p) => ({ id: p.id, displayName: p.isSelf ? 'You' : p.displayName })),
      }
    : undefined;
  // Only the teller's side may change who tells a story or memory (server: app.validate_draft,
  // app.validate_memory; MC-1): someone mentioned in it can't make themselves its teller.
  const tellersSide = profiles.some((p) => p.id === s.tellerProfileId);

  const leave = async () => {
    await finish();
    leaveNow();
    router.back();
  };

  const same = (mine: StoryDraft, theirs: Pick<LiveStory, 'tellerProfileId' | 'title' | 'body' | 'occurred' | 'photos'>) =>
    mine.tellerProfileId === theirs.tellerProfileId &&
    mine.title.trim() === theirs.title.trim() &&
    mine.body.trim() === theirs.body.trim() &&
    sameOccurred(mine.occurred, theirs.occurred) &&
    samePhotos(mine.photos, theirs.photos);

  const save = async (mine: StoryDraft) => {
    // Nothing changed: just close, as Cancel would.
    if (baseVersionId === s.currentVersionId && same(mine, start)) return leave();
    await flush();
    const { data: latest, error } = await live.refetch();
    if (error) throw error;
    if (!latest || latest.isDeleted) throw new ApiError('invalid', DELETED);
    if (latest.currentVersionId !== baseVersionId) {
      // An earlier try got through, and only its answer was lost.
      if (same(mine, latest)) return leave();
      if (!(await askWhose(latest))) return;
    }
    await edit.mutateAsync({ id: s.id, draft: mine });
    await leave();
  };

  return (
    <StoryComposer
      // An edit says which photos the story has; without knowing them it must not.
      {...(s.photos ? photoSource : {})}
      // Only words are kept on the phone: the photos are the story's own.
      initial={draft.initial ? { ...draft.initial, photos: s.photos } : start}
      restored={draft.initial ? "Here's what you started." : undefined}
      kept={draft.kept}
      keepFailed={draft.failed}
      profiles={profiles}
      knownNames={knownNames}
      // People you're connected with can be mentioned in a story, not in a memory (server rule, ACT-10).
      connections={s.isMemory ? [] : mentionableConnections(connections.data)}
      // Owner answer 1 (2026-12-25), enforced by app.only_tellers_side_adds_people.
      mayAdd={!s.isMemory && (tellersSide || s.createdByMe)}
      writtenByMe={s.createdByMe}
      submitLabel="Save changes"
      replyTo={replyTo}
      tellerFixed={!tellersSide}
      audience={
        s.isMemory ? memoryAudience : `${audienceSentence(s.lookedAfterBy ?? [])} Anyone it has been shared with can still read it.`
      }
      onCreatePerson={(name) => addPerson(calledPerson(name))}
      onAddMemoryTo={(id) => router.push({ pathname: '/story/[id]/memory', params: { id } })}
      onContentChange={(next, some) => {
        setNow(next);
        setPhotos(some);
        change(isNew(next) ? { ...next, saveKey: '', storyTitle: s.title, baseVersionId } : null);
      }}
      onSaving={setBusy}
      onSubmit={save}
    />
  );
}
