import { router } from 'expo-router';

/**
 * Arriving on a page after saying yes to it: your own page after "That's me"
 * (US-CLAIM-11), or one you now look after or help look after (US-MANAGE-08).
 * Open the profile and say once, plainly, what changed and whether the person
 * who kept it stays on to help. No count of stories. The page says it
 * inline at the top, dismissed with "Got it" (JOY-R2-04). The words travel in
 * app memory, never in the link, so a crafted stories:// link cannot make a
 * page claim to be yours.
 */
export type Arrival = {
  profileId: string;
  /** Your first name on your own page; else the page's name. */
  name: string;
  fromName: string;
  keepSender: boolean;
  /**
   * What saying yes made you (JOY-R4-06): the person themselves after "That's
   * me" (the default), the one who looks after the page after a hand-over, or
   * a helper. A helper is never told the page is theirs.
   */
  role?: 'self' | 'owner' | 'manager';
};

export function arrivalTitle(a: Arrival): string {
  const page = a.name ? `${a.name}'s page` : 'this page';
  if (a.role === 'owner') return `You look after ${page} now`;
  if (a.role === 'manager') return `You help look after ${page} now`;
  return a.name ? `This is your page now, ${a.name}` : 'This is your page now';
}

export function arrivalBody(a: Arrival): string | undefined {
  if (a.role === 'manager') return undefined;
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
