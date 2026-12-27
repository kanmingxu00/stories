import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { useApis } from './ApiProvider';
import type { ListStoriesParams, MyRequest, OfferKind, Page, PhotoFiles, PhotoSize, RequestKind, Story, StoryDraft } from './contract';

/**
 * Data hooks. Query keys are hierarchical so mutations can invalidate just
 * what they touch: ['profiles'], ['profile', id], ['stories', ...], ['story', id], ['book', id].
 */

export const keys = {
  me: ['me'] as const,
  profiles: ['profiles'] as const,
  profile: (id: string) => ['profile', id] as const,
  stories: (p?: Omit<ListStoriesParams, 'cursor'>) => (p ? (['stories', p] as const) : (['stories'] as const)),
  story: (id: string) => ['story', id] as const,
  history: (id: string) => ['history', id] as const,
  audience: (id: string) => ['audience', id] as const,
  waiting: ['waiting'] as const,
  /** Who my Home doesn't bring up. */
  homeQuiet: ['home-quiet'] as const,
  /** The older story Home may show. With no day, any day's. Under ['stories'], so story changes refresh it. */
  thisMonth: (today?: string) => (today ? (['stories', 'this-month', today] as const) : (['stories', 'this-month'] as const)),
  /** How to open a photo (src/photos/usePhotoUrl.ts). With no id, every photo: pull to refresh and "Try again". */
  photo: (id?: string, size?: PhotoSize) => (id ? (['photo', id, size] as const) : (['photo'] as const)),
  /** A person's whole book (person/[id]/book). With no id, every book. */
  book: (id?: string) => (id ? (['book', id] as const) : (['book'] as const)),
};

export function useMe(enabled = true) {
  const { api } = useApis();
  return useQuery({ queryKey: keys.me, queryFn: () => api.me(), enabled });
}

export function useProfiles() {
  const { api } = useApis();
  return useQuery({ queryKey: keys.profiles, queryFn: () => api.listProfiles() });
}

export function useProfile(id: string) {
  const { api } = useApis();
  return useQuery({ queryKey: keys.profile(id), queryFn: () => api.getProfile(id), retry: false });
}

export function useStories(params: Omit<ListStoriesParams, 'cursor'>) {
  const { api } = useApis();
  return useInfiniteQuery({
    queryKey: keys.stories(params),
    queryFn: ({ pageParam }) => api.listStories({ ...params, cursor: pageParam }),
    initialPageParam: null as ListStoriesParams['cursor'],
    getNextPageParam: (last) => last.nextCursor,
  });
}

/** Server story search, a page at a time. Shorter than 2 characters never calls the server. Lives under ['stories'], so story changes refresh it. */
export function useSearchStoriesPage(query: string) {
  const { api } = useApis();
  const q = query.trim();
  return useInfiniteQuery({
    queryKey: [...keys.stories(), 'search-page', q] as const,
    queryFn: ({ pageParam }) => api.searchStoriesPage(q, pageParam),
    initialPageParam: null as ListStoriesParams['cursor'],
    getNextPageParam: (last) => last.nextCursor,
    enabled: q.length >= 2,
    placeholderData: keepPreviousData,
  });
}

/** People in stories I can read whom I don't look after. Under ['stories'], so story changes refresh it. */
export function usePeopleInMyStories(enabled = true) {
  const { api } = useApis();
  return useQuery({ queryKey: [...keys.stories(), 'people'] as const, queryFn: () => api.peopleInMyStories(), enabled });
}

export function useStory(id: string) {
  const { api } = useApis();
  return useQuery({ queryKey: keys.story(id), queryFn: () => api.getStory(id), retry: false });
}

export function useStoryHistory(id: string) {
  const { api } = useApis();
  return useQuery({ queryKey: keys.history(id), queryFn: () => api.storyHistory(id), retry: false });
}

