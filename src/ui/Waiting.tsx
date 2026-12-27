import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { Alert, View } from 'react-native';

import type { GoingStory, IncomingOffer, IncomingRequest, MyRequest, Waiting } from '@/api/contract';
import { useDismissStoryNotice, useProfiles, useRespondOffer, useRespondRequest, useWaiting, useWithdrawRequest } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { occurredFromTimestamp, spokenOccurred } from '@/domain/occurred';

import { arrive } from './arrival';
import { Button, Card, Row, SectionHeader, Text } from './components';
import { LoadError } from './ErrorState';
import { noteLeftBehind, photoLeftBehind } from './leftBehind';
import { space } from './theme';

const fail = (e: Error) => Alert.alert("Couldn't do that", e.message);

export function waitingCount(w: Waiting | undefined): number {
  return w ? w.offers.length + w.requests.length + (w.goingStories?.length ?? 0) : 0;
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

/** Before "Is that you?". A name only the sender uses ("Dad") is never put to someone as their own (NEW-3). */
export const claimTitle = (offer: IncomingOffer) =>
  `${offer.fromName} has been keeping stories about ${offer.nameIsNickname ? `someone they call ${offer.profileName}` : offer.profileName}`;

const offerTitle = (offer: IncomingOffer) =>
  offer.kind === 'claim'
    ? claimTitle(offer)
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

/**
 * What saying yes to someone who asked means (NEW-9): never less than the
 * server gives them. A helper reads and changes every story the person is in;
 * a memory can be changed by whoever looks after its teller's page, so by this
 * helper too when the person told it (app.may_change_story).
 */
function requestMeaning(request: IncomingRequest, myPage: boolean): string {
  if (request.kind === 'claim') {
    return `If you say yes, this page becomes ${request.fromName}'s. They decide who else looks after it. You stay on to help, unless they change that.`;
  }
  const what = myPage
    ? 'every story with you in it, including ones you wrote and memories you told'
    : `every story with ${request.profileName} in it, including ones you wrote, and memories ${request.profileName} told`;
  return `If you say yes, ${request.fromName} can read and change ${what}. Other memories can only be changed by whoever told them, or by someone who looks after that person's page.`;
}

const goingName = (g: GoingStory) => (g.title.trim() ? `“${g.title.trim()}”` : `a story about ${g.about}`);
const goingDate = (g: GoingStory) => spokenOccurred(occurredFromTimestamp(g.erasesAt));
/** A story someone else is erasing (SEC-6), without its full stop. */
const goingTitle = (g: GoingStory) => `${g.byName} is erasing ${goingName(g)} on ${goingDate(g)}`;

/**
 * Which notice a button belongs to, for VoiceOver (VIS-2). Untitled stories
 * about one person share a name, so who and when follow, then its place among
 * any that still match.
 */
function goingSpoken(going: GoingStory[]): string[] {
  const names = going.map((g) => `${goingName(g)}, ${g.byName}, ${goingDate(g)}`);
  return names.map((name, i) => {
    const same = names.filter((n) => n === name).length;
    return same === 1 ? name : `${name}, ${names.slice(0, i + 1).filter((n) => n === name).length} of ${same}`;
  });
}

/** "Sam", "Sam and Priya", "Sam, Priya and Dev". */
function listNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Who and what is waiting, in words: names, never a number (D8, G3). */
export function waitingSummary(w: Waiting | undefined): string | null {
  if (!w) return null;
  const parts = [askedSummary(w), goingSummary(w.goingStories ?? [])].filter((s): s is string => s !== null);
  return parts.length ? parts.join('. ') : null;
}

function askedSummary(w: Waiting): string | null {
  const items = [...w.offers.map(offerTitle), ...w.requests.map(requestTitle)];
  if (items.length === 0) return null;
  if (items.length === 1) return items[0];
  const names = [...new Set([...w.offers.map((o) => o.fromName), ...w.requests.map((r) => r.fromName)])];
  return `${listNames(names)} asked you something`;
}

/** Being told isn't being asked, so stories being erased have their own words. */
function goingSummary(going: GoingStory[]): string | null {
  if (going.length === 0) return null;
  if (going.length === 1) return goingTitle(going[0]);
  const names = [...new Set(going.map((g) => g.byName))];
  return `${listNames(names)} ${names.length === 1 ? 'is' : 'are'} erasing some stories`;
}

/** Something I asked that hasn't been answered yet. */
function askedText(r: MyRequest, name: string | undefined): string {
  if (r.kind === 'claim') return name ? `You asked for ${name}'s page` : 'You asked for your page';
  return name ? `You asked to help look after ${name}` : 'You asked to help';
}

const withdrawLabel = (r: MyRequest, name: string | undefined) =>
  name ? `Withdraw your request about ${name}` : r.kind === 'claim' ? 'Withdraw your request for your page' : 'Withdraw your request to help';

/** The answer to something I asked, for the 30 days the server returns it. */
function answerText(r: MyRequest, name: string | undefined): string | null {
  const who = name ?? 'them';
  if (r.status === 'approved') {
    return r.kind === 'claim' ? `${name ? `${name}'s` : 'Your'} page is yours now` : `You now help look after ${who}`;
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

/**
 * With several cards the same words repeat, so VoiceOver names say whose each
 * one is (VIS-2). They start with the visible words, for Voice Control.
 */
const spoken = (visible: string, who: string, about: string) =>
  visible === REFUSE ? `${visible} to ${who}, about ${about}` : `${visible}: ${who}, about ${about}`;

const firstWord = (name: string) => name.trim().split(/\s+/)[0];
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** `left`: what happens to the photo and the note on my page now. */
function OfferCard({ offer, left, onNotNow }: { offer: IncomingOffer; left: (string | null)[]; onNotNow: () => void }) {
  const respond = useRespondOffer();
  const me = useMeOrThrow();
  const title = offerTitle(offer);
  const refusal = offer.kind === 'claim' ? 'Not me' : REFUSE;
  // Saying yes would be refused: merging two pages is not built (ACT-12, G4).
  const cantJoin = offer.kind === 'claim' && !!offer.selfHasStories;
  const accept = async () => {
    await respond.mutateAsync({ offerId: offer.id, accept: true });
    // Every yes is acknowledged once, on the page (US-CLAIM-11, JOY-R4-06).
    arrive({
      profileId: offer.profileId,
      // A page with only the sender's name for them takes theirs when they say yes.
      // To them by their first name; of somebody else's page, its whole name: "Aunt Lou's page".
      name: offer.kind === 'claim' ? firstWord(offer.nameIsNickname ? me.displayName : offer.profileName) : offer.profileName.trim(),
      fromName: offer.fromName,
      keepSender: offer.keepSender,
      ...(offer.kind === 'claim' ? {} : { role: offer.kind }),
    });
  };
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {offer.kind === 'claim' ? <Text>Is that you?</Text> : null}
      {cantJoin ? <Text>{joiningNotBuilt(offer)}</Text> : <Text muted>{offerMeaning(offer)}</Text>}
      {offer.kind === 'claim' && !cantJoin ? left.map((line) => line && <Text key={line} muted>{capitalise(line)}</Text>) : null}
      <Row stack testID={`offer-actions-${offer.profileName}`}>
        {cantJoin ? null : (
          <Button
            testID={`accept-offer-${offer.profileName}`}
            small
            kind="secondary"
            label={acceptLabel(offer)}
            accessibilityLabel={spoken(acceptLabel(offer), offer.fromName, offer.profileName)}
            onPress={() => accept().catch(fail)}
          />
        )}
        {cantJoin ? (
          // They can't say yes yet, so "Not now" puts it aside without answering (ux/F3).
          // It answers nobody, so it looks quieter than the answers (VC-R4-08).
          <Button
            testID={`not-now-offer-${offer.profileName}`}
            small
            kind="ghost"
            label="Not now"
            accessibilityLabel={spoken('Not now', offer.fromName, offer.profileName)}
            onPress={onNotNow}
          />
        ) : null}
        <Button
          testID={`decline-offer-${offer.profileName}`}
          small
          kind="secondary"
          // "Is that you?" is answered "Not me", as on Welcome (JOY-R4-05).
          label={refusal}
          accessibilityLabel={spoken(refusal, offer.fromName, offer.profileName)}
          onPress={() => respond.mutateAsync({ offerId: offer.id, accept: false }).catch(fail)}
        />
      </Row>
      {cantJoin ? <Text muted>{`Not me tells ${offer.fromName}. Not now tells nobody.`}</Text> : null}
    </Card>
  );
}

function RequestCard({ request }: { request: IncomingRequest }) {
  const respond = useRespondRequest();
  const myPage = useMeOrThrow().selfProfileId === request.profileId;
  const title = requestTitle(request);
  const meaning = requestMeaning(request, myPage);
  const yes = request.kind === 'claim' ? 'Give it to them' : 'Let them help';
  const approve = () => respond.mutateAsync({ requestId: request.id, approve: true }).catch(fail);
  // Giving a page away, or letting someone into everything about you, is asked twice (NEW-9).
  const question =
    request.kind === 'claim'
      ? `Give ${request.profileName}'s page to ${request.fromName}?`
      : myPage
        ? `Let ${request.fromName} look after your page?`
        : null;
  const onYes = () =>
    question
      ? Alert.alert(question, meaning, [
          { text: 'Cancel', style: 'cancel' },
          { text: yes, onPress: () => void approve() },
        ])
      : void approve();
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {request.note ? <Text muted>“{request.note}”</Text> : null}
      <Text muted>{meaning}</Text>
      <Row stack testID={`request-actions-${request.fromName}`}>
        <Button
          testID={`approve-request-${request.fromName}`}
          small
          kind="secondary"
          label={yes}
          accessibilityLabel={request.kind === 'claim' ? `${yes}: ${request.fromName}, ${request.profileName}'s page` : `${yes}: ${request.fromName}, with ${request.profileName}`}
          onPress={onYes}
        />
        <Button
          testID={`decline-request-${request.fromName}`}
          small
          kind="secondary"
          label={REFUSE}
          accessibilityLabel={spoken(REFUSE, request.fromName, request.profileName)}
          onPress={() => respond.mutateAsync({ requestId: request.id, approve: false }).catch(fail)}
        />
      </Row>
    </Card>
  );
}

/**
 * A story someone else is erasing in 30 days, told once to whoever else looks
 * after a person in it (SEC-6). Nothing to answer: they can read it in History
 * until then, and only the one who started it can stop it.
 */
function GoingCard({ story, spokenName }: { story: GoingStory; spokenName: string }) {
  const dismiss = useDismissStoryNotice();
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">{`${goingTitle(story)}.`}</Text>
      <Row stack testID={`going-actions-${story.storyId}`}>
        <Button
          testID={`going-read-${story.storyId}`}
          small
          kind="secondary"
          label="Read it in History"
          accessibilityLabel={`Read it in History: ${spokenName}`}
          onPress={() => router.push(`/story/${story.storyId}/history`)}
        />
        <Button
          testID={`going-ok-${story.storyId}`}
          small
          kind="ghost"
          label="OK"
          accessibilityLabel={`OK: ${spokenName}`}
          disabled={dismiss.isPending}
          onPress={() => dismiss.mutateAsync(story.storyId).catch(fail)}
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
  const going = w.goingStories ?? [];
  const goingNames = goingSpoken(going);
  return (
    <View style={{ gap: space.sm }}>
      <SectionHeader title="Waiting for you" />
      {w.offers.map((o) => (
        <OfferCard key={o.id} offer={o} left={[photoLeftBehind(profiles.data), noteLeftBehind(profiles.data, o.pageHasNote)]} onNotNow={() => setAside(o.id)} />
      ))}
      {w.requests.map((r) => (
        <RequestCard key={r.id} request={r} />
      ))}
      {going.map((g, i) => (
        <GoingCard key={g.storyId} story={g} spokenName={goingNames[i]} />
      ))}
      {mine.map((r) => (
        <Row key={r.id} stack style={{ justifyContent: 'space-between' }}>
          <Text muted style={{ flexShrink: 1 }}>{askedText(r, nameOf(r))} · waiting</Text>
          <Button small kind="ghost" label="Withdraw" accessibilityLabel={withdrawLabel(r, nameOf(r))} onPress={() => withdraw.mutateAsync(r.id).catch(fail)} />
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
