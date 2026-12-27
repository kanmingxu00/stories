import type { SeenBy } from '@/api/contract';
import {
  audienceLine,
  audienceRows,
  audienceSentence,
  deleteWarning,
  purgeBlockedText,
  purgeWaitWarning,
  purgeWarning,
  readerNote,
  sharedLine,
  storyAudienceLine,
} from '@/domain/audience';

const looks = (name: string, over: Partial<SeenBy['people'][number]> = {}) => ({ name, pages: ['Dad'], helpsYou: false, readOnly: false, ...over });
const other = (name: string, kind: SeenBy['others'][number]['kind']) => ({ name, kind });

describe('who can see a story', () => {
  it('US-AUD-07: names whoever looks after the people in it, never only "the people in this story"', () => {
    expect(audienceSentence([])).toBe('The people in this story and whoever looks after them can see it.');
    expect(audienceSentence(['Sam Rivera'])).toBe(
      'The people in this story and whoever looks after them can see it, including Sam Rivera.',
    );
    expect(audienceSentence(['Sam Rivera', 'June Rivera', 'Ray Rivera'])).toBe(
      'The people in this story and whoever looks after them can see it, including Sam Rivera, June Rivera and Ray Rivera.',
    );
  });

  it('US-AUD-04: the reader note names the actual sharer, or nobody', () => {
    expect(readerNote({ sharedByName: 'Sam Rivera' })).toBe(
      'Sam Rivera shared this with you to read. The people in it, and whoever looks after them, can change it.',
    );
    expect(readerNote({ sharedByName: null })).toBe(
      'This was shared with you to read. The people in it, and whoever looks after them, can change it.',
    );
  });

  it('US-AUD-04: who only looks after the page it was shared with is told that, never that it was shared with them', () => {
    const story = { access: 'reader' as const, sharedByName: 'Anna Rivera', sharedWithName: 'Walter Rivera' };
    expect(sharedLine(story)).toBe('Anna Rivera shared this with Walter Rivera. You can read it because you look after their page.');
    expect(sharedLine({ ...story, sharedByName: null })).toBe('This was shared with Walter Rivera. You can read it because you look after their page.');
    expect(sharedLine({ sharedByName: 'Anna Rivera', sharedWithName: null })).toBe('Anna Rivera shared this with you.');
    expect(readerNote(story)).toMatch(/^Anna Rivera shared this with Walter Rivera to read\. You can read it because you look after their page\. /);
    expect(storyAudienceLine(story)).toBe('Shared with Walter Rivera.');
    expect(storyAudienceLine({ access: 'reader' })).toBe('Shared with you.');
  });

  it('US-DELETE-01: the delete warning names the full reach and that it can come back', () => {
    expect(deleteWarning).toMatch(/^Its words and photos will be hidden\. /);
    expect(deleteWarning).toMatch(/The people in it, whoever looks after them, and anyone it.s shared with/);
    expect(deleteWarning).toMatch(/bring it back from History/);
    expect(deleteWarning).not.toMatch(/Everyone/);
    // True whatever the number of people: it never promises the story can be erased.
    expect(deleteWarning).not.toMatch(/erase|permanent/i);
  });

  it('US-DELETE-08: permanent deletion says what happens now, without "forever"', () => {
    expect(purgeWarning).toBe(
      "This erases the story, its photos and every version of it now, for everyone in Stories. It can't be undone.",
    );
  });

  // FN-06 (G4.1): say what is built; make no promise either way about backups.
  it('US-DELETE-08: erasing a story claims nothing about how long anything lasts, or about backups', () => {
    expect(purgeWarning).not.toMatch(/\bfor(e)ver\b|backup|back-up|kept|always/i);
  });
});

