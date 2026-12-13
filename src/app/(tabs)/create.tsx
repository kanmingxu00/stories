import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { useConnections, useCreateProfile, useCreateStory, useProfiles } from '@/api/hooks';
import { Screen } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
import { promptText } from '@/ui/NextStory';
import { mentionableConnections, StoryComposer, type ComposerInitial } from '@/ui/StoryComposer';

export default function CreateScreen() {
  const profiles = useProfiles();
  // People you're connected with can be mentioned in a new story (ACT-10).
  const connections = useConnections();
  const createStory = useCreateStory();
  const createProfile = useCreateProfile();
  const params = useLocalSearchParams<{ about?: string; teller?: string; prompt?: string }>();
  // Who the next story is by/about. Taken from the link once, then the link is
  // cleared, so clearing it later can never wipe a draft that is being typed.
  // A memory is never written here: it has its own sheet, story/[id]/memory (TAP-R4-02).
  const [seed, setSeed] = useState<{ n: number; about?: string; teller?: string; prompt?: string }>({
    n: 0,
    about: params.about,
    teller: params.teller,
    prompt: params.prompt,
  });
  const link = `${params.about ?? ''}|${params.teller ?? ''}|${params.prompt ?? ''}`;
  const [lastLink, setLastLink] = useState(link);
  if (link !== lastLink) {
    setLastLink(link);
    if (params.about || params.teller || params.prompt)
      setSeed((s) => ({ n: s.n + 1, about: params.about, teller: params.teller, prompt: params.prompt }));
  }
  useEffect(() => {
    if (params.about || params.teller || params.prompt)
      router.setParams({ about: undefined, teller: undefined, prompt: undefined });
  }, [params.about, params.teller, params.prompt]);

  if (!profiles.data) {
    return (
      <Screen tab title="Write a story">
        {profiles.error ? <LoadError what="people" onRetry={() => profiles.refetch()} /> : <ActivityIndicator />}
      </Screen>
    );
  }

  const list = profiles.data;
  const self = list.find((p) => p.isSelf);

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
