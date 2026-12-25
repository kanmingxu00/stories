import { deserialize, mentionedIds, parseBody, sanitizeDisplay, serialize, type DraftMention } from './mentions';

/**
 * Who a story is about, chosen with chips instead of "@" (D1). Saving links
 * the first place each person's name appears in the text; when it isn't there,
 * a last line says "About Dad." What the server stores and checks is the same
 * as ever: mentions in the text.
 */
export type AboutPerson = {
  profileId: string;
  /** What the text calls them, or will: what the writer calls them, or their full name in someone else's voice. */
  display: string;
  /** Other names to look for in the text (label, full name). Only for someone chosen here, never from `openBody`. */
  names?: string[];
  /** What the writer calls them ("Dad"): "my dad" in any case is linked too. Only when the writer is the teller. */
  mine?: string;
  /** Name for the added last line, if not `display`. */
  tailName?: string;
};

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const token = (display: string, id: string) => `@[${display}](p:${id})`;

/** "Dad", "Dad and Mom", "Dad, Mom and Ray". */
export const joinNames = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

// These match what comes before the name too, instead of looking behind it:
// lookbehind is new to this codebase and couldn't be tried on a phone (W 4.2).
const END = '(?![\\p{L}\\p{N}])';
const word = (name: string) => new RegExp(`(^|[^\\p{L}\\p{N}@])(${escapeRegExp(name)})${END}`, 'u');
const my = (name: string) => new RegExp(`((?:^|[^\\p{L}\\p{N}])my )(${escapeRegExp(name)})${END}`, 'iu');

/** Whether the text says this name as a whole word, in any case (dictation writes "my dad"), with or without "@". */
export function hasWord(text: string, name: string): boolean {
  const clean = name.trim();
  return clean !== '' && new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(clean)}${END}`, 'iu').test(text);
}

/** The same, but only as a name is written: "Will", or "my will", never "I will". */
export function namesPerson(text: string, name: string): boolean {
  const clean = name.trim();
  return clean !== '' && (new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(clean)}${END}`, 'u').test(text) || my(clean).test(text));
}

/** Link the first match of `re` in plain text, never inside an existing token. The words stay as written. */
function linkFirst(body: string, re: RegExp, id: string): string | null {
  let done = false;
  const out = parseBody(body)
    .map((s) => {
      if (s.type === 'mention') return token(s.display, s.profileId);
      if (done || !re.test(s.text)) return s.text;
      done = true;
      return s.text.replace(re, (_, before: string, name: string) => before + token(name, id));
    })
    .join('');
  return done ? out : null;
}

/** Editor state to stored body. Everyone in `about` ends up mentioned, exactly as the server requires. */
export function composeBody(plain: string, mentions: DraftMention[], about: AboutPerson[]): string {
  // "@Dad" typed in full, without tapping a suggestion, counts too; not where
  // the text already uses those words for someone.
  const typed = about.filter((p) => !mentions.some((m) => m.display === p.display));
  let body = serialize(plain, [...mentions, ...typed]).trim();
  if (!body) return '';
  const linked = new Set(mentionedIds(body));
  // Longest name first, so "Uncle Ray" is never taken by a shorter name.
  for (const p of [...about].sort((a, b) => b.display.length - a.display.length)) {
    if (linked.has(p.profileId)) continue;
    const ways = [...[p.display, ...(p.names ?? [])].filter(Boolean).map(word), ...(p.mine ? [my(p.mine)] : [])];
    for (const way of ways) {
      const next = linkFirst(body, way, p.profileId);
      if (!next) continue;
      body = next;
      linked.add(p.profileId);
      break;
    }
  }
  const left = about.filter((p, i) => !linked.has(p.profileId) && about.findIndex((o) => o.profileId === p.profileId) === i);
  if (left.length === 0) return body;
  return `${body}\n\nAbout ${joinNames(left.map((p) => token(p.tailName ?? p.display, p.profileId)))}.`;
}

const TOKEN = '@\\[[^\\]\\n]+\\]\\(p:[A-Za-z0-9_-]+\\)';
const LAST_LINE = new RegExp(`\\n\\nAbout (${TOKEN}(?:, ${TOKEN})*(?: and ${TOKEN})?)\\.$`);

/**
 * Stored body to editor state. Never lossy: a simpler view is used only if it
 * composes back to exactly the same body. `teller` is never in `about`: the
 * composer leaves whoever tells it out, so their name must stay in the text.
 */
export function openBody(body: string, teller?: string | null): { plain: string; mentions: DraftMention[]; about: AboutPerson[] } {
  const tail = LAST_LINE.exec(body);
  const main = tail ? body.slice(0, tail.index) : body;
  const people = (text: string): AboutPerson[] =>
    parseBody(text).flatMap((s) => (s.type === 'mention' && s.profileId !== teller ? [{ profileId: s.profileId, display: s.display }] : []));
  const once = (list: AboutPerson[]) => list.filter((p, i) => list.findIndex((o) => o.profileId === p.profileId) === i);
  const last = tail ? once(people(tail[1])) : [];
  const words = parseBody(main)
    .map((s) => (s.type === 'text' ? s.text : s.display))
    .join('');
  const views = [
    { plain: words, mentions: [] as DraftMention[], about: once([...people(main), ...last]) },
    { ...deserialize(main), about: last },
  ];
  return views.find((v) => composeBody(v.plain, v.mentions, v.about) === body) ?? { ...deserialize(body), about: [] };
}

/** A name as it can be written into the text; never empty. */
export const cleanName = (name: string) => sanitizeDisplay(name) || 'Someone';
