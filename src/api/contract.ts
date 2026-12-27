import type { OccurredDate } from '@/domain/types';

/**
 * The client's view of the backend. Screens depend only on this interface;
 * `supabase.ts` implements it over Postgres RPCs. Swapping hosts (or moving
 * to a dedicated API service) means writing another implementation, not
 * touching screens. Shapes match the JSON built in supabase/migrations.
 */

export type Role = 'owner' | 'manager';

export type Me = {
  id: string;
  displayName: string;
  selfProfileId: string | null;
  email: string;
  /** Set while the account is closing: when it will be erased (14 days after asking). */
  closesAfter?: string | null;
};

/** One of a story's photos (US-MEDIA-01). `caption` is also what VoiceOver says (US-MEDIA-04). */
export type Photo = { id: string; caption: string; width: number; height: number };
/** card: for the feed, a page and the book. full: for full screen; a face has none. */
export type PhotoSize = 'card' | 'full';
/** Files ready to upload: JPEG, no metadata (src/photos/prepare.ts). full: null for a face. */
export type PhotoFiles = { width: number; height: number; card: ArrayBuffer; full: ArrayBuffer | null };
/** What to ask for, and with which headers, to open a photo's file. The headers are the account's own sign-in: never share or store them. */
export type PhotoRequest = { uri: string; headers: Record<string, string> };

export type ProfileSummary = {
  id: string;
  name: string;
  bio: string;
  /** What the signed-in account calls them, e.g. "Dad". */
  label: string | null;
  role: Role;
  isGhost: boolean;
  isSelf: boolean;
  storyCount: number;
  /** Marked by the owner as having passed away (decision 10). Remembered profiles can't be claimed. */
  isRemembered?: boolean;
  /** The year they died, if the owner gave one. */
  passedYear?: number | null;
  /** The page's photo (US-SELF-04): a photo id for photoRequest. */
  face?: string | null;
};

export type AccountRef = { id: string; displayName: string };

export type ProfileDetail = ProfileSummary & {
  owner: AccountRef | null;
  managers: AccountRef[];
  /** Owner only: the live offer to give this profile to someone. */
  pendingOffer: SentOffer | null;
  /**
   * Only for the owner who sent it: their latest "this is you" / "look after
   * them" offer on this profile, if it was refused in the last 30 days and no
   * newer such offer has been made.
   */
  lastOfferAnswer?: OfferAnswer | null;
  /**
   * Only for the owner who sent it: their latest ask to help look after this
   * profile, if it was refused in the last 30 days and that email hasn't been
   * asked again since. Shown with the helpers, apart from lastOfferAnswer.
   */
  lastHelperAnswer?: OfferAnswer | null;
  /** Owner only: people asked to help look after this profile who haven't answered yet and don't already help. */
  pendingHelpers?: SentOffer[];
};

/** claim: "this is you"; owner: "look after them"; manager: "help look after them" (from grantManager). */
export type OfferKind = 'claim' | 'owner' | 'manager';
export type SentOffer = {
  id: string;
  /** Who it's for: the email the owner typed, or the name of the account they picked (toAccount), never that account's email. */
  email: string;
  kind: OfferKind;
  keepSender: boolean;
  expiresAt: string;
  toAccount?: boolean;
};
/** A refused offer, told to its sender. who: the email the sender sent it to (nothing new about that person). */
export type OfferAnswer = { kind: OfferKind; who: string; decidedAt: string };

/** An offer someone made to me. */
export type IncomingOffer = {
  id: string;
  kind: OfferKind;
  profileId: string;
  profileName: string;
  fromName: string;
  keepSender: boolean;
  storyCount: number;
  expiresAt: string;
  /** "This is you" only: my own profile already has stories, so saying yes isn't possible yet (merging is not built). */
  selfHasStories?: boolean;
  /** The page's name is only what the sender calls them ("Dad"), not a name anyone gave the page. */
  nameIsNickname?: boolean;
  /** The page has a note already, so the one on my page now can't come with me. */
  pageHasNote?: boolean;
};

