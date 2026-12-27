import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Keyboard,
  ScrollView,
  TextInput,
  View,
  type TextInputSelectionChangeEvent,
} from 'react-native';

import { ApiError, type Connection, type Photo, type ProfileSummary, type StoryDraft } from '@/api/contract';
import { usePeopleInMyStories } from '@/api/hooks';
import { audienceSentence } from '@/domain/audience';
import { LIMITS, validateDraft } from '@/domain/draft';
import {
  activeMentionQuery,
  followEdit,
  foldName,
  nameAtStart,
  replaceQuery,
  sanitizeDisplay,
  serialize,
  unlink,
  type DraftMention,
} from '@/domain/mentions';
import { cleanName, composeBody, saysRelation, type AboutPerson } from '@/domain/people';
import type { OccurredDate } from '@/domain/types';
import { useUnsavedPhotos } from '@/drafts/unsaved';
import type { PhotoSource } from '@/photos/usePhotoSource';

import { addPersonError } from './addPerson';
import { Announced } from './Announced';
import { ActionFooter, Button, Chip, Field, Row, Screen, Text, useStacked } from './components';
import { ComposerPhotos, PhotoNotSent, photoProblem, photosMustGoAgain, say, useComposerPhotos } from './ComposerPhotos';
import { LoadError } from './ErrorState';
import { OccurredPicker } from './OccurredPicker';
import { calls, candidatesFrom, isCalled, knownElsewhere, matches, PersonPicker, type Candidate, type Choice, type ComposerConnection } from './PersonPicker';
import { radius, space, type, useTheme } from './theme';

export type { ComposerConnection } from './PersonPicker';

/** Everything someone has written or chosen so far. */
export type ComposerContent = {
  tellerProfileId: string | null;
  title: string;
  plain: string;
  /** "@Dad" already in the text: edits and memories only. */
  mentions: DraftMention[];
  /** Who it is about. The chips, and exactly who the saved story will mention (REL-2). */
  about: AboutPerson[];
  /** null: no date yet; the writer adds one only if they want to (TAP-02). */
  occurred: OccurredDate | null;
  /** Photos were added here. Nothing else about them is ever told, because this is written to the phone. */
  hadPhotos?: true;
};

export type ComposerInitial = Omit<ComposerContent, 'about'> & {
  about?: AboutPerson[];
  /** Those the story already has: an edit. Left out for a new story. */
  photos?: Photo[];
  /** Something to say above Save from the start. */
  error?: string | null;
};

/** Connections that have their own page to mention; while they load, none. */
export const mentionableConnections = (list: Connection[] | undefined): ComposerConnection[] =>
  (list ?? []).flatMap((c) => (c.selfProfileId ? [{ profileId: c.selfProfileId, displayName: c.displayName }] : []));

/** The story a memory is being added to (ACT-04). Its people are fixed: the server copies them. */
export type ComposerReplyTo = {
  title: string;
  people: { id: string; displayName: string }[];
  /** Words before the title; "Adding to" by default. Editing a memory says "A memory of". */
  heading?: string;
};

/** How many people are offered as chips besides those already chosen. */
const OFFERED = 5;
const WHO = 'Who is this story about?';

/** `order`: when they were chosen, so two people called the same are linked in the order they were picked (REL-2). */
type ChipState = { person: AboutPerson; on: boolean; order: number };
const nextOrder = (all: ChipState[]) => Math.max(0, ...all.map((c) => c.order)) + 1;
/** Who is chosen, first picked first. */
const picked = (all: ChipState[]) =>
  all
    .filter((c) => c.on)
    .sort((a, b) => a.order - b.order)
    .map((c) => c.person);

/** Someone chosen here. What they are called in the text is worked out on Save, from who is telling it. */
export const chosen = (p: Choice): AboutPerson => ({ profileId: p.id, display: calls(p), names: [calls(p), p.name] });

/** What the last try at saving says, and what became of the words (W 3.5). `photos`: there are some the phone doesn't keep. */
export function saveProblem(e: unknown, kept: boolean, submitLabel: string, photos = false): string | null {
  if (e instanceof PhotoNotSent) return photoProblem(e, submitLabel);
  const kind = e instanceof ApiError ? e.kind : 'unknown';
  const some = "Your story is kept on this phone. Photos and their words aren't, so stay on this screen.";
  const words = !kept ? "Stay on this screen so you don't lose it." : photos ? some : 'Everything you wrote is kept on this phone.';
  switch (kind) {
    // The app is on its way to the closing screen.
    case 'closing':
      return null;
    case 'network':
      return `Couldn't save yet. ${words} Check your connection, then tap ${submitLabel} again.`;
    case 'unknown':
      return `Something went wrong and it isn't saved yet. ${words} Try again in a moment.`;
    default:
      return `${(e as Error).message} ${kept && !photos ? 'What you wrote is kept on this phone.' : words}`;
  }
}

