import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';

import { ApiError } from '@/api/contract';
import { useConnections, useCreateStory, useProfiles } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { mentionedIds } from '@/domain/mentions';
import { newKey } from '@/drafts/newKey';
import { isSending, list, remove, setSending, type Draft } from '@/drafts/store';
import { useDraft, useDrafts } from '@/drafts/useDraft';
import { useSaveKey } from '@/drafts/useSaveKey';
import { calledPerson, useAddPerson } from '@/ui/addPerson';
import { useAfterSave } from '@/ui/afterSave';
import { Screen } from '@/ui/components';
import { DraftList } from '@/ui/DraftList';
import { promptText } from '@/ui/NextStory';
import { takeAdded, type AddedPerson } from '@/ui/openWrite';
import { chosen, mentionableConnections, StoryComposer, type ComposerContent, type ComposerInitial } from '@/ui/StoryComposer';

type Link = { about?: string; teller?: string; prompt?: string };
/** One story being written. A new `n` is a new composer; the one before stays on the phone. */
type Seed = Link & {
  n: number;
  /** What it is saved with, until the page is emptied (US-OFFLINE-06). */
  saveKey: string;
  /** Just added, so the list of people may not have them yet. */
  added?: AddedPerson | null;
  /** Written earlier. */
  draft?: Draft;
  /** Someone added on another screen while this one is being written. */
  joined?: AddedPerson;
  /** Something unfinished is in the list below: the keyboard mustn't hide it. */
  quiet?: boolean;
};

/** Where it is kept: the same for as long as it is being written, whatever becomes of its key. */
const draftIdOf = (seed: Seed) => seed.draft?.id ?? `new:${seed.saveKey}`;

const TITLE = 'Write a story';
const RESTORED = "Here's the story you started.";

/**
 * Write. Everything typed is kept on the phone (US-OFFLINE-02), so a link, a
 * new story or someone added never replaces one that is unfinished: it goes to
 * "Not finished yet". A memory is never written here: it has its own sheet,
 * story/[id]/memory (TAP-R4-02); this only lists it.
 */
export default function CreateScreen() {
  const me = useMeOrThrow();
  const profiles = useProfiles();
  const params = useLocalSearchParams<Link>();
  const drafts = useDrafts(me.id);
  const [seed, setSeed] = useState<Seed | null>(null);
  const start = useCallback(
    (next: Omit<Seed, 'n' | 'saveKey'> & { saveKey?: string }) => setSeed((s) => ({ n: (s?.n ?? 0) + 1, saveKey: newKey(), ...next })),
    [],
  );

  /** What the composer on screen holds, for a link that arrives. */
  const words = useRef(false);
  const saving = useRef(false);
  /** Someone added while a save was running: if it goes through, the next story is about them. */
  const heldAdded = useRef<AddedPerson | null>(null);

  const follow = useCallback(
    (link: Link, added: AddedPerson | null) => {
      // Added on the way: they join the story being written (US-GHOST-05).
      if (added && words.current) {
        if (saving.current) heldAdded.current = added;
        setSeed((s) => s && { ...s, joined: added });
        return;
      }
      start({ ...link, added, quiet: words.current });
    },
    [start],
  );

  const { about: aboutId, teller: tellerId, prompt: promptKey } = params;
  const first = useRef(true);
  useEffect(() => {
    const opening = first.current;
    first.current = false;
    const linked = !!(aboutId || tellerId || promptKey);
    const link = { about: aboutId, teller: tellerId, prompt: promptKey };
    // Taken from the link once, then the link is cleared: coming back never repeats it.
    if (linked) router.setParams({ about: undefined, teller: undefined, prompt: undefined });
    const added = linked ? takeAdded(aboutId) : null;
    if (!opening) {
      if (linked) follow(link, added);
      return;
    }
    const open = (all: Draft[]) => {
      const newest = linked ? undefined : all.find((d) => d.id.startsWith('new:') && !isSending(d.id));
      const next = newest ? { saveKey: newest.saveKey, draft: newest } : { ...link, added, quiet: all.length > 0 };
      setSeed((s) => s ?? { n: 0, saveKey: newKey(), ...next });
    };
    list(me.id).then(open, () => open([]));
  }, [aboutId, tellerId, promptKey, follow, me.id]);

  const current = useRef(0);
  useEffect(() => {
    current.current = seed?.n ?? 0;
  }, [seed]);

  // Whether a link's people are the writer's own is only known from the list; nothing else waits for it.
  const checking = (seed?.about || seed?.teller) && !seed.added && !profiles.data && !profiles.error;
  if (!seed || checking) {
    return (
      <Screen tab title={TITLE}>
        <ActivityIndicator />
      </Screen>
    );
  }

  const mine = seed.n;
  const others = drafts.filter((d) => d.id !== draftIdOf(seed));
  return (
    <Writing
      key={seed.n}
      seed={seed}
      others={others}
      onWords={(has) => {
        words.current = has;
      }}
      onSaving={(is) => {
        saving.current = is;
        if (is) heldAdded.current = null;
      }}
      onFailed={(e, kept) => {
        // Still on screen: it says so itself, above Save.
        if (current.current === mine || (e instanceof ApiError && e.kind === 'closing')) return;
        Alert.alert(
          "Your last story isn't saved yet",
          kept ? "It's kept on this phone. To try again, open an empty Write and look under “Not finished yet”." : undefined,
        );
      }}
      onStartNew={() => start({ quiet: true })}
      onOpen={(d) => {
        if (d.id.startsWith('new:')) start({ saveKey: d.saveKey, draft: d });
        else if (d.id.startsWith('memory:')) router.push({ pathname: '/story/[id]/memory', params: { id: d.id.slice('memory:'.length) } });
        else router.push({ pathname: '/story/[id]/edit', params: { id: d.id.slice('edit:'.length) } });
      }}
      onSaved={(id) => {
        // Something else was asked for meanwhile: leave them there.
        if (current.current !== mine) return;
        const next = heldAdded.current;
        heldAdded.current = null;
        if (next) return start({ about: next.id, added: next });
        start({});
        router.push({ pathname: '/story/[id]', params: { id, saved: '1' } });
      }}
    />
  );
}