function useInvalidating<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
  touched: (args: TArgs, client: QueryClient, result: TResult) => QueryKey[],
  /**
   * What must be fresh before the change counts as done; everything touched
   * unless given. A save on a weak connection is done when the server says so,
   * not when every open list has reloaded (REL-6).
   */
  waitFor?: (args: TArgs) => QueryKey[],
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (result, args) => {
      const all = touched(args, client, result).map((queryKey) => client.invalidateQueries({ queryKey }));
      if (!waitFor) await Promise.all(all);
      // Joins the reload just started instead of starting it over.
      else await Promise.all(waitFor(args).map((queryKey) => client.invalidateQueries({ queryKey, exact: true }, { cancelRefetch: false })));
    },
  });
}

/**
 * A memory's changes also refresh the original it was added to, and so its
 * Memories list (['story', root, 'memories']) (merge/C3). The root is read
 * from the memory already on screen.
 */
const memoryStoryKeys = (id: string, client: QueryClient): QueryKey[] => {
  const s = client.getQueryData<Story>(keys.story(id));
  return s?.isMemory && s.replyTo ? [...storyKeys(id), keys.story(s.replyTo)] : storyKeys(id);
};

// Story changes affect lists, the story, its history, per-person counts and
// every book the story is in (a story can be in several people's books).
const storyKeys = (id?: string): QueryKey[] =>
  id
    ? [keys.stories(), keys.story(id), keys.history(id), keys.profiles, keys.book()]
    : [keys.stories(), keys.profiles, keys.book()];

/**
 * Without one story, whatever it holds: pages of cards, one card, or a list of
 * memories, people or a book's stories. Undefined when the story isn't in it: nothing to change.
 */
function withoutStory(data: unknown, id: string): unknown {
  const its = (x: { id?: string; storyId?: string } | null | undefined) => x?.id === id || x?.storyId === id;
  if (Array.isArray(data)) return data.some(its) ? data.filter((x) => !its(x)) : undefined;
  const pages = (data as InfiniteData<Page<Story>> | undefined)?.pages;
  if (!pages) return its(data as Story | null) ? null : undefined;
  if (!pages.some((p) => p.items.some(its))) return undefined;
  return { ...(data as object), pages: pages.map((p) => ({ ...p, items: p.items.filter((s) => !its(s)) })) };
}

/**
 * The server refused something I read because of who I am to it. When that is
 * a story, its card leaves every list already loaded, at once, and so do its
 * old versions, links and memories: with no signal a reload would leave them
 * there (US-AUD-04). What else ended with it only the server knows, so the
 * lists are asked for again too. When it is only a part of a story (its
 * history, its links), the story itself is asked about first.
 */
export function letGoOf(client: QueryClient, [what, id, part]: QueryKey): void {
  const again = (queryKey: QueryKey) => void client.invalidateQueries({ queryKey });
  if (what === 'profile') return [keys.stories(), keys.book()].forEach(again);
  if (what === 'story' && part === undefined) {
    const isList = ([k, , p]: QueryKey) => k === 'stories' || k === 'book' || (k === 'story' && p === 'memories');
    client.setQueriesData({ predicate: ({ queryKey }) => isList(queryKey) }, (data: unknown) => withoutStory(data, id as string));
    // Only parts that still show something, so a part refused in turn is not asked for over and over.
    const isPart = ([k, of, p]: QueryKey) => of === id && (k === 'history' || k === 'audience' || (k === 'story' && p !== undefined));
    void client.resetQueries({ predicate: ({ queryKey, state }) => state.data !== undefined && isPart(queryKey) });
    return storyKeys().forEach(again);
  }
  // With nothing of the story left, it was refused first.
  const story = keys.story(id as string);
  if ((what === 'story' || what === 'history' || what === 'audience') && client.getQueryData(story) !== undefined) void client.refetchQueries({ queryKey: story, exact: true });
}

// Profile changes can rename people inside stories, and so inside books, too.
const profileKeys = (id?: string): QueryKey[] =>
  id ? [keys.profiles, keys.profile(id), keys.stories(), ['story'], keys.book()] : [keys.profiles];

