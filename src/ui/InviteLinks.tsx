import { Alert, Share, View } from 'react-native';

import type { OpenInvite } from '@/api/contract';
import { useCreateStoryInvite, useRevokeStoryInvite, useStoryInvites } from '@/api/hooks';
import { inviteMessage } from '@/auth/pendingInvite';
import { formatTimestamp } from '@/domain/occurred';
import { Button, Row, Text } from '@/ui/components';
import { LoadError } from '@/ui/ErrorState';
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

const timeOf = (ts: string, seconds = false) =>
  new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}) });

/** What the row says. `all`: with others made the same day, the time tells them apart, to the second if it must. */
export function openLinkLine(link: OpenInvite, now: Date = new Date(), all: OpenInvite[] = []): string {
  const when = (l: OpenInvite) => madeWhen(l.createdAt, now);
  const sameDay = all.filter((l) => l !== link && when(l) === when(link));
  const sameMinute = sameDay.some((l) => timeOf(l.createdAt) === timeOf(link.createdAt));
  const at = sameDay.length > 0 ? ` at ${timeOf(link.createdAt, sameMinute)}` : '';
  return `Link made ${when(link)}${at}, works until ${formatTimestamp(link.expiresAt)}`;
}

/**
 * A VoiceOver name for each row's Cancel link that starts with the words on
 * it and says which link it cancels
 * (CL-6, G2). Links made in the same minute add the seconds, so no two match.
 */
export function cancelLinkLabels(links: OpenInvite[], now: Date = new Date()): string[] {
  const label = (l: OpenInvite, seconds: boolean) => `Cancel link made ${madeWhen(l.createdAt, now)} at ${timeOf(l.createdAt, seconds)}`;
  const first = links.map((l) => label(l, false));
  return links.map((l, i) => (first.indexOf(first[i]) !== first.lastIndexOf(first[i]) ? label(l, true) : first[i]));
}

/**
 * ACT-01, US-INVITE-06: works with or without an account. Makes a single-story link
 * and opens the iOS share sheet; the writer chooses who gets it and how. The
 * message carries no story text (G1.8). Nothing is shared until the person
 * makes an account and accepts.
 *
 * Below it, quietly: each link that still works, with a way to cancel it, and
 * who joined with one lately. No count headline (G3). Only for the teller's
 * side of a story that is not a memory; the server checks the same rule. The
 * share sheet says who it lets in, above this.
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
  const cancelLabels = cancelLinkLabels(open);
  return (
    <View style={{ gap: space.md }}>
      <Button testID="invite-link" label="Send a link" disabled={invite.isPending} onPress={send} />
      {invites.isError ? <LoadError what="links" onRetry={() => invites.refetch()} /> : null}
      {open.map((link, i) => (
        <Row key={link.id} stack testID="open-invite" style={{ justifyContent: 'space-between' }}>
          <Text muted style={{ flexShrink: 1 }}>
            {openLinkLine(link, undefined, open)}
          </Text>
          <Button
            kind="secondary"
            small
            label="Cancel link"
            accessibilityLabel={cancelLabels[i]}
            disabled={revoke.isPending}
            onPress={() => cancel(link.id)}
          />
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
