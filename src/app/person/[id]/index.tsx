import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import type { AccountRef, ProfileDetail, StorySort } from '@/api/contract';
import { keys, useProfile, useStories } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { takeArrival } from '@/ui/arrival';
import { Avatar } from '@/ui/Avatar';
import { Button, Card, Row, Screen, SectionHeader, Segmented, Text, useStacked } from '@/ui/components';
import { canRetry, CantOpen } from '@/ui/ErrorState';
import { AddFace } from '@/ui/Face';
import { HeaderActions } from '@/ui/HeaderActions';
import { openWrite } from '@/ui/openWrite';
import { pageHeading, pageNotice, settingsTitle } from '@/ui/PageSettings';
import { rememberedLine } from '@/ui/Remembered';
import { StoryList } from '@/ui/story';
import { radius, space, useTheme } from '@/ui/theme';
import { useRefresh } from '@/ui/useRefresh';

type Filter = 'all' | 'withMe';

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile(id);

  const page = profile.data;
  return (
    <>
      {/* One for every state: the router keeps old options, so what a state doesn't have is cleared here. */}
      <Stack.Screen
        options={{
          title: page ? pageHeading(page) : '',
          headerRight: page
            ? () => (
                <HeaderActions
                  actions={[{ text: 'Settings', label: settingsTitle(page), testID: 'person-settings', onPress: () => openSettings(id) }]}
                />
              )
            : undefined,
        }}
      />
      {page ? (
        <Person profile={page} refetch={() => profile.refetch()} />
      ) : (
        <Screen>
          {profile.isPending ? (
            <ActivityIndicator />
          ) : (
            <CantOpen
              body={profile.error?.message ?? "This person doesn't exist or you don't have access."}
              onRetry={canRetry(profile.error) ? () => profile.refetch() : undefined}
            />
          )}
        </Screen>
      )}
    </>
  );
}

function openSettings(id: string) {
  router.push({ pathname: '/person/[id]/settings', params: { id } });
}

