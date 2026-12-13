import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import type { ProfileSummary, StoryDraft } from '@/api/contract';
import { useConnections, useCreateProfile, useCreateStory, useProfiles, useStory } from '@/api/hooks';
import { Button, Screen, Text } from '@/ui/components';
import { canRetry, CantOpen, LoadError } from '@/ui/ErrorState';
import { memoryAudience } from '@/ui/Memories';
import { promptText } from '@/ui/NextStory';
import { mentionableConnections, StoryComposer, type ComposerInitial } from '@/ui/StoryComposer';

export default function CreateScreen() {
  const profiles = useProfiles();
  // People you're connected with can be mentioned in a new story (ACT-10); a memory keeps its story's people.
  const connections = useConnections();
  const createStory = useCreateStory();
  const createProfile = useCreateProfile();
  const params = useLocalSearchParams<{ about?: string; teller?: string; prompt?: string; replyTo?: string }>();
  // Who the next story is by/about. Taken from the link once, then the link is
  // cleared, so clearing it later can never wipe a draft that is being typed.
  // replyTo: adding a memory to that story (ACT-04).
  const [seed, setSeed] = useState<{ n: number; about?: string; teller?: string; prompt?: string; replyTo?: string }>({
    n: 0,
    about: params.about,
    teller: params.teller,
    prompt: params.prompt,
    replyTo: params.replyTo,
  });
  const link = `${params.about ?? ''}|${params.teller ?? ''}|${params.prompt ?? ''}|${params.replyTo ?? ''}`;
  const [lastLink, setLastLink] = useState(link);
  if (link !== lastLink) {
    setLastLink(link);
    if (params.about || params.teller || params.prompt || params.replyTo)
      setSeed((s) => ({
        n: s.n + 1,
        about: params.about,
        teller: params.teller,
        prompt: params.prompt,
        replyTo: params.replyTo,
      }));
  }
  useEffect(() => {
    if (params.about || params.teller || params.prompt || params.replyTo)
      router.setParams({ about: undefined, teller: undefined, prompt: undefined, replyTo: undefined });
  }, [params.about, params.teller, params.prompt, params.replyTo]);

  if (!profiles.data) {
    return (
      <Screen tab title="Write a story">
        {profiles.error ? <LoadError what="people" onRetry={() => profiles.refetch()} /> : <ActivityIndicator />}
      </Screen>
    );
  }

  const list = profiles.data;
  const self = list.find((p) => p.isSelf);

  if (seed.replyTo) {
    return (
      <Screen tab title="Add your memory" subtitle="Write down how you remember it.">
        <MemoryComposer
          key={`${seed.n}-${seed.replyTo}`}
          storyId={seed.replyTo}
          profiles={list}
          self={self}
          onCreatePerson={(name) => createProfile.mutateAsync({ name })}
          onSave={async (draft) => {
            await createStory.mutateAsync(draft);
            // The story it was added to: the original, even when answering a memory (ux/F5).
            const storyId = draft.replyTo ?? (seed.replyTo as string);
            setSeed((s) => ({ n: s.n + 1 }));
            router.push({ pathname: '/story/[id]', params: { id: storyId } });
          }}
          onCancel={() => setSeed((s) => ({ n: s.n + 1 }))}
        />
      </Screen>
    );
  }

  const teller = list.find((p) => p.id === seed.teller)?.id ?? self?.id ?? null;
  const about = list.find((p) => p.id === seed.about && !p.isSelf);
  const aboutName = about ? (about.label ?? about.name) : null;
  // Opened about someone, or to write down a story someone else told: start typing straight away.
  const toldBySomeoneElse = teller != null && teller === seed.teller && teller !== self?.id;
  // The starter question Home asked, kept above the story (ACT-R2-02); resolved by key, never from link text.
  const prompt = promptText(seed.prompt, aboutName);

  const initial: ComposerInitial = {
    tellerProfileId: teller,
    title: '',
    plain: about && aboutName ? `@${aboutName} ` : '',
    mentions: about && aboutName ? [{ profileId: about.id, display: aboutName }] : [],
    // No date until the writer sets one (TAP-02): most stories are memories from long ago.
    occurred: null,
  };

  return (
    <Screen tab title="Write a story" subtitle="Write down a memory about someone.">
      <StoryComposer
        key={`${seed.n}-${teller}-${about?.id ?? ''}`}
        initial={initial}
        profiles={list}
        connections={mentionableConnections(connections.data)}
        submitLabel="Save story"
        prompt={prompt}
        focusBody={!!about || toldBySomeoneElse}
        onCreatePerson={(name) => createProfile.mutateAsync({ name })}
        onSubmit={async (draft) => {
          const id = await createStory.mutateAsync(draft);
          setSeed((s) => ({ n: s.n + 1 }));
          router.push({ pathname: '/story/[id]', params: { id, saved: '1' } });
        }}
      />
    </Screen>
  );
}

/** Adding a memory to a story (ACT-04): the composer with the story's people fixed. */
function MemoryComposer({
  storyId,
  profiles,
  self,
  onCreatePerson,
  onSave,
  onCancel,
}: {
  storyId: string;
  profiles: ProfileSummary[];
  self: ProfileSummary | undefined;
  onCreatePerson: (name: string) => Promise<string>;
  onSave: (draft: StoryDraft) => Promise<void>;
  onCancel: () => void;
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
          onSave={onSave}
          onCancel={onCancel}
        />
      );
    }
    return (
      <>
        <Text muted>This memory can&apos;t take memories of its own.</Text>
        <Button kind="secondary" label="Write a new story instead" onPress={onCancel} />
      </>
    );
  }
  if (story.isDeleted) {
    return (
      <>
        <Text muted>This story has been deleted, so it can&apos;t take new memories.</Text>
        <Button kind="secondary" label="Write a new story instead" onPress={onCancel} />
      </>
    );
  }
  return (
    <>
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
        onSubmit={(draft) => onSave({ ...draft, replyTo: story.id })}
      />
      <Button kind="ghost" label="Write a new story instead" onPress={onCancel} />
    </>
  );
}
