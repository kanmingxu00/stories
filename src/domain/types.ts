/**
 * Core domain model. See docs/decisions.md and docs/permissions.md.
 *
 * An Account is a private login. A Profile is a represented person. Accounts
 * never "are" profiles; they hold AccessGrants to profiles. This mirrors the
 * planned Postgres schema so the local store can be swapped for Supabase.
 */

export type AccountId = string;
export type ProfileId = string;
export type StoryId = string;
export type VersionId = string;

/** ISO-8601 timestamp, always set by the system. */
export type Timestamp = string;

export type Account = {
  id: AccountId;
  displayName: string;
  /** The profile that represents this human, if they have claimed one. */
  selfProfileId: ProfileId | null;
};

export type Profile = {
  id: ProfileId;
  name: string;
  bio: string;
  createdAt: Timestamp;
  createdByAccountId: AccountId;
};

export type Role = 'owner' | 'manager';

export type AccessGrant = {
  profileId: ProfileId;
  accountId: AccountId;
  role: Role;
  grantedAt: Timestamp;
  grantedByAccountId: AccountId;
};

/** How an account refers to a profile ("Dad"). Belongs to the viewer, not the profile. */
export type RelationshipLabel = {
  accountId: AccountId;
  profileId: ProfileId;
  label: string;
};

export type DatePoint = { year: number; month?: number; day?: number };

/**
 * When a story happened. Precision is implied by which fields are present;
 * `decade` widens `from.year` to its decade. `to` makes it a range.
 */
export type OccurredDate = {
  from: DatePoint;
  to?: DatePoint;
  decade?: boolean;
  circa?: boolean;
};

type VersionBase = {
  id: VersionId;
  storyId: StoryId;
  /** 1-based, strictly increasing per story. */
  number: number;
  createdAt: Timestamp;
  editorAccountId: AccountId;
};

export type ContentVersion = VersionBase & {
  kind: 'content';
  tellerProfileId: ProfileId;
  title: string;
  /** Text with mention tokens; see mentions.ts. */
  body: string;
  /** Derived from body at write time. Never includes the teller. */
  mentionedProfileIds: ProfileId[];
  occurred: OccurredDate;
  /** Set when this version was created by restoring an earlier one. */
  restoredFromVersionId?: VersionId;
};

export type TombstoneVersion = VersionBase & { kind: 'deleted' };

export type StoryVersion = ContentVersion | TombstoneVersion;

/** Versions are append-only; a story's current state is its last version. */
export type Story = {
  id: StoryId;
  createdAt: Timestamp;
  createdByAccountId: AccountId;
  versions: StoryVersion[];
};

export type AuditAction =
  | 'profile.created'
  | 'profile.updated'
  | 'access.granted'
  | 'access.revoked'
  | 'ownership.transferred'
  | 'story.created'
  | 'story.edited'
  | 'story.deleted'
  | 'story.restored'
  | 'story.purged';

export type AuditEvent = {
  id: string;
  at: Timestamp;
  actorAccountId: AccountId;
  action: AuditAction;
  profileId?: ProfileId;
  storyId?: StoryId;
  targetAccountId?: AccountId;
};

export type State = {
  schemaVersion: number;
  accounts: Account[];
  profiles: Profile[];
  grants: AccessGrant[];
  labels: RelationshipLabel[];
  stories: Story[];
  audit: AuditEvent[];
};
