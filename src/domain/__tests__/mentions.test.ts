import {
  activeMentionQuery,
  deserialize,
  followEdit,
  mentionedIds,
  parseBody,
  serialize,
  replaceQuery,
  toPlainText,
  unlink,
} from '../mentions';

describe('mentions', () => {
  it('round-trips between editor text and stored body', () => {
    const mentions = [
      { profileId: 'p1', display: 'Dad' },
      { profileId: 'p2', display: 'Uncle Ray' },
    ];
    const body = serialize('@Dad and @Uncle Ray went fishing. @Dad laughed.', mentions);
    expect(body).toBe('@[Dad](p:p1) and @[Uncle Ray](p:p2) went fishing. @[Dad](p:p1) laughed.');
    expect(mentionedIds(body)).toEqual(['p1', 'p2']);
    expect(deserialize(body)).toEqual({
      plain: '@Dad and @Uncle Ray went fishing. @Dad laughed.',
      mentions,
    });
    expect(toPlainText(body)).toBe('Dad and Uncle Ray went fishing. Dad laughed.');
  });

  it('drops mentions whose text was deleted', () => {
    expect(serialize('Just Dad now', [{ profileId: 'p1', display: 'Dad' }])).toBe('Just Dad now');
  });

  it('does not match a mention inside a longer word', () => {
    expect(serialize('@Annabel', [{ profileId: 'p1', display: 'Ann' }])).toBe('@Annabel');
    expect(serialize("@Ann's hat", [{ profileId: 'p1', display: 'Ann' }])).toBe("@[Ann](p:p1)'s hat");
  });

  it('prefers the longest matching display', () => {
    const body = serialize('@Ray Jr and @Ray', [
      { profileId: 'p1', display: 'Ray' },
      { profileId: 'p2', display: 'Ray Jr' },
    ]);
    expect(mentionedIds(body)).toEqual(['p2', 'p1']);
  });

  it('parses text and mention segments', () => {
    expect(parseBody('Hi @[Mom](p:x)!')).toEqual([
      { type: 'text', text: 'Hi ' },
      { type: 'mention', display: 'Mom', profileId: 'x' },
      { type: 'text', text: '!' },
    ]);
  });

  it('detects the mention being typed', () => {
    expect(activeMentionQuery('Hello @Da', 9)).toEqual({ query: 'Da', start: 6 });
    expect(activeMentionQuery('@Uncle R', 8)).toEqual({ query: 'Uncle R', start: 0 });
    expect(activeMentionQuery('email@host', 10)).toBeNull();
    expect(activeMentionQuery('@Dad\nnext', 9)).toBeNull();
    expect(activeMentionQuery('no mention', 5)).toBeNull();
  });

  // REL-8, NEW-2: the words after a chosen name are the story, not a longer name.
  it('US-MENTION-01: a chosen name followed by anything but a letter is finished', () => {
    const at = (text: string, known = ['Dad', 'Walter Rivera']) => activeMentionQuery(text, text.length, ['Dad'], known);
    for (const text of ['@Dad', '@Dad ', '@Dad w', '@Dad went', "@Dad's", '@dad went to']) expect(at(text)).toBeNull();
    expect(at('@Dadd')).toMatchObject({ query: 'Dadd' });
    // Someone else's name goes on matching, but it is never offered as a new person.
    expect(at('@Dad S', ['Dad', 'Dad Smith'])).toEqual({ query: 'Dad S', start: 0, picked: true });
    expect(at('@Dad went', ['Dad', 'Dad Smith'])).toBeNull();
    expect(at('@Dad and @Gr')).toEqual({ query: 'Gr', start: 9 });
  });

  it('US-MENTION-01: a known name typed in full is that person, whatever comes after it', () => {
    const at = (text: string, known = ['Dad', 'Walter Rivera', "Tim O'Brien"]) => activeMentionQuery(text, text.length, [], known);
    for (const text of ['@Dad', '@Dad w', '@Dad went', '@Dad’s', "@Dad's hat", '@Dad.', '@Dad!'])
      expect(at(text)).toEqual({ query: 'Dad', start: 0, picked: true });
    expect(at('Hello @Dad, hi')).toEqual({ query: 'Dad', start: 6, picked: true });
    expect(at('@Tim O’Brien')).toMatchObject({ query: 'Tim O’Brien', picked: true });
    expect(at('@Daddy')).toEqual({ query: 'Daddy', start: 0 });
    expect(at('@Walter R')).toMatchObject({ query: 'Walter R' });
  });

  it('US-GHOST-05: a new name ends where its sentence does', () => {
    const at = (text: string) => activeMentionQuery(text, text.length)?.query;
    for (const text of ['@Ray', '@Ray.', '@Ray, and', '@Ray!', '@Ray’s', "@Ray's old hat", '@Ray’']) expect(at(text)).toBe('Ray');
    expect(at('@Dr. Smith')).toBe('Dr. Smith');
    expect(at('@J. R.')).toBe('J. R.');
    expect(at('@Tim O’Shea')).toBe('Tim O’Shea');
    expect(at('@!')).toBeUndefined();
  });

  it('US-MENTION-01: choosing someone writes their name without the @', () => {
    expect(replaceQuery('Hi @Da and', { start: 3, query: 'Da' }, 'Dad')).toEqual({ plain: 'Hi Dad and', end: 7 });
    expect(replaceQuery('Hi @Da', { start: 3, query: 'Da' }, 'Dad')).toEqual({ plain: 'Hi Dad ', end: 7 });
  });

  // REL-4: the answer applies to the text as it is by then.
  it('US-GHOST-05: words typed since are kept, and nothing is replaced once "@Ray" is gone', () => {
    const typed = { start: 0, query: 'Ray' };
    expect(replaceQuery('@Ray taught me to drive', typed, 'Ray')?.plain).toBe('Ray taught me to drive');
    expect(replaceQuery('@Raymond', typed, 'Ray')).toBeNull();
    expect(replaceQuery('Something else', typed, 'Ray')).toBeNull();
  });
});

