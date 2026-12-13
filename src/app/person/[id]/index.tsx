import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';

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
import { Button, Card, Field, Row, Screen, SectionHeader, Segmented, Text } from '@/ui/components';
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
  return <Person profile={profile.data} />;
}

function Person({ profile }: { profile: ProfileDetail }) {
  const me = useMeOrThrow();
  const id = profile.id;
  const [sort, setSort] = useState<StorySort>('occurred');
  const [filter, setFilter] = useState<Filter>('all');
  const [showOptions, setShowOptions] = useState(false);
  const withMe = filter === 'withMe' && !profile.isSelf && me.selfProfileId ? me.selfProfileId : undefined;
  const stories = useStories({ profileId: id, withProfileId: withMe, sort, direction: sort === 'occurred' ? 'asc' : 'desc' });
  // What is applied stays visible once the options are folded away (FN-R2-03).
  const applied = [withMe ? 'with you' : null, sort === 'created' ? 'sorted by when added' : null].filter(Boolean).join(', ');

  const heading = profile.isSelf ? 'You' : (profile.label ?? profile.name);
  const isOwner = profile.role === 'owner';

  return (
    <Screen onRefresh={() => stories.refetch()}>
      <Stack.Screen options={{ title: heading }} />
      <View style={{ gap: space.xs }}>
        <Text variant="display" accessibilityRole="header">
          {heading}
        </Text>
        {heading !== profile.name ? <Text muted>{profile.name}</Text> : null}
        {profile.isRemembered ? <Text muted>{rememberedLine(profile)}</Text> : null}
        {profile.bio ? <Text variant="body">{profile.bio}</Text> : null}
      </View>

      <View style={{ gap: space.sm }}>
        {!profile.isSelf ? (
          <Button label={`Write a story about ${heading}`} onPress={() => router.push({ pathname: '/create', params: { about: id } })} />
        ) : null}
        {profile.isGhost && !profile.isSelf ? (
          <Button
            kind="secondary"
            label={`Write down a story ${heading} told`}
            onPress={() => router.push({ pathname: '/create', params: { teller: id } })}
          />
        ) : null}
        <Button testID="make-book" kind="secondary" label="Make a book" onPress={() => router.push(`/person/${id}/book`)} />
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
              label="Sort"
              value={sort}
              onChange={setSort}
              options={[
                { value: 'occurred', label: 'When it happened' },
                { value: 'created', label: 'When added' },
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
                setSort('occurred');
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
      <AccessCard profile={profile} isOwner={isOwner} meId={me.id} heading={heading} />
      <DetailsEditor profile={profile} />
      {isOwner && profile.isGhost && !profile.isSelf ? <RememberControl profile={profile} heading={heading} /> : null}
    </Screen>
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
}: {
  profile: ProfileDetail;
  isOwner: boolean;
  meId: string;
  heading: string;
}) {
  const grant = useGrantManager();
  const revoke = useRevokeManager();
  const transfer = useTransferOwnership();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const who = (a: AccountRef) => (a.id === meId ? 'You' : a.displayName);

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

  const confirmTransfer = (target: { accountId: string } | { email: string }, name: string) =>
    Alert.alert(
      `Hand over ${profile.name}'s page to ${name}?`,
      `${name} becomes the owner and decides who else can manage this profile. You will lose access unless they add you back.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, hand over',
          style: 'destructive',
          onPress: async () => {
            if (await attempt(() => transfer.mutateAsync({ profileId: profile.id, target }))) router.back();
          },
        },
      ],
    );

  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        Who looks after this profile
      </Text>
      <Text muted>Owner: {profile.owner ? who(profile.owner) : 'Nobody'}</Text>
      {profile.managers.length === 0 ? <Text muted>No managers.</Text> : null}
      {profile.managers.map((m) => (
        <Row key={m.id} style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Text>Manager: {who(m)}</Text>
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
      {isOwner ? (
        <View style={{ gap: space.sm }}>
          <Field
            testID="access-email"
            label="Their Stories email"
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
              label="Add as manager"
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
      <Text>{"We don't send them anything. Let them know, and they can accept when they sign in to Stories with this email."}</Text>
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
