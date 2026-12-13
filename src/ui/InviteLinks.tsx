import { Alert, Share, View } from 'react-native';

import type { OpenInvite } from '@/api/contract';
import { useCreateStoryInvite, useRevokeStoryInvite, useStoryInvites } from '@/api/hooks';
import { inviteMessage } from '@/auth/pendingInvite';
import { formatTimestamp } from '@/domain/occurred';
import { Button, Row, Text } from '@/ui/components';
import { space } from '@/ui/theme';

const fail = (e: Error) => Alert.alert("Couldn't do that", e.message);

function dayKey(d: Date): number {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
}

/** 'today', 'yesterday', or 'on Dec 1, 2026'. Never 'N days ago' (G3: no counts). */
export function madeWhen(ts: string, now: Date = new Date()): string {
  const days = dayKey(now) - dayKey(new Date(ts));
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `on ${formatTimestamp(ts)}`;
}

export function openLinkLine(link: OpenInvite, now: Date = new Date()): string {
  return `Link made ${madeWhen(link.createdAt, now)}, works until ${formatTimestamp(link.expiresAt)}`;
}

/**
 * ACT-01, US-INVITE-06: someone without an account. Makes a single-story link
 * and opens the iOS share sheet; the writer chooses who gets it and how. The
 * message carries no story text (G1.8). Nothing is shared until the person
 * makes an account and accepts.
 *
 * Below it, quietly: each link that still works, with a way to cancel it, and
 * who joined with one lately. No count headline (G3). Only for the teller's
 * side of a story that is not a memory; the server checks the same rule.
 */
export function InviteLinks({ storyId }: { storyId: string }) {
  const invite = useCreateStoryInvite();
  const invites = useStoryInvites(storyId);
  const revoke = useRevokeStoryInvite(storyId);
  const send = () =>
    invite
      .mutateAsync(storyId)
      .then(({ token, code }) => {
        void invites.refetch();
        return Share.share({ message: inviteMessage(token, code) });
      })
      .catch(fail);
  const cancel = (id: string) =>
    Alert.alert('Cancel this link?', "Anyone who has it won't be able to use it.", [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel link',
        style: 'destructive',
        onPress: () =>
          revoke
            .mutateAsync(id)
            .then((note) => {
              if (note) Alert.alert(note);
            })
            .catch(fail),
      },
    ]);
  const open = invites.data?.open ?? [];
  const joined = invites.data?.joined ?? [];
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="caption" muted>
        No Stories account yet? Send a link. One person can use it to read this story, after they make an account.
      </Text>
      <Button testID="invite-link" kind="secondary" small label="Invite with a link" disabled={invite.isPending} onPress={send} />
      {open.map((link) => (
        <Row key={link.id} stack testID="open-invite" style={{ justifyContent: 'space-between' }}>
          <Text muted style={{ flexShrink: 1 }}>
            {openLinkLine(link)}
          </Text>
          <Button kind="secondary" small label="Cancel link" disabled={revoke.isPending} onPress={() => cancel(link.id)} />
        </Row>
      ))}
      {joined.map((j) => (
        <Text key={`${j.acceptedAt}-${j.acceptedByName}`} muted>
          {`Joined with a link: ${j.acceptedByName}`}
        </Text>
      ))}
    </View>
  );
}
