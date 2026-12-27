import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mentionedIds } from '../mentions';
import { composeBody, hasWord, openBody, saysRelation, type AboutPerson } from '../people';

const DAD: AboutPerson = { profileId: 'd', display: 'Dad' };
const GRAN: AboutPerson = { profileId: 'g', display: 'Grandma', names: ['June Rivera'] };
const RAY: AboutPerson = { profileId: 'r', display: 'Uncle Ray' };
/** Chosen by the writer, who calls him Dad. */
const MINE: AboutPerson = { ...DAD, names: ['Walter Rivera'], mine: 'Dad' };
const compose = (plain: string, ...about: AboutPerson[]) => composeBody(plain, [], about);
const again = (body: string, teller?: string) => {
  const o = openBody(body, teller);
  return composeBody(o.plain, o.mentions, o.about);
};

describe('composeBody: everyone chosen ends up in the text', () => {
  it.each([
    ["Dad taught me. Dad's hat", [DAD], "@[Dad](p:d) taught me. Dad's hat"],
    ["Dad's hat", [DAD], "@[Dad](p:d)'s hat"],
    ['June Rivera sang', [GRAN], '@[June Rivera](p:g) sang'],
    ['“Dad,” I said', [DAD], '“@[Dad](p:d),” I said'],
    ['Éric et Dad', [DAD], 'Éric et @[Dad](p:d)'],
  ])('US-A11Y-05: links the first place the name appears: %s', (plain, about, body) => {
    expect(compose(plain, ...about)).toBe(body);
  });

  it('US-A11Y-05: says who it is about when the name is not there', () => {
    expect(compose('He whistled.', DAD)).toBe('He whistled.\n\nAbout @[Dad](p:d).');
    expect(compose('He', DAD, GRAN, RAY)).toBe('He\n\nAbout @[Dad](p:d), @[Grandma](p:g) and @[Uncle Ray](p:r).');
    expect(compose('Granddad and Daddy', DAD)).toBe('Granddad and Daddy\n\nAbout @[Dad](p:d).');
    expect(compose('He whistled', { profileId: 'd', display: 'dad', tailName: 'Dad' })).toBe('He whistled\n\nAbout @[Dad](p:d).');
  });

  it('nothing written is nothing to save', () => expect(compose('  ', DAD)).toBe(''));

  it('US-A11Y-05: links "my dad" as spoken, and never another word that looks like the name', () => {
    expect(compose('my dad taught me', MINE)).toBe('my @[dad](p:d) taught me');
    expect(compose('My DAD taught me', MINE)).toBe('My @[DAD](p:d) taught me');
    expect(compose('Amy dad', MINE)).toBe('Amy dad\n\nAbout @[Dad](p:d).');
    expect(compose('her dad left', MINE)).toBe('her dad left\n\nAbout @[Dad](p:d).');
    expect(compose('I will go', { profileId: 'w', display: 'Will', mine: 'Will' })).toBe('I will go\n\nAbout @[Will](p:w).');
  });

  it('US-MENTION-01: "@Dad" typed in full counts, and so does one picked before', () => {
    expect(compose('@Dad typed by hand', MINE)).toBe('@[Dad](p:d) typed by hand');
    expect(composeBody('@Dad woke me', [{ profileId: 'd', display: 'Dad' }], [DAD])).toBe('@[Dad](p:d) woke me');
  });

  it('US-MENTION-01: a longer name is not taken by a shorter one', () => {
    expect(compose("Dad's Uncle Ray and Ray", { profileId: 'x', display: 'Ray' }, RAY)).toBe("Dad's @[Uncle Ray](p:r) and @[Ray](p:x)");
  });

  it('US-MENTION-01: two people called the same are both in the story', () => {
    const [june, rosa] = [{ profileId: 'j', display: 'Grandma' }, { profileId: 'o', display: 'Grandma' }];
    expect(compose('Grandma met Grandma', june, rosa)).toBe('@[Grandma](p:j) met @[Grandma](p:o)');
    expect(compose('@Grandma met @Grandma', june, rosa)).toBe('@[Grandma](p:j) met @[Grandma](p:o)');
    expect(mentionedIds(compose('Grandma sang', june, rosa))).toEqual(['j', 'o']);
  });

  it('US-MENTION-01: choosing someone never takes over words that already mean someone else', () => {
    const saved = [{ profileId: 'a', display: 'Mom' }];
    const body = composeBody('@Mom and @Mom', saved, [{ profileId: 'b', display: 'Mom' }]);
    expect(body).toBe('@[Mom](p:a) and @[Mom](p:a)\n\nAbout @[Mom](p:b).');
  });
});

