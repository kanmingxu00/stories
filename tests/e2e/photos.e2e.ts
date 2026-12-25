import type { StoriesApi } from '@/api/contract';

import {
  addHelper,
  draft,
  finishWaiting,
  jpeg,
  kind,
  NEWEST_FIRST,
  nobody,
  refusal,
  signedOut,
  signUp,
  sleep,
  storedFiles,
  sweep,
  tok,
  type User,
} from './support/stack';

/**
 * Photos on the real local Storage service: what is uploaded, who can open it
 * at each moment, and that the files go. Every picture is drawn. The rules one
 * by one are in supabase/tests/database/photos.test.sql.
 */

let alex: User;
let sam: User;
let robin: User;
let dad: string;

const LAKE = { width: 1600, height: 1200, card: jpeg(), full: jpeg() };
const FACE = { width: 1024, height: 1024, card: jpeg('face'), full: null };

const files = (u: Pick<User, 'client'>) => u.client.storage.from('photos');
const about = () => `${tok('Dad', dad)} took us to the lake.`;
const upload = (u: User) => u.api.uploadPhoto(LAKE);
const one = (id: string, caption = '') => [{ id, caption }];
const link = async (api: StoriesApi, id: string, size: 'card' | 'full' = 'card') => (await api.photoUrls([{ id, size }]))[`${id}/${size}`];
const opens = async (u: User, id: string) => Boolean(await link(u.api, id));
/** Reads to the end, so no connection is left open. */
const get = async (url: string) => {
  const res = await fetch(url);
  return { ok: res.ok, type: res.headers.get('content-type'), bytes: Buffer.from(await res.arrayBuffer()) };
};
/** Is this the picture that was uploaded, byte for byte? */
const isLake = async (url: string) => (await get(url)).bytes.equals(Buffer.from(LAKE.card));
/** What Storage says to a direct request, to compare a hidden photo with one that never existed. */
const answer = async (p: Promise<{ error: unknown }>) => {
  const { error } = await p;
  const e = error as { message?: string; status?: number; statusCode?: string } | null;
  return e && { message: e.message, status: e.status, statusCode: e.statusCode };
};
const gone = async (id: string) => {
  for (let n = 0; n < 40; n++) {
    if ((await storedFiles(id)).length === 0) return true;
    await sleep(250);
  }
  return false;
};

beforeAll(async () => {
  alex = await signUp('Alex', 'photos');
  sam = await signUp('Sam', 'photos');
  robin = await signUp('Robin', 'photos');
  dad = await alex.api.createProfile({ name: 'Walter Tester', label: 'Dad' });
  await addHelper(alex, dad, sam);
}, 60_000);

