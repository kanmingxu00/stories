import { execFileSync, execSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { ApiError, type ApiErrorKind, type AuthApi, type StoriesApi, type StoryDraft } from '@/api/contract';
import { createSupabaseApi, createSupabaseAuth } from '@/api/supabase';
import type { OccurredDate } from '@/domain/types';
import { stripJpegMetadata } from '@/photos/stripJpegMetadata';

/**
 * Shared support for the user-story suite (docs/user-stories.md).
 *
 * Everything goes through the app's real client code (`createSupabaseAuth`,
 * `createSupabaseApi`) against the isolated e2e stack started by
 * `npm run e2e:db` — never dev data, never anything hosted. Sign-up uses real
 * emailed codes, read back from the stack's local Mailpit inbox.
 *
 * Sign-up budget: local Supabase Auth allows 30 sign-in requests per 5
 * minutes per IP. The whole suite requests about 20 codes, so keep new files
 * to the two or three users they need.
 *
 * Everyone here is fictional.
 */

const status = JSON.parse(execSync('npx supabase status --workdir e2e -o json', { encoding: 'utf8' })) as Record<
  string,
  string
>;
const API_URL = status.API_URL;
const PUBLISHABLE_KEY = status.PUBLISHABLE_KEY;
const MAILPIT_URL = status.MAILPIT_URL;

const DB_CONTAINER = process.env.STORIES_E2E_DB_CONTAINER ?? 'supabase_db_stories_e2e';

/** Unique per run so the suite can be re-run without resetting the database. */
const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

export type Session = { client: SupabaseClient; auth: AuthApi; api: StoriesApi };

export type User = Session & {
  name: string;
  fullName: string;
  email: string;
  accountId: string;
  /** The profile that represents this user. */
  selfId: string;
};

/** A fresh, signed-out "device": its own client with its own in-memory session. */
export function newSession(): Session {
  const client = createClient(API_URL, PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  return { client, auth: createSupabaseAuth(client), api: createSupabaseApi(client) };
}

/** A fictional address, unique to this run. `area` keeps files from colliding. */
export function emailFor(name: string, area: string): string {
  return `${name.toLowerCase()}-${area}-${run}@test.local`;
}

async function inboxIds(email: string): Promise<string[]> {
  const res = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
  const { messages } = (await res.json()) as { messages?: { ID: string }[] };
  return (messages ?? []).map((m) => m.ID);
}

/**
 * Ask for a sign-in code and read it from Mailpit. Only a message that
 * arrived after the request counts, so a returning user never gets an old code.
 */
export async function requestCode(auth: AuthApi, email: string): Promise<string> {
  const before = new Set(await inboxIds(email));
  // The stack allows one code per email per second (auth.email.max_frequency); a quick re-sign-in waits it out.
  for (let attempt = 0; ; attempt++) {
    try {
      await auth.sendCode(email);
      break;
    } catch (e) {
      if (attempt >= 3 || !/only request this after/i.test(String((e as Error).message))) throw e;
      await sleep(1100);
    }
  }
  for (let i = 0; i < 40; i++) {
    const fresh = (await inboxIds(email)).find((id) => !before.has(id));
    if (fresh) {
      const msg = (await (await fetch(`${MAILPIT_URL}/api/v1/message/${fresh}`)).json()) as { Text: string; HTML: string };
      const code = (msg.Text || msg.HTML).match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
    }
    await sleep(250);
  }
  throw new Error(`No code emailed to ${email}`);
}

/** Sign a device in with an emailed code. Does not onboard. */
export async function signIn(email: string, session: Session = newSession()): Promise<Session> {
  await session.auth.verifyCode(email, await requestCode(session.auth, email));
  return session;
}

/** Sign up a brand-new user and complete onboarding. */
export async function signUp(name: string, area: string): Promise<User> {
  const email = emailFor(name, area);
  const session = await signIn(email);
  const fullName = `${name} Tester`;
  const me = await session.api.completeOnboarding(name, fullName);
  if (!me.selfProfileId) throw new Error(`Onboarding ${email} did not create a self profile`);
  return { ...session, name, fullName, email, accountId: me.id, selfId: me.selfProfileId };
}

/** A device nobody has signed in on. */
export function signedOut(): Session {
  return newSession();
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 'ok', or the ApiError kind the call failed with. */
export const kind = (p: Promise<unknown>): Promise<'ok' | ApiErrorKind | string> =>
  p.then(
    () => 'ok',
    (e) => (e instanceof ApiError ? e.kind : `threw ${String(e)}`),
  );

/** null on success, else what the user would be told. Used to prove two refusals are indistinguishable. */
export const refusal = (p: Promise<unknown>): Promise<{ kind: string; message: string } | null> =>
  p.then(
    () => null,
    (e) => (e instanceof ApiError ? { kind: e.kind, message: e.message } : { kind: 'threw', message: String(e) }),
  );

/** An inline mention token, as the composer writes it. */
export const tok = (display: string, profileId: string) => `@[${display}](p:${profileId})`;

/** A well-formed id that belongs to nothing. */
export const nobody = () => randomUUID();

export const JULY_2003: OccurredDate = { from: { year: 2003, month: 7 } };

export function draft(tellerProfileId: string, body: string, rest: Partial<Omit<StoryDraft, 'tellerProfileId' | 'body'>> = {}): StoryDraft {
  // occurred: null is kept: a story with no date yet (TAP-02).
  return {
    tellerProfileId,
    body,
    title: rest.title ?? '',
    occurred: rest.occurred === undefined ? JULY_2003 : rest.occurred,
    ...(rest.photos ? { photos: rest.photos } : {}),
  };
}

export const NEWEST_FIRST = { sort: 'created', direction: 'desc' } as const;

/** Titles of every story the user can list, newest first (one page is plenty for these fixtures). */
export async function visibleTitles(api: StoriesApi, profileId?: string): Promise<string[]> {
  // A deleted story has no title to list (decision 8).
  return (await api.listStories({ ...NEWEST_FIRST, profileId, limit: 50 })).items.map((s) => s.title ?? '(deleted)');
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Read-only peek behind the API, for the few stories with no client-facing
 * read yet (the audit trail). Runs psql inside the e2e stack's database
 * container; override the container name with STORIES_E2E_DB_CONTAINER.
 * `id` is checked to be a uuid before it goes anywhere near SQL.
 */
export function auditTrail(column: 'story_id' | 'profile_id', id: string): { action: string; actorId: string; targetId: string }[] {
  if (!UUID.test(id)) throw new Error(`Not a uuid: ${id}`);
  const container = DB_CONTAINER;
  const sql = `select action, coalesce(actor_id::text, ''), coalesce(target_account_id::text, '') from app.audit_events where ${column} = '${id}' order by id`;
  let out: string;
  try {
    out = execFileSync('docker', ['exec', container, 'psql', '-U', 'postgres', '-d', 'postgres', '-AtX', '-F', ',', '-c', sql], {
      encoding: 'utf8',
    });
  } catch (e) {
    throw new Error(`Could not read the audit trail from container "${container}" (is the e2e stack up? npm run e2e:db): ${String(e)}`);
  }
  return out
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [action, actorId, targetId] = line.split(',');
      return { action, actorId, targetId };
    });
}

/**
 * Say yes to what is waiting for this user on a profile: an offer to help
 * look after them (grantManager) or to look after them (transferOwnership).
 * Since FN-12 (2026-12-12) neither changes anything until the recipient accepts.
 */
export async function acceptOffer(user: { api: StoriesApi }, profileId: string): Promise<void> {
  const offer = (await user.api.waiting()).offers.find((o) => o.profileId === profileId);
  if (!offer) throw new Error(`Nothing is waiting for this user on ${profileId}`);
  await user.api.respondOffer(offer.id, true);
}

/** The owner asks someone to help look after a profile, and they say yes. */
export async function addHelper(owner: { api: StoriesApi }, profileId: string, helper: { api: StoriesApi; email: string }): Promise<void> {
  await owner.api.grantManager(profileId, helper.email);
  await acceptOffer(helper, profileId);
}

/** A drawn picture of a lake (1600 x 1200), as the app uploads it: with the made-up place in its file taken out. */
export function jpeg(name: 'lake' | 'porch' | 'face' = 'lake'): ArrayBuffer {
  const file = readFileSync(join(__dirname, '../../../e2e/fixtures', `${name}.jpg`));
  return stripJpegMetadata(new Uint8Array(file).buffer);
}

/** Runs the clean-up of photo files now instead of waiting for its five minutes. Returns how many files it asked for. */
export function sweep(): number {
  return sweepAndListen().asked;
}

/** The same, with what it wrote in the database log. */
export function sweepAndListen(): { asked: number; warning: string } {
  const { stdout, stderr, status: code } = spawnSync(
    'docker',
    ['exec', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-AtX', '-c', 'select app.sweep_photos()'],
    { encoding: 'utf8' },
  );
  if (code !== 0) throw new Error(`The sweep failed: ${stderr}`);
  return { asked: Number(stdout.trim()), warning: stderr.trim() };
}

/** Runs `work` while the clean-up has a key Storage refuses, then puts the right one back. */
export async function withWrongPhotoKey<T>(work: () => Promise<T>): Promise<T> {
  const sql = (text: string) => execFileSync('docker', ['exec', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-AtX', '-v', 'ON_ERROR_STOP=1', '-c', text]);
  // The right key waits in Vault itself, under another name, and is never read here.
  const rename = (from: string, to: string) => `select vault.update_secret(id, null, '${to}') from vault.secrets where name = '${from}'`;
  sql(`begin;
    ${rename('photos_service_key', 'photos_service_key_kept')};
    select vault.create_secret('not-the-key', 'photos_service_key');
    commit`);
  try {
    return await work();
  } finally {
    sql(`begin;
      delete from vault.secrets where name = 'photos_service_key';
      ${rename('photos_service_key_kept', 'photos_service_key')};
      commit`);
  }
}

/** The files Storage really has for a photo, whoever may see them (local secret key; tests only). */
export async function storedFiles(photoId: string): Promise<string[]> {
  const admin = createClient(API_URL, status.SECRET_KEY, { auth: { persistSession: false } });
  const { data, error } = await admin.storage.from('photos').list(photoId);
  if (error) throw error;
  return data.map((f) => f.name).sort();
}

/** Let the 30 days of a waiting permanent delete, or the 14 of a closing account, be over, and finish it. */
export function finishWaiting(what: 'purge' | 'closure', id: string): void {
  if (!UUID.test(id)) throw new Error(`Not a uuid: ${id}`);
  const sql =
    what === 'purge'
      ? `update app.stories set purge_after = now() - interval '1 minute' where id = '${id}'; select app.finish_story_purges()`
      : `update app.accounts set closes_after = now() - interval '1 minute' where id = '${id}'; select app.finish_account_closures()`;
  execFileSync('docker', ['exec', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-AtX', '-v', 'ON_ERROR_STOP=1', '-c', sql]);
}
