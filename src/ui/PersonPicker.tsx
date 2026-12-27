import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import type { KnownPerson, ProfileSummary } from '@/api/contract';
import { usePeopleInMyStories } from '@/api/hooks';
import { foldName, sanitizeDisplay } from '@/domain/mentions';
import { hasWord, namesPerson } from '@/domain/people';

import { addPersonError } from './addPerson';
import { Announced } from './Announced';
import { Button, Field, Text } from './components';
import { LoadError } from './ErrorState';
import { space, useTheme } from './theme';

/** Someone the writer is connected with (an accepted invite link), offered by their own page (ACT-10). */
export type ComposerConnection = { profileId: string; displayName: string };

/** Someone who can be chosen. */
export type Choice = { id: string; name: string; label: string | null };
export type Candidate = Choice & { isSelf: boolean; connected: boolean };

/** What the writer calls them. */
export const calls = (p: Choice) => p.label ?? p.name;
const shown = (p: Candidate) => (p.isSelf ? 'Me' : calls(p));

/** Everyone the writer may choose: the people they look after, then connections, each once. */
export function candidatesFrom(profiles: ProfileSummary[], connections: ComposerConnection[]): Candidate[] {
  const own = profiles.map((p) => ({ id: p.id, name: p.name, label: p.label, isSelf: p.isSelf, connected: false }));
  const others = connections
    .filter((c) => !profiles.some((p) => p.id === c.profileId))
    .map((c) => ({ id: c.profileId, name: c.displayName, label: null, isSelf: false, connected: true }));
  return [...own, ...others];
}

const plainly = (name: string) => foldName(name).trim().toLowerCase();
const same = (a: string, b: string) => plainly(a) === plainly(b);
export const isCalled = (p: Choice, name: string) => same(p.name, name) || (p.label !== null && same(p.label, name));
export const matches = (p: Choice, query: string) => {
  const q = plainly(query);
  return !q || plainly(p.name).includes(q) || plainly(p.label ?? '').includes(q);
};

/** Someone called this in a story the writer can only read (NEW-5), unless they have a person of their own by that name. */
export function knownElsewhere(name: string, known: KnownPerson[], own: Candidate[]): KnownPerson | undefined {
  return own.some((p) => isCalled(p, name)) ? undefined : known.find((k) => k.names.some((n) => same(n, name)));
}

const CONNECTED = "You're connected. They'll be able to read this story and change it.";

export type PersonPickerProps = {
  visible: boolean;
  title: string;
  /** What was typed after "@", when it was opened from there. */
  typed: string;
  /** The story so far: people named in it come first. */
  story: string;
  /** Undefined while they load. */
  people: Candidate[] | undefined;
  /** Chosen already, or telling it. */
  hidden: string[];
  /** The writer's people couldn't be loaded. */
  onRetry?: () => void;
  onChoose: (person: Choice) => void;
  /** Resolves with the new person's id; rejects with an ApiError. */
  onCreate: (name: string) => Promise<string>;
  onAddMemory: (storyId: string) => void;
  onClose: () => void;
  /** After it has slid away, however it was closed. */
  onClosed: () => void;
};

/**
 * Who is the story about (W 3.3): a sheet that works from the tab and from
 * another sheet. One tap on a row chooses and closes; what choosing someone
 * lets them do is said on their row, before the tap.
 */
export function PersonPicker({ visible, onClose, onClosed, ...rest }: PersonPickerProps) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onDismiss={onClosed} testID="person-picker">
      <SafeAreaProvider>
        <Sheet {...rest} onClose={onClose} />
      </SafeAreaProvider>
    </Modal>
  );
}