export function useCreateStory() {
  const { api } = useApis();
  // A memory also refreshes the story it was added to, and so its Memories list.
  return useInvalidating(
    (draft: StoryDraft) => api.createStory(draft),
    (draft) => (draft.replyTo ? [...storyKeys(), keys.story(draft.replyTo)] : storyKeys()),
    () => [],
  );
}

export function useEditStory() {
  const { api } = useApis();
  return useInvalidating(
    ({ id, draft }: { id: string; draft: StoryDraft }) => api.editStory(id, draft),
    ({ id }, client) => memoryStoryKeys(id, client),
    // The page underneath shows the new words when the sheet closes.
    ({ id }) => [keys.story(id)],
  );
}

export function useDeleteStory() {
  const { api } = useApis();
  return useInvalidating((id: string) => api.deleteStory(id), (id, client) => memoryStoryKeys(id, client));
}

export function useRestoreVersion() {
  const { api } = useApis();
  return useInvalidating(
    ({ storyId, versionId }: { storyId: string; versionId: string }) => api.restoreVersion(storyId, versionId),
    ({ storyId }, client) => memoryStoryKeys(storyId, client),
  );
}

export function usePurgeStory() {
  const { api } = useApis();
  return useInvalidating(
    (id: string) => api.purgeStory(id),
    (id, client, result) => {
      // Still there for 30 days: the page, its history and what's waiting show it.
      if (result?.erasesAt) return [...memoryStoryKeys(id, client), keys.waiting];
      const s = client.getQueryData<Story>(keys.story(id));
      return s?.isMemory && s.replyTo ? [...storyKeys(), keys.story(s.replyTo)] : storyKeys();
    },
  );
}

/** Stop a permanent delete I started, while it waits. */
export function useCancelPurge() {
  const { api } = useApis();
  return useInvalidating((id: string) => api.cancelPurge(id), (id, client) => [...memoryStoryKeys(id, client), keys.waiting]);
}

/** Put away "Sam is erasing …" (Waiting.goingStories). */
export function useDismissStoryNotice() {
  const { api } = useApis();
  return useInvalidating((id: string) => api.dismissStoryNotice(id), () => [keys.waiting]);
}

export function useCreateProfile() {
  const { api } = useApis();
  return useInvalidating((input: { name: string; label?: string; bio?: string }) => api.createProfile(input), () => profileKeys());
}

export function useUpdateProfile() {
  const { api } = useApis();
  return useInvalidating(
    ({ id, ...changed }: { id: string; name?: string; bio?: string; bioWas?: string }) => api.updateProfile(id, changed),
    ({ id }) => profileKeys(id),
  );
}

/** One photo at a time, before the story or face that uses it. Changes nothing anyone sees, so nothing is refreshed. */
export function useUploadPhoto() {
  const { api } = useApis();
  return useMutation({ mutationFn: (files: PhotoFiles) => api.uploadPhoto(files) });
}

/** Set, change or (null) remove a page's photo. It shows in lists and stories too. */
export function useSetFace() {
  const { api } = useApis();
  return useInvalidating(
    ({ profileId, photoId }: { profileId: string; photoId: string | null }) => api.setFace(profileId, photoId),
    ({ profileId }) => profileKeys(profileId),
  );
}

export function useSetLabel() {
  const { api } = useApis();
  return useInvalidating(({ id, label }: { id: string; label: string }) => api.setLabel(id, label), ({ id }) => profileKeys(id));
}

export function useGrantManager() {
  const { api } = useApis();
  return useInvalidating(
    ({ profileId, email }: { profileId: string; email: string }) => api.grantManager(profileId, email),
    // Stories name who else looks after the people in them (lookedAfterBy).
    ({ profileId }) => [...profileKeys(profileId), accountClosureKey],
  );
}

export function useRevokeManager() {
  const { api } = useApis();
  return useInvalidating(
    ({ profileId, accountId }: { profileId: string; accountId: string }) => api.revokeManager(profileId, accountId),
    ({ profileId }) => profileKeys(profileId),
  );
}

