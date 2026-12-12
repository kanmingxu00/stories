import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { useCreateProfile, useCreateStory, useProfiles } from '@/api/hooks';
import { occurredFromTimestamp } from '@/domain/occurred';
import { Screen } from '@/ui/components';
import { StoryComposer, type ComposerInitial } from '@/ui/StoryComposer';

export default function CreateScreen() {
  const profiles = useProfiles();
  const createStory = useCreateStory();
  const createProfile = useCreateProfile();
  const params = useLocalSearchParams<{ about?: string; teller?: string }>();
  const [round, setRound] = useState(0);

  if (!profiles.data) {
    return (
      <Screen tab title="New story">
        <ActivityIndicator />
      </Screen>
    );
  }

  const list = profiles.data;
  const self = list.find((p) => p.isSelf);
  const teller = list.find((p) => p.id === params.teller)?.id ?? self?.id ?? null;
  const about = list.find((p) => p.id === params.about && !p.isSelf);
  const aboutName = about ? (about.label ?? about.name) : null;

  const initial: ComposerInitial = {
    tellerProfileId: teller,
    title: '',
    plain: about && aboutName ? `@${aboutName} ` : '',
    mentions: about && aboutName ? [{ profileId: about.id, display: aboutName }] : [],
    occurred: occurredFromTimestamp(new Date().toISOString()),
  };

  return (
    <Screen tab title="New story" subtitle="Write down a memory about someone.">
      <StoryComposer
        key={`${round}-${teller}-${about?.id}`}
        initial={initial}
        profiles={list}
        submitLabel="Save story"
        focusBody={!!about}
        onCreatePerson={(name) => createProfile.mutateAsync({ name })}
        onSubmit={async (draft) => {
          const id = await createStory.mutateAsync(draft);
          setRound((n) => n + 1);
          router.setParams({ about: undefined, teller: undefined });
          router.push(`/story/${id}`);
        }}
      />
    </Screen>
  );
}
