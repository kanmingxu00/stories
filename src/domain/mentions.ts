type ProfileId = string;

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

const APOSTROPHES = /['‘’ʼ]/g;
/** A name for comparing: iPhones type ’ where someone else typed ', and "é" can be one character or two. */
export const foldName = (name: string) => name.normalize('NFC').replace(APOSTROPHES, "'");
/** Matches a name however its apostrophes and accents were typed. */
export const namePattern = (name: string): string =>
  [...foldName(name)]
    .map((c) => {
      if (c === "'") return "['‘’ʼ]";
      const apart = c.normalize('NFD');
      return apart === c ? escapeRegExp(c) : `(?:${c}|${apart})`;
    })
    .join('');
/** After a name: not in the middle of a longer word. */
export const NAME_END = '(?![\\p{L}\\p{N}\\p{M}])';

/** Strip characters that would break the token format. */
export function sanitizeDisplay(display: string): string {
  return display.replace(/[[\]()\n@]/g, '').trim();
}

/** Every "@display" in the text, in order. Longer displays win over shorter ones; never inside a longer word. */
function occurrences(plain: string, mentions: DraftMention[]): { start: number; display: string }[] {
  const displays = [...new Set(mentions.map((m) => m.display))].sort((a, b) => b.length - a.length);
  if (displays.length === 0) return [];
  const pattern = new RegExp(`@(${displays.map(escapeRegExp).join('|')})${NAME_END}`, 'gu');
  return [...plain.matchAll(pattern)].map((m) => ({ start: m.index ?? 0, display: m[1] }));
}

/**
 * Convert editor text to a stored body. Each `@display` that still appears in
 * the text (and isn't the prefix of a longer word) becomes a token. Mentions
 * whose text was deleted are dropped. When two people share a display, the
 * k-th place it appears belongs to the k-th entry (REL-2); `followEdit` keeps
 * the entries in step with the text.
 */
export function serialize(plain: string, mentions: DraftMention[]): string {
  const seen = new Map<string, number>();
  let body = '';
  let last = 0;
  for (const { start, display } of occurrences(plain, mentions)) {
    const entries = mentions.filter((m) => m.display === display);
    const k = seen.get(display) ?? 0;
    seen.set(display, k + 1);
    const m = entries[Math.min(k, entries.length - 1)];
    body += `${plain.slice(last, start)}@[${display}](p:${m.profileId})`;
    last = start + 1 + display.length;
  }
  return body + plain.slice(last);
}

/** Displays that mean more than one person. */
const shared = (mentions: DraftMention[]) =>
  new Set(mentions.filter((m) => mentions.some((o) => o.display === m.display && o.profileId !== m.profileId)).map((m) => m.display));

/**
 * The entries after the text changed from `before` to `after`. Only matters
 * when two people share a display: the one whose words were deleted is dropped,
 * and the others stay who they were. `cursor` is where it was before the edit
 * (the end of any selection): it tells which of two equal names was deleted.
 */
export function followEdit(before: string, after: string, mentions: DraftMention[], cursor?: number): DraftMention[] {
  const both = shared(mentions);
  if (both.size === 0 || before === after) return mentions;
  const most = Math.min(before.length, after.length);
  let suffix = 0;
  if (cursor !== undefined && after.endsWith(before.slice(cursor))) suffix = Math.min(before.length - cursor, most);
  let prefix = 0;
  while (prefix < most - suffix && before[prefix] === after[prefix]) prefix += 1;
  while (suffix < most - prefix && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix += 1;
  const was = occurrences(before, mentions);
  const now = occurrences(after, mentions);
  let next = mentions;
  for (const display of both) {
    const entries = mentions.filter((m) => m.display === display);
    const old = was.filter((o) => o.display === display);
    const places = now.filter((o) => o.display === display);
    // Cut out altogether, or put back: remember who they were.
    if (old.length === 0 || places.length === 0) continue;
    const found = places.map(({ start }) => {
      const at =
        start + 1 + display.length <= prefix ? start : start >= after.length - suffix ? start - after.length + before.length : -1;
      const k = old.findIndex((o) => o.start === at);
      return k < 0 ? undefined : entries[Math.min(k, entries.length - 1)];
    });
    // Typed by hand since: whoever is named just before it, or after it.
    const kept = found.map((m, i) => m ?? found.slice(0, i).reverse().find(Boolean) ?? found.slice(i).find(Boolean) ?? entries[0]);
    next = [...next.filter((m) => m.display !== display), ...kept];
  }
  return next;
}

/** Take someone out of the text: their "@Dad" becomes "Dad". */
export function unlink(plain: string, mentions: DraftMention[], profileId: ProfileId): { plain: string; mentions: DraftMention[] } {
  const seen = new Map<string, number>();
  const both = shared(mentions);
  let text = '';
  let last = 0;
  for (const { start, display } of occurrences(plain, mentions)) {
    const entries = mentions.filter((m) => m.display === display);
    const k = seen.get(display) ?? 0;
    seen.set(display, k + 1);
    if (entries[both.has(display) ? Math.min(k, entries.length - 1) : 0].profileId !== profileId) continue;
    text += plain.slice(last, start);
    last = start + 1;
  }
  return { plain: text + plain.slice(last), mentions: mentions.filter((m) => m.profileId !== profileId) };
}

/** A display shared by two people gets one entry for each place it appears, in order; any other gets one. */
export function deserialize(body: string): { plain: string; mentions: DraftMention[] } {
  const all: DraftMention[] = [];
  let plain = '';
  for (const seg of parseBody(body)) {
    if (seg.type === 'text') {
      plain += seg.text;
    } else {
      plain += `@${seg.display}`;
      all.push({ profileId: seg.profileId, display: seg.display });
    }
  }
  const both = shared(all);
  const mentions = all.filter((m, i) => both.has(m.display) || all.findIndex((o) => o.display === m.display) === i);
  return { plain, mentions };
}

/** Where a name being typed is over: at the end of a sentence, a comma, or the "’s" of "Ray’s hat". */
function nameEnd(query: string): number {
  for (const m of query.matchAll(/[.,!?;:…"”]|['‘’ʼ](?=s(?![\p{L}\p{N}])|\s|$)/gu)) {
    // "Dr. Smith", "J. R." and "Ray Jr." go on.
    if (m[0] === '.' && /(?:^|\s)(?:\p{L}|dr|mr|mrs|ms|st|jr|sr|rev|fr)$/iu.test(query.slice(0, m.index))) continue;
    return m.index;
  }
  return query.length;
}

/** How much of `text`, from its start, is one of these names, whole; 0 if none of it. The longest counts. */
export const nameAtStart = (text: string, names: string[]): number =>
  Math.max(0, ...names.map((name) => (name ? (new RegExp(`^${namePattern(name)}${NAME_END}`, 'iu').exec(text)?.[0].length ?? 0) : 0)));

/**
 * If the cursor is inside an `@query` being typed, return the query and where
 * the `@` sits. `@` must start the text or follow whitespace. A name somebody
 * already has, followed by anything but a letter, is finished: the words after
 * "@Dad" are the story, not a longer name (REL-8, NEW-2). If they are `chosen`
 * there is nothing left to ask; if only `known`, the query is just their name,
 * and `picked`: never offer to add it as a new person. A longer known name that
 * goes on matching is `picked` too.
 */
export function activeMentionQuery(
  plain: string,
  cursor: number,
  chosen: string[] = [],
  known: string[] = [],
): { query: string; start: number; picked?: boolean } | null {
  const before = plain.slice(0, cursor);
  const at = before.lastIndexOf('@');
  if (at < 0) return null;
  if (at > 0 && !/\s/.test(before[at - 1])) return null;
  const query = before.slice(at + 1);
  if (query.length > 30 || /[\n@[\]()]/.test(query) || /\s{2}/.test(query)) return null;
  // Allow up to three words so "@Uncle Ray" can be typed before picking.
  if (query.split(' ').length > 3) return null;
  const typed = foldName(query).toLowerCase();
  const theirs = nameAtStart(query, known);
  const done = nameAtStart(query, chosen);
  if (!theirs && !done) {
    const end = nameEnd(query);
    return end === 0 && query !== '' ? null : { query: query.slice(0, end), start: at };
  }
  if (known.some((name) => foldName(name).length > typed.trimEnd().length && foldName(name).toLowerCase().startsWith(typed)))
    return { query, start: at, picked: true };
  return theirs > done ? { query: query.slice(0, theirs), start: at, picked: true } : null;
}

/**
 * Replace the `@query` that was being typed with the name, without the "@".
 * Null when it is no longer there: the answer may come after more typing
 * (REL-4). `end` is just after the name and the space that follows it.
 */
export function replaceQuery(plain: string, at: { start: number; query: string }, name: string): { plain: string; end: number } | null {
  const stop = at.start + 1 + at.query.length;
  if (plain.slice(at.start, stop) !== `@${at.query}`) return null;
  const rest = plain.slice(stop);
  if (/^[\p{L}\p{N}]/u.test(rest)) return null;
  // A space of its own only at the end, or where words follow at once.
  const gap = rest === '' || /\s$/.test(at.query) ? ' ' : '';
  const next = `${plain.slice(0, at.start)}${name}${gap}${rest}`;
  return { plain: next, end: at.start + name.length + 1 };
}
