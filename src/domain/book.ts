import { toPlainText } from './mentions';
import { formatOccurred, occurredSortKey } from './occurred';
import type { OccurredDate } from './types';

/** A picture in the book: the picture itself as a data: address, never where it came from. */
export type BookPhoto = { src: string; caption: string };
type BookStory = {
  title: string;
  body: string;
  occurred: OccurredDate | null;
  tellerName: string;
  /** Who wrote it down, when that isn't its teller (US-MOD-05). */
  writerName?: string | null;
  photos?: BookPhoto[];
};
export type Book = {
  title: string;
  subtitle?: string;
  /** The person's photo for the cover, as a data: address. */
  face?: string;
  stories: BookStory[];
};

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** How many of a story's first words stand in for a missing title. */
const HEADING_WORDS = 6;

/**
 * A story's heading: its title, else its first few words, else its date, else "A story".
 * Titles are optional, but a book needs something to read at the top of each story.
 */
export function storyHeading(s: Pick<BookStory, 'title' | 'body' | 'occurred'>): string {
  const title = s.title.trim();
  if (title) return title;
  const words = toPlainText(s.body).split(/\s+/).filter(Boolean);
  if (words.length > HEADING_WORDS) return `${words.slice(0, HEADING_WORDS).join(' ')}…`;
  if (words.length > 0) return words.join(' ');
  const when = formatOccurred(s.occurred);
  return when ? `A story from ${when}` : 'A story';
}

/**
 * In the order things happened, as the server sorts them; stories with no date
 * yet go last (TAP-02). Those of the same date keep the order given.
 */
export function inBookOrder<T extends Pick<BookStory, 'occurred'>>(stories: T[]): T[] {
  const key = (s: T) => (s.occurred ? occurredSortKey(s.occurred) : Number.MAX_SAFE_INTEGER);
  return [...stories].sort((a, b) => key(a) - key(b));
}

/** "1974 · Told by Dad, written down by Alex", without the date or the writer when there is none to name. */
function bookMeta(s: Pick<BookStory, 'occurred' | 'tellerName' | 'writerName'>): string {
  const when = formatOccurred(s.occurred);
  // "Someone" is the server's name for an account that is closing.
  const writer = s.writerName === 'Someone' ? 'someone' : s.writerName;
  const told = `Told by ${s.tellerName}${writer ? `, written down by ${writer}` : ''}`;
  return when ? `${when} · ${told}` : told;
}

/**
 * The cover's height is fixed: on iPhone 90vh is taller than a page, which
 * split it over two. This fits Letter and A4 inside the margins the book
 * screen prints with.
 */
const CSS = `
@page { margin: 22mm 20mm; }
body { font-family: Georgia, 'Times New Roman', serif; color: #2b2622; line-height: 1.6; font-size: 14pt; }
.cover { height: 620px; display: flex; flex-direction: column; justify-content: center; text-align: center; page-break-after: always; }
.cover h1 { font-size: 34pt; font-weight: normal; margin: 0 0 8pt; }
.cover p { color: #7a6f66; margin: 0; }
.story { page-break-inside: avoid; margin: 0 0 28pt; }
.story h2 { font-size: 17pt; font-weight: normal; margin: 0 0 2pt; }
.meta { color: #5f554d; font-size: 12pt; font-style: normal; margin: 0 0 10pt; }
.story p { margin: 0 0 9pt; }
.start { page-break-inside: avoid; }
.face { width: 60mm; height: 60mm; border-radius: 50%; object-fit: cover; display: block; margin: 0 auto 10mm; }
figure { margin: 0 0 10pt; page-break-inside: avoid; text-align: center; }
figure img { max-width: 100%; max-height: 110mm; border-radius: 2mm; }
figcaption { color: #5f554d; font-size: 12pt; margin-top: 3pt; }
`;

/** Text as escaped paragraphs, one for each line that has something on it. */
export function paragraphs(text: string): string {
  return text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('');
}

/** Only a JPEG carried in the page itself: an address would be asked for with nobody signed in, or give one away. */
const isPicture = (src: string) => /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(src);

function figure({ src, caption }: BookPhoto): string {
  if (!isPicture(src)) return '';
  const words = escapeHtml(caption);
  return `<figure><img alt="${words}" src="${src}">${words ? `<figcaption>${words}</figcaption>` : ''}</figure>`;
}

/**
 * A person's stories as a printable page. Stories are printed in the order
 * given; every piece of user text is escaped.
 */
export function bookHtml(book: Book): string {
  const stories = book.stories
    .map((s) => {
      // The same order as the story's own page: the first photo, the words, the other photos.
      const [first, ...others] = (s.photos ?? []).map(figure);
      const words = paragraphs(toPlainText(s.body));
      // A story too tall for one page is broken anywhere, so its heading is kept with what comes first.
      const start = first || words.slice(0, words.indexOf('</p>') + 4);
      return (
        `<section class="story"><div class="start"><h2>${escapeHtml(storyHeading(s))}</h2>` +
        `<div class="meta">${escapeHtml(bookMeta(s))}</div>${start}</div>` +
        `${first ? words : words.slice(start.length)}${others.join('')}</section>`
      );
    })
    .join('');
  const count = `${book.stories.length} ${book.stories.length === 1 ? 'story' : 'stories'}`;
  return (
    `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>` +
    `<div class="cover">${book.face && isPicture(book.face) ? `<img class="face" alt="" src="${book.face}">` : ''}<h1>${escapeHtml(book.title)}</h1>` +
    `<p>${escapeHtml(book.subtitle ?? count)}</p></div>` +
    `${stories}</body></html>`
  );
}