/** claim: "this is me"; manage: "let me help look after them". */
export type RequestKind = 'claim' | 'manage';
export type IncomingRequest = {
  id: string;
  kind: RequestKind;
  profileId: string;
  profileName: string;
  fromName: string;
  note: string;
  createdAt: string;
};
export type MyRequest = {
  id: string;
  kind: RequestKind;
  profileId: string;
  /** The name the asker saw for them when asking (they may not be able to open the page). */
  profileName: string | null;
  status: 'pending' | 'approved' | 'declined' | 'withdrawn';
  createdAt: string;
  /** 'closed' when the server closed it without anyone answering. It never says why (FN-R2-06). */
  /** 'closed': closed without an answer; the server never says why. */
  closedReason?: 'closed' | null;
};
/** A story someone is erasing in 30 days, told to the others who look after a person in it. */
export type GoingStory = { storyId: string; title: string; about: string; byName: string; erasesAt: string };
export type Waiting = {
  offers: IncomingOffer[];
  requests: IncomingRequest[];
  myRequests: MyRequest[];
  /** Until dismissed (dismissStoryNotice). Missing on an older server. */
  goingStories?: GoingStory[];
};

export type StoryPerson = {
  id: string;
  displayName: string;
  isTeller: boolean;
  isSelf: boolean;
  canOpen: boolean;
  /** Their page's photo. Missing when there is none, or the viewer can't open that page. */
  face?: string | null;
};

/** Who can read a story now, as far as the viewer may know (spec-reading 2.1). */
export type SeenBy = {
  /**
   * Accounts that own or help with a page in it the viewer can open. helpsYou:
   * also looks after the viewer's own page, which `pages` leaves out.
   */
  people: { name: string; pages: string[]; helpsYou: boolean; readOnly: boolean }[];
  /** Pages the viewer can't open. 'page' never says whether anyone has an account. */
  others: { name: string; kind: 'listed' | 'shared' | 'person' | 'page' }[];
};

type StoryBase = {
  id: string;
  createdAt: string;
  createdByName: string | null;
  createdByMe: boolean;
  versionCount: number;
  lastEditedAt: string;
  lastEditorName: string | null;
  lastEditedByMe: boolean;
  /** Latest content version; what "Restore" brings back. */
  currentVersionId: string;
  people: StoryPerson[];
  /** In the order they are shown. Empty while the story is deleted. */
  photos?: Photo[];
  /** coowner: owns or manages someone in it (can change it). reader: it was shared with them. */
  access: 'coowner' | 'reader';
  /** A reader who only looks after the page it was shared with: whose page that is. Null when it was shared with them. */
  sharedWithName?: string | null;
  /** The teller's side may share it with more people. */
  canShare: boolean;
  /** May edit, delete and restore it. For a memory, only its writer's side. */
  canChange: boolean;
  canPurge: boolean;
  /**
   * Only from getStory. Names of others who own or manage someone in the story,
   * limited to profiles the viewer can open; empty for readers.
   */
  lookedAfterBy?: string[];
  /** Only from getStory, for a reader: who shared it with them (not who wrote it). */
  sharedByName?: string | null;
  /** Only from getStory: the viewer kept this story off their own page. */
  keptOffMyPage?: boolean;
  /** A memory added to another story (ACT-04). It is never shared further. */
  isMemory?: boolean;
  /** For a memory: the original story it was added to, when the viewer can open it; otherwise null. */
  replyTo?: string | null;
  /** The writer's own profile is the teller (US-HOME-07); false: someone else wrote it down. */
  writerIsTeller?: boolean | null;
  /** Who can read this now, as far as the viewer may know. Null for readers and deleted stories; missing on an older server. */
  seenBy?: SeenBy | null;
  /**
   * Deleted stories, for someone who may change it: why it can't be erased.
   * 'people': too many people in it; 'remembered': someone in it has died.
   */
  purgeBlocked?: 'people' | 'remembered' | null;
  /** Erasing it would take 30 days: someone else looks after a person in it. */
  purgeWaits?: boolean;
  /** Set while a permanent delete is waiting: when it will be erased. Null for readers. */
  erasesAt?: string | null;
  /** The viewer started that permanent delete, so only they can stop it. */
  erasesByMe?: boolean;
  /** Who started it, for the people it waits for; null otherwise. */
  erasesByName?: string | null;
};

