import { QUESTIONS } from '@/domain/questions';
import {
  anotherQuestion,
  currentQuestion,
  dayKey,
  mayShowOlder,
  monthKey,
  newHand,
  olderDone,
  olderHeading,
  olderShown,
  parseReturning,
  questionAnswered,
  questionShown,
  weekStart,
  type Askable,
  type ReturningState,
} from '@/domain/returning';

const EMPTY: ReturningState = { asked: [] };
const MON = new Date(2026, 5, 1, 9); // Monday 1 June 2026
const SUN = new Date(2026, 5, 7, 23, 59);
const NEXT = new Date(2026, 5, 8, 0, 1);
const dad: Askable = { id: 'dad', storyCount: 4 };
const june: Askable = { id: 'june', storyCount: 1 };
const people = (n: number): Askable[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, storyCount: 0 }));
const all = (p: string, but: string[] = []) => QUESTIONS.filter((q) => !but.includes(q.id)).map((q) => `${p}:${q.id}`);
const ids = (hand: { p: string; q: string }[]) => hand.map((c) => `${c.p}:${c.q}`);

describe('US-PROMPT-01: weeks', () => {
  it('US-PROMPT-01: a week begins on Monday, in the phone’s own time, across a new year too', () => {
    expect(weekStart(MON)).toBe('2026-06-01');
    expect(weekStart(new Date(2026, 5, 1, 0, 0))).toBe('2026-06-01');
    expect(weekStart(SUN)).toBe('2026-06-01');
    expect(weekStart(NEXT)).toBe('2026-06-08');
    expect(weekStart(new Date(2027, 0, 1, 12))).toBe('2026-12-28');
    expect(dayKey(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01');
    expect(monthKey(new Date(2027, 0, 31, 23, 55))).toBe('2027-01');
  });
});

describe('US-PROMPT-04, US-PROMPT-05: which questions', () => {
  it.each([1, 2, 5])('US-PROMPT-04: four different questions, going round %i people', (n) => {
    const { hand } = newHand(people(n), []);
    expect(hand).toHaveLength(4);
    expect(new Set(hand.map((c) => c.q)).size).toBe(4);
    expect(hand.map((c) => c.p)).toEqual([0, 1, 2, 3].map((i) => `p${i % n}`));
  });

  it('US-PROMPT-01: nobody, no question', () => {
    expect(newHand([], []).hand).toEqual([]);
    expect(currentQuestion(EMPTY, [], MON)).toBeNull();
    expect(questionShown(EMPTY, [], MON)).toBe(EMPTY);
    expect(anotherQuestion(EMPTY, [], MON)).toBe(EMPTY);
  });

  it('US-PROMPT-05: first whoever was asked about longest ago, then whoever has fewer stories, then the list', () => {
    expect(newHand([dad, june], []).hand[0].p).toBe('june');
    expect(newHand([dad, june], ['june:song']).hand[0].p).toBe('dad');
    expect(newHand([dad, june], ['june:song', 'dad:song']).hand[0].p).toBe('june');
    expect(newHand([dad, { ...june, storyCount: 4 }], []).hand[0].p).toBe('dad');
  });

  it('US-PROMPT-05: a question asked about someone is not asked about them again until all of them have been', () => {
    let state = EMPTY;
    const seen: string[] = [];
    for (let week = 0; week < 16; week++) {
      const now = new Date(2026, 5, 1 + week * 7);
      state = questionShown(state, [dad], now);
      seen.push(currentQuestion(state, [dad], now)!.card.q);
    }
    expect(new Set(seen).size).toBe(16);
    // And then they come round again.
    expect(currentQuestion(state, [dad], new Date(2026, 5, 1 + 16 * 7))!.card.q).toBe('funniest');
  });

  it('US-PROMPT-05: a short hand near the end, rather than one asked before', () => {
    expect(ids(newHand([dad], all('dad', ['song', 'advice'])).hand)).toEqual(['dad:song', 'dad:advice']);
    const one = { asked: all('dad', ['song']) };
    expect(currentQuestion(one, [dad], MON)).toEqual({ card: { p: 'dad', q: 'song' }, more: false });
  });

  it('US-PROMPT-05: starting over for one person leaves the others as they were', () => {
    const dealt = newHand([dad, june], [...all('dad'), 'june:song']);
    expect(dealt.asked).toEqual(['june:song']);
    expect(dealt.hand).toHaveLength(4);
  });

  it('US-PROMPT-01: a new week and its first question are kept in one change; the same one shows all week', () => {
    const before = currentQuestion(EMPTY, [dad, june], MON)!.card;
    const kept = questionShown(EMPTY, [dad, june], MON);
    expect(kept.week).toMatchObject({ start: '2026-06-01', at: 0, answered: false });
    expect(kept.asked).toEqual([`${before.p}:${before.q}`]);
    expect(currentQuestion(kept, [dad, june], SUN)!.card).toEqual(before);
    expect(questionShown(kept, [dad, june], SUN)).toBe(kept);
    // More stories about someone don't change this week's question.
    expect(currentQuestion(kept, [dad, { ...june, storyCount: 9 }], SUN)!.card).toEqual(before);
    expect(currentQuestion(kept, [dad, june], NEXT)!.card).not.toEqual(before);
  });

  it('US-PROMPT-04: goes round this week’s four and back to the first', () => {
    let state = questionShown(EMPTY, [dad, june], MON);
    const first = currentQuestion(state, [dad, june], MON)!.card;
    const seen = [first];
    for (let i = 0; i < 4; i++) {
      state = anotherQuestion(state, [dad, june], MON);
      seen.push(currentQuestion(state, [dad, june], MON)!.card);
    }
    expect(seen[4]).toEqual(first);
    expect(new Set(seen.map((c) => c.q)).size).toBe(4);
    expect(state.asked).toHaveLength(4);
  });

  it('US-RESURF-04: someone gone from the list, or quiet, is dropped, even when the place kept is past the end', () => {
    let state = questionShown(EMPTY, [dad, june], MON);
    for (let i = 0; i < 3; i++) state = anotherQuestion(state, [dad, june], MON);
    expect(state.week!.at).toBe(3);
    expect(currentQuestion(state, [dad], MON)!.card.p).toBe('dad');
    expect(currentQuestion(state, [june], MON)!.card.p).toBe('june');
    expect(currentQuestion(state, [], MON)).toBeNull();
    // Nobody from the hand left: a new one.
    expect(currentQuestion(state, [{ id: 'lou', storyCount: 0 }], MON)!.card.p).toBe('lou');
    expect(questionShown(state, [{ id: 'lou', storyCount: 0 }], MON).week!.hand.every((c) => c.p === 'lou')).toBe(true);
  });

  it('US-PROMPT-05: keeps at most 500 asked', () => {
    const asked = Array.from({ length: 500 }, (_, i) => `x${i}:song`);
    const next = questionShown({ asked }, [dad], MON).asked;
    expect(next).toHaveLength(500);
    expect(next[0]).toBe('x1:song');
  });
});

describe('US-PROMPT-02: answered', () => {
  const state = questionShown(EMPTY, [dad], MON);
  const { q } = currentQuestion(state, [dad], MON)!.card;

  it('US-PROMPT-02: no more questions this week, and a new one the next', () => {
    const done = questionAnswered(state, ['lou', 'dad'], q, MON);
    expect(done.week!.answered).toBe(true);
    expect(done.asked).toContain(`dad:${q}`);
    expect(done.asked).not.toContain(`lou:${q}`);
    expect(currentQuestion(done, [dad], SUN)).toBeNull();
    // Nor when that person has gone since.
    expect(currentQuestion(done, [june], SUN)).toBeNull();
    expect(currentQuestion(done, [dad], NEXT)).not.toBeNull();
  });

  it('US-PROMPT-02: an old answer, saved now, doesn’t put away this week’s question', () => {
    const before = { ...state, asked: ['dad:advice', ...state.asked] };
    const other = questionAnswered(before, ['june', 'dad'], 'advice', MON);
    expect(other.week).toEqual(state.week);
    // The latest thing asked about him now.
    expect(other.asked).toEqual([...state.asked, 'dad:advice']);
    // The same question about somebody else isn't this one either.
    expect(questionAnswered(state, ['june'], q, MON).week!.answered).toBe(false);
    expect(questionAnswered(state, ['dad'], q, NEXT).week!.answered).toBe(false);
    expect(questionAnswered(state, [], q, MON)).toBe(state);
  });

  it('US-PROMPT-02: nobody is written down as asked a question they weren’t', () => {
    expect(questionAnswered(state, ['june'], q, MON)).toBe(state);
    expect(questionAnswered(EMPTY, ['june', 'dad'], q, MON)).toBe(EMPTY);
  });
});

describe('US-RESURF-01: at most one older story a month', () => {
  const day = (n: number) => new Date(2026, 5, n, 12);

  it('US-RESURF-01: until it is read or put away', () => {
    expect(mayShowOlder(EMPTY, day(3))).toBe(true);
    const shown = olderShown(EMPTY, 's1', day(3));
    expect(mayShowOlder(shown, day(3))).toBe(true);
    const done = olderDone(shown, 's1', day(3));
    expect(mayShowOlder(done, day(30))).toBe(false);
    expect(mayShowOlder(done, new Date(2026, 6, 1))).toBe(true);
    expect(mayShowOlder(done, new Date(2027, 5, 3))).toBe(true);
    // Read before that it was shown could be kept.
    expect(mayShowOlder(olderDone(EMPTY, 's1', day(3)), day(4))).toBe(false);
  });

  it('US-RESURF-01: or for 7 days from when it first showed, even if another takes its place', () => {
    const shown = olderShown(EMPTY, 's1', day(3));
    expect(olderShown(shown, 's1', day(5))).toBe(shown);
    const other = olderShown(shown, 's2', day(5));
    expect(other.month).toEqual({ ...shown.month, storyId: 's2' });
    expect(mayShowOlder(other, day(10))).toBe(true);
    expect(mayShowOlder(other, new Date(2026, 5, 10, 12, 1))).toBe(false);
  });
});

describe('US-RESURF-02: the heading claims no more than the date', () => {
  const today = new Date(2026, 5, 14);
  it.each([
    [{ from: { year: 2003, month: 6, day: 14 } }, 'On this day in 2003'],
    [{ from: { year: 1998, month: 6, day: 2 } }, 'This month in 1998'],
    [{ from: { year: 1998, month: 6 } }, 'This month in 1998'],
    [{ from: { year: 1964, month: 6 }, circa: true }, 'This month, around 1964'],
    [{ from: { year: 1964, month: 6, day: 14 }, circa: true }, 'This month, around 1964'],
    [{ from: { year: 1964 } }, null],
    [{ from: { year: 1990 }, decade: true }, null],
    [{ from: { year: 1998, month: 6 }, to: { year: 1999 } }, null],
    [{ from: { year: 1998, month: 7 } }, null],
    [{ from: { year: 2026, month: 6, day: 14 } }, null],
    [null, null],
  ])('US-RESURF-02: %j', (occurred, heading) => {
    expect(olderHeading(occurred, today)).toBe(heading);
  });
});

describe('what this phone kept', () => {
  it.each([null, '', 'null', '[]', '7', '"x"', '{', '{"asked":7}'])('US-PROMPT-01: starts over from %j', (raw) => {
    expect(parseReturning(raw)).toEqual({ asked: [] });
  });

  it('US-PROMPT-01: reads back what it wrote, and leaves out what it can’t use', () => {
    const state = olderShown(questionShown(EMPTY, [dad, june], MON), 's1', MON);
    expect(parseReturning(JSON.stringify(state))).toEqual(state);
    const broken = {
      asked: ['dad:song', 4],
      week: { start: '2026-06-01', hand: [null, { p: 'dad', q: 'no-such' }, { p: 'dad', q: 'song' }], at: -1 },
      month: { key: '2026-06', storyId: 's1', firstShown: 'x' },
    };
    expect(parseReturning(JSON.stringify(broken))).toEqual({
      asked: ['dad:song'],
      week: { start: '2026-06-01', hand: [{ p: 'dad', q: 'song' }], at: 0, answered: false },
    });
  });
});
