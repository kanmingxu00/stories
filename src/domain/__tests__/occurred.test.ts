import { formatOccurred, occurredFromTimestamp, occurredSortKey, spokenOccurred, validateOccurred } from '../occurred';

describe('US-A11Y-02: fuzzy dates are spoken in words', () => {
  it('reads circa, decades, months and ranges as words', () => {
    expect(spokenOccurred({ from: { year: 1962 }, circa: true })).toBe('around 1962');
    expect(spokenOccurred({ from: { year: 1994 }, decade: true })).toBe('the 1990s');
    expect(spokenOccurred({ from: { year: 1994 }, decade: true, circa: true })).toBe('around the 1990s');
    expect(spokenOccurred({ from: { year: 1974, month: 6, day: 14 } })).toBe('June 14, 1974');
    expect(spokenOccurred({ from: { year: 1974, month: 6 } })).toBe('June 1974');
    expect(spokenOccurred({ from: { year: 1972 }, to: { year: 1975 } })).toBe('1972 to 1975');
  });
});

const now = new Date('2026-10-31T12:00:00');

describe('occurred dates', () => {
  it('defaults to the calendar day of creation', () => {
    expect(occurredFromTimestamp(new Date(2026, 9, 31, 9).toISOString())).toEqual({
      from: { year: 2026, month: 10, day: 31 },
    });
  });

  it('formats every precision', () => {
    expect(formatOccurred({ from: { year: 1974, month: 6, day: 14 } })).toBe('Jun 14, 1974');
    expect(formatOccurred({ from: { year: 1974, month: 6 } })).toBe('Jun 1974');
    expect(formatOccurred({ from: { year: 1974 }, circa: true })).toBe('c. 1974');
    expect(formatOccurred({ from: { year: 1977 }, decade: true })).toBe('1970s');
    expect(formatOccurred({ from: { year: 1972 }, to: { year: 1975 } })).toBe('1972 – 1975');
  });

  it('sorts fuzzy dates by their earliest point', () => {
    const decade = occurredSortKey({ from: { year: 1977 }, decade: true });
    const year = occurredSortKey({ from: { year: 1970 } });
    const day = occurredSortKey({ from: { year: 1970, month: 1, day: 2 } });
    expect(decade).toBe(year);
    expect(day).toBeGreaterThan(year);
  });

  it('rejects invalid and future dates', () => {
    expect(validateOccurred({ from: { year: 2001, month: 2, day: 29 } }, now)).toMatch(/invalid day/);
    expect(validateOccurred({ from: { year: 2001, month: 13 } }, now)).toMatch(/invalid month/);
    expect(validateOccurred({ from: { year: 2001, day: 3 } }, now)).toMatch(/no month/);
    expect(validateOccurred({ from: { year: 2027 } }, now)).toMatch(/future/);
    expect(validateOccurred({ from: { year: 1990 }, to: { year: 1980 } }, now)).toMatch(/before/);
    expect(validateOccurred({ from: { year: 2000, month: 2, day: 29 } }, now)).toBeNull();
    expect(validateOccurred({ from: { year: 2026, month: 10, day: 31 } }, now)).toBeNull();
  });
});

// TAP-02: a story has no date until someone sets one.
describe('no date yet', () => {
  it('formats and speaks as nothing, so callers can hide the date', () => {
    expect(formatOccurred(null)).toBe('');
    expect(spokenOccurred(null)).toBe('');
  });

  it('is valid: the date is optional', () => {
    expect(validateOccurred(null, now)).toBeNull();
  });
});
