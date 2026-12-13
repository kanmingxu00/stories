import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';

import type { AccountRef, OfferAnswer, ProfileDetail, StorySort } from '@/api/contract';
import {
  useGrantManager,
  useProfile,
  useRevokeManager,
  useSetLabel,
  useStories,
  useCancelOffer,
  useTransferOwnership,
  useUpdateProfile,
} from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { takeArrival } from '@/ui/arrival';
import { Avatar } from '@/ui/Avatar';
import { Button, Card, Field, Row, Screen, SectionHeader, Segmented, Text, useStacked } from '@/ui/components';
import { RememberControl, rememberedLine } from '@/ui/Remembered';
import { canRetry, CantOpen } from '@/ui/ErrorState';
import { StoryList } from '@/ui/story';
import { space } from '@/ui/theme';

type Filter = 'all' | 'withMe';

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile(id);

  if (profile.isPending) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!profile.data) {
    return (
      <Screen>
        <CantOpen
          body={profile.error?.message ?? "This person doesn't exist or you don't have access."}
          onRetry={canRetry(profile.error) ? () => profile.refetch() : undefined}
        />
      </Screen>
    );
  }
  return <Person profile={profile.data} refetch={() => profile.refetch()} />;
}

/** "you, Sam Rivera and June Rivera" */
function names(list: string[]): string {
  return list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

/**
 * Who looks after this page, in one warm line for the header (TAP-05). The
 * full list, with its controls, stays in "Who looks after this profile".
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
  // The header's "Looked after by" line opens who-looks-after right under it, so asking
  // someone to help never means scrolling past every story (TAP-R4-08).
  const [accessOpen, setAccessOpen] = useState(false);
  const withMe = filter === 'withMe' && !profile.isSelf && me.selfProfileId ? me.selfProfileId : undefined;
  const stories = useStories({ profileId: id, withProfileId: withMe, sort, direction: sort === 'occurred' ? 'asc' : 'desc' });
  // What is applied stays visible once the options are folded away (FN-R2-03).
  const applied = [withMe ? 'with you' : null, sort === 'occurred' ? 'when it happened, oldest first' : null].filter(Boolean).join(', ');

  const heading = profile.isSelf ? 'You' : (profile.label ?? profile.name);
  const isOwner = profile.role === 'owner';
  const roles = lookedAfterLine(profile, me.id);
  const remembered = rememberedLine(profile);
  const stacked = useStacked();
  const access = <AccessCard profile={profile} isOwner={isOwner} meId={me.id} heading={heading} refetch={refetch} />;

  return (
    <Screen onRefresh={() => stories.refetch()}>
      <Stack.Screen options={{ title: heading }} />
      <ArrivalNote profileId={id} />
      <View testID="profile-header" style={{ gap: space.sm }}>
        <Row stack style={{ gap: space.md, alignItems: stacked ? 'flex-start' : 'center' }}>
          <View testID="profile-avatar">
            <Avatar name={profile.name} size={80} />
          </View>
          <View style={{ gap: space.xs, flexShrink: 1 }}>
            <Text variant="display" accessibilityRole="header">
              {heading}
            </Text>
            {heading !== profile.name ? <Text muted>{profile.name}</Text> : null}
            {remembered ? <Text muted>{remembered}</Text> : null}
          </View>
        </Row>
        {profile.bio ? <Text variant="body">{profile.bio}</Text> : null}
        {roles ? (
          <Pressable
            testID="profile-roles"
            accessibilityRole="button"
            accessibilityHint={accessOpen ? 'Moves who looks after this page back down' : 'Shows who looks after this page, and lets you ask someone to help'}
            accessibilityState={{ expanded: accessOpen }}
            hitSlop={6}
            onPress={() => setAccessOpen((v) => !v)}
            style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text color="accent">{roles}</Text>
          </Pressable>
        ) : null}
      </View>
      {accessOpen ? access : null}

      <View style={{ gap: space.sm }}>
        <Row stack testID="profile-actions" style={{ flexWrap: 'wrap' }}>
          {!profile.isSelf ? (
            <Button small label={`Write a story about ${heading}`} onPress={() => router.push({ pathname: '/create', params: { about: id } })} />
          ) : null}
          {profile.isGhost && !profile.isSelf ? (
            <Button
              small
              kind="secondary"
              label={`Write down a story ${heading} told`}
              onPress={() => router.push({ pathname: '/create', params: { teller: id } })}
            />
          ) : null}
          <Button testID="make-book" small kind="secondary" label="Make a book" onPress={() => router.push(`/person/${id}/book`)} />
        </Row>
        {isOwner && !profile.isSelf && (!profile.isRemembered || profile.pendingOffer) ? (
          <GiveCard profile={profile} heading={heading} />
        ) : null}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionHeader
          title="Stories"
          action={
            <Button
              testID="story-options"
              kind="ghost"
              small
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

      {!profile.isSelf ? <LabelEditor profile={profile} /> : null}
      {accessOpen ? null : access}
      <DetailsEditor profile={profile} />
      {isOwner && profile.isGhost && !profile.isSelf ? <RememberControl profile={profile} heading={heading} /> : null}
    </Screen>
  );
}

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

function LabelEditor({ profile }: { profile: ProfileDetail }) {
  const setLabel = useSetLabel();
  const [label, setText] = useState(profile.label ?? '');
  return (
    <Field
      label="What you call them"
      value={label}
      onChangeText={setText}
      onEndEditing={() => {
        if (label.trim() !== (profile.label ?? '')) setLabel.mutate({ id: profile.id, label });
      }}
      placeholder="Dad"
      error={setLabel.error?.message}
    />
  );
}

function AccessCard({
  profile,
  isOwner,
  meId,
  heading,
  refetch,
}: {
  profile: ProfileDetail;
  isOwner: boolean;
  meId: string;
  heading: string;
  /** Re-read the page after a failed change, so a row the server already closed goes away (FN-R4-06). */
  refetch: () => Promise<unknown>;
}) {
  const grant = useGrantManager();
  const revoke = useRevokeManager();
  const transfer = useTransferOwnership();
  const cancel = useCancelOffer();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const who = (a: AccountRef) => (a.id === meId ? 'You' : a.displayName);
  const helpers = profile.pendingHelpers ?? [];

  const attempt = async (fn: () => Promise<unknown>) => {
    try {
      setError(null);
      await fn();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  };

  const addManager = async () => {
    if (email.trim() && (await attempt(() => grant.mutateAsync({ profileId: profile.id, email })))) setEmail('');
  };

  // Handing over takes the place of a waiting "this is you" / "look after them" offer (ux/F7).
  const replaces = profile.pendingOffer ? `This replaces your offer to ${profile.pendingOffer.email}. ` : '';
  const confirmTransfer = (target: { accountId: string } | { email: string }, name: string) =>
    Alert.alert(
      `Hand over ${profile.name}'s page to ${name}?`,
      `${replaces}Nothing changes until ${name} says yes. Then ${name} becomes the owner and decides who else can help, and you won't be able to open this page unless they add you back.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, hand over',
          style: 'destructive',
          onPress: async () => {
            // An offer: the page stays open, showing it waiting (FN-12).
            await attempt(() => transfer.mutateAsync({ profileId: profile.id, target }));
          },
        },
      ],
    );

  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        Who looks after this profile
      </Text>
      <Text muted>{ownerLine(profile.owner, meId)}</Text>
      {profile.managers.map((m) => (
        <Row key={m.id} style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Text>{m.id === meId ? 'You help look after it' : `${who(m)} helps look after it`}</Text>
          <Row>
            {isOwner ? (
              <Button kind="ghost" small label="Hand over" onPress={() => confirmTransfer({ accountId: m.id }, m.displayName)} />
            ) : null}
            {isOwner || m.id === meId ? (
              <Button
                kind="ghost"
                small
                label={m.id === meId ? 'Step down' : 'Remove'}
                onPress={async () => {
                  const ok = await attempt(() => revoke.mutateAsync({ profileId: profile.id, accountId: m.id }));
                  if (ok && m.id === meId) router.back();
                }}
              />
            ) : null}
          </Row>
        </Row>
      ))}
      {helpers.map((h) => (
        <Row key={h.id} style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Text muted style={{ flexShrink: 1 }}>
            Asked {h.email} to help · waiting for them to say yes
          </Text>
          <Button
            testID={`cancel-helper-${h.email}`}
            kind="ghost"
            small
            label="Cancel ask"
            disabled={cancel.isPending}
            onPress={async () => {
              // "This offer has ended." when they already said yes: say so, and refresh the row away.
              if (!(await attempt(() => cancel.mutateAsync({ offerId: h.id, profileId: profile.id })))) await refetch();
            }}
          />
        </Row>
      ))}
      {/* A no to helping is told here, on any page the owner looks after (consent/CR-1, G3). */}
      {isOwner && profile.lastHelperAnswer ? <Text muted>{refusedLine(profile.lastHelperAnswer, heading)}</Text> : null}
      {helpers.length > 0 ? (
        <Text variant="caption" muted>
          {"We don't send them anything, so let them know. They can say yes under You when they sign in to Stories with that email."}
        </Text>
      ) : null}
      {isOwner ? (
        <View style={{ gap: space.sm }}>
          <Field
            testID="access-email"
            label="Their email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="sam@example.com"
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={addManager}
          />
          <Row style={{ flexWrap: 'wrap' }}>
            <Button
              small
              label="Ask them to help"
              disabled={!email.trim()}
              onPress={addManager}
            />
          </Row>
        </View>
      ) : null}
      {error ? <Text color="danger">{error}</Text> : null}
    </Card>
  );
}

/** Who looks after the page, in the heading's own voice (JOY-14): never "Owner:". */
function ownerLine(owner: AccountRef | null, meId: string): string {
  if (!owner) return 'Nobody looks after this page yet';
  return owner.id === meId ? 'You look after this page' : `${owner.displayName} looks after this page`;
}

function DetailsEditor({ profile }: { profile: ProfileDetail }) {
  const update = useUpdateProfile();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [bio, setBio] = useState(profile.bio);

  if (!editing) return <Button kind="secondary" label="Edit details" onPress={() => setEditing(true)} />;
  return (
    <Card>
      <Field label="Name" value={name} onChangeText={setName} />
      <Field label="Note" value={bio} onChangeText={setBio} />
      {update.error ? <Text color="danger">{update.error.message}</Text> : null}
      <Row>
        <Button
          small
          label="Save"
          onPress={async () => {
            await update.mutateAsync({ id: profile.id, name, bio }).then(() => setEditing(false), () => {});
          }}
        />
        <Button small kind="ghost" label="Cancel" onPress={() => setEditing(false)} />
      </Row>
    </Card>
  );
}

function refusedLine(answer: OfferAnswer, heading: string): string {
  if (answer.kind === 'manager') return `${answer.who} said no thanks to helping look after ${heading}.`;
  return answer.kind === 'claim'
    ? `${answer.who} said they're not ${heading}.`
    : `${answer.who} said no thanks to looking after ${heading}.`;
}

function GiveCard({ profile, heading }: { profile: ProfileDetail; heading: string }) {
  const cancel = useCancelOffer();
  const offer = profile.pendingOffer;
  if (!offer) {
    const answer = profile.lastOfferAnswer;
    return (
      <View style={{ gap: space.xs }}>
        {/* A refusal is told to the sender in one plain line, never pressed (ACT-R2-01, G3). */}
        {answer ? <Text muted>{refusedLine(answer, heading)}</Text> : null}
        <Button
          testID="give-profile"
          kind="secondary"
          label={`Hand over ${heading}'s page`}
          onPress={() => router.push({ pathname: '/person/[id]/give', params: { id: profile.id } })}
        />
      </View>
    );
  }
  return (
    <Card>
      <Text variant="heading">{offer.kind === 'claim' ? `Offered to ${heading}` : `Offer to look after ${heading}`}</Text>
      <Text muted>For {offer.email}</Text>
      <Text>
        {offer.toAccount
          ? "They'll see it under You next time they open Stories. Nothing changes until they say yes."
          : "We don't send them anything. Let them know, and they can accept when they sign in to Stories with this email."}
      </Text>
      {cancel.error ? <Text color="danger">{cancel.error.message}</Text> : null}
      <Button
        kind="ghost"
        small
        label={cancel.isPending ? 'Cancelling…' : 'Cancel offer'}
        disabled={cancel.isPending}
        onPress={() => cancel.mutate({ offerId: offer.id, profileId: profile.id })}
      />
    </Card>
  );
}
