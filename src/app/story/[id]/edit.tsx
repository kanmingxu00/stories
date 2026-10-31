import { router, useLocalSearchParams } from 'expo-router';

import { editStory } from '@/domain/commands';
import { deserialize } from '@/domain/mentions';
import { canEditStory, latestContent } from '@/domain/policy';
import { useStore } from '@/store/StoreProvider';
import { EmptyState, Screen } from '@/ui/components';
import { StoryComposer } from '@/ui/StoryComposer';

export default function EditStoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, accountId, run } = useStore();
  const story = state.stories.find((s) => s.id === id);
  const current = story && latestContent(story);

  if (!story || !current || !canEditStory(state, accountId, story).ok) {
    return (
      <Screen>
        <EmptyState title="Can't edit" body="This story can't be edited right now." />
      </Screen>
    );
  }

  const { plain, mentions } = deserialize(current.body);
  return (
    <Screen>
      <StoryComposer
        previous={current}
        initial={{ tellerProfileId: current.tellerProfileId, title: current.title, plain, mentions, occurred: current.occurred }}
        submitLabel="Save changes"
        onSubmit={(draft) => {
          const r = run((s, ctx, actor) => editStory(s, ctx, actor, id, draft));
          if (r.ok) router.back();
          return r;
        }}
      />
    </Screen>
  );
}
