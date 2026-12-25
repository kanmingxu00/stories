import { useEffect, useId, useMemo, useState } from 'react';
import { InputAccessoryView, ScrollView, TextInput, View, type TextInputSelectionChangeEvent } from 'react-native';

import type { Connection, ProfileSummary, StoryDraft } from '@/api/contract';
import { audienceSentence } from '@/domain/audience';
import { validateDraft } from '@/domain/draft';
import {
  activeMentionQuery,
  insertMention,
  mentionedIds,
  sanitizeDisplay,
  serialize,
  type DraftMention,
} from '@/domain/mentions';
import type { OccurredDate } from '@/domain/types';

import { Button, Card, Chip, Field, Row, Text } from './components';
import { OccurredPicker } from './OccurredPicker';
import { radius, space, type, useTheme } from './theme';

export type ComposerInitial = {
  tellerProfileId: string | null;
  title: string;
  plain: string;
  mentions: DraftMention[];
  /** null: no date yet; the writer adds one only if they want to (TAP-02). */
  occurred: OccurredDate | null;
  /** What went wrong with the last save, for a story carried on after it. */
  error?: string | null;
};

const nameOf = (p: ProfileSummary) => p.label ?? p.name;

/** Someone the writer is connected with (an accepted invite link), offered by their own page (ACT-10). */
export type ComposerConnection = { profileId: string; displayName: string };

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

/**
 * Story editor. Pure UI: the screen supplies people and persistence, which
 * keeps this testable and backend-agnostic.
 */
