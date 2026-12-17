import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import type { LiveStory, ProfileSummary } from '@/api/contract';
import { useConnections, useCreateProfile, useEditStory, useProfiles, useStory } from '@/api/hooks';
import { audienceSentence } from '@/domain/audience';
import { canChangeStory, notTheWriter } from '@/domain/authorship';
import { deserialize } from '@/domain/mentions';
import { EmptyState, Screen } from '@/ui/components';
import { memoryAudience } from '@/ui/Memories';
import { mentionableConnections, StoryComposer, type ComposerReplyTo } from '@/ui/StoryComposer';

export default function EditStoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = useStory(id);
  const profiles = useProfiles();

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
  // Only whoever told a memory changes it (FN-R4-03; server: app.lock_story).
  if (!canChangeStory(story.data)) {
    return (
      <Screen>
        <EmptyState title="Can't edit" body={notTheWriter} />
      </Screen>
    );
  }
  if (story.data.isMemory && story.data.replyTo) {
    return <EditMemoryWithOriginal story={story.data} rootId={story.data.replyTo} profiles={profiles.data} />;
  }
  return <EditForm story={story.data} profiles={profiles.data} />;
}

/** A memory whose original the editor can open: show the original's title and people (merge/C1). */
function EditMemoryWithOriginal({ story, rootId, profiles }: { story: LiveStory; rootId: string; profiles: ProfileSummary[] }) {
  const root = useStory(rootId);
  if (root.isPending) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }
  const original = root.data && !root.data.isDeleted ? root.data : null;
  return <EditForm story={story} profiles={profiles} original={original} />;
}

function EditForm({ story: s, profiles, original }: { story: LiveStory; profiles: ProfileSummary[]; original?: LiveStory | null }) {
  const edit = useEditStory();
  const createProfile = useCreateProfile();
  const connections = useConnections();
  const { plain, mentions } = deserialize(s.body);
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
  const tellerFixed = !profiles.some((p) => p.id === s.tellerProfileId);
  return (
    <Screen>
      <StoryComposer
        initial={{ tellerProfileId: s.tellerProfileId, title: s.title, plain, mentions, occurred: s.occurred }}
        profiles={profiles}
        knownNames={knownNames}
        // People you're connected with can be mentioned in a story, not in a memory (server rule, ACT-10).
        connections={s.isMemory ? [] : mentionableConnections(connections.data)}
        submitLabel="Save changes"
        replyTo={replyTo}
        tellerFixed={tellerFixed}
        audience={
          s.isMemory
            ? memoryAudience
            : `${audienceSentence(s.lookedAfterBy ?? [])} Anyone it has been shared with can still read it.`
        }
        onCreatePerson={(name) => createProfile.mutateAsync({ name })}
        onSubmit={async (draft) => {
          await edit.mutateAsync({ id: s.id, draft });
          router.back();
        }}
      />
    </Screen>
  );
}
