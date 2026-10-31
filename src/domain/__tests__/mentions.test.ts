import {
  activeMentionQuery,
  deserialize,
  insertMention,
  mentionedIds,
  parseBody,
  serialize,
  toPlainText,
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

  it('inserts a picked mention at the cursor', () => {
    expect(insertMention('Hi @Da and', 3, 6, 'Dad')).toEqual({ plain: 'Hi @Dad and', cursor: 8 });
  });
});