/** "you, Sam Rivera and June Rivera" */
function names(list: string[]): string {
  return list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

/**
 * Who looks after this page, in one warm line for the header (TAP-05). The
 * full list, with its controls, is in Settings.
 */
function lookedAfterLine(profile: ProfileDetail, meId: string): string | null {
  const people = [profile.owner, ...profile.managers].filter((a): a is AccountRef => !!a);
  const unique = people.filter((a, i) => people.findIndex((b) => b.id === a.id) === i);
  if (profile.isSelf) {
    const helpers = unique.filter((a) => a.id !== meId).map((a) => a.displayName);
    if (helpers.length === 0) return null;
    return `${names(helpers)} ${helpers.length === 1 ? 'helps' : 'help'} look after your page`;
  }
  if (unique.length === 0) return null;
  const mine = unique.filter((a) => a.id === meId).map(() => 'you');
  return `Looked after by ${names([...mine, ...unique.filter((a) => a.id !== meId).map((a) => a.displayName)])}`;
}

function Person({ profile, refetch }: { profile: ProfileDetail; refetch: () => Promise<unknown> }) {
  const me = useMeOrThrow();
  const id = profile.id;
  // Newest first, like any profile; "When it happened" (oldest first) is one tap away (RD-06).
  const [sort, setSort] = useState<StorySort>('created');
  const [filter, setFilter] = useState<Filter>('all');
  const [showOptions, setShowOptions] = useState(false);
  const withMe = filter === 'withMe' && !profile.isSelf && me.selfProfileId ? me.selfProfileId : undefined;
  const stories = useStories({ profileId: id, withProfileId: withMe, sort, direction: sort === 'occurred' ? 'asc' : 'desc' });
  // What is applied stays visible once the options are folded away (FN-R2-03).
  const applied = [withMe ? 'with you' : null, sort === 'occurred' ? 'when it happened, oldest first' : null].filter(Boolean).join(', ');

  const heading = pageHeading(profile);
  const roles = lookedAfterLine(profile, me.id);
  const remembered = rememberedLine(profile);
  const stacked = useStacked();
  const notice = pageNotice(profile);
  const canWriteDown = profile.isGhost && !profile.isSelf;
  const refresh = useRefresh();
  const makeBook = () => router.push(`/person/${id}/book`);

  return (
    <Screen onRefresh={() => Promise.all([refetch(), stories.refetch(), refresh(keys.photo())])}>
      <ArrivalNote profileId={id} />
      <View testID="profile-header" style={{ gap: space.sm }}>
        <Row stack style={{ gap: space.md, alignItems: stacked ? 'flex-start' : 'center' }}>
          <View testID="profile-avatar">
            {/* The same initials as beside their stories: from what the viewer calls them (VIS-9). */}
            <Avatar name={profile.label ?? profile.name} size={80} photo={profile.face} />
          </View>
          <View style={{ gap: space.xs, flexShrink: 1 }}>
            <Text variant="display" accessibilityRole="header">
              {heading}
            </Text>
            {heading !== profile.name ? <Text muted>{profile.name}</Text> : null}
            {remembered ? <Text muted>{remembered}</Text> : null}
          </View>
        </Row>
        {profile.face ? null : <AddFace profileId={id} who={profile.isSelf ? 'you' : heading} />}
        {profile.bio ? <Text variant="body">{profile.bio}</Text> : null}
        {roles ? (
          <Pressable
            testID="profile-roles"
            accessibilityRole="button"
            accessibilityHint="Opens settings for this page"
            hitSlop={6}
            onPress={() => openSettings(id)}
            style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text color="accent">{roles}</Text>
          </Pressable>
        ) : null}
      </View>
      {notice ? (
        <Pressable
          testID="page-notice"
          accessibilityRole="button"
          accessibilityHint="Opens settings for this page"
          hitSlop={6}
          onPress={() => openSettings(id)}
          style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text color="accent">{notice}</Text>
        </Pressable>
      ) : null}

      <View testID="profile-actions" style={{ gap: space.sm }}>
        {!profile.isSelf ? <Button label={`Write a story about ${heading}`} onPress={() => openWrite({ about: id })} /> : null}
        {canWriteDown ? (
          <Row stack testID="profile-actions-pair" style={{ alignItems: 'stretch' }}>
            <HalfButton label={`Write down a story ${heading} told`} onPress={() => openWrite({ teller: id })} />
            <HalfButton testID="make-book" label="Make a book" onPress={makeBook} />
          </Row>
        ) : (
          <Button testID="make-book" small kind="secondary" label="Make a book" onPress={makeBook} />
        )}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionHeader
          title="Stories"
          action={
            <Button
              testID="story-options"
              kind="ghost"
              small
              align="end"
              label={showOptions ? 'Done' : 'Sort and filter'}
              onPress={() => setShowOptions((v) => !v)}
            />
          }
        />
        {showOptions ? (
          <>
            {!profile.isSelf && me.selfProfileId ? (
              <Segmented
                label="Which stories"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'withMe', label: 'With you' },
                ]}
              />
            ) : null}
            <Segmented
              label="Order"
              value={sort}
              onChange={setSort}
              options={[
                { value: 'created', label: 'Newest' },
                { value: 'occurred', label: 'When it happened' },
              ]}
            />
          </>
        ) : applied ? (
          <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Text testID="story-options-summary" muted style={{ flexShrink: 1 }}>
              Showing: {applied}
            </Text>
            <Button
              kind="ghost"
              small
              align="end"
              label="Clear"
              onPress={() => {
                setFilter('all');
                setSort('created');
              }}
            />
          </Row>
        ) : null}
        <StoryList
          pages={stories.data?.pages}
          hasNextPage={stories.hasNextPage}
          isFetchingNextPage={stories.isFetchingNextPage}
          fetchNextPage={() => stories.fetchNextPage()}
          error={stories.error}
          nextPageFailed={stories.isFetchNextPageError}
          refetch={() => stories.refetch()}
          empty={<Text muted>No stories yet.</Text>}
        />
      </View>
    </Screen>
  );
}

/**
 * One of two equal halves of a row: a secondary small button that is as wide
 * and as tall as the one beside it, however many lines either label takes (VIS-7).
 */
function HalfButton({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const t = useTheme();
  const stacked = useStacked();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={{ top: 6, bottom: 6 }}
      style={({ pressed }) => [
        styles.half,
        stacked ? { borderRadius: radius.lg } : { flex: 1 },
        { backgroundColor: t.surface, borderColor: t.inputBorder, opacity: pressed ? 0.8 : 1 },
      ]}>
      <Text style={{ fontWeight: '600', textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  half: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/** After "That's me": said once, inline, at the top of the page (US-CLAIM-11, JOY-R2-04). */
function ArrivalNote({ profileId }: { profileId: string }) {
  const [seen, setSeen] = useState(false);
  const [arrival] = useState(() => takeArrival(profileId));
  if (!arrival || seen) return null;
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        {arrival.title}
      </Text>
      {arrival.body ? <Text>{arrival.body}</Text> : null}
      <Row>
        <Button testID="arrival-ok" small kind="ghost" label="Got it" onPress={() => setSeen(true)} />
      </Row>
    </Card>
  );
}
