import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import type { LiveStory } from '@/api/contract';
import { useCreateStory, useProfiles, useStory } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { sameOccurred } from '@/domain/draft';
import { newKey } from '@/drafts/newKey';
import { useDraft, type KeptDraft } from '@/drafts/useDraft';
import { useSaveKey } from '@/drafts/useSaveKey';
import { usePhotoSource } from '@/photos/usePhotoSource';
import { Screen, Text } from '@/ui/components';
import { KeptWords } from '@/ui/DraftList';
import { canRetry, CantOpen } from '@/ui/ErrorState';
import { memoryAudience } from '@/ui/Memories';
import { StoryComposer, type ComposerContent, type ComposerInitial } from '@/ui/StoryComposer';
import { useComposerGuard } from '@/ui/useComposerGuard';

const TITLE = 'Add your memory';

/**
 * Adding your memory to a story (ACT-04), as a sheet over the story with
 * Cancel at the top (TAP-R4-02). The Write tab never holds a memory, so it
 * always opens a new story.
 */
export default function AddMemoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MemoryFor storyId={id} />;
}

/** Finds the story it will be added to, then holds on to it: a reload behind the sheet never closes it. */
function MemoryFor({ storyId }: { storyId: string }) {
  const story = useStory(storyId);
  const [opened, setOpened] = useState<LiveStory | null>(null);
  if (opened) return <MemorySheet story={opened} />;
  if (story.isPending) {
    return (
      <Screen title={TITLE}>
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!story.data) {
    return (
      <CantAdd storyId={storyId}>
        <CantOpen
          body={story.error?.message ?? "This story doesn't exist or you don't have access."}
          onRetry={canRetry(story.error) ? () => story.refetch() : undefined}
        />
      </CantAdd>
    );
  }
  // A memory of a memory is added to the original (api.add_memory re-roots), so
  // compose against the original's title and people (ux/F5).
  if (story.data.isMemory) {
    if (story.data.replyTo && story.data.replyTo !== storyId) return <MemoryFor storyId={story.data.replyTo} />;
    return (
      <CantAdd storyId={storyId}>
        <Text muted>This memory can&apos;t take memories of its own.</Text>
      </CantAdd>
    );
  }
  if (story.data.isDeleted) {
    return (
      <CantAdd storyId={storyId}>
        <Text muted>This story has been deleted, so it can&apos;t take new memories.</Text>
      </CantAdd>
    );
  }
  setOpened(story.data);
  return null;
}

/** Why it can't be added to, and anything written for it before (US-OFFLINE-02). */
function CantAdd({ storyId, children }: { storyId: string; children: React.ReactNode }) {
  const me = useMeOrThrow();
  const { initial, finish } = useDraft(me.id, `memory:${storyId}`);
  const [gone, setGone] = useState(false);
  return (
    <Screen title={TITLE}>
      {children}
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

/** Waits for anything written for it before. */
function MemorySheet({ story }: { story: LiveStory }) {
  const me = useMeOrThrow();
  const draft = useDraft(me.id, `memory:${story.id}`);
  if (draft.loading) {
    return (
      <Screen title={TITLE}>
        <ActivityIndicator />
      </Screen>
    );
  }
  return <MemoryForm story={story} draft={draft} />;
}

/** The composer with the story's people fixed. */
function MemoryForm({ story, draft }: { story: LiveStory; draft: KeptDraft }) {
  const me = useMeOrThrow();
  const profiles = useProfiles();
  const createStory = useCreateStory();
  const photoSource = usePhotoSource();
  const { change, flush, finish } = draft;
  const [firstKey] = useState(() => draft.initial?.saveKey ?? newKey());
  const keyFor = useSaveKey(firstKey);
  const saveKey = useRef(firstKey);

  const empty: ComposerInitial = { tellerProfileId: me.selfProfileId, title: '', plain: '', mentions: [], occurred: story.occurred };
  const [now, setNow] = useState<ComposerContent | null>(null);
  const [photos, setPhotos] = useState(false);
  const [busy, setBusy] = useState(false);
  const words = !!(now && (now.title.trim() || now.plain.trim()));
  const other = !!now && (now.tellerProfileId !== empty.tellerProfileId || !sameOccurred(now.occurred, empty.occurred));
  const leaveNow = useComposerGuard({ busy, words, other, photos, kept: !draft.failed, onDelete: () => void finish() });

  const keep = (next: ComposerContent) => {
    saveKey.current = keyFor(next);
    change(next.title.trim() || next.plain.trim() ? { ...next, saveKey: saveKey.current, storyTitle: story.title } : null);
  };

  return (
    <StoryComposer
      {...photoSource}
      screen={{ title: TITLE }}
      initial={draft.initial ?? empty}
      restored={draft.initial ? "Here's what you started." : undefined}
      kept={draft.kept}
      keepFailed={draft.failed}
      profiles={profiles.data}
      selfId={me.selfProfileId}
      knownNames={Object.fromEntries(story.people.map((p) => [p.id, p.displayName]))}
      submitLabel="Add memory"
      focusBody={!draft.initial}
      replyTo={{
        title: story.title,
        people: story.people.map((p) => ({ id: p.id, displayName: p.isSelf ? 'You' : p.displayName })),
      }}
      audience={memoryAudience}
      // Its people are the story's: nobody is added from here (server rule).
      onCreatePerson={() => Promise.reject(new Error('A memory adds nobody'))}
      onContentChange={(next, some) => {
        setNow(next);
        setPhotos(some);
        keep(next);
      }}
      onNewKey={() => {
        // As if the page had been emptied and the same words written again.
        keyFor({ title: '', plain: '' });
        if (now) keep(now);
      }}
      onSaving={setBusy}
      onSubmit={async (memory) => {
        await flush();
        await createStory.mutateAsync({ ...memory, replyTo: story.id, saveKey: saveKey.current });
        await finish();
        // Saved: nothing to lose, so leave without asking.
        leaveNow();
        // Back on the story it was added to: the original, even when answering a memory (ux/F5),
        // which then says once who will see it (JOY-R4-01).
        router.dismissTo({ pathname: '/story/[id]', params: { id: story.id, memory: '1' } });
      }}
    />
  );
}
