import type { ProfileId } from './types';

/**
 * Stored bodies embed mentions as `@[Display text](p:profileId)`. The display
 * text is what the writer chose, so a story told in Dad's voice can say
 * "@Mom" while the profile is named "June Rivera".
 *
 * The editor works on plain text ("@Mom") plus a list of picked mentions and
 * converts with `serialize` / `deserialize`.
 */

export type DraftMention = { profileId: ProfileId; display: string };

export type BodySegment =
  | { type: 'text'; text: string }
  | { type: 'mention'; profileId: ProfileId; display: string };

const TOKEN = /@\[([^\]\n]+)\]\(p:([A-Za-z0-9_-]+)\)/g;

export function parseBody(body: string): BodySegment[] {
  const segments: BodySegment[] = [];
  let last = 0;
  for (const match of body.matchAll(TOKEN)) {
    const start = match.index ?? 0;
    if (start > last) segments.push({ type: 'text', text: body.slice(last, start) });
    segments.push({ type: 'mention', display: match[1], profileId: match[2] });
    last = start + match[0].length;
  }
  if (last < body.length) segments.push({ type: 'text', text: body.slice(last) });
  return segments;
}

export function mentionedIds(body: string): ProfileId[] {
  const ids: ProfileId[] = [];
  for (const seg of parseBody(body)) {
    if (seg.type === 'mention' && !ids.includes(seg.profileId)) ids.push(seg.profileId);
  }
  return ids;
}

export function toPlainText(body: string): string {
  return parseBody(body)
    .map((s) => (s.type === 'text' ? s.text : s.display))
    .join('');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Strip characters that would break the token format. */
export function sanitizeDisplay(display: string): string {
  return display.replace(/[[\]()\n@]/g, '').trim();
}

/**
 * Convert editor text to a stored body. Each `@display` that still appears in
 * the text (and isn't the prefix of a longer word) becomes a token. Mentions
 * whose text was deleted are dropped. Longer displays win over shorter ones.
 */
export function serialize(plain: string, mentions: DraftMention[]): string {
  const sorted = [...mentions].sort((a, b) => b.display.length - a.display.length);
  if (sorted.length === 0) return plain;
  const byDisplay = new Map<string, DraftMention>();
  for (const m of sorted) if (!byDisplay.has(m.display)) byDisplay.set(m.display, m);
  const pattern = new RegExp(
    `@(${[...byDisplay.keys()].map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`,
    'gu',
  );
  return plain.replace(pattern, (_, display: string) => {
    const m = byDisplay.get(display)!;
    return `@[${m.display}](p:${m.profileId})`;
  });
}

export function deserialize(body: string): { plain: string; mentions: DraftMention[] } {
  const mentions: DraftMention[] = [];
  let plain = '';
  for (const seg of parseBody(body)) {
    if (seg.type === 'text') {
      plain += seg.text;
    } else {
      plain += `@${seg.display}`;
      if (!mentions.some((m) => m.profileId === seg.profileId && m.display === seg.display)) {
        mentions.push({ profileId: seg.profileId, display: seg.display });
      }
    }
  }
  return { plain, mentions };
}

/**
 * If the cursor is inside an `@query` being typed, return the query and where
 * the `@` sits. `@` must start the text or follow whitespace.
 */
export function activeMentionQuery(
  plain: string,
  cursor: number,
): { query: string; start: number } | null {
  const before = plain.slice(0, cursor);
  const at = before.lastIndexOf('@');
  if (at < 0) return null;
  if (at > 0 && !/\s/.test(before[at - 1])) return null;
  const query = before.slice(at + 1);
  if (query.length > 30 || /[\n@[\]()]/.test(query) || /\s{2}/.test(query)) return null;
  // Allow up to three words so "@Uncle Ray" can be typed before picking.
  if (query.split(' ').length > 3) return null;
  return { query, start: at };
}

/** Replace the `@query` at `start..cursor` with `@display ` and return new text + cursor. */
export function insertMention(
  plain: string,
  start: number,
  cursor: number,
  display: string,
): { plain: string; cursor: number } {
  const insert = `@${display} `;
  const next = plain.slice(0, start) + insert + plain.slice(cursor).replace(/^ /, '');
  return { plain: next, cursor: start + insert.length };
}
