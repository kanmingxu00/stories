import { router } from 'expo-router';
import { Alert } from 'react-native';

/**
 * Arriving on your own page after saying "That's me" (US-CLAIM-11): open the
 * claimed profile and say once, plainly, that it is yours now and whether the
 * person who kept it stays on to help. No count of stories.
 */
export type Arrival = { profileId: string; firstName: string; fromName: string; keepSender: boolean };

export function arrivalTitle(a: Arrival): string {
  return a.firstName ? `This is your page now, ${a.firstName}` : 'This is your page now';
}

export function arrivalBody(a: Arrival): string | undefined {
  return a.keepSender ? `${a.fromName} stays on to help.` : undefined;
}

export function arrive(a: Arrival) {
  router.push({ pathname: '/person/[id]', params: { id: a.profileId } });
  Alert.alert(arrivalTitle(a), arrivalBody(a));
}

/**
 * A claim made while signing up finishes before the signed-in screens exist,
 * so the welcome screen leaves the arrival here and the root navigator takes
 * it once the app is ready.
 */
let pending: Arrival | null = null;

export function arriveWhenReady(a: Arrival) {
  pending = a;
}

export function takePendingArrival(): Arrival | null {
  const a = pending;
  pending = null;
  return a;
}