export type LiveStory = StoryBase & {
  isDeleted: false;
  title: string;
  body: string;
  /** null: no date yet (TAP-02). */
  occurred: OccurredDate | null;
  tellerProfileId: string;
};

/** The server withholds a deleted story's content; history still has it. */
export type DeletedStory = StoryBase & {
  isDeleted: true;
  title: null;
  body: null;
  occurred: null;
  tellerProfileId: null;
};

export type Story = LiveStory | DeletedStory;

export type StoryVersion = {
  id: string;
  number: number;
  kind: 'content' | 'deleted';
  createdAt: string;
  editorName: string | null;
  editedByMe: boolean;
  title: string | null;
  body: string | null;
  occurred: OccurredDate | null;
  tellerProfileId: string | null;
  tellerName: string | null;
  tellerIsMe: boolean;
  restoredFromNumber: number | null;
  photos?: Photo[];
};

/** Someone a story is shared with (a reader). */
export type AudienceMember = { profileId: string; displayName: string; addedAt: string };

export type StorySort = 'created' | 'occurred';
type SortDirection = 'asc' | 'desc';
export type Cursor = { k: string | number; id: string };
export type Page<T> = { items: T[]; nextCursor: Cursor | null };

export type ListStoriesParams = {
  profileId?: string;
  /** With profileId: only stories involving both, e.g. me and Dad. */
  withProfileId?: string;
  sort: StorySort;
  direction: SortDirection;
  cursor?: Cursor | null;
  limit?: number;
};

export type StoryDraft = {
  tellerProfileId: string;
  title: string;
  /** Serialized body with mention tokens. */
  body: string;
  /** null: no date yet; it can be added later (TAP-02). */
  occurred: OccurredDate | null;
  /**
   * Add this as a memory to that story (ACT-04). Its people are the original's
   * people, whatever it mentions, and it can't be shared further (server rule).
   */
  replyTo?: string;
  /**
   * One per draft, kept across tries: saving again with the same key returns
   * the story already made instead of a second one (US-OFFLINE-06).
   */
  saveKey?: string;
  /**
   * At most 4, in order, from uploadPhoto or already in this story. Left out:
   * an edit, or another try of a save, leaves the photos as they are. []: none.
   */
  photos?: { id: string; caption: string }[];
};

/**
 * Someone in stories I can read whom I don't look after and am not connected
 * with. No page id (A5, 2026-11-25): only the names I already see, the newest
 * such story, and who told it.
 */
export type KnownPerson = { names: string[]; storyId: string; toldBy: string };

/** Someone I'm connected with through an accepted invite link (decision B3). */
export type Connection = { accountId: string; displayName: string; selfProfileId: string | null; connectedAt: string };

/** An invite link that still works (US-INVITE-06). The token is never returned: only its hash is kept. */
export type OpenInvite = { id: string; createdAt: string; expiresAt: string; createdByName: string | null };
/** Someone who joined with a link in the last 30 days. */
type InviteJoin = { acceptedByName: string; acceptedAt: string };
export type StoryInvites = { open: OpenInvite[]; joined: InviteJoin[] };
/** A page I own that nobody else helps look after. */
export type PageNeedingHome = { profileId: string; name: string; isSelf: boolean; offerPending: boolean };
export type AccountClosure = { needsHome: PageNeedingHome[] };

/** 'closing': refused because the account is set to close (the app then shows the closing screen). */
export type ApiErrorKind = 'unauthenticated' | 'forbidden' | 'invalid' | 'not_found' | 'network' | 'unknown' | 'closing';

/** A new invite: the link token and the code to type, each given once. */
type MadeInvite = { token: string; code: string };

