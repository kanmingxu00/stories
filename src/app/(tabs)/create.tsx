import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { createStory } from '@/domain/commands';
import { occurredFromTimestamp } from '@/domain/occurred';
import { canTellAs, canViewProfile } from '@/domain/policy';
import { displayName } from '@/domain/selectors';
import { useStore } from '@/store/StoreProvider';
import { Screen } from '@/ui/components';
import { StoryComposer, type ComposerInitial } from '@/ui/StoryComposer';

export default function CreateScreen() {
  const { state, accountId, account, run } = useStore();
  const params = useLocalSearchParams<{ about?: string; teller?: string }>();
  const [round, setRound] = useState(0);

  const teller =
    params.teller && canTellAs(state, accountId, params.teller).ok ? params.teller : account.selfProfileId;
  const about = params.about && canViewProfile(state, accountId, params.about).ok ? params.about : null;
  const aboutName = about ? displayName(state, accountId, about) : null;

  const initial: ComposerInitial = {
    tellerProfileId: teller,
    title: '',
    plain: about && aboutName ? `@${aboutName} ` : '',
    mentions: about && aboutName ? [{ profileId: about, display: aboutName }] : [],
    occurred: occurredFromTimestamp(new Date().toISOString()),
  };

  return (
    <Screen tab title="New story" subtitle="Write down a memory about someone.">
      <StoryComposer
        key={`${round}-${teller}-${about}`}
        initial={initial}
        submitLabel="Save story"
        onSubmit={(draft) => {
          const r = run((s, ctx, actor) => createStory(s, ctx, actor, draft));
          if (r.ok) {
            setRound((n) => n + 1);
            router.setParams({ about: undefined, teller: undefined });
            router.push(`/story/${r.value}`);
          }
          return r;
        }}
      />
    </Screen>
  );
}
