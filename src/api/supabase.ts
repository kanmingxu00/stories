import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';

import { ApiError, type ApiErrorKind, type AuthApi, type StoriesApi, type StoryDraft } from './contract';

/**
 * StoriesApi over Supabase. Every call is an RPC into the `api` schema; the
 * database enforces permissions, so this layer only maps names and errors.
 */

type PgError = { code?: string; message?: string; hint?: string | null; status?: number; name?: string };

/** How long a save may take before the app says it didn't get through (W 3.5). */
const SAVE_TIMEOUT_MS = 20_000;
/** How long one photo may take to upload. */
const PHOTO_TIMEOUT_MS = 60_000;
/** How long signing out waits for the server before the phone goes ahead alone (REL-5). */
const SIGN_OUT_TIMEOUT_MS = 5_000;

const OFFLINE = "Can't reach the server. Check your connection.";

function kindFor(error: PgError): ApiErrorKind {
  // The account is set to close (app.current_account).
  if (error.hint === 'account_closing') return 'closing';
  switch (error.code) {
    case '42501':
      return 'forbidden';
    case '22023':
      return 'invalid';
    case 'P0002':
      return 'not_found';
    case 'PGRST301':
    case 'PGRST302':
      return 'unauthenticated';
  }
  if (error.status === 401) return 'unauthenticated';
  // Storage's name for a request that got no answer.
  if (error.name === 'StorageUnknownError') return 'network';
  if (!error.code && /fetch|network|abort/i.test(error.message ?? '')) return 'network';
  return 'unknown';
}

export function toApiError(error: PgError): ApiError {
  const kind = kindFor(error);
  const message =
    kind === 'network'
      ? OFFLINE
      : kind === 'unknown'
        ? 'Something went wrong. Please try again.'
        : (error.message ?? 'Something went wrong.');
  return new ApiError(kind, message);
}