export function useTransferOwnership() {
  const { api } = useApis();
  return useInvalidating(
    ({ profileId, target }: { profileId: string; target: { accountId: string } | { email: string } }) =>
      api.transferOwnership(profileId, target),
    ({ profileId }) => [...profileKeys(profileId), accountClosureKey],
  );
}

export function useStoryAudience(id: string, enabled: boolean) {
  const { api } = useApis();
  return useQuery({ queryKey: keys.audience(id), queryFn: () => api.storyAudience(id), enabled, retry: false });
}

export function useShareStory() {
  const { api } = useApis();
  return useInvalidating(
    ({ storyId, email }: { storyId: string; email: string }) => api.shareStory(storyId, email),
    // Sharing again can bring a reader's memory back under the story (FN-R4-05).
    ({ storyId }) => [keys.audience(storyId), keys.story(storyId), keys.stories()],
  );
}

/** Also used by a reader to leave, which removes the story from their lists. */
export function useUnshareStory() {
  const { api } = useApis();
  return useInvalidating(
    ({ storyId, profileId }: { storyId: string; profileId: string }) => api.unshareStory(storyId, profileId),
    ({ storyId }) => [keys.audience(storyId), keys.story(storyId), keys.stories(), keys.book()],
  );
}

/** Offers and requests waiting on the signed-in person. */
export function useWaiting(enabled = true) {
  const { api } = useApis();
  return useQuery({ queryKey: keys.waiting, queryFn: () => api.waiting(), enabled, refetchInterval: 30_000 });
}

export function useOfferProfile() {
  const { api } = useApis();
  return useInvalidating(
    ({ profileId, email, kind, keepMe }: { profileId: string; email: string; kind: OfferKind; keepMe: boolean }) =>
      api.offerProfile(profileId, email, kind, keepMe),
    ({ profileId }) => [keys.profile(profileId), accountClosureKey],
  );
}

export function useCancelOffer() {
  const { api } = useApis();
  return useInvalidating(
    ({ offerId }: { offerId: string; profileId: string }) => api.cancelOffer(offerId),
    ({ profileId }) => [keys.profile(profileId), accountClosureKey],
  );
}

// Accepting can change which profiles and stories I see, and who I am.
const everything = (): QueryKey[] => [
  keys.waiting, keys.profiles, ['profile'], keys.stories(), ['story'], keys.book(), keys.me, keys.homeQuiet,
];

export function useRespondOffer() {
  const { api } = useApis();
  return useInvalidating(({ offerId, accept }: { offerId: string; accept: boolean }) => api.respondOffer(offerId, accept), everything);
}

/**
 * When what's waiting shows that one of my requests was just approved, I can
 * suddenly open a page and its stories, so refresh everything once (REL-12).
 * Used in one place (SessionProvider). It only watches: the screens that show
 * what's waiting do the asking.
 */
export function useRefreshWhenApproved(enabled: boolean) {
  const { api } = useApis();
  const client = useQueryClient();
  const { data } = useQuery({ queryKey: keys.waiting, queryFn: () => api.waiting(), enabled: false });
  const requests = enabled ? data?.myRequests : undefined;
  const before = useRef<MyRequest[] | undefined>(undefined);
  useEffect(() => {
    const was = before.current;
    before.current = requests;
    const approved = requests?.some((r) => r.status === 'approved' && was?.some((w) => w.id === r.id && w.status === 'pending'));
    if (approved) everything().forEach((queryKey) => void client.invalidateQueries({ queryKey }));
  }, [requests, client]);
}

export function useRequestProfile() {
  const { api } = useApis();
  return useInvalidating(
    ({ profileId, kind, note }: { profileId: string; kind: RequestKind; note?: string }) => api.requestProfile(profileId, kind, note),
    () => [keys.waiting],
  );
}

export function useWithdrawRequest() {
  const { api } = useApis();
  return useInvalidating((requestId: string) => api.withdrawRequest(requestId), () => [keys.waiting]);
}

