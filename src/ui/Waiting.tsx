import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import type { IncomingOffer, IncomingRequest, Waiting } from '@/api/contract';
import { useRespondOffer, useRespondRequest, useWaiting, useWithdrawRequest } from '@/api/hooks';

import { Button, Card, Row, Text } from './components';
import { space } from './theme';

const fail = (e: Error) => Alert.alert("Couldn't do that", e.message);

export function waitingCount(w: Waiting | undefined): number {
  return w ? w.offers.length + w.requests.length : 0;
}

function OfferCard({ offer }: { offer: IncomingOffer }) {
  const respond = useRespondOffer();
  const title =
    offer.kind === 'claim'
      ? `${offer.fromName} says ${offer.profileName} is you`
      : `${offer.fromName} wants you to look after ${offer.profileName}`;
  const detail = [
    `${offer.storyCount} ${offer.storyCount === 1 ? 'story' : 'stories'}`,
    offer.keepSender ? `${offer.fromName} stays on to help` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card>
      <Text variant="heading">{title}</Text>
      <Text variant="caption" muted>
        {detail}
      </Text>
      <Row>
        <Button
          testID={`accept-offer-${offer.profileName}`}
          small
          label={offer.kind === 'claim' ? "That's me" : 'Accept'}
          onPress={() => respond.mutateAsync({ offerId: offer.id, accept: true }).catch(fail)}
        />
        <Button small kind="ghost" label="No thanks" onPress={() => respond.mutateAsync({ offerId: offer.id, accept: false }).catch(fail)} />
      </Row>
    </Card>
  );
}

function RequestCard({ request }: { request: IncomingRequest }) {
  const respond = useRespondRequest();
  const title =
    request.kind === 'claim'
      ? `${request.fromName} says they're ${request.profileName}`
      : `${request.fromName} asks to help look after ${request.profileName}`;
  return (
    <Card>
      <Text variant="heading">{title}</Text>
      {request.note ? <Text muted>“{request.note}”</Text> : null}
      <Row>
        <Button
          testID={`approve-request-${request.fromName}`}
          small
          label={request.kind === 'claim' ? 'Give it to them' : 'Let them help'}
          onPress={() => respond.mutateAsync({ requestId: request.id, approve: true }).catch(fail)}
        />
        <Button small kind="ghost" label="Decline" onPress={() => respond.mutateAsync({ requestId: request.id, approve: false }).catch(fail)} />
      </Row>
    </Card>
  );
}

/** Everything waiting on me, plus my own pending asks. Renders nothing when empty. */
export function WaitingList() {
  const waiting = useWaiting();
  const withdraw = useWithdrawRequest();
  const w = waiting.data;
  const mine = w?.myRequests.filter((r) => r.status === 'pending') ?? [];
  if (!w || (waitingCount(w) === 0 && mine.length === 0)) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="overline" muted>
        WAITING FOR YOU
      </Text>
      {w.offers.map((o) => (
        <OfferCard key={o.id} offer={o} />
      ))}
      {w.requests.map((r) => (
        <RequestCard key={r.id} request={r} />
      ))}
      {mine.map((r) => (
        <Row key={r.id} style={{ justifyContent: 'space-between' }}>
          <Text muted>You asked{r.kind === 'claim' ? ' for your profile' : ' to help'} · waiting</Text>
          <Button small kind="ghost" label="Withdraw" onPress={() => withdraw.mutateAsync(r.id).catch(fail)} />
        </Row>
      ))}
    </View>
  );
}

/** Home's nudge when someone is waiting on an answer. */
export function WaitingBanner() {
  const waiting = useWaiting();
  const n = waitingCount(waiting.data);
  if (n === 0) return null;
  return (
    <Card onPress={() => router.push('/you')} accessibilityLabel={`${n} waiting for you`}>
      <Text variant="heading">{n === 1 ? '1 thing is waiting for you' : `${n} things are waiting for you`}</Text>
    </Card>
  );
}