export function StoryComposer({
  initial,
  profiles,
  knownNames = {},
  submitLabel,
  focusBody = false,
  audience,
  prompt,
  onCreatePerson,
  onSubmit,
  replyTo,
  tellerFixed = false,
  connections = [],
  onDirtyChange,
  onDraftChange,
}: {
  /** A question to answer, shown above the story; never put into the story itself. */
  prompt?: string;
  initial: ComposerInitial;
  /** People the signed-in account owns or manages. */
  profiles: ProfileSummary[];
  /** Names for people already in the story that the account can't manage. */
  knownNames?: Record<string, string>;
  submitLabel: string;
  /** Put the cursor in the story on open (the screen opened it about someone). */
  focusBody?: boolean;
  /** Who can see it once saved; defaults to the rule for a new story. Never narrower than the server allows. */
  audience?: string;
  onCreatePerson: (name: string) => Promise<string>;
  /** Resolves on success; rejects with an Error whose message is shown. */
  onSubmit: (draft: StoryDraft) => Promise<void>;
  /** Adding a memory to this story: no mention is needed and the people are shown fixed. */
  replyTo?: ComposerReplyTo;
  /** Only the starting teller is offered (a memory's teller changes only on the teller's side; server rule). */
  tellerFixed?: boolean;
  /** People you're connected with: they can be mentioned, never chosen as teller (server rule). */
  connections?: ComposerConnection[];
  /** Told whether there are words to lose (a title or story changed from the start), so a sheet can ask before closing. */
  onDirtyChange?: (dirty: boolean) => void;
  /** Told everything in it whenever it changes, so the Write tab can carry a story on when a link arrives (NEW-1). */
  onDraftChange?: (draft: ComposerInitial) => void;
}) {
  const t = useTheme();
  const [teller, setTeller] = useState<string | null>(initial.tellerProfileId);
  const [title, setTitle] = useState(initial.title);
  const [plain, setPlain] = useState(initial.plain);
  const [mentions, setMentions] = useState<DraftMention[]>(initial.mentions);
  const [occurred, setOccurred] = useState<OccurredDate | null>(initial.occurred);
  const [cursor, setCursor] = useState(initial.plain.length);
  const [selection, setSelection] = useState<{ start: number; end: number } | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(initial.error ?? null);
  const [busy, setBusy] = useState(false);
  // Unique per mounted composer: the Create tab can stay mounted under the edit modal.
  const keyboardBarId = `composer-save-${useId()}`;

  const self = profiles.find((p) => p.isSelf);
  const body = serialize(plain, mentions);
  const dirty = title.trim() !== initial.title.trim() || plain.trim() !== initial.plain.trim();
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  useEffect(
    () => onDraftChange?.({ tellerProfileId: teller, title, plain, mentions, occurred, error: submitError }),
    [teller, title, plain, mentions, occurred, submitError, onDraftChange],
  );
  const errors = validateDraft({ tellerProfileId: teller, title, body, occurred });
  // A memory is already about the story's people, so it needs no mention (ACT-04).
  if (replyTo) delete errors.mentions;
  const valid = Object.keys(errors).length === 0;

  const names = useMemo(() => {
    const map: Record<string, string> = { ...knownNames };
    for (const c of connections) map[c.profileId] ??= c.displayName;
    for (const p of profiles) map[p.id] = p.isSelf ? 'you' : nameOf(p);
    return map;
  }, [profiles, knownNames, connections]);

  const tellers = useMemo(() => {
    if (tellerFixed && initial.tellerProfileId) return [initial.tellerProfileId];
    // A memory is told by you, or by someone already in the story you look after (server rule).
    const ids = profiles
      .filter((p) => !replyTo || p.isSelf || replyTo.people.some((r) => r.id === p.id))
      .map((p) => p.id);
    return initial.tellerProfileId && !ids.includes(initial.tellerProfileId) ? [...ids, initial.tellerProfileId] : ids;
  }, [profiles, initial.tellerProfileId, replyTo, tellerFixed]);

  const typed = activeMentionQuery(plain, cursor);
  // A mention that's already been picked shouldn't reopen the picker.
  const active = typed && mentions.some((m) => m.display === typed.query.trim()) ? null : typed;
  const q = active?.query.trim().toLowerCase() ?? '';
  const suggestions = active
    ? profiles
        .filter((p) => p.id !== teller && (!q || p.name.toLowerCase().includes(q) || (p.label ?? '').toLowerCase().includes(q)))
        .slice(0, 5)
    : [];
  // Connected people come after the people you look after, once each (ACT-10).
  const connected = active
    ? connections
        .filter(
          (c) =>
            c.profileId !== teller &&
            !profiles.some((p) => p.id === c.profileId) &&
            (!q || c.displayName.toLowerCase().includes(q)),
        )
        .slice(0, 5)
    : [];
  const newName = active ? sanitizeDisplay(active.query) : '';
  const exact =
    suggestions.some((p) => [p.name, nameOf(p)].some((n) => n.toLowerCase() === newName.toLowerCase())) ||
    connected.some((c) => c.displayName.toLowerCase() === newName.toLowerCase());
  const tellerIsSelf = teller != null && teller === self?.id;

  const pick = (profileId: string, display: string) => {
    if (!active) return;
    const clean = sanitizeDisplay(display);
    const next = insertMention(plain, active.start, cursor, clean);
    setPlain(next.plain);
    setCursor(next.cursor);
    setSelection({ start: next.cursor, end: next.cursor });
    setMentions((ms) => (ms.some((m) => m.profileId === profileId && m.display === clean) ? ms : [...ms, { profileId, display: clean }]));
  };

  // You'd write "Dad"; in Dad's voice, use the person's name.
  const pickProfile = (p: ProfileSummary) => pick(p.id, tellerIsSelf ? nameOf(p) : p.name);

  const createAndPick = async () => {
    if (!active) return;
    const name = newName;
    try {
      setBusy(true);
      const id = await onCreatePerson(name);
      pick(id, name);
    } catch (e) {
      setSubmitError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onSelectionChange = (e: TextInputSelectionChangeEvent) => {
    setCursor(e.nativeEvent.selection.end);
    setSelection(undefined);
  };

  const about = mentionedIds(body).filter((id) => id !== teller);

  const submit = async () => {
    if (!valid || !teller) return;
    try {
      setBusy(true);
      setSubmitError(null);
      await onSubmit({ tellerProfileId: teller, title: title.trim(), body, occurred });
    } catch (e) {
      setSubmitError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: space.xl }}>
      {replyTo ? (
        <Text testID="composer-adding-to" variant="heading">
          {replyTo.heading ?? 'Adding to'}: {replyTo.title || 'this story'}
        </Text>
      ) : null}
      <View style={{ gap: space.sm }}>
        <Text variant="overline" muted>
          Who is telling it?
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {tellers.map((id) => (
            <Chip key={id} label={id === self?.id ? 'Me' : (names[id] ?? 'Someone')} selected={teller === id} onPress={() => setTeller(id)} />
          ))}
        </ScrollView>
        {teller && !tellerIsSelf ? (
          <Text variant="caption" muted>
            In {names[teller] ?? 'their'}&apos;s words.
          </Text>
        ) : null}
      </View>

      <Field
        testID="story-title"
        label="Title (optional)"
        value={title}
        onChangeText={setTitle}
        placeholder="The summer of the flood"
        inputAccessoryViewID={keyboardBarId}
      />

      <View style={{ gap: space.xs }}>
        <Text variant="overline" muted>
          Story
        </Text>
        {prompt ? (
          <Text testID="composer-prompt" muted style={{ fontStyle: 'italic' }}>
            {prompt}
          </Text>
        ) : null}
        {/* Above the input so the keyboard never covers the suggestions. */}
        {active ? (
          <Card style={{ padding: space.sm, gap: 0 }}>
            {suggestions.map((p) => (
              <Button
                key={p.id}
                kind="ghost"
                small
                label={`${nameOf(p)}${nameOf(p) !== p.name ? ` · ${p.name}` : ''}`}
                onPress={() => pickProfile(p)}
              />
            ))}
            {connected.length > 0 ? (
              <>
                <Text
                  testID="mention-connections-label"
                  variant="caption"
                  muted
                  accessibilityRole="header"
                  style={{ paddingHorizontal: space.sm, paddingTop: space.sm }}>
                  People you’re connected with
                </Text>
                {connected.map((c) => (
                  <Button key={c.profileId} kind="ghost" small label={c.displayName} onPress={() => pick(c.profileId, c.displayName)} />
                ))}
              </>
            ) : null}
            {newName && !exact ? (
              <Button kind="ghost" small disabled={busy} label={`+ Add “${newName}” as a new person`} onPress={createAndPick} />
            ) : null}
            {!newName && suggestions.length === 0 && connected.length === 0 ? (
              <Text variant="caption" muted style={{ padding: space.sm }}>
                Start typing a name.
              </Text>
            ) : null}
          </Card>
        ) : null}
        <TextInput
          testID="story-body"
          accessibilityLabel="Story"
          multiline
          autoFocus={focusBody}
          inputAccessoryViewID={keyboardBarId}
          value={plain}
          onChangeText={(text) => {
            setPlain(text);
            setSubmitError(null);
          }}
          onSelectionChange={onSelectionChange}
          selection={selection}
          placeholder="Type @ to mention someone"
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
        <Row style={{ flexWrap: 'wrap' }}>
          {replyTo ? (
            <>
              <Text variant="caption" muted>
                With:
              </Text>
              {replyTo.people.map((p) => (
                <Chip key={p.id} label={p.displayName} />
              ))}
            </>
          ) : about.length > 0 ? (
            <>
              <Text variant="caption" muted>
                About:
              </Text>
              {about.map((id) => (
                <Chip key={id} label={names[id] ?? mentions.find((m) => m.profileId === id)?.display ?? 'Someone'} />
              ))}
            </>
          ) : plain.trim() ? (
            <Text variant="caption" color="danger">
              Mention at least one other person with @ to post.
            </Text>
          ) : null}
        </Row>
      </View>

      <OccurredPicker value={occurred} onChange={setOccurred} />

      <Text testID="composer-audience">{audience ?? audienceSentence([])}</Text>
      {submitError ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {submitError}
        </Text>
      ) : null}
      <Button testID="submit-story" label={busy ? 'Saving…' : submitLabel} onPress={submit} disabled={!valid || busy} />
      {!valid && plain.trim() ? (
        <Text variant="caption" muted style={{ textAlign: 'center' }}>
          {errors.teller ?? errors.mentions ?? errors.body ?? errors.occurred ?? errors.title}
        </Text>
      ) : null}

      {/* Save rides on the keyboard while typing, so it is never hidden or a scroll away (iOS). */}
      <InputAccessoryView nativeID={keyboardBarId}>
        <View
          testID="composer-keyboard-bar"
          style={{
            flexDirection: 'row',
            justifyContent: 'flex-end',
            paddingHorizontal: space.lg,
            paddingVertical: space.sm,
            backgroundColor: t.surface,
            borderTopColor: t.border,
            borderTopWidth: 1,
          }}>
          <Button
            testID="submit-story-keyboard"
            small
            label={busy ? 'Saving…' : submitLabel}
            onPress={submit}
            disabled={!valid || busy}
          />
        </View>
      </InputAccessoryView>
    </View>
  );
}