describe('US-MEDIA-01: photos on a story', () => {
  it('US-MEDIA-01 / US-MEDIA-04: come back in order with their words, and open as pictures', async () => {
    const [a, b] = [await upload(alex), await upload(alex)];
    const id = await alex.api.createStory(
      draft(alex.selfId, about(), { title: 'Two photos', photos: [{ id: b, caption: ' Dad and the boat ' }, { id: a, caption: '' }] }),
    );
    const expected = [
      { id: b, caption: 'Dad and the boat', width: 1600, height: 1200 },
      { id: a, caption: '', width: 1600, height: 1200 },
    ];
    expect((await alex.api.getStory(id)).photos).toEqual(expected);
    expect((await sam.api.listStories({ ...NEWEST_FIRST, limit: 50 })).items.find((s) => s.id === id)?.photos).toEqual(expected);

    const urls = await alex.api.photoUrls([{ id: a, size: 'card' }, { id: a, size: 'full' }, { id: b, size: 'card' }]);
    expect(Object.keys(urls).sort()).toEqual([`${a}/card`, `${a}/full`, `${b}/card`].sort());
    expect((await get(urls[`${a}/full`])).type).toBe('image/jpeg');
    expect(await isLake(urls[`${a}/full`])).toBe(true);
  });

  it('US-MEDIA-01: a fifth photo is refused, and so is one that never finished', async () => {
    const id = await upload(alex);
    const five = [id, nobody(), nobody(), nobody(), nobody()].map((p) => ({ id: p, caption: '' }));
    expect(await refusal(alex.api.createStory(draft(alex.selfId, about(), { photos: five })))).toEqual({
      kind: 'invalid',
      message: 'A story can hold up to 4 photos.',
    });
    const half = await alex.api.uploadPhoto({ ...LAKE, full: null });
    expect(await kind(alex.api.createStory(draft(alex.selfId, about(), { photos: one(half) })))).toBe('invalid');
  });

  it('US-MEDIA-01: Storage itself refuses a PNG and a file over 3 MB', async () => {
    const { data: id } = await alex.client.schema('api').rpc('start_photo', { p_width: 10, p_height: 10 });
    const png = await files(alex).upload(`${id}/card.jpg`, new ArrayBuffer(100), { contentType: 'image/png' });
    expect(png.error).not.toBeNull();
    const big = await files(alex).upload(`${id}/card.jpg`, new ArrayBuffer(3 * 1024 * 1024 + 1), { contentType: 'image/jpeg' });
    expect(big.error).not.toBeNull();
    expect(await storedFiles(id as string)).toEqual([]);
    // The same path takes a JPEG, so it was the file that was refused.
    expect((await files(alex).upload(`${id}/card.jpg`, jpeg(), { contentType: 'image/jpeg' })).error).toBeNull();
  });

  it('US-MEDIA-01 / US-OFFLINE-06: trying Save again keeps one story with its photos', async () => {
    const id = await upload(alex);
    const d = { ...draft(alex.selfId, about(), { title: 'Once', photos: one(id, 'The boat') }), saveKey: nobody() };
    const story = await alex.api.createStory(d);
    expect(await alex.api.createStory(d)).toBe(story);
    // A draft reopened after a restart has lost its photos.
    expect(await alex.api.createStory({ ...d, photos: undefined })).toBe(story);
    expect(await alex.api.getStory(story)).toMatchObject({ versionCount: 1, photos: [{ id, caption: 'The boat' }] });
  });
});

