import { router } from 'expo-router';

/**
 * Arriving on your own page after saying "That's me" (US-CLAIM-11): open the
 * claimed profile and say once, plainly, that it is yours now and whether the
 * person who kept it stays on to help. No count of stories. The page says it
 * inline at the top, dismissed with "Got it" (JOY-R2-04). The words travel in
 * app memory, never in the link, so a crafted stories:// link cannot make a
 * page claim to be yours.
 */
export type Arrival = { profileId: string; firstName: string; fromName: string; keepSender: boolean };

export function arrivalTitle(a: Arrival): string {
  return a.firstName ? `This is your page now, ${a.firstName}` : 'This is your page now';
}

export function arrivalBody(a: Arrival): string | undefined {
  return a.keepSender && a.fromName ? `${a.fromName} stays on to help.` : undefined;
}

let shown: Arrival | null = null;

/** Leave the acknowledgement for the page to say once (used by arrive and in tests). */
export function noteArrival(a: Arrival) {
  shown = a;
}

/** The acknowledgement waiting for this page, if any; taken once. */
export function takeArrival(profileId: string): { title: string; body?: string } | null {
  if (!shown || shown.profileId !== profileId) return null;
  const a = shown;
  shown = null;
  return { title: arrivalTitle(a), body: arrivalBody(a) };
}

export function arrive(a: Arrival) {
  noteArrival(a);
  router.push({ pathname: '/person/[id]', params: { id: a.profileId } });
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
