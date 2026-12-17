import type { SupabaseClient } from '@supabase/supabase-js';

import { ApiError, type ApiErrorKind, type AuthApi, type StoriesApi } from './contract';

/**
 * StoriesApi over Supabase. Every call is an RPC into the `api` schema; the
 * database enforces permissions, so this layer only maps names and errors.
 */

type PgError = { code?: string; message?: string; hint?: string | null; status?: number };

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
  if (!error.code && /fetch|network/i.test(error.message ?? '')) return 'network';
  return 'unknown';
}

export function toApiError(error: PgError): ApiError {
  const kind = kindFor(error);
  const message =
    kind === 'network'
      ? "Can't reach the server. Check your connection."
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

  return {
    me: () => call('me'),
    completeOnboarding: (displayName, fullName, claimOfferId) =>
      call('complete_onboarding', {
        p_display_name: displayName,
        p_full_name: fullName ?? null,
        p_claim_offer: claimOfferId ?? null,
      }),
    waiting: () => call('waiting'),

    listProfiles: () => call('list_profiles'),
    getProfile: (id) => call('get_profile', { p_profile: id }),
    createProfile: ({ name, label, bio }) =>
      call('create_profile', { p_name: name, p_label: label ?? null, p_bio: bio ?? null }),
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
    getStory: (id) => call('get_story', { p_story: id }),
    storyHistory: (id) => call('story_history', { p_story: id }),
    createStory: (d) =>
      d.replyTo
        ? call('add_memory', {
            p_story: d.replyTo,
            p_teller: d.tellerProfileId,
            p_title: d.title,
            p_body: d.body,
            p_occurred: d.occurred,
          })
        : call('create_story', { p_teller: d.tellerProfileId, p_title: d.title, p_body: d.body, p_occurred: d.occurred }),
    editStory: (id, d) =>
      call('edit_story', {
        p_story: id,
        p_teller: d.tellerProfileId,
        p_title: d.title,
        p_body: d.body,
        p_occurred: d.occurred,
      }),
    deleteStory: (id) => call('delete_story', { p_story: id }),
    restoreVersion: (storyId, versionId) => call('restore_version', { p_story: storyId, p_version: versionId }),
    purgeStory: (id) => call('purge_story', { p_story: id }),
    shareStory: (storyId, email) => call('share_story', { p_story: storyId, p_email: email }),
    unshareStory: (storyId, profileId) => call('unshare_story', { p_story: storyId, p_profile: profileId }),
    storyAudience: (storyId) => call('story_audience', { p_story: storyId }),
    keepOffMyPage: (storyId, hidden) => call('keep_off_my_page', { p_story: storyId, p_hidden: hidden }),
    listMemories: (storyId) => call('list_memories', { p_story: storyId }),
    createStoryInvite: (storyId) => call('create_story_invite', { p_story: storyId }),
    acceptStoryInvite: (token) => call('accept_story_invite', { p_token: token }),
    createStoryInviteWithCode: (storyId) => call('create_story_invite_with_code', { p_story: storyId }),
    // A refused code comes back as data, so the server can count the try (ACT-R4-01).
    acceptStoryInviteCode: async (code) => {
      const r = await call<{ storyId?: string; refused?: string }>('accept_story_invite_code', { p_code: code });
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

export function createSupabaseAuth(client: SupabaseClient): AuthApi {
  const fail = (error: { message: string; status?: number }) => {
    const message = /rate limit/i.test(error.message)
      ? 'Too many attempts. Wait a minute and try again.'
      : /expired|invalid/i.test(error.message)
        ? 'That code is wrong or has expired.'
        : error.message;
    return new ApiError(error.status === 400 || error.status === 403 ? 'invalid' : 'unknown', message);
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
      const { error } = await client.auth.signOut();
      if (error) throw fail(error);
    },
    async currentUserId() {
      const { data } = await client.auth.getSession();
      return data.session?.user.id ?? null;
    },
    onChange(listener) {
      const { data } = client.auth.onAuthStateChange((_event, session) => listener(session?.user.id ?? null));
      return () => data.subscription.unsubscribe();
    },
  };
}