describe('US-MEDIA-02: only those who can open the story can open its photos', () => {
  let photo: string;
  let story: string;
  beforeAll(async () => {
    photo = await upload(alex);
    story = await alex.api.createStory(draft(alex.selfId, about(), { title: 'Private', photos: one(photo) }));
  });

  it('US-MEDIA-02 / US-PRIVACY-01: a hidden photo answers exactly like one that never existed', async () => {
    const other = nobody();
    expect(await robin.api.photoUrls([{ id: photo, size: 'card' }, { id: other, size: 'card' }])).toEqual({});
    const hidden = await answer(files(robin).download(`${photo}/card.jpg`));
    expect(hidden).not.toBeNull();
    expect(await answer(files(robin).download(`${other}/card.jpg`))).toEqual(hidden);
    expect(await answer(files(robin).createSignedUrl(`${photo}/card.jpg`, 60))).toEqual(
      await answer(files(robin).createSignedUrl(`${other}/card.jpg`, 60)),
    );
    expect((await files(robin).list(photo)).data).toEqual([]);
    expect((await files(robin).list()).data).toEqual([]);
  });

  it('US-MEDIA-02: there is no public address, and nothing for someone signed out', async () => {
    const open = files(robin).getPublicUrl(`${photo}/card.jpg`).data.publicUrl;
    expect((await get(open)).ok).toBe(false);
    const out = signedOut();
    expect(await answer(out.client.storage.from('photos').download(`${photo}/card.jpg`))).not.toBeNull();
    expect(await kind(out.api.uploadPhoto(LAKE))).not.toBe('ok');
  });

  it('US-MEDIA-02: a reader can open it while it is shared, and no longer after', async () => {
    await alex.api.shareStory(story, robin.email);
    const url = await link(robin.api, photo);
    expect((await get(url)).ok).toBe(true);
    // The stated lifetime of a link: 5 minutes.
    const token = JSON.parse(Buffer.from(new URL(url).searchParams.get('token')!.split('.')[1], 'base64url').toString()) as { exp: number; iat: number };
    expect(token.exp - token.iat).toBe(300);
    await alex.api.unshareStory(story, robin.selfId);
    expect(await opens(robin, photo)).toBe(false);
    expect(await opens(alex, photo)).toBe(true);
  });

  it('US-MEDIA-02: nobody can change or remove a file, whoever uploaded it included', async () => {
    for (const u of [alex, sam]) {
      const path = `${photo}/card.jpg`;
      expect((await files(u).upload(path, jpeg('porch'), { contentType: 'image/jpeg', upsert: true })).error).not.toBeNull();
      expect((await files(u).update(path, jpeg('porch'), { contentType: 'image/jpeg' })).error).not.toBeNull();
      expect((await files(u).move(path, `${nobody()}/card.jpg`)).error).not.toBeNull();
      await files(u).remove([path]);
      expect(await storedFiles(photo)).toEqual(['card.jpg', 'full.jpg']);
    }
    expect(await isLake(await link(alex.api, photo))).toBe(true);
  });

  it('US-MEDIA-02: an upload prepared before saving can’t swap the picture after', async () => {
    const id = await alex.api.uploadPhoto({ ...LAKE, card: jpeg(), full: null });
    // A pre-signed upload works for 2 hours without asking the rules again, so none may be given for a file that is there.
    expect((await files(alex).createSignedUploadUrl(`${id}/card.jpg`, { upsert: true })).error).not.toBeNull();

    // An upload in pieces, started now and finished after the photo is saved.
    const { data } = await alex.client.auth.getSession();
    const storage = String((alex.client.storage as unknown as { url: string | URL }).url).replace(/\/$/, '');
    const b64 = (text: string) => Buffer.from(text).toString('base64');
    const other = Buffer.from(jpeg('porch'));
    const headers = { authorization: `Bearer ${data.session!.access_token}`, 'tus-resumable': '1.0.0' };
    const start = await fetch(`${storage}/upload/resumable`, {
      method: 'POST',
      headers: {
        ...headers,
        'upload-length': String(other.length),
        'upload-metadata': `bucketName ${b64('photos')},objectName ${b64(`${id}/full.jpg`)},contentType ${b64('image/jpeg')}`,
      },
    });
    await start.arrayBuffer();
    expect(start.status).toBe(201);
    expect((await files(alex).upload(`${id}/full.jpg`, jpeg(), { contentType: 'image/jpeg' })).error).toBeNull();
    await alex.api.createStory(draft(alex.selfId, about(), { photos: one(id) }));
    const finish = await fetch(new URL(new URL(start.headers.get('location')!).pathname, storage), {
      method: 'PATCH',
      headers: { ...headers, 'upload-offset': '0', 'content-type': 'application/offset+octet-stream' },
      body: other,
    });
    await finish.arrayBuffer();
    expect(finish.ok).toBe(false);
    expect(await isLake(await link(sam.api, id, 'full'))).toBe(true);
  });

  it('US-MEDIA-02: Sam can open it, but not put it in his own story or use a photo Alex hasn’t saved', async () => {
    expect(await opens(sam, photo)).toBe(true);
    const mine = () => tok('Dad', dad) + ' and me.';
    expect(await kind(sam.api.createStory(draft(sam.selfId, mine(), { photos: one(photo) })))).toBe('invalid');
    expect(await kind(sam.api.setFace(dad, photo))).toBe('invalid');
    const waiting = await upload(alex);
    expect(await opens(alex, waiting)).toBe(false);
    expect(await kind(sam.api.createStory(draft(sam.selfId, mine(), { photos: one(waiting) })))).toBe('invalid');
    expect((await files(sam).upload(`${waiting}/card.jpg`, jpeg(), { contentType: 'image/jpeg' })).error).not.toBeNull();
  });

  it('US-MEDIA-02 / US-AUTH-01: Storage too accepts only a session opened with an emailed code', async () => {
    const password = nobody();
    expect((await robin.client.auth.updateUser({ password })).error).toBeNull();
    await alex.api.shareStory(story, robin.email);
    const half = await robin.client.schema('api').rpc('start_photo', { p_width: 10, p_height: 10 });
    const other = signedOut();
    expect((await other.client.auth.signInWithPassword({ email: robin.email, password })).error).toBeNull();
    expect(await opens(robin, photo)).toBe(true);
    expect(await link(other.api, photo)).toBeUndefined();
    expect(await kind(other.api.uploadPhoto(LAKE))).toBe('forbidden');
    const add = (u: Pick<User, 'client'>) => files(u).upload(`${half.data}/card.jpg`, jpeg(), { contentType: 'image/jpeg' });
    expect((await add(other)).error).not.toBeNull();
    expect((await add(robin)).error).toBeNull();
    await alex.api.unshareStory(story, robin.selfId);
  });

  it('US-MEDIA-02: a memory’s photo follows the memory’s people, not the story’s readers', async () => {
    const id = await upload(sam);
    await alex.api.shareStory(story, robin.email);
    await sam.api.createStory({ ...draft(sam.selfId, 'I held the net.', { photos: one(id) }), replyTo: story });
    expect(await opens(alex, id)).toBe(true);
    expect(await opens(robin, id)).toBe(false);
    await alex.api.unshareStory(story, robin.selfId);
  });
});

