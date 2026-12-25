import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';

import { useConnections, useCreateProfile, useCreateStory, useProfiles } from '@/api/hooks';
import { mentionedIds, sanitizeDisplay, serialize } from '@/domain/mentions';
import { Screen } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
import { promptText } from '@/ui/NextStory';
import { takeAdded, type AddedPerson } from '@/ui/openWrite';
import { mentionableConnections, StoryComposer, type ComposerInitial } from '@/ui/StoryComposer';

type Link = { about?: string; teller?: string; prompt?: string };
/** What the composer opens with: a link's people and question, or a story carried on. */
type Seed = Link & { n: number; added?: AddedPerson; carried?: { draft: ComposerInitial; prompt?: string } };

/** The story so far with this person at the end, called what the writer calls them (or by name, in someone else's voice). */
function withPerson(draft: ComposerInitial, p: AddedPerson, selfId: string | undefined): ComposerInitial {
  const own = sanitizeDisplay(draft.tellerProfileId === selfId ? (p.label ?? p.name) : p.name);
  // Someone whose name was deleted from the story again no longer holds it.
  const inText = mentionedIds(serialize(draft.plain, draft.mentions));
  const mentions = draft.mentions.filter((m) => inText.includes(m.profileId));
  // Two people can be called the same, by full name too; the text alone couldn't tell them apart.
  const taken = (d: string) => mentions.some((m) => m.display === d && m.profileId !== p.id);
  let display = own;
  if (taken(own)) {
    // Nor may it be words already there: "@Dad 2 years later" is still about the first Dad.
    const free = (d: string) => !taken(d) && !draft.plain.includes(`@${d}`);
    display = sanitizeDisplay(p.name);
    for (let n = 2; !free(display); n += 1) display = `${own} ${n}`;
  }
  const gap = !draft.plain || /\s$/.test(draft.plain) ? '' : ' ';
  return { ...draft, plain: `${draft.plain}${gap}@${display} `, mentions: [...mentions, { profileId: p.id, display }] };
}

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
  const [seed, setSeed] = useState<Seed>({ n: 0, about: params.about, teller: params.teller, prompt: params.prompt });
  const start = useCallback((next: Omit<Seed, 'n'>) => setSeed((s) => ({ n: s.n + 1, ...next })), []);
  // What the composer holds, and the words this screen put in it (the person a link was about).
  const draft = useRef<ComposerInitial | null>(null);
  const onDraftChange = useCallback((now: ComposerInitial) => {
    draft.current = now;
  }, []);
  const about = seed.carried ? undefined : (profiles.data?.find((p) => p.id === seed.about && !p.isSelf) ?? seed.added);
  const aboutName = about ? (about.label ?? about.name) : null;
  const prefill = aboutName ? `@${aboutName} ` : '';
  // The starter question Home asked, kept above the story (ACT-R2-02); resolved by key, never from link text.
  const prompt = seed.carried ? seed.carried.prompt : promptText(seed.prompt, aboutName);
  const prefilled = useRef('');
  const question = useRef<string | undefined>(undefined);
  useEffect(() => {
    prefilled.current = prefill;
    question.current = prompt;
  }, [prefill, prompt]);
  const saving = useRef(false);
  /** A link that came while a save was running waits for its answer. */
  const held = useRef<{ link: Link; added: AddedPerson | null } | null>(null);

  const people = useRef(profiles.data);
  useEffect(() => {
    people.current = profiles.data;
  }, [profiles.data]);

  // A link never wipes a story being typed (NEW-1).
  const follow = useCallback(
    (link: Link, added: AddedPerson | null) => {
      if (saving.current) {
        held.current = { link, added };
        return;
      }
      const now = draft.current;
      const words = now && (now.title.trim() || (now.plain.trim() && now.plain.trim() !== prefilled.current.trim()));
      if (!now || !words) return start({ ...link, added: added ?? undefined });
      if (added) {
        const selfId = people.current?.find((p) => p.isSelf)?.id;
        start({ carried: { draft: withPerson(now, added, selfId), prompt: question.current } });
        return;
      }
      Alert.alert("You're in the middle of a story", 'Start a new one, or keep writing?', [
        { text: 'Keep writing', style: 'cancel' },
        { text: 'Start a new one', style: 'destructive', onPress: () => start(link) },
      ]);
    },
    [start],
  );

  const { about: aboutId, teller: tellerId, prompt: promptKey } = params;
  // The link this screen was opened with is already in the first seed.
  const first = useRef(true);
  useEffect(() => {
    const opening = first.current;
    first.current = false;
    if (!aboutId && !tellerId && !promptKey) return;
    router.setParams({ about: undefined, teller: undefined, prompt: undefined });
    const added = takeAdded(aboutId);
    const link = { about: aboutId, teller: tellerId, prompt: promptKey };
    if (!opening) follow(link, added);
    // The list may not have them yet, and the first seed only has their id.
    else if (added && !people.current?.some((p) => p.id === added.id)) start({ ...link, added });
  }, [aboutId, tellerId, promptKey, follow, start]);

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
  // Opened about someone, or to write down a story someone else told: start typing straight away.
  const toldBySomeoneElse = teller != null && teller === seed.teller && teller !== self?.id;
  const initial: ComposerInitial = seed.carried?.draft ?? {
    tellerProfileId: teller,
    title: '',
    plain: prefill,
    mentions: about && aboutName ? [{ profileId: about.id, display: aboutName }] : [],
    // No date until the writer sets one (TAP-02): most stories are memories from long ago.
    occurred: null,
  };

  return (
    <Screen tab title="Write a story" subtitle="Write down a memory about someone.">
      <StoryComposer
        // Only a new seed starts over: a list that reloads never does.
        key={seed.n}
        initial={initial}
        profiles={list}
        connections={mentionableConnections(connections.data)}
        submitLabel="Save story"
        prompt={prompt}
        focusBody={!!about || toldBySomeoneElse || !!seed.carried}
        onDraftChange={onDraftChange}
        onCreatePerson={(name) => createProfile.mutateAsync({ name })}
        onSubmit={async (story) => {
          saving.current = true;
          let id: string | undefined;
          try {
            id = await createStory.mutateAsync(story);
          } catch (e) {
            // Goes along if the story is carried on below: the composer that would show it is replaced.
            if (draft.current) draft.current = { ...draft.current, error: (e as Error).message };
            throw e;
          } finally {
            saving.current = false;
            const next = held.current;
            held.current = null;
            // Saved: what was asked for meanwhile opens fresh. Not saved: the words are still here, so ask.
            if (next && id) start(next.link);
            else if (next) follow(next.link, next.added);
            else if (id) {
              start({});
              router.push({ pathname: '/story/[id]', params: { id, saved: '1' } });
            }
          }
        }}
      />
    </Screen>
  );
}
