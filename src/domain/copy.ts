import type { Cursor, ListStoriesParams, LiveStory, Me, Page, ProfileSummary, StoriesApi, Story } from '@/api/contract';

import { escapeHtml, inBookOrder, paragraphs, storyHeading } from './book';
import { inTime } from './inTime';
import { toPlainText } from './mentions';
import { occurredFromTimestamp, spokenOccurred } from './occurred';
import { joinNames } from './people';
import { rememberedLine } from './remembered';
import type { OccurredDate } from './types';

/**
 * A copy of everything someone can read in Stories, as one file (US-EXPORT-01,
 * -02). It comes from calls the app already makes, so the server decides what
 * can be in it. The file is a page to read, with the same content once more as
 * JSON for a program.
 */
export type Copy = { me: Me; people: ProfileSummary[]; stories: LiveStory[]; madeAt: Date };

/** Said on the screen and in the file, so both make the same claim. */
export const NOT_IN_COPY = [
  'Deleted stories and earlier versions of a story.',
  "Anyone's email, what you call people, and who each story is shared with.",
  "Photos. A person's book has them, if you look after that person.",
];

/**
 * Every live story this asks for, page after page until the server says there
 * are no more. Asked for by when they were added, which never changes: by when
 * they happened, a story whose date is changed meanwhile could move to a page
 * already read and be missed. Any page that fails, or takes too long, fails it all. When cancelled it stops after
 * the page it is on; what it returns then is not everything, so don't use it.
 * They come back in the order they happened.
 */
export async function gatherStories(
  api: Pick<StoriesApi, 'listStories'>,
  params: Pick<ListStoriesParams, 'profileId' | 'withProfileId'>,
  { pageSize = 50, isCancelled = () => false }: { pageSize?: number; isCancelled?: () => boolean } = {},
): Promise<LiveStory[]> {
  const stories = new Map<string, LiveStory>();
  const asked = new Set<string>();
  let cursor: Cursor | null = null;
  do {
    const page: Page<Story> = await inTime(() => api.listStories({ ...params, sort: 'created', direction: 'asc', cursor, limit: pageSize }));
    for (const s of page.items) if (!s.isDeleted && !stories.has(s.id)) stories.set(s.id, s);
    cursor = page.nextCursor;
    const place = JSON.stringify(cursor);
    if (cursor && asked.has(place)) throw new Error('The list of stories repeats itself.');
    asked.add(place);
  } while (cursor && !isCancelled());
  return inBookOrder([...stories.values()]);
}

/** Asked for afresh, never from what the app has kept. Null when cancelled. */
export async function gatherCopy(
  api: Pick<StoriesApi, 'me' | 'listProfiles' | 'listStories'>,
  isCancelled: () => boolean,
  pageSize = 50,
): Promise<Copy | null> {
  const [me, people] = await Promise.all([api.me(), inTime(() => api.listProfiles())]);
  if (!me) throw new Error('Nobody is signed in.');
  if (isCancelled()) return null;
  const stories = await gatherStories(api, {}, { pageSize, isCancelled });
  if (isCancelled()) return null;
  return { me, people, stories, madeAt: new Date() };
}

/** The part of the file a program reads. Keys are made for the file: it holds no ids from Stories. */
export type CopyFile = {
  format: 'stories-copy';
  version: 1;
  madeAt: string;
  madeBy: string;
  people: { key: string; name: string; note: string; isYou: boolean; remembered: boolean; passedYear: number | null }[];
  stories: {
    key: string;
    title: string;
    text: string;
    happened: { words: string; date: OccurredDate } | null;
    toldBy: string;
    writtenDownBy: string | null;
    about: string[];
    /** Those of its people, whoever tells it included, who are in `people`. */
    peopleKeys: string[];
    addedAt: string;
    lastEditedAt: string;
    isMemory: boolean;
    /** The key of the story it was added to, when that is in this file. */
    memoryOf: string | null;
    sharedWithYou: boolean;
  }[];
};