export function useRespondRequest() {
  const { api } = useApis();
  return useInvalidating(
    ({ requestId, approve, keepMe }: { requestId: string; approve: boolean; keepMe?: boolean }) =>
      api.respondRequest(requestId, approve, keepMe),
    everything,
  );
}

/**
 * Owner only: mark someone as passed away, or take the marker off. Names and
 * lists change with it. Home is quiet about a recent death unless
 * told otherwise (US-RESURF-04), so they are on that list at once, by the
 * server's own rule; its answer then puts right an earlier choice.
 */
export function useSetRemembered() {
  const { api } = useApis();
  return useInvalidating(
    ({ profileId, remembered, year }: { profileId: string; remembered: boolean; year?: number | null }) =>
      api.setRemembered(profileId, remembered, year),
    ({ profileId, remembered, year }, client) => {
      if (remembered && (year ?? Infinity) >= new Date().getFullYear() - 1)
        client.setQueryData<string[]>(keys.homeQuiet, (ids) => ids && [...ids.filter((id) => id !== profileId), profileId]);
      return [...profileKeys(profileId), ['remembered', profileId], keys.homeQuiet, keys.waiting];
    },
  );
}

/** Whether someone you can see in a story is remembered, so asking about them never offers "this is me". */
export function useIsRemembered(profileId: string) {
  const { api } = useApis();
  return useQuery({ queryKey: ['remembered', profileId], queryFn: () => api.isRemembered(profileId), retry: false });
}

/** Someone a story is about keeps it off their own page, or puts it back. Their page and book change. */
export function useKeepOffMyPage() {
  const { api } = useApis();
  return useInvalidating(
    ({ storyId, hidden }: { storyId: string; hidden: boolean }) => api.keepOffMyPage(storyId, hidden),
    ({ storyId }) => [keys.story(storyId), keys.stories(), keys.book()],
  );
}

/**
 * Memories added to a story (ACT-04). Keyed under ['story', id] so anything
 * that refreshes the story refreshes its memories too.
 */
export function useMemories(storyId: string) {
  const { api } = useApis();
  return useQuery({ queryKey: [...keys.story(storyId), 'memories'] as const, queryFn: () => api.listMemories(storyId), retry: false });
}

/** The teller's side makes a single-story invite link (ACT-01). Changes nothing anyone sees until it is accepted. */
export function useCreateStoryInvite() {
  const { api } = useApis();
  // With a code to type after installing (ACT-R4-01).
  return useMutation({ mutationFn: (storyId: string) => api.createStoryInviteWithCode(storyId) });
}

/** Accepting an invite link adds a story to my feed and a connection. */
export function useAcceptStoryInvite() {
  const { api } = useApis();
  return useInvalidating((token: string) => api.acceptStoryInvite(token), () => [keys.stories(), ['story'], ['connections']]);
}

/** Accepting by a typed code: the same as a link (ACT-R4-01). */
export function useAcceptStoryInviteCode() {
  const { api } = useApis();
  return useInvalidating((code: string) => api.acceptStoryInviteCode(code), () => [keys.stories(), ['story'], ['connections']]);
}

/** People I'm connected with through an accepted invite link (ACT-10). */
export function useConnections() {
  const { api } = useApis();
  return useQuery({ queryKey: ['connections'], queryFn: () => api.listConnections() });
}

/** A story's invite links that still work, and who joined with one (US-INVITE-06). Teller's side only. */
export function useStoryInvites(storyId: string, enabled = true) {
  const { api } = useApis();
  return useQuery({ queryKey: [...keys.story(storyId), 'invites'] as const, queryFn: () => api.storyInvites(storyId), enabled, retry: false });
}

/** Cancel one invite link. Making a link refreshes this list too (see InviteLinks). */
export function useRevokeStoryInvite(storyId: string) {
  const { api } = useApis();
  return useInvalidating((inviteId: string) => api.revokeStoryInvite(inviteId), () => [[...keys.story(storyId), 'invites']]);
}

/** Pages that need a home before my account can close (close-account). Handing a page on refreshes it. */
const accountClosureKey = ['account-closure'] as const;

