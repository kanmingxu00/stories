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
};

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
};

export type AccountRef = { id: string; displayName: string };

export type ProfileDetail = ProfileSummary & {
  owner: AccountRef | null;
  managers: AccountRef[];
};

export type StoryPerson = {
  id: string;
  displayName: string;
  isTeller: boolean;
  isSelf: boolean;
  canOpen: boolean;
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
  /** coowner: owns or manages someone in it (can change it). reader: it was shared with them. */
  access: 'coowner' | 'reader';
  /** The teller's side may share it with more people. */
  canShare: boolean;
  canPurge: boolean;
};

export type LiveStory = StoryBase & {
  isDeleted: false;
  title: string;
  body: string;
  occurred: OccurredDate;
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
};

/** Someone a story is shared with (a reader). */
export type AudienceMember = { profileId: string; displayName: string; addedAt: string };

export type StorySort = 'created' | 'occurred';
export type SortDirection = 'asc' | 'desc';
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
  occurred: OccurredDate;
};

export type ApiErrorKind = 'unauthenticated' | 'forbidden' | 'invalid' | 'not_found' | 'network' | 'unknown';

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
  signOut(): Promise<void>;
  /** Current session's user id, or null when signed out. */
  currentUserId(): Promise<string | null>;
  onChange(listener: (userId: string | null) => void): () => void;
}

export interface StoriesApi {
  me(): Promise<Me | null>;
  completeOnboarding(displayName: string, fullName: string): Promise<Me>;

  listProfiles(): Promise<ProfileSummary[]>;
  getProfile(id: string): Promise<ProfileDetail>;
  createProfile(input: { name: string; label?: string; bio?: string }): Promise<string>;
  updateProfile(id: string, input: { name: string; bio: string }): Promise<void>;
  setLabel(id: string, label: string): Promise<void>;
  grantManager(profileId: string, email: string): Promise<void>;
  revokeManager(profileId: string, accountId: string): Promise<void>;
  transferOwnership(profileId: string, target: { accountId: string } | { email: string }): Promise<void>;

  listStories(params: ListStoriesParams): Promise<Page<Story>>;
  getStory(id: string): Promise<Story>;
  storyHistory(id: string): Promise<StoryVersion[]>;
  createStory(draft: StoryDraft): Promise<string>;
  editStory(id: string, draft: StoryDraft): Promise<void>;
  deleteStory(id: string): Promise<void>;
  restoreVersion(storyId: string, versionId: string): Promise<void>;
  purgeStory(id: string): Promise<void>;

  /** Share with the person who uses this email; they can read it, not change it. */
  shareStory(storyId: string, email: string): Promise<void>;
  /** Stop sharing with a reader (or, as a reader, leave). */
  unshareStory(storyId: string, profileId: string): Promise<void>;
  storyAudience(storyId: string): Promise<AudienceMember[]>;
}