describe('US-AUD-07: one line says who can see a story', () => {
  const FALLBACK = "The people in it, whoever looks after them, and anyone it's shared with can see this.";
  const cases: [string, SeenBy | null | undefined, string][] = [
    ['nobody else', { people: [], others: [] }, 'Only you can see this.'],
    ['Alex, a story about Dad', { people: [looks('Sam')], others: [] }, 'You and Sam can see this.'],
    ["Sam, the same story (he can't open Alex's page)", { people: [looks('Alex')], others: [other('Alex Rivera', 'listed')] }, 'You, Alex and anyone helping them can see this.'],
    ['one page nobody can say more about', { people: [looks('Alex')], others: [other('June Rivera', 'page')] }, "You, Alex and whoever looks after June Rivera's page can see this."],
    ['several such pages', { people: [looks('Alex')], others: [other('June Rivera', 'page'), other('Ray Rivera', 'page')] }, 'You, Alex and whoever looks after the other people in it can see this.'],
    ['one such page with no name to give', { people: [looks('Alex')], others: [other('Someone', 'page')] }, 'You, Alex and whoever looks after the other people in it can see this.'],
    ['a connection', { people: [], others: [other('Priya Shah', 'person')] }, 'You, Priya Shah and anyone helping them can see this.'],
    ['shared with a reader', { people: [looks('Sam')], others: [other('Rhea Shah', 'shared')] }, 'You, Sam, Rhea Shah and anyone helping them can see this.'],
    ['more than three names', { people: [looks('Sam'), looks('Ray'), looks('June')], others: [] }, 'You, Sam, Ray and others can see this.'],
    ['two people both called Sam', { people: [looks('Sam'), looks('Sam')], others: [] }, 'You, Sam and others can see this.'],
    ['a writer and a page', { people: [], others: [other('Alex Rivera', 'person'), other('Dad', 'page')] }, 'You, Alex Rivera and others can see this.'],
    ["a helper of the viewer's own page", { people: [looks('Kim', { pages: [], helpsYou: true })], others: [] }, 'You and Kim can see this.'],
    ['an account that is closing', { people: [looks('Someone')], others: [] }, 'You and someone can see this.'],
    ['an older server', undefined, FALLBACK],
    ['nothing told', null, FALLBACK],
  ];
  it.each(cases)('US-AUD-07: %s', (_who, seenBy, line) => {
    expect(audienceLine(seenBy)).toBe(line);
    // Never a number, and never a read receipt.
    expect(line).not.toMatch(/\d|seen by/i);
  });

  it('US-AUD-04: a reader is only told it was shared with them', () => {
    expect(storyAudienceLine({ access: 'reader', seenBy: { people: [looks('Sam')], others: [] } })).toBe('Shared with you.');
  });

  it('US-AUD-07: the full list says why each one can see it', () => {
    expect(
      audienceRows({
        people: [looks('Sam', { pages: ['Dad', 'Grandma'] }), looks('Kim', { helpsYou: true }), looks('Rhea', { readOnly: true })],
        others: [other('Alex Rivera', 'listed'), other('Priya Shah', 'person'), other('June Rivera', 'page'), other('Someone', 'page'), other('Ray', 'shared')],
      }),
    ).toEqual([
      { name: 'You' },
      { name: 'Sam', reason: "Looks after Dad's page and Grandma's page" },
      { name: 'Kim', reason: "Looks after your page and Dad's page" },
      // The read-only account may be Alex's own: named twice at worst, never left out.
      { name: 'Alex Rivera', reason: 'In this story' },
      { name: 'Priya Shah', reason: 'In this story' },
      { name: 'June Rivera, if they use Stories, and whoever looks after their page' },
      { name: 'Someone else in it, and whoever looks after their page' },
    ]);
  });

  it("US-AUD-07: someone whose own page is in it is named even when what they help with only reads it", () => {
    // Sam's page is in the story; it is also shared with Gran's page, which the viewer opens and Sam helps with.
    const seenBy: SeenBy = { people: [looks('Sam', { pages: ['Gran'], readOnly: true })], others: [other('Sam Rivera', 'listed')] };
    expect(audienceRows(seenBy)).toEqual([{ name: 'You' }, { name: 'Sam Rivera', reason: 'In this story' }]);
  });

  it('US-AUD-07: a page whose person already has a row is not listed again', () => {
    expect(audienceRows({ people: [looks('Alex')], others: [other('Alex Rivera', 'listed')] })).toEqual([
      { name: 'You' },
      { name: 'Alex', reason: "Looks after Dad's page" },
    ]);
  });
});

describe('US-DELETE-09: erasing waits when someone else looks after a person in it', () => {
  it('US-DELETE-09: names the day, who is told and who can stop it, and never says it goes now', () => {
    const text = purgeWaitWarning(new Date(2026, 11, 25, 12));
    expect(text).toBe(
      'The story and its photos will be erased in 30 days, on January 24, 2027, for everyone in Stories. Whoever else looks after someone in it will be told, and can read it in History until then. Only you can stop it.',
    );
    expect(text).not.toMatch(/\bnow\b/);
  });

  it('US-DELETE-04: each reason it is refused has its own words, and none says flatly that someone has died', () => {
    expect(purgeBlockedText.people).toMatch(/three or more people/);
    expect(purgeBlockedText.remembered).toMatch(/marked as having died, or was until recently/);
    expect(purgeBlockedText.remembered).not.toMatch(/has died|three or more/);
  });
});