// REL-2: memories always use this view, and stories with two people called the same.
describe('US-MENTION-01: two people with the same name in the text', () => {
  const ABA = '@[Mom](p:a) called @[Mom](p:b), then @[Mom](p:a) hung up.';
  const edit = (body: string, change: (plain: string) => string, cursor?: number) => {
    const { plain, mentions } = deserialize(body);
    const next = change(plain);
    return serialize(next, followEdit(plain, next, mentions, cursor));
  };

  it('opens and saves unchanged', () => {
    const { plain, mentions } = deserialize(ABA);
    expect(plain).toBe('@Mom called @Mom, then @Mom hung up.');
    expect(serialize(plain, mentions)).toBe(ABA);
  });

  it('changing other words keeps each one', () => {
    expect(edit(ABA, (p) => `Once ${p}`)).toBe(`Once ${ABA}`);
    expect(edit(ABA, (p) => `${p} The end.`)).toBe(`${ABA} The end.`);
    expect(edit(ABA, (p) => p.replace('called', 'phoned'))).toBe(ABA.replace('called', 'phoned'));
  });

  it('deleting one keeps the others as they were', () => {
    // The text left is the same both times; where the cursor was tells which one went.
    expect(edit(ABA, (p) => p.replace('@Mom called ', ''), '@Mom called '.length)).toBe('@[Mom](p:b), then @[Mom](p:a) hung up.');
    expect(edit(ABA, (p) => p.replace(' called @Mom', ''), '@Mom called @Mom'.length)).toBe('@[Mom](p:a), then @[Mom](p:a) hung up.');
  });

  it('cutting all of it and putting it back restores them', () => {
    const { plain, mentions } = deserialize(ABA);
    const cut = followEdit(plain, '', mentions);
    expect(serialize(plain, followEdit('', plain, cut))).toBe(ABA);
  });

  it('taking one person out leaves the word and the other person', () => {
    const { plain, mentions } = deserialize(ABA);
    const left = unlink(plain, mentions, 'a');
    expect(left.plain).toBe('Mom called @Mom, then Mom hung up.');
    expect(serialize(left.plain, left.mentions)).toBe('Mom called @[Mom](p:b), then Mom hung up.');
  });
});