export function createSupabaseApi(client: SupabaseClient): StoriesApi {
  const db = client.schema('api');

  async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw toApiError(error);
    return data as T;
  }

  /**
   * Work that gives up after a while with a 'network' error. Both halves are
   * needed: supabase-js refreshes an expired token before it sends anything
   * and ignores the signal meanwhile, so the race ends the wait, and the signal
   * keeps a request that hasn't started from going out late.
   */
  async function inTime<T>(ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new ApiError('network', OFFLINE));
        abort.abort();
      }, ms);
    });
    const answer = work(abort.signal);
    // Losing the race must not surface later as an unhandled rejection.
    answer.catch(() => {});
    try {
      return await Promise.race([answer, late]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** A call that gives up after 20 seconds. */
  const callInTime = <T>(fn: string, args: Record<string, unknown> = {}): Promise<T> =>
    inTime(SAVE_TIMEOUT_MS, async (signal) => {
      const { data, error } = await db.rpc(fn, args).abortSignal(signal);
      if (error) throw toApiError(error);
      return data as T;
    });

  // Sent only when there is one, so this also works against a server without it.
  const saveKey = (d: StoryDraft) => (d.saveKey ? { p_key: d.saveKey } : {});
  // Left out, the server keeps the photos a story has.
  const photos = (d: StoryDraft) => (d.photos ? { p_photos: d.photos } : {});

  const files = () => client.storage.from('photos');

  return {
    // The app can't open without it, so it must end too (REL-5).
    me: () => callInTime('me'),
    completeOnboarding: (displayName, fullName, claimOfferId) =>
      call('complete_onboarding', {
        p_display_name: displayName,
        p_full_name: fullName ?? null,
        p_claim_offer: claimOfferId ?? null,
      }),
    waiting: () => call('waiting'),
    setMyName: (name) => callInTime('set_my_name', { p_name: name }),

    listProfiles: () => call('list_profiles'),
    getProfile: (id) => call('get_profile', { p_profile: id }),
    createProfile: ({ name, label, bio }) =>
      callInTime('create_profile', { p_name: name, p_label: label ?? null, p_bio: bio ?? null }),
    updateProfile: (id, { name, bio }) => call('update_profile', { p_profile: id, p_name: name, p_bio: bio }),
    setLabel: (id, label) => call('set_label', { p_profile: id, p_label: label }),
    setRemembered: (profileId, remembered, year) =>
      call('set_remembered', { p_profile: profileId, p_remembered: remembered, p_year: year ?? null }),
    isRemembered: (profileId) => call('is_remembered', { p_profile: profileId }),
    grantManager: (profileId, email) => call('grant_manager', { p_profile: profileId, p_email: email }),
    revokeManager: (profileId, accountId) => call('revoke_manager', { p_profile: profileId, p_account: accountId }),
    transferOwnership: (profileId, target) =>
      call('transfer_ownership', {
        p_profile: profileId,
        p_account: 'accountId' in target ? target.accountId : null,
        p_email: 'email' in target ? target.email : null,
      }),

    offerProfile: (profileId, email, kind, keepMe) =>
      call('offer_profile', { p_profile: profileId, p_email: email, p_kind: kind, p_keep_me: keepMe }),
    cancelOffer: (offerId) => call('cancel_offer', { p_offer: offerId }),
    respondOffer: (offerId, accept) => call('respond_offer', { p_offer: offerId, p_accept: accept }),
    requestProfile: (profileId, kind, note) =>
      call('request_profile', { p_profile: profileId, p_kind: kind, p_note: note ?? null }),
    withdrawRequest: (requestId) => call('withdraw_request', { p_request: requestId }),
    respondRequest: (requestId, approve, keepMe) =>
      call('respond_request', { p_request: requestId, p_approve: approve, p_keep_me: keepMe ?? true }),

    listStories: (p) =>
      call('list_stories', {
        p_profile: p.profileId ?? null,
        p_with: p.withProfileId ?? null,
        p_sort: p.sort,
        p_dir: p.direction,
        p_cursor: p.cursor ?? null,
        p_limit: p.limit ?? 20,
      }),
    searchStories: (query) => call('search_stories', { p_query: query, p_limit: 20 }),
    searchStoriesPage: (query, cursor) => call('search_stories_page', { p_query: query, p_cursor: cursor ?? null, p_limit: 20 }),
    peopleInMyStories: () => call('people_in_my_stories'),
    // Also read just before an edit is saved, so it has the same limit as a save.
    getStory: (id) => callInTime('get_story', { p_story: id }),
    storyHistory: (id) => call('story_history', { p_story: id }),
    createStory: (d) =>
      d.replyTo
        ? callInTime('add_memory', {
            p_story: d.replyTo,
            p_teller: d.tellerProfileId,
            p_title: d.title,
            p_body: d.body,
            p_occurred: d.occurred,
            ...saveKey(d),
            ...photos(d),
          })
        : callInTime('create_story', {
            p_teller: d.tellerProfileId,
            p_title: d.title,
            p_body: d.body,
            p_occurred: d.occurred,
            ...saveKey(d),
            ...photos(d),
          }),
    editStory: (id, d) =>
      callInTime('edit_story', {
        p_story: id,
        p_teller: d.tellerProfileId,
        p_title: d.title,
        p_body: d.body,
        p_occurred: d.occurred,
        ...photos(d),
      }),
    deleteStory: (id) => call('delete_story', { p_story: id }),
    restoreVersion: (storyId, versionId) => call('restore_version', { p_story: storyId, p_version: versionId }),
    // An older server erases at once and returns nothing.
    purgeStory: async (id) => {
      const r = await call<{ erasesAt?: string | null } | null>('purge_story', { p_story: id });
      return { erasesAt: r?.erasesAt ?? null };
    },
    cancelPurge: (id) => call('cancel_purge', { p_story: id }),
    dismissStoryNotice: (id) => call('dismiss_story_notice', { p_story: id }),
    // In time: Home shows nothing in their place while it waits.
    homeQuiet: () => callInTime('home_quiet'),
    setHomeQuiet: (profileId, quiet) => call('set_home_quiet', { p_profile: profileId, p_quiet: quiet }),
    dontBringBack: (storyId) => call('dont_bring_back', { p_story: storyId }),
    storyFromThisMonth: (today) => callInTime('story_from_this_month', { p_today: today }),
    uploadPhoto: async ({ width, height, card, full }) => {
      const id = await callInTime<string>('start_photo', { p_width: width, p_height: height });
      await inTime(PHOTO_TIMEOUT_MS, async (signal) => {
        for (const [size, bytes] of [['card', card], ['full', full]] as const) {
          if (!bytes || signal.aborted) continue;
          const { error } = await files().upload(`${id}/${size}.jpg`, bytes, { contentType: 'image/jpeg', cacheControl: '0' });
          if (error) throw toApiError(error);
        }
      });
      return id;
    },
    // Not a signed link: the server refuses to make those (US-MEDIA-02).
    photoRequest: async (id, size) => {
      // Renews a sign-in with less than 90 seconds left.
      const { data, error } = await inTime(SAVE_TIMEOUT_MS, () => client.auth.getSession());
      if (!data.session) {
        if (error && isAuthRetryableFetchError(error)) throw new ApiError('network', OFFLINE);
        throw new ApiError('unauthenticated', 'Sign in to see this photo.');
      }
      const { publicUrl } = files().getPublicUrl(`${id}/${size}.jpg`).data;
      return {
        uri: publicUrl.replace('/object/public/', '/object/authenticated/'),
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      };
    },
    setFace: (profileId, photoId) => callInTime('set_face', { p_profile: profileId, p_photo: photoId }),
    shareStory: (storyId, email) => call('share_story', { p_story: storyId, p_email: email }),
    unshareStory: (storyId, profileId) => call('unshare_story', { p_story: storyId, p_profile: profileId }),
    storyAudience: (storyId) => call('story_audience', { p_story: storyId }),
    keepOffMyPage: (storyId, hidden) => call('keep_off_my_page', { p_story: storyId, p_hidden: hidden }),
    listMemories: (storyId) => call('list_memories', { p_story: storyId }),
    createStoryInvite: (storyId) => call('create_story_invite', { p_story: storyId }),
    // In time too: one invite is accepted at a time, so a request that never ends would block the next try.
    acceptStoryInvite: (token) => callInTime('accept_story_invite', { p_token: token }),
    createStoryInviteWithCode: (storyId) => call('create_story_invite_with_code', { p_story: storyId }),
    // A refused code comes back as data, so the server can count the try (ACT-R4-01).
    acceptStoryInviteCode: async (code) => {
      const r = await callInTime<{ storyId?: string; refused?: string }>('accept_story_invite_code', { p_code: code });
      if (!r.storyId) throw new ApiError('invalid', r.refused ?? 'Something went wrong. Please try again.');
      return r.storyId;
    },
    listConnections: () => call('list_connections'),
    storyInvites: (storyId) => call('story_invites', { p_story: storyId }),
    revokeStoryInvite: (inviteId) => call('revoke_story_invite', { p_invite: inviteId }),
    accountClosure: () => call('account_closure'),
    requestAccountClosure: (eraseOwnPage) => call('request_account_closure', { p_erase_own_page: eraseOwnPage ?? false }),
    cancelAccountClosure: () => call('cancel_account_closure'),
    erasePage: (profileId) => call('erase_page', { p_profile: profileId }),
  };
}

/**
 * A refresh the server turns down only because it is busy (429) is not a
 * refusal, but auth-js signs the person out for it. Told 503 instead, it keeps
 * the session and tries again later (REL-5).
 */
export function patientFetch(send: typeof fetch): typeof fetch {
  return async (input, init) => {
    const answer = await send(input, init);
    const url = typeof input === 'string' ? input : 'url' in input ? input.url : input.href;
    if (answer.status !== 429 || !url.includes('grant_type=refresh_token')) return answer;
    return new Response('{}', { status: 503, headers: { 'content-type': 'application/json' } });
  };
}

/**
 * What auth-js keeps to itself and offline sign-out needs. With an expired
 * token and no signal, its own signOut (any scope) fails after about 25 s and
 * keeps the session, and there is no public way to forget one without asking
 * the server. supabaseAuth.test.ts runs the installed library, so an upgrade
 * that renames these fails there.
 */
type AuthInternals = {
  storage: { getItem(key: string): string | null | Promise<string | null>; removeItem(key: string): unknown };
  storageKey: string;
  autoRefreshToken: boolean;
  /** A failed refresh is remembered for a minute; "Try again" must really try. */
  lastRefreshFailure: unknown;
};

export function createSupabaseAuth(client: SupabaseClient): AuthApi {
  const internals = client.auth as unknown as AuthInternals;
  const listeners = new Set<(userId: string | null) => void>();
  /** Signed out here: a refresh that was already under way must not sign them back in. */
  let leftHere = false;

  const fail = (error: { message: string; status?: number }) => {
    const unreachable =
      (isAuthRetryableFetchError(error) && (!error.status || [502, 503, 504].includes(error.status))) ||
      /network request failed|fetch failed|failed to fetch|abort/i.test(error.message);
    if (unreachable) return new ApiError('network', OFFLINE);
    const message = /rate limit/i.test(error.message)
      ? 'Too many attempts. Wait a minute and try again.'
      : /expired|invalid/i.test(error.message)
        ? 'That code is wrong or has expired.'
        : error.message;
    return new ApiError(error.status === 400 || error.status === 403 ? 'invalid' : 'unknown', message);
  };

  const isStored = async () => {
    try {
      return Boolean(await internals.storage.getItem(internals.storageKey));
    } catch {
      return false;
    }
  };

  /** Tell the server, for at most 5 seconds. What it answers doesn't matter. */
  const revoke = async () => {
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = (async () => {
      const { data } = await client.auth.getSession();
      // Too late: whoever is signed in by now is not the person who left.
      if (over || !data.session) return;
      // Not auth.signOut(): that also forgets the stored session when the
      // answer comes, which could by then belong to the next person.
      await client.auth.admin.signOut(data.session.access_token, 'global');
    })().catch(() => {});
    await Promise.race([ask, new Promise<void>((resolve) => (timer = setTimeout(resolve, SIGN_OUT_TIMEOUT_MS)))]);
    over = true;
    clearTimeout(timer);
  };

  const forgetSession = async () => {
    const { storage, storageKey } = internals;
    await storage.removeItem(storageKey);
    // A refresh that ended in the same moment may have written it back.
    if (await isStored()) await storage.removeItem(storageKey);
    if (await isStored()) throw new ApiError('unknown', "Couldn't sign out");
    // Only set when the user is stored apart from the session; not worth failing over.
    await Promise.resolve(storage.removeItem(`${storageKey}-user`)).catch(() => {});
  };

  return {
    async sendCode(email) {
      const { error } = await client.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
      if (error) throw fail(error);
    },
    async verifyCode(email, code) {
      const { error } = await client.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
      if (error) throw fail(error);
    },
    async signOut() {
      await client.auth.stopAutoRefresh();
      try {
        await revoke();
        await forgetSession();
        leftHere = true;
      } finally {
        // For whoever signs in next (or, if it failed, for the session still here).
        if (internals.autoRefreshToken) await client.auth.startAutoRefresh();
      }
      listeners.forEach((listener) => listener(null));
    },
    async currentUserId() {
      internals.lastRefreshFailure = null;
      const { data, error } = await client.auth.getSession();
      if (data.session) return data.session.user.id;
      // Not signed out: the session is still here, the server just couldn't be reached.
      if (error && isAuthRetryableFetchError(error) && (await isStored())) throw new ApiError('network', OFFLINE);
      return null;
    },
    onChange(listener) {
      listeners.add(listener);
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (session) {
          if (event === 'SIGNED_IN') leftHere = false;
          if (!leftHere) listener(session.user.id);
          else void forgetSession().catch(() => {});
        } else if (event === 'INITIAL_SESSION') {
          // auth-js also says "no session" here when it couldn't refresh one;
          // currentUserId reports that (REL-5).
          void isStored().then((stored) => {
            if (!stored) listener(null);
          });
        } else {
          listener(null);
        }
      });
      return () => {
        listeners.delete(listener);
        data.subscription.unsubscribe();
      };
    },
  };
}
