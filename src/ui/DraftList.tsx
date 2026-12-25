import { Alert, Pressable, View } from 'react-native';

import type { ProfileSummary } from '@/api/contract';
import { joinNames } from '@/domain/people';
import type { Draft } from '@/drafts/store';

import { Button, Text } from './components';
import { space, useTheme } from './theme';

const LINE = 60;

/** The title, or how the text begins, cut at a word. */
export function firstLine(draft: Draft): string {
  const text = draft.title.trim() || draft.plain.trim().replace(/\s+/g, ' ');
  if (text.length <= LINE || draft.title.trim()) return text;
  const cut = text.slice(0, LINE + 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : text.slice(0, LINE)).trimEnd()}…`;
}

function secondLine(draft: Draft, profiles: ProfileSummary[]): string {
  if (draft.id.startsWith('memory:')) return `Your memory of ${draft.storyTitle || 'a story'}`;
  if (draft.id.startsWith('edit:')) return `Changes to ${draft.storyTitle || 'a story'}`;
  const names = draft.about
    .filter((a) => a.profileId !== draft.tellerProfileId)
    .map((a) => {
      const p = profiles.find((x) => x.id === a.profileId);
      return p?.isSelf ? 'you' : (p?.label ?? p?.name ?? a.display);
    });
  return names.length > 0 ? `About ${joinNames(names)}` : '';
}

/** Asked wherever something kept on the phone would be deleted for good. */
export const askToDelete = (onDelete: () => void) =>
  Alert.alert('Delete this?', "It's only on this phone, so it can't be brought back.", [
    { text: 'Keep it', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onDelete },
  ]);

/** Every unfinished story on this phone, under an empty Write. No number and no age: nothing here is overdue (G3). */
export function DraftList({
  drafts,
  profiles,
  onOpen,
  onDelete,
}: {
  drafts: Draft[];
  profiles: ProfileSummary[];
  onOpen: (draft: Draft) => void;
  onDelete: (draft: Draft) => void;
}) {
  const t = useTheme();
  if (drafts.length === 0) return null;
  return (
    <View testID="draft-list" style={{ gap: space.sm }}>
      <Text variant="overline" muted accessibilityRole="header">
        Not finished yet
      </Text>
      {drafts.map((d, i) => {
        const line = firstLine(d);
        const about = secondLine(d, profiles);
        return (
          <View key={d.id} style={{ borderBottomWidth: 1, borderBottomColor: t.border }}>
            <Pressable
              testID={`draft-open-${i}`}
              onPress={() => onOpen(d)}
              accessibilityRole="button"
              accessibilityLabel={about ? `${line}${/[.!?…]$/.test(line) ? '' : '.'} ${about}` : line}
              style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingTop: space.sm, opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ fontWeight: '600' }}>{line}</Text>
              {about ? (
                <Text variant="caption" muted>
                  {about}
                </Text>
              ) : null}
            </Pressable>
            <View style={{ alignItems: 'flex-start' }}>
              <Button
                testID={`draft-delete-${i}`}
                kind="ghost"
                small
                align="start"
                label="Delete"
                accessibilityLabel={`Delete the unfinished story ${line}`}
                onPress={() => askToDelete(() => onDelete(d))}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** The story it belongs to can't be opened any more: the words can still be read and copied. */
export function KeptWords({ draft, onDelete }: { draft: Draft; onDelete: () => void }) {
  return (
    <View testID="kept-words" style={{ gap: space.sm }}>
      <Text variant="heading" accessibilityRole="header">
        What you wrote
      </Text>
      {draft.title.trim() ? (
        <Text selectable variant="title">
          {draft.title}
        </Text>
      ) : null}
      <Text selectable variant="body">
        {draft.plain}
      </Text>
      <View style={{ alignItems: 'flex-start' }}>
        <Button testID="kept-words-delete" kind="ghost" danger small align="start" label="Delete it" onPress={() => askToDelete(onDelete)} />
      </View>
    </View>
  );
}