/** The key these words were saved with belongs to a story that has moved on (app.saved_before): they need another. */
const needsNewKey = (e: unknown) => e instanceof ApiError && e.kind === 'invalid' && /start a new one/i.test(e.message);

/**
 * Story editor, a whole screen: Save stays at the bottom and rides on the
 * keyboard while typing. The screen that shows it supplies people and
 * persistence, which keeps this testable and backend-agnostic. It reads
 * `initial` once: give it a new `key` for another story.
 */
export function StoryComposer({
  screen = {},
  initial,
  profiles,
  selfId,
  onRetryPeople,
  knownNames = {},
  submitLabel,
  focusBody = false,
  audience,
  prompt,
  onCreatePerson,
  onSubmit,
  onSaving,
  onFailed,
  pickPhotos,
  uploadPhoto,
  replyTo,
  tellerFixed = false,
  mayAdd = true,
  writtenByMe = true,
  connections = [],
  added,
  checkPeople = false,
  connectionsLoaded = false,
  restored,
  onStartNew,
  onNewKey,
  kept = false,
  keepFailed = false,
  onAddMemoryTo,
  onContentChange,
  children,
}: {
  screen?: { tab?: boolean; title?: string };
  /** A question to answer, shown above the story; never put into the story itself. */
  prompt?: string;
  initial: ComposerInitial;
  /** People the signed-in account owns or manages. Undefined while they load: words never wait for a list. */
  profiles: ProfileSummary[] | undefined;
  /** The writer's own page, for before `profiles` has loaded. */
  selfId?: string | null;
  /** Given when the people couldn't be loaded. */
  onRetryPeople?: () => void;
  /** Names for people already in the story that the account can't manage. */
  knownNames?: Record<string, string>;
  submitLabel: string;
  /** Put the cursor in the story on open (the screen opened it about someone). */
  focusBody?: boolean;
  /** Who can see it once saved; defaults to the rule for a new story. Never narrower than the server allows. */
  audience?: string;
  onCreatePerson: (name: string) => Promise<string>;
  /** Resolves when it is dealt with; rejects with an ApiError, which is explained above Save. */
  onSubmit: (draft: StoryDraft) => Promise<void>;
  /** Saving begins, with the first photo to upload, or has ended either way. */
  onSaving?: (is: boolean) => void;
  /** Why it isn't saved, whether a photo or the story failed. Also told when this is off the screen by then. */
  onFailed?: (e: unknown) => void;
  /** Both, or there is no photo section and nothing is said about photos (usePhotoSource). */
  pickPhotos?: PhotoSource['pickPhotos'];
  uploadPhoto?: PhotoSource['uploadPhoto'];
  /** Adding a memory to this story: no mention is needed and the people are shown fixed. */
  replyTo?: ComposerReplyTo;
  /** Only the starting teller is offered (a memory's teller changes only on the teller's side; server rule). */
  tellerFixed?: boolean;
  /**
   * Whether people may be added (owner answer 1, 2026-12-25: only by the
   * teller's side or whoever wrote it down; server rule). Without it, people
   * can still be taken out, and put back.
   */
  mayAdd?: boolean;
  /** Whether the writer is the one who wrote it down. */
  writtenByMe?: boolean;
  /** People you're connected with: they can be mentioned, never chosen as teller (server rule). */
  connections?: ComposerConnection[];
  /** Someone just added on another screen while this story was open: they join it. A new object each time. */
  added?: Choice | null;
  /** A story from an earlier day: drop people the writer can no longer choose, and say so. */
  checkPeople?: boolean;
  connectionsLoaded?: boolean;
  /** Said when this opened with words written earlier. */
  restored?: string;
  onStartNew?: () => void;
  /** Save what is here as another story: the one it was saved as has changed since (US-OFFLINE-06). */
  onNewKey?: () => void;
  /** What is written is on the phone, or the phone refused it. */
  kept?: boolean;
  keepFailed?: boolean;
  /** Opens a memory of that story instead (NEW-5). */
  onAddMemoryTo?: (storyId: string) => void;
  /**
   * Told everything in it whenever it changes, so it can be kept. Photos never
   * are: `photos` says there are some, or changes to some, that would be lost.
   */
  onContentChange?: (content: ComposerContent, photos: boolean) => void;
  /** Shown at the end while nothing is written yet. */
  children?: ReactNode;
}) {
  const t = useTheme();
  const stacked = useStacked();
  const [teller, setTeller] = useState<string | null>(initial.tellerProfileId);
  const [choosingTeller, setChoosingTeller] = useState(false);
  const [title, setTitle] = useState(initial.title);
  const [plain, setPlain] = useState(initial.plain);
  const [mentions, setMentions] = useState<DraftMention[]>(initial.mentions);
  const [occurred, setOccurred] = useState<OccurredDate | null>(initial.occurred);
  const [unfinishedDate, setUnfinishedDate] = useState<string | null>(null);
  const [cursor, setCursor] = useState(initial.plain.length);
  const [selection, setSelection] = useState<{ start: number; end: number } | undefined>();
  /** A sentence, or a save that failed: what that says depends on whether the phone has kept the words by now. */
  const [trouble, setProblem] = useState<string | { failed: unknown } | null>(initial.error ?? null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  /** A save failed: they may want to write something else instead. */
  const [failed, setFailed] = useState(false);
  /** The server took these words for an older copy of a story: asked what to do, then a new one. */
  const [another, setAnother] = useState<'offered' | 'chosen' | null>(null);
  /** Which photo is being uploaded. */
  const [step, setStep] = useState<{ n: number; of: number } | null>(null);
  const pictures = useComposerPhotos(initial.photos, { pickPhotos, uploadPhoto });
  useUnsavedPhotos(pictures.unsaved);
  const hasNewPhotos = pictures.photos.some((p) => p.local);
  /** It had photos when it was last open, and none have been added since. */
  const [photosGone, setPhotosGone] = useState(!!initial.hadPhotos);
  if (photosGone && hasNewPhotos) setPhotosGone(false);
  const problem = trouble && typeof trouble !== 'string' ? saveProblem(trouble.failed, kept, submitLabel, pictures.unsaved) : trouble;
  const [picker, setPicker] = useState<{ n: number; open: boolean; typed: string } | null>(null);

  // Everyone shown under "Who is it about?", in an order that never changes
  // while this is open: a slip is undone with the same tap. Everyone the text
  // mentions is one of them, so nobody is saved who isn't a chosen chip (REL-2).
  const [chips, setChips] = useState<ChipState[]>(() => {
    const people = [...(initial.about ?? []), ...initial.mentions.map(({ profileId, display }) => ({ profileId, display }))];
    return people
      .filter((p, i) => people.findIndex((o) => o.profileId === p.profileId) === i)
      .map((person) => ({ person, on: true, order: 0 }));
  });
  const [offered, setOffered] = useState(false);
  if (profiles && !offered && !replyTo) {
    setOffered(true);
    if (mayAdd) {
      const more: ChipState[] = [];
      let room = OFFERED;
      for (const p of [...profiles.filter((x) => x.isSelf), ...profiles.filter((x) => !x.isSelf)]) {
        if (chips.some((c) => c.person.profileId === p.id)) continue;
        // Whoever tells it is only shown once someone else does.
        if (p.id !== teller && room-- <= 0) break;
        more.push({ person: chosen(p), on: false, order: 0 });
      }
      setChips([...chips, ...more]);
    }
  }

  const choose = (p: Choice) =>
    setChips((all) =>
      all.some((c) => c.person.profileId === p.id)
        ? all.map((c) => (c.person.profileId === p.id && !c.on ? { person: chosen(p), on: true, order: nextOrder(all) } : c))
        : [...all, { person: chosen(p), on: true, order: nextOrder(all) }],
    );

  const [joined, setJoined] = useState<Choice | null>(null);
  if (added && added !== joined) {
    setJoined(added);
    choose(added);
  }

  const self = profiles?.find((p) => p.isSelf)?.id ?? selfId ?? null;
  const tellerIsSelf = teller != null && teller === self;
  const people: Candidate[] = candidatesFrom(profiles ?? [], connections);

  const [checked, setChecked] = useState(false);
  if (checkPeople && !checked && offered && profiles && connectionsLoaded) {
    setChecked(true);
    const gone = chips.filter((c) => c.on && !people.some((p) => p.id === c.person.profileId));
    const tellerGone = teller != null && !profiles.some((p) => p.id === teller);
    if (gone.length > 0) setChips(chips.filter((c) => !gone.includes(c)));
    if (tellerGone) setTeller(self);
    if (tellerGone) setProblem("Check who is telling this story and who it's about.");
    else if (gone.length > 0) setProblem("Someone you'd chosen isn't available any more. Check who it's about.");
  }

  /** What the writer calls them; never the story's own wording. */
  const nameOf = (id: string): string => {
    const p = people.find((x) => x.id === id);
    if (p) return p.isSelf ? 'Me' : calls(p);
    return knownNames[id] ?? chips.find((c) => c.person.profileId === id && c.person.names)?.person.display ?? 'Someone';
  };
  const fullNameOf = (id: string) => people.find((x) => x.id === id)?.name ?? chips.find((c) => c.person.profileId === id)?.person.names?.at(-1);
  const visible = chips.filter((c) => c.person.profileId !== teller);
  const chipLabel = (id: string) => {
    const name = nameOf(id);
    const twice = visible.some((c) => c.person.profileId !== id && nameOf(c.person.profileId) === name);
    const full = fullNameOf(id);
    return twice && full && full !== name ? `${name} · ${full}` : name;
  };
  const about = picked(visible);

  /** The people chosen, called what whoever tells it would have them called: "Dad", or "Walter Rivera" in Grandma's words. */
  const named = (): AboutPerson[] =>
    about.map((p) => {
      const known = people.find((x) => x.id === p.profileId);
      const fullName = known?.name ?? p.names?.at(-1) ?? knownNames[p.profileId] ?? p.display;
      const called = known ? calls(known) : (p.names?.[0] ?? fullName);
      const [name, own] = [cleanName(fullName), cleanName(called)];
      const display = tellerIsSelf ? own : name;
      // As they are written too: "Bob (Uncle)" is in the text with its brackets.
      const names = [own, name, ...[called, fullName].filter((n) => n.trim() && !/[[\]\n@]/.test(n)).map((n) => n.trim())];
      // "my dad" is him; "my will" is only a word, when Will is just his name.
      const mine = tellerIsSelf && (foldName(own) !== foldName(name) || saysRelation(own)) ? { mine: own } : {};
      if (p.names) return { profileId: p.profileId, display, names, ...mine };
      // From a saved story: its own word for them comes first, so opening and saving it adds no links.
      // Their other names count once that word is gone from the text.
      return { ...p, tailName: display, ...(p.inText ? { names, ...mine } : {}) };
    });

  // Told after every change. `chips` rather than `about`: whoever tells it now stays chosen in case that changes back.
  const content = useRef(onContentChange);
  useEffect(() => {
    content.current = onContentChange;
  }, [onContentChange]);
  useEffect(() => {
    content.current?.({ tellerProfileId: teller, title, plain, mentions, about: picked(chips), occurred, ...(hasNewPhotos ? { hadPhotos: true } : {}) }, pictures.unsaved);
  }, [teller, title, plain, mentions, chips, occurred, hasNewPhotos, pictures.unsaved]);

  // The latest text, for answers that come later.
  const now = useRef({ plain, cursor });
  useEffect(() => {
    now.current = { plain, cursor };
  }, [plain, cursor]);

  const tellers = (() => {
    if (tellerFixed && initial.tellerProfileId) return [initial.tellerProfileId];
    // A memory is told by you, or by someone already in the story you look after (server rule).
    const ids = (profiles ?? [])
      .filter((p) => !replyTo || p.isSelf || replyTo.people.some((r) => r.id === p.id))
      .map((p) => p.id);
    return teller && !ids.includes(teller) ? [...ids, teller] : ids;
  })();
  /** Two people called the same can't be told apart by that: then it is their full name (REL-2). */
  const toldApart = (id: string) => {
    const full = fullNameOf(id);
    const twice = [...people.map((p) => p.id), ...tellers].some((o) => o !== id && nameOf(o) === nameOf(id));
    return twice && full ? full : nameOf(id);
  };
  const tellerLabel = (id: string) => {
    const [name, full] = [nameOf(id), toldApart(id)];
    return full !== name ? `${name} · ${full}` : name;
  };
  const tellerName = teller == null ? null : tellerIsSelf ? 'you' : nameOf(teller) === 'Someone' ? 'someone' : toldApart(teller);

  // --- "@" while typing (W 3.4) --------------------------------------------------
  const hidden = [...about.map((p) => p.profileId), ...(teller ? [teller] : [])];
  const active =
    replyTo || !mayAdd
      ? null
      : activeMentionQuery(
          plain,
          cursor,
          [...about.flatMap((p) => [nameOf(p.profileId), p.display, ...(p.names ?? [])]), ...mentions.map((m) => m.display)],
          people.flatMap((p) => [p.name, calls(p)]),
        );
  /** The "@Ray" being answered, by its place in the text when it was asked. */
  const query = useRef<{ start: number; query: string; cursor: number } | null>(null);

  /** Put someone's name where their "@…" was typed, if it is still there (REL-4). */
  const answer = (p: Choice) => {
    const at = query.current;
    query.current = null;
    const text = now.current;
    const word = cleanName(tellerIsSelf || p.name === '' ? calls(p) : p.name);
    const next = at && replaceQuery(text.plain, at, word);
    if (!at || !next) return;
    setPlain(next.plain);
    setMentions((all) => followEdit(text.plain, next.plain, all));
    // Only for someone who hasn't typed since: setting it at any other time ends dictation.
    if (text.cursor !== at.cursor) return;
    // After the name, or where they had got to beyond it ("@Dad went").
    const beyond = text.cursor > at.start + 1 + at.query.length;
    const place = beyond ? text.cursor + next.plain.length - text.plain.length : next.end;
    setCursor(place);
    setSelection({ start: place, end: place });
  };
  const pick = (p: Choice) => {
    setProblem(null);
    choose(p);
    answer(p);
  };
  const ask = (typed = active?.query ?? '') => {
    query.current = active && { start: active.start, query: typed, cursor };
  };

  // One thing at a time: a save, or adding someone who should be in it. State
  // alone would let two presses in one frame through (two Save buttons exist).
  const lock = useRef(false);
  const hold = (sentence: string | { failed: unknown }) => {
    // It is said above Save, which the keyboard covers.
    Keyboard.dismiss();
    setProblem(sentence);
  };

  const addTyped = async (name: string) => {
    if (lock.current) return;
    ask();
    const mine = query.current;
    lock.current = true;
    setAdding(true);
    setProblem(null);
    try {
      const id = await onCreatePerson(name);
      choose({ id, name, label: name });
      query.current = mine;
      answer({ id, name, label: name });
    } catch (e) {
      hold(addPersonError(e));
    } finally {
      lock.current = false;
      setAdding(false);
    }
  };

  // --- the picker ------------------------------------------------------------------
  const pickerOpen = useRef(false);
  const afterPicker = useRef<(() => void) | null>(null);
  const focusOn = useRef<string | null>(null);
  const chipRefs = useRef(new Map<string, ComponentRef<typeof View>>());
  /** `typed`: opened from "@Pri", so the name chosen goes there. */
  const openPicker = (typed?: string) => {
    if (typed) ask(typed);
    else query.current = null;
    Keyboard.dismiss();
    pickerOpen.current = true;
    setPicker((was) => ({ n: (was?.n ?? 0) + 1, open: true, typed: sanitizeDisplay(typed ?? '') }));
  };
  const closePicker = () => {
    pickerOpen.current = false;
    setPicker((was) => was && { ...was, open: false });
  };
  const pickerClosed = () => {
    afterPicker.current?.();
    afterPicker.current = null;
    const chip = focusOn.current && chipRefs.current.get(focusOn.current);
    focusOn.current = null;
    if (chip) AccessibilityInfo.sendAccessibilityEvent(chip, 'focus');
  };

  const toggle = (id: string) => {
    if (busy) return;
    setProblem(null);
    const chip = chips.find((c) => c.person.profileId === id);
    if (!chip) return;
    if (chip.on) {
      // Someone the text has as "@Dad" becomes just "Dad" there.
      const next = unlink(plain, mentions, id);
      setPlain(next.plain);
      setMentions(next.mentions);
    }
    setChips(chips.map((c) => (c === chip ? { ...c, on: !c.on, order: nextOrder(chips) } : c)));
  };

  // --- saving ----------------------------------------------------------------------
  const submit = async () => {
    if (lock.current || !plain.trim() || pictures.isChoosing()) return;
    if (!replyTo && about.length === 0) {
      // Choosing decides who can read it, so it never saves by itself afterwards.
      if (mayAdd) openPicker();
      else hold('Choose who this story is about.');
      return;
    }
    const body = replyTo ? serialize(plain, mentions).trim() : composeBody(plain, mentions, named());
    const errors = validateDraft({ tellerProfileId: teller, title, body, occurred });
    // A memory is already about the story's people, so it needs no mention (ACT-04).
    const wrong = errors.teller ?? errors.body ?? errors.title ?? unfinishedDate ?? errors.occurred ?? (replyTo ? undefined : errors.mentions);
    if (wrong || !teller) return hold(wrong ?? 'Choose who is telling this story.');
    lock.current = true;
    // The date's fields can't be reached while it saves, but one being typed in would go on.
    Keyboard.dismiss();
    setBusy(true);
    setProblem(null);
    onSaving?.(true);
    try {
      // Photos first, so a story never appears half made.
      const photos = await pictures.send((n, of) => setStep({ n, of }));
      setStep(null);
      await onSubmit({ tellerProfileId: teller, title: title.trim(), body, occurred, ...(photos ? { photos } : {}) });
      setAnother(null);
    } catch (e) {
      if (photosMustGoAgain(e)) pictures.sendAgain();
      if (onNewKey && needsNewKey(e)) setAnother('offered');
      onFailed?.(e instanceof PhotoNotSent ? e.reason : e);
      hold({ failed: e });
      setFailed(true);
    } finally {
      lock.current = false;
      setStep(null);
      setBusy(false);
      onSaving?.(false);
    }
  };

  // Opened while a sheet is still closing ("Add a person"), iOS refuses the
  // keyboard, or gives it and takes it back at once: ask again until Story keeps
  // it, for as long as that can take. Only its onFocus and onBlur say so. React
  // Native takes a field as focused once it is asked, and won't ask again before
  // it is blurred.
  const story = useRef<ComponentRef<typeof TextInput>>(null);
  const [writing, setWriting] = useState(false);
  const hasKeyboard = useRef(false);
  const [focusStory] = useState(focusBody && !stacked);
  useEffect(() => {
    if (!focusStory) return;
    let left = 6;
    const timer = setInterval(() => {
      const field = TextInput.State.currentlyFocusedInput();
      const elsewhere = pickerOpen.current || (field && field !== story.current);
      if (hasKeyboard.current || elsewhere) return clearInterval(timer);
      story.current?.blur();
      if ((left -= 1) < 0) return clearInterval(timer);
      story.current?.focus();
    }, 250);
    return () => clearInterval(timer);
  }, [focusStory]);

  const onSelectionChange = (e: TextInputSelectionChangeEvent) => {
    setCursor(e.nativeEvent.selection.end);
    setSelection(undefined);
  };

  // A date half typed holds Save instead of being lost (REL-10).
  const onIncomplete = useCallback((is: boolean, message?: string) => setUnfinishedDate(is ? (message ?? null) : null), []);

  const empty = !plain.trim() && !title.trim();
  const canSave = plain.trim() !== '' && !busy && !adding && !pictures.getting;
  const photoStep = step && (step.of > 1 ? `Saving photo ${step.n} of ${step.of}…` : 'Saving your photo…');
  const saveLabel = busy ? (photoStep ?? 'Saving…') : adding ? 'Adding…' : pictures.getting ? 'Getting your photos…' : submitLabel;
  // Each photo can take a minute, and a button that can't be pressed says nothing by itself.
  useEffect(() => {
    if (photoStep) say(photoStep);
  }, [photoStep]);
  // Only once the words are safe: starting another story leaves this one to the phone.
  const elseInstead = !restored && failed && kept && !empty && !!onStartNew;
  const audienceLine = <Text testID="composer-audience">{audience ?? audienceSentence([])}</Text>;
  const names = active ? (
    <MentionRow
      typed={active.query}
      picked={!!active.picked}
      adding={adding}
      people={people}
      hidden={teller ? [teller] : []}
      disabled={adding || busy}
      onPick={(p) => {
        ask();
        pick(p);
      }}
      onAdd={addTyped}
      onMore={openPicker}
    />
  ) : null;
  const numberOf = (chip: ChipState) => visible.filter((c) => c.on === chip.on).indexOf(chip);

  return (
    <Screen
      tab={screen.tab}
      title={screen.title}
      footer={
        <>
          {/* With a keyboard of its own (Bluetooth) nothing covers the screen, and there is no bar for these. */}
          {writing ? names : null}
          <ActionFooter tab={screen.tab} testID="composer-footer">
            {/* At large text it would fill the screen: it is the last thing before Save instead (G2.3). */}
            {stacked ? null : audienceLine}
            {problem ? (
              // Grows as far as Save under it: any further at large text and it would cover the writer's words (G2.3).
              <Announced testID="composer-problem" color="danger" maxFontSizeMultiplier={1.5}>
                {problem}
              </Announced>
            ) : null}
            <Button testID="submit-story" label={saveLabel} maxFontSizeMultiplier={1.5} onPress={submit} disabled={!canSave} />
          </ActionFooter>
        </>
      }
      // Save rides on the keyboard while typing in any field, so it is never hidden or a scroll away (iOS).
      keyboardBar={
            <View testID="composer-keyboard-bar" style={{ backgroundColor: t.surface, borderTopColor: t.border, borderTopWidth: 1 }}>
              {names}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
                <Button testID="composer-keyboard-done" kind="ghost" small label="Done" align="start" maxFontSizeMultiplier={1.5} onPress={() => Keyboard.dismiss()} />
                {/* "Saving photo 1 of 3…" wraps at large text instead of running off the edge. */}
                <View style={{ flexShrink: 1 }}>
                  <Button testID="submit-story-keyboard" small label={saveLabel} maxFontSizeMultiplier={1.5} onPress={submit} disabled={!canSave} />
                </View>
              </View>
            </View>
      }>
      {replyTo ? (
        <Text testID="composer-adding-to" variant="heading">
          {replyTo.heading ?? 'Adding to'}: {replyTo.title || 'this story'}
        </Text>
      ) : null}
      {another ? (
        <Row stack testID="draft-another" style={{ justifyContent: 'space-between' }}>
          {another === 'offered' ? (
            <>
              <Text muted style={{ flexShrink: 1 }}>
                Or save what you wrote as a new one.
              </Text>
              <Button
                testID="draft-start-new"
                kind="ghost"
                small
                align="end"
                label="Start a new one"
                disabled={busy || adding}
                onPress={() => {
                  // An earlier try may have given its photos to the other story.
                  pictures.sendAgain();
                  setProblem(null);
                  setAnother('chosen');
                  onNewKey?.();
                }}
              />
            </>
          ) : (
            <Announced muted style={{ flexShrink: 1 }}>
              What you wrote will be saved as a new one.
            </Announced>
          )}
        </Row>
      ) : restored || elseInstead ? (
        <Row stack testID={restored ? 'draft-restored' : 'draft-not-saved'} style={{ justifyContent: 'space-between' }}>
          {restored ? (
            // Two lines: when the second goes, the first isn't said again.
            <View style={{ flexShrink: 1 }}>
              <Announced muted>{restored}</Announced>
              {photosGone ? <Announced muted>{"Photos aren't kept, so add them again."}</Announced> : null}
            </View>
          ) : (
            <Text muted style={{ flexShrink: 1 }}>
              {pictures.unsaved
                ? "Not saved yet. Your story stays on this phone if you start another. Photos and their words don't."
                : 'Not saved yet. It stays on this phone if you start another.'}
            </Text>
          )}
          {onStartNew && !keepFailed ? <Button testID="draft-start-new" kind="ghost" small align="end" label="Start a new one" disabled={busy || adding} onPress={onStartNew} /> : null}
        </Row>
      ) : null}
      {!tellerIsSelf && teller && writtenByMe ? (
        <Text testID="composer-voice" muted>
          In {tellerName}&apos;s words, written down by you.
        </Text>
      ) : null}
      {prompt ? (
        <Text testID="composer-prompt" muted style={{ fontStyle: 'italic' }}>
          {prompt}
        </Text>
      ) : null}

      {replyTo ? null : (
        <View style={{ gap: space.sm }}>
          <Text variant="overline" muted accessibilityRole="header">
            Who is it about?
          </Text>
          <Row style={{ flexWrap: 'wrap' }}>
            {visible.map((c) => {
              const id = c.person.profileId;
              return (
                <View
                  key={id}
                  collapsable={false}
                  ref={(view) => {
                    if (view) chipRefs.current.set(id, view);
                    else chipRefs.current.delete(id);
                  }}>
                  <Chip testID={`about-${c.on ? 'selected' : 'person'}-${numberOf(c)}`} label={chipLabel(id)} selected={c.on} onPress={() => toggle(id)} />
                </View>
              );
            })}
            {mayAdd && profiles ? (
              <Chip
                testID="about-more"
                label={visible.length > 0 ? 'Someone else' : 'Choose someone'}
                onPress={() => {
                  if (!busy && !adding) openPicker();
                }}
              />
            ) : null}
          </Row>
          {profiles ? null : onRetryPeople ? <LoadError what="your people" onRetry={onRetryPeople} /> : <ActivityIndicator />}
        </View>
      )}

      <View style={{ gap: space.xs }}>
        <Text variant="overline" muted>
          Story
        </Text>
        <TextInput
          ref={story}
          testID="story-body"
          accessibilityLabel="Story"
          multiline
          // The page scrolls, never the words inside the field, and a swipe that starts on them is not a tap:
          // at large text they fill the screen.
          scrollEnabled={false}
          rejectResponderTermination={false}
          selectionColor={t.accent}
          editable={!busy}
          // Never at the largest sizes: it would scroll what this is about out of view (G2.3).
          autoFocus={focusStory}
          value={plain}
          onChangeText={(text) => {
            // Exactly as given: anything else would end dictation.
            setPlain(text);
            setMentions(followEdit(plain, text, mentions, cursor));
            setProblem(null);
          }}
          onFocus={() => {
            hasKeyboard.current = true;
            setWriting(true);
          }}
          onBlur={() => {
            hasKeyboard.current = false;
            setWriting(false);
          }}
          onSelectionChange={onSelectionChange}
          selection={selection}
          placeholder="Type, or tap the microphone and speak."
          placeholderTextColor={t.textMuted}
          style={[
            type.body,
            {
              minHeight: 200,
              textAlignVertical: 'top',
              color: t.text,
              backgroundColor: t.surface,
              borderColor: t.inputBorder,
              borderWidth: 1,
              borderRadius: radius.md,
              padding: space.md,
            },
          ]}
        />
        {keepFailed ? (
          <Text testID="draft-not-kept" variant="caption" color="danger">
            This phone couldn&apos;t keep a copy. Save your story before you leave.
          </Text>
        ) : kept && !empty && !pictures.unsaved ? (
          <Text testID="draft-kept" variant="caption" muted>
            Kept on this phone until you save it.
          </Text>
        ) : null}
      </View>

      {pictures.shown ? (
        <ComposerPhotos
          photos={pictures}
          disabled={busy}
          onAdd={() => {
            if (lock.current) return;
            Keyboard.dismiss();
            void pictures.add();
          }}
        />
      ) : null}
      {/* Under the photos: over them at large text it would fill the screen where the new ones come (G2.3). */}
      {kept && !keepFailed && !empty && pictures.unsaved ? (
        <Text testID="draft-kept" variant="caption" muted>
          {"Your story is kept on this phone until you save. Photos and their words aren't, so add them just before you save."}
        </Text>
      ) : null}

      <Field
        testID="story-title"
        label="Title (optional)"
        value={title}
        editable={!busy}
        maxLength={LIMITS.title}
        onChangeText={(text) => {
          setTitle(text);
          setProblem(null);
        }}
        placeholder="The summer of the flood"
      />

      {replyTo ? (
        <Row style={{ flexWrap: 'wrap' }}>
          <Text variant="caption" muted>
            With:
          </Text>
          {replyTo.people.map((p) => (
            <Chip key={p.id} label={p.displayName} />
          ))}
        </Row>
      ) : null}

      {choosingTeller ? (
        <View style={{ gap: space.sm }}>
          <Text variant="overline" muted accessibilityRole="header">
            Who is telling it?
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {tellers.map((id) => (
              <Chip
                key={id}
                testID={`teller-${id}`}
                label={id === self ? 'Me' : tellerLabel(id)}
                selected={teller === id}
                onPress={() => {
                  if (busy) return;
                  setTeller(id);
                  setProblem(null);
                }}
              />
            ))}
          </ScrollView>
        </View>
      ) : tellerName && (tellers.length > 1 || !tellerIsSelf) ? (
        <Row stack testID="composer-teller" style={{ justifyContent: 'space-between' }}>
          <Text style={{ flexShrink: 1 }}>Told by {tellerName}</Text>
          {tellers.length > 1 ? (
            <Button
              testID="teller-change"
              kind="ghost"
              small
              align="end"
              label="Change"
              accessibilityLabel="Change who is telling it"
              onPress={() => setChoosingTeller(true)}
            />
          ) : null}
        </Row>
      ) : null}

      <View pointerEvents={busy ? 'none' : 'auto'}>
        <OccurredPicker
          value={occurred}
          onChange={(next) => {
            // What is being saved is what stays on the screen: the picker shows its value again.
            if (busy) return;
            setOccurred(next);
            setProblem(null);
          }}
          onIncomplete={onIncomplete}
        />
      </View>

      {stacked ? audienceLine : null}
      {empty && pictures.photos.length === 0 && !pictures.getting ? children : null}

      {picker ? (
        <PersonPicker
          key={picker.n}
          visible={picker.open}
          title={WHO}
          typed={picker.typed}
          story={plain}
          people={profiles ? people : undefined}
          // Looked for by "@Dad": he may well be chosen already.
          hidden={picker.typed ? (teller ? [teller] : []) : hidden}
          onRetry={onRetryPeople}
          onChoose={(p) => {
            // Cancelled while they were being added: they are in the list, but nobody chose them.
            if (!pickerOpen.current) return;
            focusOn.current = p.id;
            pick(p);
            closePicker();
          }}
          onCreate={onCreatePerson}
          onAddMemory={(storyId) => {
            afterPicker.current = () => onAddMemoryTo?.(storyId);
            closePicker();
          }}
          onClose={closePicker}
          onClosed={pickerClosed}
        />
      ) : null}
    </Screen>
  );
}

/**
 * People matching the "@…" being typed, on top of the keyboard where it can't
 * cover them. Connections aren't here: there is no room to say what choosing
 * one allows, so "Someone else" opens the picker, which does.
 */
function MentionRow({
  typed,
  picked,
  adding,
  people,
  hidden,
  disabled,
  onPick,
  onAdd,
  onMore,
}: {
  typed: string;
  picked: boolean;
  adding: boolean;
  people: Candidate[];
  hidden: string[];
  disabled: boolean;
  onPick: (p: Choice) => void;
  onAdd: (name: string) => void;
  onMore: (typed: string) => void;
}) {
  const elsewhere = usePeopleInMyStories();
  // "@Dad went", with a Dad only in a story they can read: his name ends there too.
  const theirs = nameAtStart(typed, (elsewhere.data ?? []).flatMap((k) => k.names));
  const name = picked || !theirs ? typed : typed.slice(0, theirs);
  const query = sanitizeDisplay(name);
  const found = people.filter((p) => !p.connected && !hidden.includes(p.id) && matches(p, query)).slice(0, OFFERED);
  const canAdd =
    query !== '' && !picked && !people.some((p) => isCalled(p, query)) && !knownElsewhere(query, elsewhere.data ?? [], people);
  return (
    <ScrollView
      testID="mention-row"
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm }}>
      {found.map((p) => (
        <Chip key={p.id} maxFontSizeMultiplier={1.5} label={calls(p) !== p.name ? `${calls(p)} · ${p.name}` : p.name} onPress={disabled ? undefined : () => onPick(p)} />
      ))}
      {canAdd ? <Chip testID="mention-add" maxFontSizeMultiplier={1.5} label={adding ? 'Adding…' : `+ Add “${query}” as a new person`} onPress={disabled ? undefined : () => onAdd(query)} /> : null}
      <Chip testID="mention-more" maxFontSizeMultiplier={1.5} label="Someone else" onPress={disabled ? undefined : () => onMore(name)} />
    </ScrollView>
  );
}
