import { useMemo, useState } from 'react';
import { ScrollView, TextInput, View, type TextInputSelectionChangeEvent } from 'react-native';

import { createProfile, validateDraft, type Result, type StoryDraft } from '@/domain/commands';
import {
  activeMentionQuery,
  insertMention,
  mentionedIds,
  sanitizeDisplay,
  serialize,
  type DraftMention,
} from '@/domain/mentions';
import { accessibleProfiles, displayName, searchProfiles } from '@/domain/selectors';
import type { ContentVersion, OccurredDate, ProfileId } from '@/domain/types';
import { useStore } from '@/store/StoreProvider';

import { Button, Card, Chip, Field, Row, Text } from './components';
import { OccurredPicker } from './OccurredPicker';
import { radius, space, type, useTheme } from './theme';

export type ComposerInitial = {
  tellerProfileId: ProfileId | null;
  title: string;
  plain: string;
  mentions: DraftMention[];
  occurred: OccurredDate;
};

export function StoryComposer({
  initial,
  previous,
  submitLabel,
  onSubmit,
}: {
  initial: ComposerInitial;
  /** Current version when editing; relaxes checks on kept teller/mentions. */
  previous?: ContentVersion;
  submitLabel: string;
  onSubmit: (draft: StoryDraft) => Result<unknown>;
}) {
  const t = useTheme();
  const { state, accountId, account, run } = useStore();
  const [teller, setTeller] = useState<ProfileId | null>(initial.tellerProfileId);
  const [title, setTitle] = useState(initial.title);
  const [plain, setPlain] = useState(initial.plain);
  const [mentions, setMentions] = useState<DraftMention[]>(initial.mentions);
  const [occurred, setOccurred] = useState<OccurredDate>(initial.occurred);
  const [cursor, setCursor] = useState(initial.plain.length);
  const [selection, setSelection] = useState<{ start: number; end: number } | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const draft: StoryDraft = { tellerProfileId: teller, title, body: serialize(plain, mentions), occurred };
  const errors = validateDraft(state, accountId, draft, new Date(), previous);
  const valid = Object.keys(errors).length === 0;

  const tellers = useMemo(() => {
    const { owned, managed } = accessibleProfiles(state, accountId);
    const all = [...owned, ...managed];
    const self = all.filter((p) => p.id === account.selfProfileId);
    const rest = all.filter((p) => p.id !== account.selfProfileId);
    const extra = previous && !all.some((p) => p.id === previous.tellerProfileId) ? [previous.tellerProfileId] : [];
    return [...self.map((p) => p.id), ...rest.map((p) => p.id), ...extra];
  }, [state, accountId, account.selfProfileId, previous]);

  const typed = activeMentionQuery(plain, cursor);
  // A mention that's already been picked shouldn't reopen the picker.
  const active = typed && mentions.some((m) => m.display === typed.query.trim()) ? null : typed;
  const suggestions = active
    ? searchProfiles(state, accountId, active.query).filter((p) => p.id !== teller).slice(0, 5)
    : [];
  const newName = active ? sanitizeDisplay(active.query) : '';
  const exact = suggestions.some((p) =>
    [p.name, displayName(state, accountId, p.id)].some((n) => n.toLowerCase() === newName.toLowerCase()),
  );

  const tellerIsSelf = teller != null && teller === account.selfProfileId;
  const nameFor = (id: ProfileId) => (id === account.selfProfileId ? 'you' : displayName(state, accountId, id));

  const pick = (profileId: ProfileId, fallbackName: string) => {
    if (!active) return;
    // You'd write "Dad"; in Dad's voice, use the person's name.
    const display = sanitizeDisplay(
      tellerIsSelf ? displayName(state, accountId, profileId) : fallbackName,
    );
    const next = insertMention(plain, active.start, cursor, display);
    setPlain(next.plain);
    setCursor(next.cursor);
    setSelection({ start: next.cursor, end: next.cursor });
    setMentions((ms) => (ms.some((m) => m.profileId === profileId && m.display === display) ? ms : [...ms, { profileId, display }]));
  };

  const createAndPick = () => {
    const r = run((s, ctx, actor) => createProfile(s, ctx, actor, { name: newName }));
    if (r.ok) pick(r.value, newName);
  };

  const onSelectionChange = (e: TextInputSelectionChangeEvent) => {
    setCursor(e.nativeEvent.selection.end);
    setSelection(undefined);
  };

  const about = mentionedIds(draft.body).filter((id) => id !== teller);

  const submit = () => {
    const r = onSubmit(draft);
    setSubmitError(r.ok ? null : r.reason);
  };

  return (
    <View style={{ gap: space.xl }}>
      <View style={{ gap: space.sm }}>
        <Text variant="overline" muted>
          WHO IS TELLING IT?
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {tellers.map((id) => (
            <Chip
              key={id}
              label={id === account.selfProfileId ? 'Me' : displayName(state, accountId, id)}
              selected={teller === id}
              onPress={() => setTeller(id)}
            />
          ))}
        </ScrollView>
        <Text variant="caption" muted>
          {teller && !tellerIsSelf
            ? `You're writing down ${nameFor(teller)}'s story in their words.`
            : 'Your memory, about someone else.'}
        </Text>
      </View>

      <Field label="Title (optional)" value={title} onChangeText={setTitle} placeholder="The summer of the flood" />

      <View style={{ gap: space.xs }}>
        <Text variant="overline" muted>
          STORY
        </Text>
        <TextInput
          testID="story-body"
          accessibilityLabel="Story"
          multiline
          value={plain}
          onChangeText={(text) => {
            setPlain(text);
            setSubmitError(null);
          }}
          onSelectionChange={onSelectionChange}
          selection={selection}
          placeholder="Type @ to mention someone. Every story is about at least one other person."
          placeholderTextColor={t.textMuted}
          style={[
            type.body,
            {
              minHeight: 200,
              textAlignVertical: 'top',
              color: t.text,
              backgroundColor: t.surface,
              borderColor: t.border,
              borderWidth: 1,
              borderRadius: radius.md,
              padding: space.md,
            },
          ]}
        />
        {active ? (
          <Card style={{ padding: space.sm, gap: 0 }}>
            {suggestions.map((p) => (
              <Button
                key={p.id}
                kind="ghost"
                small
                label={`${displayName(state, accountId, p.id)}${displayName(state, accountId, p.id) !== p.name ? ` · ${p.name}` : ''}`}
                onPress={() => pick(p.id, p.name)}
              />
            ))}
            {newName && !exact ? (
              <Button kind="ghost" small label={`+ Add “${newName}” as a new person`} onPress={createAndPick} />
            ) : null}
            {!newName && suggestions.length === 0 ? (
              <Text variant="caption" muted style={{ padding: space.sm }}>
                Start typing a name.
              </Text>
            ) : null}
          </Card>
        ) : null}
        <Row style={{ flexWrap: 'wrap' }}>
          {about.length > 0 ? (
            <>
              <Text variant="caption" muted>
                About:
              </Text>
              {about.map((id) => (
                <Chip key={id} label={nameFor(id)} />
              ))}
            </>
          ) : (
            <Text variant="caption" color={errors.mentions && plain.trim() ? 'danger' : 'textMuted'}>
              Mention at least one other person with @ to post.
            </Text>
          )}
        </Row>
      </View>

      <OccurredPicker value={occurred} onChange={setOccurred} />

      {submitError ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {submitError}
        </Text>
      ) : null}
      <Button testID="submit-story" label={submitLabel} onPress={submit} disabled={!valid} />
      {!valid && plain.trim() ? (
        <Text variant="caption" muted style={{ textAlign: 'center' }}>
          {errors.teller ?? errors.mentions ?? errors.body ?? errors.occurred ?? errors.title}
        </Text>
      ) : null}
    </View>
  );
}
