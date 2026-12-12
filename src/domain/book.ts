import { toPlainText } from './mentions';
import { formatOccurred } from './occurred';
import type { OccurredDate } from './types';

export type BookStory = { title: string; body: string; occurred: OccurredDate; tellerName: string };
export type Book = { title: string; subtitle?: string; stories: BookStory[] };

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const CSS = `
@page { margin: 22mm 20mm; }
body { font-family: Georgia, 'Times New Roman', serif; color: #2b2622; line-height: 1.6; font-size: 12pt; }
.cover { height: 90vh; display: flex; flex-direction: column; justify-content: center; text-align: center; page-break-after: always; }
.cover h1 { font-size: 34pt; font-weight: normal; margin: 0 0 8pt; }
.cover p { color: #7a6f66; margin: 0; }
.story { page-break-inside: avoid; margin: 0 0 28pt; }
.story h2 { font-size: 17pt; font-weight: normal; margin: 0 0 2pt; }
.meta { color: #7a6f66; font-size: 10pt; font-style: italic; margin: 0 0 10pt; }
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
        `<section class="story"><h2>${escapeHtml(s.title)}</h2>` +
        `<div class="meta">${escapeHtml(formatOccurred(s.occurred))} · Told by ${escapeHtml(s.tellerName)}</div>` +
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