describe('US-MENTION-01: whose name is whose', () => {
  const WALTER: AboutPerson = { profileId: 'jr', display: 'Walter', names: ['Walter'] };
  it('US-MENTION-01: a shorter name never takes part of someone else\'s longer one', () => {
    const body = '@[Walter Rivera](p:d) was stern. @[Walter](p:jr) laughed.';
    expect(compose('Walter Rivera was stern. Walter laughed.', MINE, WALTER)).toBe(body);
    expect(compose('Walter Rivera was stern. Walter laughed.', WALTER, MINE)).toBe(body);
    expect(compose('@Walter Rivera was stern. @Walter laughed.', WALTER, MINE)).toBe(body);
    expect(compose('Walter Rivera was stern.', WALTER, MINE)).toBe('@[Walter Rivera](p:d) was stern.\n\nAbout @[Walter](p:jr).');
    // Alone, he may be called by his first name before his last.
    expect(compose('Walter Rivera sang.', WALTER)).toBe('@[Walter](p:jr) Rivera sang.');
  });

  it('US-MENTION-01: two people called the same are linked in the order they were picked', () => {
    const [june, rosa] = [{ profileId: 'j', display: 'Grandma' }, { profileId: 'o', display: 'Grandma' }];
    expect(compose('Grandma met Grandma', rosa, june)).toBe('@[Grandma](p:o) met @[Grandma](p:j)');
  });

  const O = (name: string): AboutPerson => ({ profileId: 'o', display: name, names: [name] });
  it.each([
    ['O’Brien sang.', "O'Brien", '@[O’Brien](p:o) sang.'],
    ["O'Brien sang.", 'O’Brien', "@[O'Brien](p:o) sang."],
    ['Jose\u0301 sang.', 'Jos\u00e9', '@[Jose\u0301](p:o) sang.'],
    ['Jos\u00e9 sang.', 'Jose\u0301', '@[Jos\u00e9](p:o) sang.'],
    ['Jose\u0301 sang.', 'Jose', 'Jose\u0301 sang.\n\nAbout @[Jose](p:o).'],
    ['❤️Dad sang.', 'Dad', '❤️@[Dad](p:o) sang.'],
    ['Bob (Uncle) sang.', 'Bob (Uncle)', '@[Bob (Uncle)](p:o) sang.'],
  ])('US-A11Y-05: however it was typed, the words stay as written: %s for %s', (plain, name, body) => {
    expect(compose(plain, O(name))).toBe(body);
    expect(again(body)).toBe(body);
  });

  it('US-A11Y-05: a typed "@dad" in any case is him, and leaves no "@" behind', () => {
    expect(compose('@dad taught me. @dad!', MINE)).toBe('@[dad](p:d) taught me. @[dad](p:d)!');
  });

  it('US-A11Y-05: the last line never ends in two full stops, and opens again', () => {
    const body = 'He sang.\n\nAbout @[Walter Rivera Jr.](p:o)';
    expect(compose('He sang.', O('Walter Rivera Jr.'))).toBe(body);
    expect(openBody(body).plain).toBe('He sang.');
    expect(again(body)).toBe(body);
  });

  it('US-GHOST-03: tells what someone is to the writer from a name', () => {
    for (const name of ['Dad', 'Aunt Lou', 'grandma June', "Sam's mom", 'Tía Rosa']) expect(saysRelation(name)).toBe(true);
    for (const name of ['Walter Rivera', 'Will', 'Joy', 'Dadier Popov']) expect(saysRelation(name)).toBe(false);
  });
});

describe('openBody: the reverse, never lossy', () => {
  it.each([
    '@[Dad](p:d) woke me',
    'He.\n\nAbout @[Dad](p:d).',
    'Dad and @[Dad](p:d) x',
    '@[Dad](p:d) @[Dad](p:d)',
    '@[my girl](p:a) and @[Mom](p:g)\n\nAbout @[Dad](p:d).',
    'No one',
    'Dad.\n\nAbout @[Dad](p:d).',
    'a\n\nAbout @[Dad](p:d) and @[Dad](p:x).',
    'My @[dad](p:d) and Dad',
    '@[Dad](p:a) and @[Dad](p:b)',
    '@[Mom](p:a), @[Mom](p:b) and @[Mom](p:a) again',
    '@[Mom](p:a) called @[Mom](p:b)',
  ])('US-VERSION-01: %s', (body) => expect(again(body)).toBe(body));

  it('US-VERSION-01: every story in the seed opens and saves unchanged', () => {
    const seed = readFileSync(join(process.cwd(), 'supabase/seed.sql'), 'utf8');
    const bodies = [...seed.matchAll(/format\('((?:[^']|'')*%s(?:[^']|'')*)', (format\(m, .*?\))\),\n/g)].map(([, text, args]) => {
      const names = [...args.matchAll(/format\(m, '([^']+)', (\w+)\)/g)];
      let i = 0;
      return text.replaceAll("''", "'").replace(/%s/g, () => `@[${names[i][1]}](p:${names[i++][2]})`);
    });
    expect(bodies.length).toBeGreaterThanOrEqual(6);
    for (const body of bodies) expect(again(body)).toBe(body);
  });

  it('US-VERSION-01: shows plain words when it can, and "@Dad" when it must', () => {
    expect(openBody('@[Dad](p:d) woke me')).toEqual({ plain: 'Dad woke me', mentions: [], about: [{ ...DAD, inText: true }] });
    expect(openBody('He.\n\nAbout @[Dad](p:d).')).toEqual({ plain: 'He.', mentions: [], about: [DAD] });
    expect(openBody('Dad and @[Dad](p:d)').plain).toBe('Dad and @Dad');
  });

  it('US-VERSION-01: someone telling the story who is named in it stays in it', () => {
    const body = '@[Dad](p:d) and @[me](p:self) fished';
    expect(openBody(body, 'self').about.map((p) => p.profileId)).not.toContain('self');
    expect(again(body, 'self')).toBe(body);
  });
});

describe('hasWord', () => {
  it('US-A11Y-05: finds a whole name in any case, with or without @', () => {
    expect(hasWord('my dad and I', 'Dad')).toBe(true);
    expect(hasWord('with @Dad', 'Dad')).toBe(true);
    expect(hasWord('Daddy', 'Dad')).toBe(false);
    expect(hasWord('Tim O’Brien sang', "Tim O'Brien")).toBe(true);
    expect(hasWord('Jose\u0301', 'Jose')).toBe(false);
    expect(hasWord('a (b', '')).toBe(false);
  });
});
