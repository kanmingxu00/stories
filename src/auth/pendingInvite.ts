/**
 * An invite link opened before the person has an account (ACT-02). The token
 * waits here, in app memory only, while they confirm their email and choose
 * their name; the root navigator then accepts it once. Nothing about the
 * story is known or shown before that: the server decides everything when
 * the token is accepted. (SecureStore isn't used in this app, so a token is
 * forgotten if the app is closed before sign-up; opening the link again
 * brings it back.)
 */
let pending: string | null = null;

/** The link format sent through the share sheet. */
export const inviteUrl = (token: string) => `stories://invite/${token}`;

/** The message sent with the link. No story text or title (G1.8). */
export const inviteMessage = (token: string) => `I wrote down a story for you in Stories: ${inviteUrl(token)}`;

export function rememberInvite(token: string) {
  const t = token.trim();
  if (t) pending = t;
}

/** The waiting token, if any, without taking it. */
export function peekPendingInvite(): string | null {
  return pending;
}

/** The waiting token, taken once. */
export function takePendingInvite(): string | null {
  const t = pending;
  pending = null;
  return t;
}

/**
 * Accept the waiting invite, if there is one, exactly once: the token is taken
 * before the call, so a second render or a failure never accepts it twice.
 */
export function acceptPendingInvite(
  accept: (token: string) => Promise<string>,
  open: (storyId: string) => void,
  fail: (message: string) => void,
): boolean {
  const token = takePendingInvite();
  if (!token) return false;
  accept(token).then(open, (e: Error) => fail(e.message));
  return true;
}