describe('US-MEDIA-03: photos follow the story’s versions', () => {
  it('US-MEDIA-03 / US-VERSION-05: a replaced photo is in History only, and restoring brings it back', async () => {
    const [before, after] = [await upload(alex), await upload(alex)];
    const d = draft(alex.selfId, about(), { title: 'Versions', photos: one(before, 'Before') });
    const id = await alex.api.createStory(d);
    await alex.api.shareStory(id, robin.email);
    // Only the photo changes, and that is a change.
    await alex.api.editStory(id, { ...d, photos: one(after, 'After') });
    expect(await opens(robin, before)).toBe(false);
    expect(await opens(robin, after)).toBe(true);
    expect((await robin.api.getStory(id)).photos?.map((p) => p.id)).toEqual([after]);
    const history = await sam.api.storyHistory(id);
    expect(history.map((v) => v.photos?.map((p) => p.caption))).toEqual([['After'], ['Before']]);
    expect(await opens(sam, before)).toBe(true);
    // An app that says nothing about photos leaves them alone.
    await alex.api.editStory(id, draft(alex.selfId, about(), { title: 'New title' }));
    expect((await alex.api.getStory(id)).photos?.map((p) => p.id)).toEqual([after]);
    await sam.api.restoreVersion(id, history[1].id);
    expect((await robin.api.getStory(id)).photos).toMatchObject([{ id: before, caption: 'Before' }]);
    expect(await opens(robin, before)).toBe(true);
    await alex.api.editStory(id, { ...d, photos: [] });
    expect((await alex.api.getStory(id)).photos).toEqual([]);
  });

  it('US-VERSION-11: someone added later can’t open a photo taken off before they were in the story', async () => {
    const june = await alex.api.createProfile({ name: 'June Tester', label: 'Grandma' });
    const [early, later] = [await upload(alex), await upload(alex)];
    const words = `${tok('Grandma', june)} rowed.`;
    const id = await alex.api.createStory(draft(alex.selfId, words, { photos: one(early) }));
    await alex.api.editStory(id, draft(alex.selfId, words, { photos: one(later) }));
    await alex.api.editStory(id, draft(alex.selfId, `${words} ${tok('Dad', dad)} fished.`));
    expect(await opens(sam, later)).toBe(true);
    expect(await opens(sam, early)).toBe(false);
    expect(await opens(alex, early)).toBe(true);
  });
});

