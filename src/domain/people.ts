import { deserialize, foldName, mentionedIds, NAME_END, namePattern, parseBody, sanitizeDisplay, serialize, type DraftMention } from './mentions';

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
  /** Other names to look for in the text (label, full name). Never from `openBody`: opening and saving a story adds no links. */
  names?: string[];
  /** What the writer calls them ("Dad"): "my dad" in any case is linked too. Only when the writer is the teller. */
  mine?: string;
  /** Name for the added last line, if not `display`. */
  tailName?: string;
  /** From `openBody`: the story itself calls them `display`, rather than only its last line. */
  inText?: boolean;
};

const token = (display: string, id: string) => `@[${display}](p:${id})`;

/** "Dad", "Dad and Mom", "Dad, Mom and Ray". */
export const joinNames = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

// What comes before a name is matched too, instead of looking behind it:
// lookbehind is new to this codebase and couldn't be tried on a phone (W 4.2).
// The heart in "❤️Dad" ends in a mark of its own, which is no letter.
const BEFORE = '(^|[^\\p{L}\\p{N}\\p{M}@]|\\uFE0F)';

/** Whether the text says this name as a whole word, in any case (dictation writes "my dad"), with or without "@". */
export function hasWord(text: string, name: string): boolean {
  const clean = name.trim();
  return clean !== '' && new RegExp(`${BEFORE}@?${namePattern(clean)}${NAME_END}`, 'iu').test(text);
}

const MY = /(?:^|[^\p{L}\p{N}\p{M}])my $/iu;

/** The same, but only as a name is written: "Will", or "my will", never "I will". */
export function namesPerson(text: string, name: string): boolean {
  const clean = name.trim();
  if (clean === '') return false;
  return (
    new RegExp(`${BEFORE}@?${namePattern(clean)}${NAME_END}`, 'u').test(text) ||
    new RegExp(`(?:^|[^\\p{L}\\p{N}\\p{M}])my ${namePattern(clean)}${NAME_END}`, 'iu').test(text)
  );
}

const RELATIONS = new Set(
  (
    'dad daddy mom mommy mum mummy mama mamma papa pop pops father mother grandma grandpa grandmother grandfather granny gran ' +
    'grandad granddad grampa gramps nana nan nanna nonna nonno abuela abuelo oma opa aunt auntie aunty uncle tia tio cousin ' +
    'sister brother son daughter grandson granddaughter nephew niece husband wife godmother godfather stepmom stepdad ' +
    'mr mrs ms miss dr coach pastor'
  ).split(' '),
);
/** Whether this is what someone is to the writer ("Dad", "Aunt Lou"), not only a name. */
export const saysRelation = (name: string) =>
  foldName(name)
    .toLowerCase()
    .normalize('NFD')
    .split(/[^\p{L}\p{M}]+/u)
    .some((w) => RELATIONS.has(w.replace(/\p{M}/gu, '')));

/** A place in the text where someone's name is. `part`: which stretch of plain text; `start` is at the "@", if there is one. */
type Place = { part: number; start: number; end: number; at: boolean; my: boolean; said: string };

function placesOf(texts: (string | null)[], name: string): Place[] {
  const re = new RegExp(`${BEFORE}(@?)(${namePattern(name)})${NAME_END}`, 'giu');
  return texts.flatMap((text, part) =>
    text === null
      ? []
      : [...text.matchAll(re)].map((m) => {
          const start = m.index + m[1].length;
          return { part, start, end: m.index + m[0].length, at: m[2] !== '', my: MY.test(text.slice(0, start)), said: m[3] };
        }),
  );
}

