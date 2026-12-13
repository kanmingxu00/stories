import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';

import type { ProfileSummary, StoryDraft } from '@/api/contract';
import { useCreateProfile, useCreateStory, useProfiles, useStory } from '@/api/hooks';
import { Screen, Text } from '@/ui/components';
import { canRetry, CantOpen, LoadError } from '@/ui/ErrorState';
import { memoryAudience } from '@/ui/Memories';
import { StoryComposer } from '@/ui/StoryComposer';

/**
 * Adding your memory to a story (ACT-04), as a sheet over the story with
 * Cancel at the top (TAP-R4-02). The Write tab never holds a memory, so it
 * always opens a new story.
 */
export default function AddMemoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profiles = useProfiles();
  const createStory = useCreateStory();
  const createProfile = useCreateProfile();
  // A sheet closes with a swipe or Cancel: ask before losing words (CL-2).
  const [dirty, setDirty] = useState(false);
  const allowLeaving = usePreventRemove(dirty, ({ repeat }) =>
    Alert.alert('Discard this memory?', "What you've written here won't be kept.", [
      { text: 'Keep writing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setDirty(false);
          repeat();
        },
      },
    ]),
  );

  if (!profiles.data) {
    return (
      <Screen title="Add your memory">
        {profiles.error ? <LoadError what="people" onRetry={() => profiles.refetch()} /> : <ActivityIndicator />}
      </Screen>
    );
  }
  const list = profiles.data;
  return (
    <Screen title="Add your memory" subtitle="Write down how you remember it.">
      <MemoryComposer
        storyId={id}
        profiles={list}
        self={list.find((p) => p.isSelf)}
        onCreatePerson={(name) => createProfile.mutateAsync({ name })}
        onDirtyChange={setDirty}
        onSave={async (draft) => {
          await createStory.mutateAsync(draft);
          // Saved: nothing to lose, so leave without asking.
          setDirty(false);
          allowLeaving();
          // Back on the story it was added to: the original, even when answering a memory (ux/F5),
          // which then says once who will see it (JOY-R4-01).
          router.dismissTo({ pathname: '/story/[id]', params: { id: draft.replyTo ?? id, memory: '1' } });
        }}
      />
    </Screen>
  );
}

/** The composer with the story's people fixed. */
function MemoryComposer({
  storyId,
  profiles,
  self,
  onCreatePerson,
  onDirtyChange,
  onSave,
}: {
  storyId: string;
  profiles: ProfileSummary[];
  self: ProfileSummary | undefined;
  onCreatePerson: (name: string) => Promise<string>;
  onDirtyChange: (dirty: boolean) => void;
  onSave: (draft: StoryDraft) => Promise<void>;
}) {
  const original = useStory(storyId);
  if (original.isPending) return <ActivityIndicator />;
  if (!original.data) {
    return (
      <CantOpen
        body={original.error?.message ?? "This story doesn't exist or you don't have access."}
        onRetry={canRetry(original.error) ? () => original.refetch() : undefined}
      />
    );
  }
  const story = original.data;
  // A memory of a memory is added to the original (api.add_memory re-roots), so
  // compose against the original's title and people (ux/F5).
  if (story.isMemory) {
    if (story.replyTo && story.replyTo !== storyId) {
      return (
        <MemoryComposer
          storyId={story.replyTo}
          profiles={profiles}
          self={self}
          onCreatePerson={onCreatePerson}
          onDirtyChange={onDirtyChange}
          onSave={onSave}
        />
      );
    }
    return <Text muted>This memory can&apos;t take memories of its own.</Text>;
  }
  if (story.isDeleted) {
    return <Text muted>This story has been deleted, so it can&apos;t take new memories.</Text>;
  }
  return (
    <StoryComposer
      initial={{ tellerProfileId: self?.id ?? null, title: '', plain: '', mentions: [], occurred: story.occurred }}
      profiles={profiles}
      knownNames={Object.fromEntries(story.people.map((p) => [p.id, p.displayName]))}
      submitLabel="Add memory"
      focusBody
      replyTo={{
        title: story.title,
        people: story.people.map((p) => ({ id: p.id, displayName: p.isSelf ? 'You' : p.displayName })),
      }}
      audience={memoryAudience}
      onCreatePerson={onCreatePerson}
      onDirtyChange={onDirtyChange}
      onSubmit={(draft) => onSave({ ...draft, replyTo: story.id })}
    />
  );
}
