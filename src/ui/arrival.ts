import { router } from 'expo-router';

/**
 * Arriving on your own page after saying "That's me" (US-CLAIM-11): open the
 * claimed profile and say once, plainly, that it is yours now and whether the
 * person who kept it stays on to help. No count of stories. The page says it
 * inline at the top, dismissed with "Got it" (JOY-R2-04), so it travels as
 * route params rather than a system alert.
 */
export type Arrival = { profileId: string; firstName: string; fromName: string; keepSender: boolean };

export function arrivalTitle(a: Arrival): string {
  return a.firstName ? `This is your page now, ${a.firstName}` : 'This is your page now';
}

export function arrivalBody(a: Arrival): string | undefined {
  return a.keepSender ? `${a.fromName} stays on to help.` : undefined;
}

export type ArrivalParams = { arrived?: string; first?: string; from?: string; keep?: string };

export function arrive(a: Arrival) {
  router.push({
    pathname: '/person/[id]',
    params: { id: a.profileId, arrived: '1', first: a.firstName, from: a.fromName, keep: a.keepSender ? '1' : '0' },
  });
}

/** The arrival the person page was opened with, if any. */
export function arrivalFromParams(p: ArrivalParams): { title: string; body?: string } | null {
  if (p.arrived !== '1') return null;
  const a: Arrival = { profileId: '', firstName: p.first ?? '', fromName: p.from ?? '', keepSender: p.keep === '1' && !!p.from };
  return { title: arrivalTitle(a), body: arrivalBody(a) };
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