/** Pages I look after alone, which need a home before my account can close. */
export function useAccountClosure() {
  const { api } = useApis();
  return useQuery({ queryKey: accountClosureKey, queryFn: () => api.accountClosure() });
}

/**
 * Start closing my account (true: my own page is erased when it closes).
 * Refreshing me moves the app to the closing screen. A refusal means a page
 * still needs a home, so the list is fetched again to name it.
 */
export function useRequestAccountClosure() {
  const { api } = useApis();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (eraseOwnPage: boolean) => api.requestAccountClosure(eraseOwnPage),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.me }),
    onError: () => client.invalidateQueries({ queryKey: accountClosureKey }),
  });
}

/** Keep my account during the 14 days. What was waiting ended, so that refreshes too. */
export function useCancelAccountClosure() {
  const { api } = useApis();
  return useInvalidating((_: void) => api.cancelAccountClosure(), () => [keys.me, keys.waiting, keys.profiles, ['profile']]);
}

/** Erase a page I alone look after (from the close screen). */
export function useErasePage() {
  const { api } = useApis();
  return useInvalidating(
    (profileId: string) => api.erasePage(profileId),
    () => [accountClosureKey, keys.me, keys.profiles, ['profile'], keys.stories(), ['story'], keys.book()],
  );
}

/** Who my Home doesn't bring up (US-RESURF-04): page ids. */
export function useHomeQuiet() {
  const { api } = useApis();
  return useQuery({ queryKey: keys.homeQuiet, queryFn: () => api.homeQuiet() });
}

/**
 * One story from this month in an earlier year, or null (US-RESURF-01). An
 * extra: it is tried once, so a failure doesn't hold up what shows instead.
 */
export function useStoryFromThisMonth(today: string, enabled: boolean) {
  const { api } = useApis();
  return useQuery({ queryKey: keys.thisMonth(today), queryFn: () => api.storyFromThisMonth(today), enabled, retry: false });
}

/**
 * Whether my Home brings someone up. `beforeRefresh` runs once the server has
 * said yes and before anything reloads: the card marks the month done there,
 * or the server's next pick would flash up in the same place. The person is
 * already on the quiet list by then, so no question names them meanwhile.
 * The feed doesn't change, so it isn't reloaded.
 */
export function useSetHomeQuiet(beforeRefresh?: () => Promise<unknown>) {
  const { api } = useApis();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ profileId, quiet }: { profileId: string; quiet: boolean }) => api.setHomeQuiet(profileId, quiet),
    onSuccess: async (_, { profileId, quiet }) => {
      // An answer from before the change must not put it back.
      await client.cancelQueries({ queryKey: keys.homeQuiet });
      client.setQueryData<string[]>(keys.homeQuiet, (ids) => ids && [...ids.filter((id) => id !== profileId), ...(quiet ? [profileId] : [])]);
      await beforeRefresh?.();
      void client.invalidateQueries({ queryKey: keys.homeQuiet });
      void client.invalidateQueries({ queryKey: keys.thisMonth() });
    },
  });
}

/** My Home doesn't bring this story up again. `beforeRefresh`: as for useSetHomeQuiet. */
export function useDontBringBack(beforeRefresh?: () => Promise<unknown>) {
  const { api } = useApis();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (storyId: string) => api.dontBringBack(storyId),
    onSuccess: async () => {
      await beforeRefresh?.();
      void client.invalidateQueries({ queryKey: keys.thisMonth() });
    },
  });
}

/** Change my name (US-SELF-03). It shows at once; everywhere else that says it reloads behind it. */
export function useSetMyName() {
  const { api } = useApis();
  return useInvalidating(
    (name: string) => api.setMyName(name),
    (_name, client, me) => {
      client.setQueryData(keys.me, me);
      return [keys.me, ...profileKeys(), ['profile'], keys.stories(), ['story'], ['history'], keys.book(), keys.waiting, ['connections']];
    },
    () => [],
  );
}
