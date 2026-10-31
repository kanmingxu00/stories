import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { grantManager, revokeManager, setLabel, transferOwnership, updateProfile } from '@/domain/commands';
import { canGrantManager, canViewProfile, isGhost, ownerOf, roleFor } from '@/domain/policy';
import {
  accountName,
  labelFor,
  profileById,
  sortStories,
  storiesBetween,
  storiesForProfile,
  type StorySort,
} from '@/domain/selectors';
import type { AccountId } from '@/domain/types';
import { useStore } from '@/store/StoreProvider';
import { Button, Card, Chip, EmptyState, Field, Row, Screen, SectionHeader, Segmented, Text } from '@/ui/components';
import { StoryCard } from '@/ui/story';
import { space } from '@/ui/theme';

type Filter = 'all' | 'withMe';

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, accountId, account, run } = useStore();
  const profile = profileById(state, id);
  const [sort, setSort] = useState<StorySort>('occurred');
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile?.name ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [label, setLabelText] = useState(labelFor(state, accountId, id) ?? '');
  const [error, setError] = useState<string | null>(null);

  if (!profile || !canViewProfile(state, accountId, id).ok) {
    return (
      <Screen>
        <EmptyState title="Not available" body="This person doesn't exist or you don't have access." />
      </Screen>
    );
  }

  const role = roleFor(state, accountId, id);
  const isMe = id === account.selfProfileId;
  const ghost = isGhost(state, id);
  const heading = isMe ? 'You' : (labelFor(state, accountId, id) ?? profile.name);
  const owner = ownerOf(state, id);
  const managers = state.grants.filter((g) => g.profileId === id && g.role === 'manager').map((g) => g.accountId);
  const candidates = state.accounts.filter((a) => canGrantManager(state, accountId, id, a.id).ok);

  const base =
    filter === 'withMe' && account.selfProfileId && !isMe
      ? storiesBetween(state, accountId, account.selfProfileId, id)
      : storiesForProfile(state, accountId, id);
  const stories = sortStories(base, sort, sort === 'occurred' ? 'asc' : 'desc');

  const report = (r: { ok: boolean; reason?: string }) => setError(r.ok ? null : (r.reason ?? null));

  const confirmTransfer = (target: AccountId) =>
    Alert.alert(
      `Hand ${profile.name} to ${accountName(state, target)}?`,
      `${accountName(state, target)} becomes the owner and decides who else can manage this profile. You will lose access unless they add you back.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Hand over',
          style: 'destructive',
          onPress: () => {
            const r = run((s, ctx, actor) => transferOwnership(s, ctx, actor, id, target));
            if (r.ok) router.back();
            else report(r);
          },
        },
      ],
    );

  return (
    <Screen>
      <Stack.Screen options={{ title: heading }} />
      <View style={{ gap: space.xs }}>
        <Text variant="display">{heading}</Text>
        <Text muted>
          {[heading !== profile.name ? profile.name : null, ghost ? 'No account yet' : 'Has an account']
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {profile.bio ? <Text variant="body">{profile.bio}</Text> : null}
      </View>

      <View style={{ gap: space.sm }}>
        {!isMe ? (
          <Button label={`Tell a story about ${heading}`} onPress={() => router.push({ pathname: '/create', params: { about: id } })} />
        ) : null}
        {ghost && role && !isMe ? (
          <Button
            kind="secondary"
            label={`Write down a story ${heading} told`}
            onPress={() => router.push({ pathname: '/create', params: { teller: id } })}
          />
        ) : null}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Stories" />
        {!isMe && account.selfProfileId ? (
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
        {stories.length === 0 ? (
          <Text muted>No stories yet.</Text>
        ) : (
          stories.map((s) => <StoryCard key={s.id} story={s} />)
        )}
      </View>

      {!isMe ? (
        <Field
          label="What you call them"
          value={label}
          onChangeText={setLabelText}
          onEndEditing={() => report(run((s, _ctx, actor) => setLabel(s, actor, id, label)))}
          placeholder="Dad"
          hint="Only you see this."
        />
      ) : null}

      <Card>
        <Text variant="heading">Who looks after this profile</Text>
        <Text muted>
          Owner: {owner === accountId ? 'You' : owner ? accountName(state, owner) : 'Nobody'}
        </Text>
        {managers.length === 0 ? <Text muted>No managers.</Text> : null}
        {managers.map((m) => (
          <Row key={m} style={{ justifyContent: 'space-between' }}>
            <Text>Manager: {m === accountId ? 'You' : accountName(state, m)}</Text>
            {role === 'owner' || m === accountId ? (
              <Button
                kind="ghost"
                small
                label={m === accountId ? 'Step down' : 'Remove'}
                onPress={() => {
                  const r = run((s, ctx, actor) => revokeManager(s, ctx, actor, id, m));
                  if (r.ok && m === accountId) router.back();
                  else report(r);
                }}
              />
            ) : null}
          </Row>
        ))}
        {role === 'owner' && candidates.length > 0 ? (
          <View style={{ gap: space.sm }}>
            <Text variant="caption" muted>
              Add a manager. Managers can tell and edit this person&apos;s stories but can&apos;t change who manages them.
            </Text>
            <Row style={{ flexWrap: 'wrap' }}>
              {candidates.map((a) => (
                <Chip
                  key={a.id}
                  label={`+ ${a.displayName}`}
                  onPress={() => report(run((s, ctx, actor) => grantManager(s, ctx, actor, id, a.id)))}
                />
              ))}
            </Row>
          </View>
        ) : null}
        {role === 'owner' && !isMe ? (
          <View style={{ gap: space.sm }}>
            <Text variant="caption" muted>
              Hand this profile over, for example when {heading} gets their own account.
            </Text>
            <Row style={{ flexWrap: 'wrap' }}>
              {state.accounts
                .filter((a) => a.id !== accountId)
                .map((a) => (
                  <Chip key={a.id} label={`Hand to ${a.displayName}`} onPress={() => confirmTransfer(a.id)} />
                ))}
            </Row>
          </View>
        ) : null}
      </Card>

      {role ? (
        editing ? (
          <Card>
            <Field label="Name" value={name} onChangeText={setName} />
            <Field label="Note" value={bio} onChangeText={setBio} />
            <Row>
              <Button
                small
                label="Save"
                onPress={() => {
                  const r = run((s, ctx, actor) => updateProfile(s, ctx, actor, id, { name, bio }));
                  report(r);
                  if (r.ok) setEditing(false);
                }}
              />
              <Button small kind="ghost" label="Cancel" onPress={() => setEditing(false)} />
            </Row>
          </Card>
        ) : (
          <Button kind="secondary" label="Edit details" onPress={() => setEditing(true)} />
        )
      ) : null}
      {error ? <Text color="danger">{error}</Text> : null}
    </Screen>
  );
}
