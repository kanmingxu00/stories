import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { useCreateProfile, useEditStory, useProfiles, useStory } from '@/api/hooks';
import { audienceSentence } from '@/domain/audience';
import { deserialize } from '@/domain/mentions';
import { EmptyState, Screen } from '@/ui/components';
import { StoryComposer } from '@/ui/StoryComposer';

export default function EditStoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = useStory(id);
  const profiles = useProfiles();
  const edit = useEditStory();
  const createProfile = useCreateProfile();

  if (story.isPending || profiles.isPending) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!story.data || !profiles.data || story.data.isDeleted) {
    return (
      <Screen>
        <EmptyState title="Can't edit" body="This story can't be edited right now." />
      </Screen>
    );
  }

  const s = story.data;
  const { plain, mentions } = deserialize(s.body);
  const knownNames = Object.fromEntries(s.people.map((p) => [p.id, p.isSelf ? 'you' : p.displayName]));
  return (
    <Screen>
      <StoryComposer
        initial={{ tellerProfileId: s.tellerProfileId, title: s.title, plain, mentions, occurred: s.occurred }}
        profiles={profiles.data}
        knownNames={knownNames}
        submitLabel="Save changes"
        audience={`${audienceSentence(s.lookedAfterBy ?? [])} Anyone it has been shared with can still read it.`}
        onCreatePerson={(name) => createProfile.mutateAsync({ name })}
        onSubmit={async (draft) => {
          await edit.mutateAsync({ id, draft });
          router.back();
        }}
      />
    </Screen>
  );
}