export class ApiError extends Error {
  constructor(
    public kind: ApiErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface AuthApi {
  /** Email a 6-digit code. Creates the login on first use. */
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  /**
   * Always works, signal or not: the phone forgets the session even if the
   * server can't be told (REL-5). Rejects only when the phone can't remove it.
   */
  signOut(): Promise<void>;
  /**
   * Current session's user id, or null when signed out. Rejects with a
   * 'network' ApiError when there is a session but it couldn't be refreshed:
   * that person is not signed out (REL-5). Calling again tries again.
   */
  currentUserId(): Promise<string | null>;
  /**
   * null means signed out, or that the server refused the session. A session
   * that only couldn't be refreshed is never reported as null.
   */
  onChange(listener: (userId: string | null) => void): () => void;
}

export interface StoriesApi {
  me(): Promise<Me | null>;
  /** With claimOfferId, the offered profile becomes this account's own; with fullName too, that page is renamed. */
  completeOnboarding(displayName: string, fullName?: string, claimOfferId?: string): Promise<Me>;
  /** Offers to me, requests waiting on me, and my own requests. Works before onboarding. */
  waiting(): Promise<Waiting>;
  /** My name. My own page's name follows only while the two are the same. */
  setMyName(name: string): Promise<Me>;

  listProfiles(): Promise<ProfileSummary[]>;
  getProfile(id: string): Promise<ProfileDetail>;
  createProfile(input: { name: string; label?: string; bio?: string }): Promise<string>;
  /**
   * What is left out stays as it is on the server. `bioWas`: the note the writer
   * started from; refused if somebody else has changed it since.
   */
  updateProfile(id: string, input: { name?: string; bio?: string; bioWas?: string }): Promise<void>;
  setLabel(id: string, label: string): Promise<void>;
  /** Owner only: mark someone as passed away (year optional), or take the marker off. */
  setRemembered(profileId: string, remembered: boolean, year?: number | null): Promise<void>;
  /** Whether someone you can see (in a story or your people) is remembered. */
  isRemembered(profileId: string): Promise<boolean>;
  /** Ask whoever uses this email to help look after them; nothing changes until they accept. */
  grantManager(profileId: string, email: string): Promise<void>;
  revokeManager(profileId: string, accountId: string): Promise<void>;
  /** Offer the profile to look after in my place; nothing changes until they accept, then I step away. */
  transferOwnership(profileId: string, target: { accountId: string } | { email: string }): Promise<void>;
  /** Offer a profile to whoever uses this email; nothing changes until they accept. */
  offerProfile(profileId: string, email: string, kind: OfferKind, keepMe: boolean): Promise<SentOffer>;
  cancelOffer(offerId: string): Promise<void>;
  respondOffer(offerId: string, accept: boolean): Promise<void>;
  /** Ask the owner of someone you can see in a story. */
  requestProfile(profileId: string, kind: RequestKind, note?: string): Promise<string>;
  withdrawRequest(requestId: string): Promise<void>;
  respondRequest(requestId: string, approve: boolean, keepMe?: boolean): Promise<void>;

  listStories(params: ListStoriesParams): Promise<Page<Story>>;
  /**
   * Stories the caller can read whose current title or text contains the
   * query (case-insensitive), newest first. Deleted stories are left out.
   * Under 2 characters returns nothing.
   */
  searchStories(query: string): Promise<Story[]>;
  /** The same search, a page at a time. */
  searchStoriesPage(query: string, cursor?: Cursor | null): Promise<Page<Story>>;
  /** People in stories I can read whom I don't look after and am not connected with. */
  peopleInMyStories(): Promise<KnownPerson[]>;
  getStory(id: string): Promise<Story>;
  storyHistory(id: string): Promise<StoryVersion[]>;
  createStory(draft: StoryDraft): Promise<string>;
  editStory(id: string, draft: StoryDraft): Promise<void>;
  deleteStory(id: string): Promise<void>;
  restoreVersion(storyId: string, versionId: string): Promise<void>;
  /**
   * Erase a deleted story for good. erasesAt is null when it is gone now, or
   * the day it will be erased when someone else looks after a person in it.
   */
  purgeStory(id: string): Promise<{ erasesAt: string | null }>;
  /** Stop a permanent delete I started, while it waits. */
  cancelPurge(id: string): Promise<void>;
  /** Put away the notice that a story is going (Waiting.goingStories). Changes nothing else. */
  dismissStoryNotice(id: string): Promise<void>;

  /** People on my list my Home doesn't bring up: chosen by me, or because they died recently. Only I see this. */
  homeQuiet(): Promise<string[]>;
  setHomeQuiet(profileId: string, quiet: boolean): Promise<void>;
  /** My Home doesn't bring this story up again. It changes nothing else, for anyone. */
  dontBringBack(storyId: string): Promise<void>;
  /** One story from this month in an earlier year, or null. today: this phone's date, YYYY-MM-DD. */
  storyFromThisMonth(today: string): Promise<LiveStory | null>;

  /** Uploads one photo; nobody can see it until it is saved with a story or as a face. Returns its id. */
  uploadPhoto(files: PhotoFiles): Promise<string>;
  /**
   * How to open a photo's file, good for at least a minute. The server decides
   * when the file is asked for, every time: it refuses a photo you can't open
   * exactly like one that never existed.
   */
  photoRequest(id: string, size: PhotoSize): Promise<PhotoRequest>;
  /** Owner or helper: the page's photo. null removes it. The old one is erased. */
  setFace(profileId: string, photoId: string | null): Promise<void>;

  /** Share with the person who uses this email; they can read it, not change it. */
  shareStory(storyId: string, email: string): Promise<void>;
  /** Stop sharing with a reader (or, as a reader, leave). */
  unshareStory(storyId: string, profileId: string): Promise<void>;
  storyAudience(storyId: string): Promise<AudienceMember[]>;
  /**
   * For someone the story is about (not its teller): keep it off their own
   * page, or put it back. It leaves that page for anyone who views it (helpers
   * too), along with its memories; it stays everywhere else.
   */
  keepOffMyPage(storyId: string, hidden: boolean): Promise<void>;

  /** Memories added to a story that the caller can read, oldest first (ACT-04). */
  listMemories(storyId: string): Promise<Story[]>;

  /**
   * The teller's side makes a single-story invite link (the same rule as
   * shareStory). Returns the token once; only its hash is kept.
   */
  createStoryInvite(storyId: string): Promise<string>;
  /**
   * Signed in and onboarded: become a reader of the one story the link is for,
   * and connect with whoever made it. Returns the story id. A link that is
   * expired, used, revoked or made up gets one neutral 'invalid' error.
   */
  acceptStoryInvite(token: string): Promise<string>;
  /**
   * ACT-R4-01: the same link plus a short code to type after installing
   * (shown grouped, like 'K7QM-3XTP'). Same rule and 30 days as the link;
   * using either one uses both. Only hashes are kept.
   */
  createStoryInviteWithCode(storyId: string): Promise<MadeInvite>;
  /**
   * Accept by typed code (case, dashes and spaces don't matter). The same
   * result as acceptStoryInvite; a code that doesn't work gets one neutral
   * 'invalid' sentence, and after too many tries in an hour a plain one.
   */
  acceptStoryInviteCode(code: string): Promise<string>;
  /** People I'm connected with (made by accepting an invite link). */
  listConnections(): Promise<Connection[]>;
  /**
   * For whoever may share the story (the same rule as createStoryInvite): its
   * links that still work, and who joined with one in the last 30 days. A
   * reader gets 'forbidden'; anyone else 'not_found'.
   */
  storyInvites(storyId: string): Promise<StoryInvites>;
  /**
   * Cancel one link (same people). Returns null when cancelled now, or a plain
   * sentence when there was nothing to cancel (already used, cancelled or expired).
   */
  revokeStoryInvite(inviteId: string): Promise<string | null>;

  /** Closing my account: the pages I look after alone, which need a home first. */
  accountClosure(): Promise<AccountClosure>;
  /**
   * Start closing (refused while a page needs a home). Returns when it closes.
   * With eraseOwnPage, my own page needs no home: it is erased when the closure finishes.
   */
  requestAccountClosure(eraseOwnPage?: boolean): Promise<{ closesAfter: string }>;
  /** Keep my account during the 14 days. */
  cancelAccountClosure(): Promise<void>;
  /** Erase a page I alone look after, and its stories no one else can see. Never my own page. */
  erasePage(profileId: string): Promise<void>;
}
