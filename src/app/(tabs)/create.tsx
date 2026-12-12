import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { useCreateProfile, useCreateStory, useProfiles } from '@/api/hooks';
import { occurredFromTimestamp } from '@/domain/occurred';
import { Screen } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
import { StoryComposer, type ComposerInitial } from '@/ui/StoryComposer';

export default function CreateScreen() {
  const profiles = useProfiles();
  const createStory = useCreateStory();
  const createProfile = useCreateProfile();
  const params = useLocalSearchParams<{ about?: string; teller?: string }>();
  // Who the next story is by/about. Taken from the link once, then the link is
  // cleared, so clearing it later can never wipe a draft that is being typed.
  const [seed, setSeed] = useState<{ n: number; about?: string; teller?: string }>({
    n: 0,
    about: params.about,
    teller: params.teller,
  });
  const link = `${params.about ?? ''}|${params.teller ?? ''}`;
  const [lastLink, setLastLink] = useState(link);
  if (link !== lastLink) {
    setLastLink(link);
    if (params.about || params.teller) setSeed((s) => ({ n: s.n + 1, about: params.about, teller: params.teller }));
  }
  useEffect(() => {
    if (params.about || params.teller) router.setParams({ about: undefined, teller: undefined });
  }, [params.about, params.teller]);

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

  const initial: ComposerInitial = {
    tellerProfileId: teller,
    title: '',
    plain: about && aboutName ? `@${aboutName} ` : '',
    mentions: about && aboutName ? [{ profileId: about.id, display: aboutName }] : [],
    occurred: occurredFromTimestamp(new Date().toISOString()),
  };

  return (
    <Screen tab title="Write a story" subtitle="Write down a memory about someone.">
      <StoryComposer
        key={`${seed.n}-${teller}-${about?.id ?? ''}`}
        initial={initial}
        profiles={list}
        submitLabel="Save story"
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
