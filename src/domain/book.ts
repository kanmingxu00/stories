import { toPlainText } from './mentions';
import { formatOccurred } from './occurred';
import type { OccurredDate } from './types';

export type BookStory = { title: string; body: string; occurred: OccurredDate | null; tellerName: string };
export type Book = { title: string; subtitle?: string; stories: BookStory[] };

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
 * Stories with no date yet go after the dated ones; each group keeps the order
 * given (the server's "when it happened" order already does this, TAP-02).
 */
export function inBookOrder<T extends Pick<BookStory, 'occurred'>>(stories: T[]): T[] {
  return [...stories.filter((s) => s.occurred != null), ...stories.filter((s) => s.occurred == null)];
}

/** "1974 · Told by Alex", or "Told by Alex" with no date yet. */
function bookMeta(s: Pick<BookStory, 'occurred' | 'tellerName'>): string {
  const when = formatOccurred(s.occurred);
  return when ? `${when} · Told by ${s.tellerName}` : `Told by ${s.tellerName}`;
}

const CSS = `
@page { margin: 22mm 20mm; }
body { font-family: Georgia, 'Times New Roman', serif; color: #2b2622; line-height: 1.6; font-size: 12pt; }
.cover { height: 90vh; display: flex; flex-direction: column; justify-content: center; text-align: center; page-break-after: always; }
.cover h1 { font-size: 34pt; font-weight: normal; margin: 0 0 8pt; }
.cover p { color: #7a6f66; margin: 0; }
.story { page-break-inside: avoid; margin: 0 0 28pt; }
.story h2 { font-size: 17pt; font-weight: normal; margin: 0 0 2pt; }
.meta { color: #5f554d; font-size: 12pt; font-style: normal; margin: 0 0 10pt; }
.story p { margin: 0 0 9pt; }
`;

/**
 * A person's stories as a printable page. Stories are printed in the order
 * given; every piece of user text is escaped.
 */
export function bookHtml(book: Book): string {
  const stories = book.stories
    .map((s) => {
      const paragraphs = toPlainText(s.body)
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join('');
      return (
        `<section class="story"><h2>${escapeHtml(storyHeading(s))}</h2>` +
        `<div class="meta">${escapeHtml(bookMeta(s))}</div>` +
        `${paragraphs}</section>`
      );
    })
    .join('');
  const count = `${book.stories.length} ${book.stories.length === 1 ? 'story' : 'stories'}`;
  return (
    `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>` +
    `<div class="cover"><h1>${escapeHtml(book.title)}</h1>` +
    `<p>${escapeHtml(book.subtitle ?? count)}</p></div>` +
    `${stories}</body></html>`
  );
}
