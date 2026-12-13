import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { Alert, View } from 'react-native';

import type { IncomingOffer, IncomingRequest, MyRequest, Waiting } from '@/api/contract';
import { useProfiles, useRespondOffer, useRespondRequest, useWaiting, useWithdrawRequest } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';

import { arrive } from './arrival';
import { Button, Card, Row, Text } from './components';
import { LoadError } from './ErrorState';
import { space } from './theme';

const fail = (e: Error) => Alert.alert("Couldn't do that", e.message);

export function waitingCount(w: Waiting | undefined): number {
  return w ? w.offers.length + w.requests.length : 0;
}

/** Refusing anything waiting for you uses this one word (D9). */
const REFUSE = 'No thanks';

/**
 * Offers put aside with "Not now", kept per account on this device (TAP-R4-07),
 * as About you keeps its "Got it". Nothing is sent: the sender is never told a
 * "not now" as a no (ux/F3). The offer itself still expires on the server.
 */
const ASIDE_KEEP = 100;
const asideKey = (accountId: string) => `stories.waiting.notNow.${accountId}`;
const NONE: ReadonlySet<string> = new Set();
const aside = new Map<string, ReadonlySet<string>>();
const loaded = new Set<string>();
const asideListeners = new Set<() => void>();
const asideChanged = () => asideListeners.forEach((l) => l());

function loadAside(accountId: string) {
  if (loaded.has(accountId)) return;
  loaded.add(accountId);
  AsyncStorage.getItem(asideKey(accountId))
    .then((raw) => {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    })
    .catch(() => [] as string[])
    .then((ids) => {
      if (ids.length === 0) return;
      aside.set(accountId, new Set([...(aside.get(accountId) ?? []), ...ids]));
      asideChanged();
    });
}

function putAside(accountId: string, offerId: string) {
  const ids = [offerId, ...[...(aside.get(accountId) ?? [])].filter((x) => x !== offerId)].slice(0, ASIDE_KEEP);
  aside.set(accountId, new Set(ids));
  asideChanged();
  AsyncStorage.setItem(asideKey(accountId), JSON.stringify(ids)).catch(() => {});
}

function useNotNow(accountId: string): ReadonlySet<string> {
  useEffect(() => loadAside(accountId), [accountId]);
  return useSyncExternalStore(
    (l) => {
      asideListeners.add(l);
      return () => asideListeners.delete(l);
    },
    () => aside.get(accountId) ?? NONE,
  );
}
/** What's waiting, without the offers put aside for now. */
function useShownWaiting() {
  const waiting = useWaiting();
  const accountId = useMeOrThrow().id;
  const notNow = useNotNow(accountId);
  const w = waiting.data;
  const shown = w && notNow.size > 0 ? { ...w, offers: w.offers.filter((o) => !notNow.has(o.id)) } : w;
  return { waiting, w: shown, putAside: (offerId: string) => putAside(accountId, offerId) };
}

const offerTitle = (offer: IncomingOffer) =>
  offer.kind === 'claim'
    ? `${offer.fromName} has been keeping stories about ${offer.profileName}`
    : offer.kind === 'manager'
      ? `${offer.fromName} asked you to help look after ${offer.profileName}`
      : `${offer.fromName} wants to hand over ${offer.profileName}'s page to you`;

/**
 * What saying yes means (US-CONSENT-05): the page becomes yours, and whether
 * the sender stays on. Never a count of stories (G3).
 */
export function offerMeaning(offer: IncomingOffer): string {
  if (offer.kind === 'manager') {
    return `If you say yes, you can add and change stories about ${offer.profileName}. ${offer.fromName} still looks after the page.`;
  }
  const yours =
    offer.kind === 'claim' ? 'If it is, this page becomes yours to look after.' : 'If you say yes, this page is yours to look after.';
  const sender = offer.keepSender ? `${offer.fromName} stays on to help.` : `${offer.fromName} won't look after it any more.`;
  return `${yours} ${sender}`;
}

