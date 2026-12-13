import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import type { LiveStory, Story } from '@/api/contract';
import { useMe, useStories } from '@/api/hooks';
import { storyHeading } from '@/domain/book';

import { Avatar } from './Avatar';
import { Button, Card, Row, Text } from './components';
import { space } from './theme';

/** How long a new story about you is mentioned on Home (ACT-05). */
const RECENT_MS = 14 * 24 * 60 * 60 * 1000;
/** Dismissed story ids kept on this device; older ones have aged out of the window anyway. */
const KEEP = 100;
const storageKey = (accountId: string) => `stories.aboutYou.dismissed.${accountId}`;

/**
 * The newest story someone else wrote about your own profile (you are one of
 * its people, not its teller; memories don't count), from the last 14 days,
 * that you haven't dismissed. Never more than one (G3).
 */
export function aboutYouStory(
  stories: Story[],
  selfProfileId: string,
  dismissed: ReadonlySet<string>,
  now: Date = new Date(),
): LiveStory | null {
  const since = now.getTime() - RECENT_MS;
  for (const s of stories) {
    if (s.isDeleted) continue;
    // A memory is about the original's people, not you (ux/F4).
    if (s.isMemory) continue;
    if (s.createdByMe || s.tellerProfileId === selfProfileId) continue;
    // Only a story you are in as someone it is about, not as its teller.
    if (!s.people.some((p) => p.id === selfProfileId && !p.isTeller)) continue;
    if (dismissed.has(s.id)) continue;
    if (new Date(s.createdAt).getTime() < since) continue;
    return s;
  }
  return null;
}

/** Story ids this account said "Got it" to, on this device. Null until read. */
function useDismissed(accountId: string) {
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(storageKey(accountId))
      .then((raw) => {
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        if (live) setIds(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
      })
      .catch(() => live && setIds([]));
    return () => {
      live = false;
    };
  }, [accountId]);
  const dismiss = (id: string) => {
    const next = [id, ...(ids ?? []).filter((x) => x !== id)].slice(0, KEEP);
    setIds(next);
    AsyncStorage.setItem(storageKey(accountId), JSON.stringify(next)).catch(() => {});
  };
  return { ids, dismiss };
}

/**
 * Home's quiet "About you" line (ACT-05, decision B4 in-app only): when someone
 * else writes a story that includes you, say so once, by name. No number, no
 * push, no urgency; "Got it" puts it away.
 */
export function AboutYou() {
  const me = useMe();
  if (!me.data?.selfProfileId) return null;
  return <AboutYouCard self={me.data.selfProfileId} accountId={me.data.id} />;
}

function AboutYouCard({ self, accountId }: { self: string; accountId: string }) {
  const stories = useStories({ profileId: self, sort: 'created', direction: 'desc' });
  const { ids, dismiss } = useDismissed(accountId);
  if (!ids) return null;
  const items = stories.data?.pages.flatMap((p) => p.items) ?? [];
  const story = aboutYouStory(items, self, new Set(ids));
  if (!story) return null;
  const teller = story.people.find((p) => p.isTeller)?.displayName ?? story.createdByName ?? 'Someone';
  // Titles are optional: an untitled story shows its first words (merge/C4).
  const line = `${teller} wrote about you: ${storyHeading(story)}`;
  return (
    <View testID="about-you">
      <Card>
        <Row style={{ alignItems: 'flex-start' }}>
          <Avatar name={teller} />
          <Text variant="heading" style={{ flexShrink: 1 }}>
            {line}
          </Text>
        </Row>
        <Row stack style={{ marginTop: space.sm }}>
          <Button
            testID="about-you-read"
            small
            kind="secondary"
            label="Read it"
            onPress={() => router.push(`/story/${story.id}`)}
          />
          <Button testID="about-you-dismiss" small kind="ghost" label="Got it" onPress={() => dismiss(story.id)} />
        </Row>
      </Card>
    </View>
  );
}