/** Editor state to stored body. Everyone in `about` ends up mentioned, exactly as the server requires. */
export function composeBody(plain: string, mentions: DraftMention[], about: AboutPerson[]): string {
  const base = serialize(plain, mentions).trim();
  if (!base) return '';
  const people = about.filter((p, i) => about.findIndex((o) => o.profileId === p.profileId) === i);
  const parts = parseBody(base);
  // Never looked for inside someone already linked.
  const texts = parts.map((s) => (s.type === 'text' ? s.text : null));
  const linked = new Set(mentionedIds(base));
  const taken: (Place & { id: string })[] = [];
  const overlap = (a: Place, b: Place) => a.part === b.part && a.start < b.end && b.start < a.end;

  const namesOf = (p: AboutPerson) => [...new Set([p.display, ...(p.names ?? []), ...(p.mine ? [p.mine] : [])])].filter(Boolean);
  const found = people.map((p) => new Map(namesOf(p).map((name) => [name, placesOf(texts, name)] as const)));
  /** "Walter" is not named by "Walter Rivera", when that is someone else. */
  const someoneElses = (i: number, place: Place) =>
    found.some((names, j) => j !== i && [...names.values()].flat().some((o) => overlap(o, place) && o.end - o.start > place.end - place.start));
  const free = (i: number, name: string) =>
    (found[i].get(name) ?? []).filter((place) => !taken.some((t) => overlap(t, place)) && !someoneElses(i, place));
  const link = (place: Place, id: string) => {
    taken.push({ ...place, id });
    linked.add(id);
  };

  // "@Dad" typed in full, without tapping a suggestion, counts too, each time;
  // not where the text already uses those words for someone. When two people
  // share a name, each place is the next one's (REL-2).
  const typed = people.map((p, i) => ({ p, i })).filter(({ p }) => !mentions.some((m) => m.display === p.display));
  const ats = typed
    .flatMap(({ p, i }) => namesOf(p).flatMap((name) => free(i, name).filter((x) => x.at)).map((place) => ({ place, id: p.profileId })))
    .sort((a, b) => a.place.part - b.place.part || a.place.start - b.place.start || b.place.end - a.place.end);
  for (const { place } of ats) {
    if (taken.some((t) => overlap(t, place))) continue;
    const theirs = ats.filter((o) => o.place.part === place.part && o.place.start === place.start && o.place.end === place.end);
    link(place, (theirs.find((o) => !linked.has(o.id)) ?? theirs[theirs.length - 1]).id);
  }

  // Then the first place each one's name appears: as they are called, by
  // another of their names (the longest first), and last as "my dad".
  const exactly = (name: string) => (x: Place) => !x.at && foldName(x.said) === foldName(name);
  const rounds: ((p: AboutPerson, i: number) => Place | undefined)[] = [
    (p, i) => free(i, p.display).find(exactly(p.display)),
    (p, i) =>
      [...(p.names ?? [])]
        .sort((a, b) => b.length - a.length)
        .map((name) => free(i, name).find(exactly(name)))
        .find(Boolean),
    (p, i) => (p.mine ? free(i, p.mine).find((x) => x.my && !x.at) : undefined),
  ];
  for (const round of rounds) {
    people.forEach((p, i) => {
      const place = linked.has(p.profileId) ? undefined : round(p, i);
      if (place) link(place, p.profileId);
    });
  }

  const body = parts
    .map((s, part) => {
      if (s.type === 'mention') return token(s.display, s.profileId);
      let out = '';
      let last = 0;
      for (const t of taken.filter((x) => x.part === part).sort((a, b) => a.start - b.start)) {
        out += s.text.slice(last, t.start) + token(t.said, t.id);
        last = t.end;
      }
      return out + s.text.slice(last);
    })
    .join('');
  const left = people.filter((p) => !linked.has(p.profileId)).map((p) => ({ id: p.profileId, name: p.tailName ?? p.display }));
  if (left.length === 0) return body;
  // "About Walter Rivera Jr." has its full stop already.
  const stop = left[left.length - 1].name.endsWith('.') ? '' : '.';
  return `${body}\n\nAbout ${joinNames(left.map((p) => token(p.name, p.id)))}${stop}`;
}

const TOKEN = '@\\[[^\\]\\n]+\\]\\(p:[A-Za-z0-9_-]+\\)';
const LAST_LINE = new RegExp(`\\n\\nAbout (${TOKEN}(?:, ${TOKEN})*(?: and ${TOKEN})?)\\.?$`);

/**
 * Stored body to editor state. Never lossy: a simpler view is used only if it
 * composes back to exactly the same body. `teller` is never in `about`: the
 * composer leaves whoever tells it out, so their name must stay in the text.
 */
export function openBody(body: string, teller?: string | null): { plain: string; mentions: DraftMention[]; about: AboutPerson[] } {
  const tail = LAST_LINE.exec(body);
  const main = tail ? body.slice(0, tail.index) : body;
  const people = (text: string, inText?: true): AboutPerson[] =>
    parseBody(text).flatMap((s) =>
      s.type === 'mention' && s.profileId !== teller ? [{ profileId: s.profileId, display: s.display, ...(inText ? { inText } : {}) }] : [],
    );
  const once = (list: AboutPerson[]) => list.filter((p, i) => list.findIndex((o) => o.profileId === p.profileId) === i);
  const last = tail ? once(people(tail[1])) : [];
  const words = parseBody(main)
    .map((s) => (s.type === 'text' ? s.text : s.display))
    .join('');
  const views = [
    { plain: words, mentions: [] as DraftMention[], about: once([...people(main, true), ...last]) },
    { ...deserialize(main), about: last },
  ];
  return views.find((v) => composeBody(v.plain, v.mentions, v.about) === body) ?? { ...deserialize(body), about: [] };
}

/** A name as it can be written into the text; never empty. */
export const cleanName = (name: string) => sanitizeDisplay(name) || 'Someone';