/** Said instead of "That's me" when my own page already has stories (ACT-12). */
export const joiningNotBuilt = (offer: IncomingOffer) =>
  `Joining two pages isn't built yet. Ask ${offer.fromName} to add you as a helper for now.`;

const requestTitle = (request: IncomingRequest) =>
  request.kind === 'claim'
    ? `${request.fromName} says they're ${request.profileName}`
    : `${request.fromName} asks to help look after ${request.profileName}`;

/** "Sam", "Sam and Priya", "Sam, Priya and Dev". */
function listNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Who and what is waiting, in words: names, never a number (D8, G3). */
export function waitingSummary(w: Waiting | undefined): string | null {
  if (!w) return null;
  const items = [...w.offers.map(offerTitle), ...w.requests.map(requestTitle)];
  if (items.length === 0) return null;
  if (items.length === 1) return items[0];
  const names = [...new Set([...w.offers.map((o) => o.fromName), ...w.requests.map((r) => r.fromName)])];
  return `${listNames(names)} asked you something`;
}

/** Something I asked that hasn't been answered yet. */
function askedText(r: MyRequest, name: string | undefined): string {
  if (r.kind === 'claim') return name ? `You asked for ${name}'s profile` : 'You asked for your profile';
  return name ? `You asked to help look after ${name}` : 'You asked to help';
}

/** The answer to something I asked, for the 30 days the server returns it. */
function answerText(r: MyRequest, name: string | undefined): string | null {
  const who = name ?? 'them';
  if (r.status === 'approved') {
    return r.kind === 'claim' ? `${name ? `${name}'s` : 'Your'} profile is yours now` : `You now help look after ${who}`;
  }
  // Closed because the person was marked remembered: say only that it's closed, never why (FN-R2-06).
  if (r.closedReason === 'closed') return 'This request is closed.';
  // A refusal names the page, never who decided (JOY-R2-02).
  if (r.status === 'declined') return `No thanks to your request about ${name ? `${name}'s page` : 'this page'}.`;
  return null;
}

/** The yes button, in the words of the sentence above it ("If you say yes", VC-R4-13). */
const acceptLabel = (offer: IncomingOffer) =>
  offer.kind === 'claim' ? "That's me" : offer.kind === 'manager' ? "Yes, I'll help" : "Yes, I'll look after it";

function OfferCard({ offer, onNotNow }: { offer: IncomingOffer; onNotNow: () => void }) {
  const respond = useRespondOffer();
  const title = offerTitle(offer);
  // Saying yes would be refused: merging two pages is not built (ACT-12, G4).
  const cantJoin = offer.kind === 'claim' && !!offer.selfHasStories;
  const accept = async () => {
    await respond.mutateAsync({ offerId: offer.id, accept: true });
    // Every yes is acknowledged once, on the page (US-CLAIM-11, JOY-R4-06).
    arrive({
      profileId: offer.profileId,
      firstName: offer.profileName.trim().split(/\s+/)[0],
      fromName: offer.fromName,
      keepSender: offer.keepSender,
      ...(offer.kind === 'claim' ? {} : { role: offer.kind }),
    });
  };
  return (
    <Card>
      <Text variant="heading">{title}</Text>
      {offer.kind === 'claim' ? <Text>Is that you?</Text> : null}
      {cantJoin ? <Text>{joiningNotBuilt(offer)}</Text> : <Text muted>{offerMeaning(offer)}</Text>}
      <Row stack testID={`offer-actions-${offer.profileName}`}>
        {cantJoin ? null : (
          <Button
            testID={`accept-offer-${offer.profileName}`}
            small
            kind="secondary"
            label={acceptLabel(offer)}
            onPress={() => accept().catch(fail)}
          />
        )}
        {cantJoin ? (
          // They can't say yes yet, so "Not now" puts it aside without answering (ux/F3).
          // It answers nobody, so it looks quieter than the answers (VC-R4-08).
          <Button testID={`not-now-offer-${offer.profileName}`} small kind="ghost" label="Not now" onPress={onNotNow} />
        ) : null}
        <Button
          testID={`decline-offer-${offer.profileName}`}
          small
          kind="secondary"
          // "Is that you?" is answered "Not me", as on Welcome (JOY-R4-05).
          label={offer.kind === 'claim' ? 'Not me' : REFUSE}
          onPress={() => respond.mutateAsync({ offerId: offer.id, accept: false }).catch(fail)}
        />
      </Row>
      {cantJoin ? <Text muted>{`Not me tells ${offer.fromName}. Not now tells nobody.`}</Text> : null}
    </Card>
  );
}