describe('US-DELETE-13: erasing a story erases its photos', () => {
  it('US-DELETE-13: at once when nobody else looks after anyone in it, files and old links included', async () => {
    const june = await alex.api.createProfile({ name: 'June Tester' });
    const photo = await upload(alex);
    const id = await alex.api.createStory(draft(alex.selfId, `${tok('June', june)} sang.`, { photos: one(photo) }));
    await alex.api.shareStory(id, robin.email);
    const old = await link(robin.api, photo);
    await alex.api.deleteStory(id);
    expect((await alex.api.getStory(id)).photos).toEqual([]);
    expect(await opens(robin, photo)).toBe(false);
    expect(await opens(alex, photo)).toBe(true); // through History
    expect(await alex.api.purgeStory(id)).toEqual({ erasesAt: null });
    expect(await opens(alex, photo)).toBe(false);
    expect(await storedFiles(photo)).toEqual(['card.jpg', 'full.jpg']);
    expect(sweep()).toBeGreaterThanOrEqual(2);
    expect(await gone(photo)).toBe(true);
    expect((await get(old)).ok).toBe(false);
  });

  it('US-DELETE-13: after the 30 days when someone else does', async () => {
    const photo = await upload(alex);
    const id = await alex.api.createStory(draft(alex.selfId, about(), { photos: one(photo) }));
    await alex.api.deleteStory(id);
    expect((await alex.api.purgeStory(id)).erasesAt).not.toBeNull();
    expect(await opens(sam, photo)).toBe(true);
    finishWaiting('purge', id);
    expect(await opens(sam, photo)).toBe(false);
    sweep();
    expect(await gone(photo)).toBe(true);
  });
});

describe('US-SELF-04: a photo on someone’s page', () => {
  it('US-SELF-04: a helper sets it, whoever can open the page sees it, a reader is told nothing', async () => {
    const face = await sam.api.uploadPhoto(FACE);
    await sam.api.setFace(dad, face);
    expect((await alex.api.getProfile(dad)).face).toBe(face);
    expect((await alex.api.listProfiles()).find((p) => p.id === dad)?.face).toBe(face);
    expect(await opens(alex, face)).toBe(true);

    const id = await alex.api.createStory(draft(alex.selfId, about()));
    await alex.api.shareStory(id, robin.email);
    const seen = async (u: User) => (await u.api.getStory(id)).people.find((p) => p.id === dad)?.face;
    expect(await seen(alex)).toBe(face);
    expect(await seen(robin)).toBeUndefined();
    expect(await opens(robin, face)).toBe(false);
    expect(await kind(robin.api.setFace(dad, null))).toBe('not_found');

    const next = await alex.api.uploadPhoto(FACE);
    await alex.api.setFace(dad, next);
    expect(await opens(sam, face)).toBe(false);
    sweep();
    expect(await gone(face)).toBe(true);
    expect(await storedFiles(next)).toEqual(['card.jpg']);
    await sam.api.setFace(dad, null);
    expect((await alex.api.getProfile(dad)).face).toBeNull();
  });
});

describe('US-SELF-07: closing an account', () => {
  it('US-SELF-07: photos it added stay for the others, and it can open none itself', async () => {
    const photo = await upload(sam);
    const unsaved = await upload(sam);
    const id = await sam.api.createStory(draft(sam.selfId, about(), { title: 'Sam was here', photos: one(photo) }));
    await sam.api.requestAccountClosure(true);
    expect(await opens(sam, photo)).toBe(false);
    finishWaiting('closure', sam.accountId);
    expect(await opens(alex, photo)).toBe(true);
    expect((await alex.api.getStory(id)).photos).toMatchObject([{ id: photo }]);
    sweep();
    expect(await gone(unsaved)).toBe(true);
    expect(await storedFiles(photo)).toEqual(['card.jpg', 'full.jpg']);
  });
});