function Writing({
  seed,
  others,
  onWords,
  onSaving,
  onFailed,
  onStartNew,
  onOpen,
  onSaved,
}: {
  seed: Seed;
  others: Draft[];
  onWords: (has: boolean) => void;
  onSaving: (is: boolean) => void;
  onFailed: (e: unknown, kept: boolean) => void;
  onStartNew: () => void;
  onOpen: (draft: Draft) => void;
  onSaved: (id: string) => void;
}) {
  const me = useMeOrThrow();
  const profiles = useProfiles();
  // People you're connected with can be mentioned in a new story (ACT-10).
  const connections = useConnections();
  const createStory = useCreateStory();
  const addPerson = useAddPerson();
  const afterSave = useAfterSave();
  const draftId = draftIdOf(seed);
  const draft = useDraft(me.id, draftId, seed.draft ?? null);
  const keyFor = useSaveKey(seed.saveKey);
  const saveKey = useRef(seed.saveKey);
  const { change, flush, finish } = draft;

  // Leaving the tab, or opening something over it.
  useFocusEffect(useCallback(() => () => void flush(), [flush]));

  const people = profiles.data ?? [];
  const [initial] = useState<ComposerInitial>(() => {
    if (seed.draft) return seed.draft;
    const about = people.find((p) => p.id === seed.about && !p.isSelf) ?? seed.added;
    return {
      // A page the writer doesn't look after is ignored (US-COMPOSE-06).
      tellerProfileId: people.find((p) => p.id === seed.teller)?.id ?? me.selfProfileId,
      title: '',
      plain: '',
      mentions: [],
      about: about ? [chosen(about)] : [],
      // No date until the writer sets one (TAP-02): most stories are memories from long ago.
      occurred: null,
    };
  });
  const told = initial.tellerProfileId !== me.selfProfileId;

  // The starter question Home asked, kept above the story (ACT-R2-02); resolved by key, never from link text.
  const promptKey = seed.draft ? seed.draft.prompt : seed.prompt;
  const asked = initial.about?.[0];
  const subject = asked && people.find((p) => p.id === asked.profileId);
  const prompt = promptText(promptKey, subject ? (subject.label ?? subject.name) : (asked?.display ?? null));

  const onContentChange = (now: ComposerContent) => {
    const has = !!(now.title.trim() || now.plain.trim());
    onWords(has);
    saveKey.current = keyFor(now);
    change(has ? { ...now, saveKey: saveKey.current, prompt: promptKey } : null);
  };

  return (
    <StoryComposer
      screen={{ tab: true, title: TITLE }}
      initial={initial}
      profiles={profiles.data}
      selfId={me.selfProfileId}
      onRetryPeople={!profiles.data && profiles.error ? () => void profiles.refetch() : undefined}
      connections={mentionableConnections(connections.data)}
      connectionsLoaded={!!connections.data}
      checkPeople={!!seed.draft}
      added={seed.joined}
      submitLabel="Save story"
      prompt={prompt}
      focusBody={(!!initial.about?.length || told) && !seed.draft && !seed.quiet}
      restored={seed.draft ? RESTORED : undefined}
      onStartNew={onStartNew}
      kept={draft.kept}
      keepFailed={draft.failed}
      onContentChange={onContentChange}
      onCreatePerson={(name) => addPerson(calledPerson(name))}
      onAddMemoryTo={(id) => router.push({ pathname: '/story/[id]/memory', params: { id } })}
      onSubmit={async (story) => {
        onSaving(true);
        setSending(draftId, true);
        let kept = false;
        try {
          kept = await flush();
          const id = await createStory.mutateAsync({ ...story, saveKey: saveKey.current });
          await finish();
          afterSave({ about: [story.tellerProfileId, ...mentionedIds(story.body)].filter((p) => p !== me.selfProfileId), prompt: promptKey });
          onSaved(id);
        } catch (e) {
          onFailed(e, kept);
          throw e;
        } finally {
          setSending(draftId, false);
          onSaving(false);
        }
      }}>
      <DraftList drafts={others} profiles={people} onOpen={onOpen} onDelete={(d) => void remove(me.id, d.id)} />
    </StoryComposer>
  );
}