function RequestCard({ request }: { request: IncomingRequest }) {
  const respond = useRespondRequest();
  const title = requestTitle(request);
  return (
    <Card>
      <Text variant="heading">{title}</Text>
      {request.note ? <Text muted>“{request.note}”</Text> : null}
      <Row stack testID={`request-actions-${request.fromName}`}>
        <Button
          testID={`approve-request-${request.fromName}`}
          small
          kind="secondary"
          label={request.kind === 'claim' ? 'Give it to them' : 'Let them help'}
          onPress={() => respond.mutateAsync({ requestId: request.id, approve: true }).catch(fail)}
        />
        <Button
          testID={`decline-request-${request.fromName}`}
          small
          kind="secondary"
          label={REFUSE}
          onPress={() => respond.mutateAsync({ requestId: request.id, approve: false }).catch(fail)}
        />
      </Row>
    </Card>
  );
}

/** Everything waiting on me, my own pending asks, and recent answers to them. Renders nothing when empty. */
export function WaitingList() {
  const { waiting, w, putAside: setAside } = useShownWaiting();
  const profiles = useProfiles();
  const withdraw = useWithdrawRequest();
  const mine = w?.myRequests.filter((r) => r.status === 'pending') ?? [];
  // What I call them if I can open their page now, else the name I saw when I asked (FN-R2-01).
  const nameOf = (r: MyRequest) => profiles.data?.find((p) => p.id === r.profileId)?.name ?? r.profileName ?? undefined;
  const answers = (w?.myRequests ?? [])
    .map((r) => ({ id: r.id, text: answerText(r, nameOf(r)) }))
    .filter((a): a is { id: string; text: string } => a.text !== null);
  if (!w && waiting.error) return <LoadError what="what's waiting for you" onRetry={() => waiting.refetch()} />;
  if (!w || (waitingCount(w) === 0 && mine.length === 0 && answers.length === 0)) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="overline" muted>
        Waiting for you
      </Text>
      {w.offers.map((o) => (
        <OfferCard key={o.id} offer={o} onNotNow={() => setAside(o.id)} />
      ))}
      {w.requests.map((r) => (
        <RequestCard key={r.id} request={r} />
      ))}
      {mine.map((r) => (
        <Row key={r.id} stack style={{ justifyContent: 'space-between' }}>
          <Text muted style={{ flexShrink: 1 }}>{askedText(r, nameOf(r))} · waiting</Text>
          <Button small kind="ghost" label="Withdraw" onPress={() => withdraw.mutateAsync(r.id).catch(fail)} />
        </Row>
      ))}
      {answers.map((a) => (
        <Text key={a.id}>{a.text}</Text>
      ))}
    </View>
  );
}

/** Home's nudge when someone is waiting on an answer. */
export function WaitingBanner({ onShownChange }: { onShownChange?: (shown: boolean) => void } = {}) {
  const { w } = useShownWaiting();
  const summary = waitingSummary(w);
  // Home shows fewer modules above the feed while this one is up (VC-R4-10).
  useEffect(() => onShownChange?.(!!summary), [summary, onShownChange]);
  if (!summary) return null;
  return (
    <Card onPress={() => router.push('/you')} accessibilityLabel={`${summary}, waiting for you`}>
      <Text variant="heading">{summary}</Text>
      {/* The whole card opens You; this says so in words (VC-R4-09, D9). */}
      <Text color="accent" style={{ fontWeight: '600', marginTop: space.xs }}>
        {"See what's waiting"}
      </Text>
    </Card>
  );
}