function Sheet({ title, typed, story, people, hidden, onRetry, onChoose, onCreate, onAddMemory, onClose }: Omit<PersonPickerProps, 'visible' | 'onClosed'>) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const elsewhere = usePeopleInMyStories();
  const [name, setName] = useState(typed);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Someone from a story they can only read was tapped: explain before anything is made. */
  const [explain, setExplain] = useState<{ name: string; storyId: string } | null>(null);

  const all = people ?? [];
  const query = sanitizeDisplay(name);
  const open = all.filter((p) => !hidden.includes(p.id) && matches(p, query));
  const inStory = open.filter((p) => [p.name, p.label].some((n) => n && hasWord(story, n)));
  const rest = open.filter((p) => !inStory.includes(p));
  const own = rest.filter((p) => !p.connected);
  const connected = rest.filter((p) => p.connected);

  const known = elsewhere.data ?? [];
  const namedElsewhere = query ? knownElsewhere(query, known, all) : undefined;
  const readable = [
    ...(namedElsewhere ? [{ person: namedElsewhere, name: query }] : []),
    ...(query ? [] : known.flatMap((person) => {
      const said = person.names.find((n) => namesPerson(story, n));
      return said && knownElsewhere(said, known, all) === person ? [{ person, name: said }] : [];
    })),
  ];
  // With someone by that name in a story they can read, a new page is offered only after saying so (NEW-5).
  const canAdd = query !== '' && people !== undefined && !namedElsewhere && !all.some((p) => isCalled(p, query));
  const nobody = people !== undefined && all.every((p) => p.isSelf) && open.length === 0;

  const add = async (word: string) => {
    if (adding) return;
    setAdding(true);
    setError(null);
    try {
      const id = await onCreate(word);
      onChoose({ id, name: word, label: word });
    } catch (e) {
      setError(addPersonError(e));
    } finally {
      setAdding(false);
    }
  };

  let n = 0;
  const row = (p: Candidate) => (
    <PersonRow
      key={p.id}
      testID={`picker-person-${n++}`}
      title={shown(p)}
      detail={p.connected ? CONNECTED : shown(p) !== p.name ? p.name : undefined}
      disabled={adding}
      onPress={() => onChoose({ id: p.id, name: p.name, label: p.label })}
    />
  );

  return (
    // React tells the screen behind a sheet about its fields too, and that one mustn't move for them.
    <View style={{ flex: 1, backgroundColor: t.background }} onFocus={(e) => e.stopPropagation()}>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm, alignItems: 'flex-start' }}>
        <Button testID="picker-cancel" kind="ghost" small align="start" label="Cancel" maxFontSizeMultiplier={1.5} onPress={onClose} />
      </View>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + space.xl, gap: space.lg }}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {explain ? (
          <View testID="picker-explain" style={{ gap: space.md }}>
            <Announced>
              {`${explain.name} is already in a story you can read. To add to it, add your memory. Or make your own page for ${explain.name}. For now, only you will see that page.`}
            </Announced>
            <Button testID="picker-memory" label="Add your memory" disabled={adding} onPress={() => onAddMemory(explain.storyId)} />
            <Button
              testID="picker-own-page"
              kind="secondary"
              label={adding ? 'Adding…' : `Make my own page for ${explain.name}`}
              disabled={adding}
              onPress={() => add(explain.name)}
            />
            <Button testID="picker-explain-cancel" kind="ghost" label="Cancel" disabled={adding} onPress={() => setExplain(null)} />
          </View>
        ) : (
          <>
            <Field
              testID="picker-name"
              label="Name"
              value={name}
              onChangeText={(text) => {
                setName(text);
                setError(null);
              }}
              placeholder="Find or add someone"
              autoFocus={nobody}
              autoCorrect={false}
            />
            {nobody && !query ? <Text muted>Type a name to add the first person.</Text> : null}
            {onRetry ? <LoadError what="your people" onRetry={onRetry} /> : null}
            {readable.length > 0 ? (
              <Section title="Already in a story you can read">
                {readable.map(({ person, name: called }) => (
                  <PersonRow
                    key={`${person.storyId}/${called}`}
                    testID="picker-elsewhere"
                    title={called}
                    detail={`In a story told by ${person.toldBy}`}
                    onPress={() => setExplain({ name: called, storyId: person.storyId })}
                  />
                ))}
              </Section>
            ) : null}
            {inStory.length > 0 ? <Section title="In your story">{inStory.map(row)}</Section> : null}
            {own.length > 0 ? <Section title="People you look after">{own.map(row)}</Section> : null}
            {connected.length > 0 ? (
              <Section title="People you’re connected with" testID="mention-connections-label">
                {connected.map(row)}
              </Section>
            ) : null}
            {canAdd ? (
              <PersonRow
                testID="picker-add"
                title={adding ? 'Adding…' : `Add “${query}” as a new person`}
                accent
                disabled={adding}
                onPress={() => add(query)}
              />
            ) : null}
          </>
        )}
        {error ? (
          <Announced testID="picker-error" color="danger">
            {error}
          </Announced>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Section({ title, testID, children }: { title: string; testID?: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text testID={testID} variant="overline" muted accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** One person, the full width, chosen with one tap. */
function PersonRow({
  title,
  detail,
  accent,
  disabled,
  testID,
  onPress,
}: {
  title: string;
  detail?: string;
  accent?: boolean;
  disabled?: boolean;
  testID?: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => ({
        minHeight: 48,
        justifyContent: 'center',
        paddingVertical: space.sm,
        borderBottomWidth: 1,
        borderBottomColor: t.border,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Text color={accent ? 'accent' : 'text'} style={{ fontWeight: '600' }}>
        {title}
      </Text>
      {detail ? (
        <Text variant="caption" muted>
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}
