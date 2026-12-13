import { audienceSentence, deleteWarning, purgeWarning, readerNote, shareHint } from '@/domain/audience';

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

  it('US-AUD-07: the share hint includes whoever looks after the reader', () => {
    expect(shareHint).toBe('They, and whoever looks after them, can read it but not change or delete it.');
  });

  it('US-AUD-04: the reader note names the actual sharer, or nobody', () => {
    expect(readerNote('Sam Rivera')).toBe(
      'Sam Rivera shared this with you to read. The people in it, and whoever looks after them, can change it.',
    );
    expect(readerNote(null)).toBe(
      'This was shared with you to read. The people in it, and whoever looks after them, can change it.',
    );
  });

  it('US-DELETE-01: the delete warning names the full reach and that it can come back', () => {
    expect(deleteWarning).toMatch(/The people in it, whoever looks after them, and anyone it.s shared with/);
    expect(deleteWarning).toMatch(/bring it back from History/);
    expect(deleteWarning).not.toMatch(/Everyone/);
    // True whatever the number of people: it never promises the story can be erased.
    expect(deleteWarning).not.toMatch(/erase|permanent/i);
  });

  it('US-DELETE-08: permanent deletion says what happens now, without "forever"', () => {
    expect(purgeWarning).toBe("This erases the story and every version of it now, for everyone in Stories. It can't be undone.");
  });

  // FN-06 (G4.1): say what is built; make no promise either way about backups.
  it('US-DELETE-08: erasing a story claims nothing about how long anything lasts, or about backups', () => {
    expect(purgeWarning).not.toMatch(/\bfor(e)ver\b|backup|back-up|kept|always/i);
  });
});