export function copyFile({ me, people, stories, madeAt }: Copy): CopyFile {
  const personKeys = new Map(people.map((p, i) => [p.id, `person-${i + 1}`]));
  const storyKeys = new Map(stories.map((s, i) => [s.id, `story-${i + 1}`]));
  // A story says "Dad" to whoever calls him that; the file is for others too.
  const names = new Map(people.map((p) => [p.id, p.name]));
  return {
    format: 'stories-copy',
    version: 1,
    madeAt: madeAt.toISOString(),
    madeBy: me.displayName,
    people: people.map((p, i) => ({
      key: `person-${i + 1}`,
      name: p.name,
      note: p.bio,
      isYou: p.isSelf,
      remembered: p.isRemembered ?? false,
      passedYear: p.passedYear ?? null,
    })),
    stories: stories.map((s, i) => {
      const nameOf = (p: LiveStory['people'][number]) => names.get(p.id) ?? p.displayName;
      const teller = s.people.find((p) => p.isTeller);
      return {
        key: `story-${i + 1}`,
        title: s.title,
        text: toPlainText(s.body),
        happened: s.occurred ? { words: spokenOccurred(s.occurred), date: s.occurred } : null,
        toldBy: teller ? nameOf(teller) : 'Someone',
        writtenDownBy: s.writerIsTeller === false ? s.createdByName : null,
        about: s.people.filter((p) => !p.isTeller).map(nameOf),
        peopleKeys: s.people.flatMap((p) => personKeys.get(p.id) ?? []),
        addedAt: s.createdAt,
        lastEditedAt: s.lastEditedAt,
        isMemory: s.isMemory ?? false,
        memoryOf: (s.replyTo && storyKeys.get(s.replyTo)) || null,
        sharedWithYou: s.access === 'reader',
      };
    }),
  };
}

const CSS = `
body { font-family: Georgia, 'Times New Roman', serif; color: #2b2622; background: #fff; line-height: 1.6; font-size: 1.125rem; max-width: 40rem; margin: 0 auto; padding: 1.5rem; overflow-wrap: break-word; }
h1, h2, h3 { font-weight: normal; line-height: 1.3; }
h1 { font-size: 2.25rem; margin: 0 0 0.5rem; }
h2 { font-size: 1.6rem; margin: 2.5rem 0 0.75rem; }
h3 { font-size: 1.35rem; margin: 2rem 0 0.25rem; }
p { margin: 0 0 0.75rem; }
.meta { color: #5f554d; font-size: 1rem; }
`;

const dayInWords = (timestamp: string) => spokenOccurred(occurredFromTimestamp(timestamp));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** JSON that can sit inside a page: nothing in it can end the element it is in. */
const jsonForHtml = (value: unknown) =>
  JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/** The whole file. Everything people typed is escaped; it loads nothing and runs nothing. */
export function copyHtml(copy: Copy): string {
  const file = copyFile(copy);
  const line = (text: string, kind?: 'meta') => `<p${kind ? ` class="${kind}"` : ''}>${escapeHtml(text)}</p>`;
  const headings = new Map(file.stories.map((s) => [s.key, storyHeading({ title: s.title, body: s.text, occurred: s.happened?.date ?? null })]));

  const people = file.people.map((p) => {
    const remembered = rememberedLine({ isRemembered: p.remembered, passedYear: p.passedYear });
    return `<h3>${escapeHtml(p.name)}</h3>${remembered ? line(remembered, 'meta') : ''}${paragraphs(p.note)}`;
  });

  const stories = file.stories.map((s) => {
    const facts = [
      s.happened ? capital(s.happened.words) : 'No date yet',
      `Told by ${s.toldBy}`,
      s.writtenDownBy && `Written down by ${s.writtenDownBy}`,
      s.about.length > 0 && `About ${joinNames(s.about)}`,
      s.isMemory && `A memory added to ${s.memoryOf ? `“${headings.get(s.memoryOf)}”` : 'another story'}`,
      s.sharedWithYou && `Shared with ${file.madeBy} to read`,
    ].filter((f): f is string => Boolean(f));
    return (
      `<article><h3>${escapeHtml(headings.get(s.key)!)}</h3>` +
      `<p class="meta">${facts.map(escapeHtml).join('<br>')}</p>` +
      `${paragraphs(s.text)}${line(`Added on ${dayInWords(s.addedAt)}`, 'meta')}</article>`
    );
  });

  const made = `A copy made by ${file.madeBy} on ${dayInWords(file.madeAt)}.`;
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${escapeHtml(`Stories. ${made}`)}</title><style>${CSS}</style></head><body>` +
    `<h1>Stories</h1>${line(made)}` +
    `<h2>About this copy</h2>${line(`It holds what ${file.madeBy} could read in Stories on that day.`)}` +
    `<p>What isn&#39;t in it:</p><ul>${NOT_IN_COPY.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>` +
    `${people.length > 0 ? `<h2>People</h2>${people.join('')}` : ''}` +
    `<h2>Stories</h2>${stories.join('') || line('No stories yet.')}` +
    `<script type="application/json" id="stories-data">${jsonForHtml(file)}</script></body></html>`
  );
}

/** "Stories copy 2026-12-25.html", by the phone's own date. */
export function copyFileName(madeAt: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `Stories copy ${madeAt.getFullYear()}-${two(madeAt.getMonth() + 1)}-${two(madeAt.getDate())}.html`;
}
