import { isQuestionId, QUESTIONS, type QuestionId } from './questions';
import type { OccurredDate } from './types';

/**
 * What Home's one card shows (US-PROMPT-01 to -05, US-RESURF-01, -02): pure
 * rules over a small record kept on this phone, for each account. The record
 * is only about not repeating a question, so losing it harms nobody; what must
 * survive a new phone (who Home doesn't bring up) is on the server.
 * Nothing here counts, nags, or knows what wasn't done.
 */

/** One question about one person: a page's id and a question's. */
export type Card = { p: string; q: QuestionId };
export type ReturningState = {
  /** This week's questions. `at`: which one shows. */
  week?: { start: string; hand: Card[]; at: number; answered: boolean };
  /** "<page id>:<question id>", oldest first. */
  asked: string[];
  /** The older story shown this month. */
  month?: { key: string; storyId: string; firstShown: string; done: boolean };
};
/** The people to ask about, in the list's order, with what choosing needs. */
export type Askable = { id: string; storyCount: number };

const HAND = 4;
const KEEP_ASKED = 500;
const OLDER_STAYS_MS = 7 * 24 * 60 * 60 * 1000;

const two = (n: number) => String(n).padStart(2, '0');
/** This phone's date, YYYY-MM-DD. */
export const dayKey = (d: Date = new Date()): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** YYYY-MM. */
export const monthKey = (d: Date = new Date()): string => dayKey(d).slice(0, 7);
/** The date of the latest Monday, today included. */
export const weekStart = (d: Date = new Date()): string =>
  dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));

const keyOf = ({ p, q }: Card) => `${p}:${q}`;
const personIn = (key: string) => key.slice(0, key.lastIndexOf(':'));
const withAsked = (asked: string[], card: Card): string[] => {
  const key = keyOf(card);
  return [...asked.filter((k) => k !== key), key].slice(-KEEP_ASKED);
};

/** What was kept on this phone, or an empty record when it can't be read. */
export function parseReturning(raw: string | null): ReturningState {
  let v: unknown;
  try {
    v = JSON.parse(raw ?? 'null');
  } catch {
    v = null;
  }
  const state: ReturningState = { asked: [] };
  if (typeof v !== 'object' || v === null) return state;
  const { week, asked, month } = v as Record<string, Record<string, unknown> | undefined>;
  if (Array.isArray(asked)) state.asked = asked.filter((k): k is string => typeof k === 'string');
  if (week && typeof week.start === 'string' && Array.isArray(week.hand)) {
    state.week = {
      start: week.start,
      hand: (week.hand as (Partial<Card> | null)[]).filter((c): c is Card => typeof c?.p === 'string' && isQuestionId(c.q)),
      at: Number.isInteger(week.at) && (week.at as number) >= 0 ? (week.at as number) : 0,
      answered: week.answered === true,
    };
  }
  if (month && typeof month.key === 'string' && typeof month.storyId === 'string' && !Number.isNaN(Date.parse(String(month.firstShown)))) {
    state.month = { key: month.key, storyId: month.storyId, firstShown: String(month.firstShown), done: month.done === true };
  }
  return state;
}

/**
 * Up to four questions, going round the people: whoever was asked about least
 * recently first, then whoever has fewer stories, then the list's order. Each
 * gets the first question nobody has in this hand and that wasn't asked about
 * them. Only someone who has been asked about everything starts over.
 */
export function newHand(people: Askable[], asked: string[]): { hand: Card[]; asked: string[] } {
  const last = new Map(asked.map((key, i) => [personIn(key), i]));
  const order = people
    .map((person, i) => ({ ...person, i, last: last.get(person.id) ?? -1 }))
    .sort((a, b) => a.last - b.last || a.storyCount - b.storyCount || a.i - b.i);
  const hand: Card[] = [];
  let left = asked;
  for (let dealt = true; dealt && hand.length < HAND; ) {
    dealt = false;
    for (const { id: p } of order) {
      if (hand.length === HAND) break;
      if (QUESTIONS.every(({ id: q }) => left.includes(keyOf({ p, q })))) left = left.filter((key) => personIn(key) !== p);
      const next = QUESTIONS.find(({ id: q }) => !left.includes(keyOf({ p, q })) && !hand.some((c) => c.q === q));
      if (!next) continue;
      hand.push({ p, q: next.id });
      dealt = true;
    }
  }
  return { hand, asked: left };
}

/** This week's record: the one kept, without people who are gone, or a new one. */
function currentWeek(state: ReturningState, people: Askable[], now: Date): { week: NonNullable<ReturningState['week']>; asked: string[] } {
  const start = weekStart(now);
  const kept = state.week?.start === start ? state.week : undefined;
  const hand = kept?.hand.filter((c) => people.some((person) => person.id === c.p)) ?? [];
  // Once answered, the week has no more questions, whoever has gone since.
  if (kept && (kept.answered || hand.length)) return { week: { ...kept, hand }, asked: state.asked };
  const dealt = newHand(people, state.asked);
  return { week: { start, hand: dealt.hand, at: 0, answered: false }, asked: dealt.asked };
}

/** The question to show now, and whether there is another one to turn to. Null when it was answered, or there is nobody to ask about. */
export function currentQuestion(state: ReturningState, people: Askable[], now: Date = new Date()): { card: Card; more: boolean } | null {
  const { week } = currentWeek(state, people, now);
  if (week.answered || !week.hand.length) return null;
  return { card: week.hand[week.at % week.hand.length], more: week.hand.length > 1 };
}

/**
 * The record once this week's question is on screen. A new week and its first
 * question are one change: two would deal again in between. The same object
 * when there is nothing to keep.
 */
export function questionShown(state: ReturningState, people: Askable[], now: Date = new Date()): ReturningState {
  const q = currentQuestion(state, people, now);
  if (!q) return state;
  if (state.week?.start === weekStart(now) && state.week.hand.some((c) => keyOf(c) === keyOf(q.card)) && state.asked.includes(keyOf(q.card))) return state;
  const { week, asked } = currentWeek(state, people, now);
  return { ...state, week, asked: withAsked(asked, q.card) };
}

/** "Another question": the next of this week's, and after the last the first again (US-PROMPT-04). */
export function anotherQuestion(state: ReturningState, people: Askable[], now: Date = new Date()): ReturningState {
  const { week, asked } = currentWeek(state, people, now);
  if (!week.hand.length) return state;
  const at = ((week.at % week.hand.length) + 1) % week.hand.length;
  return { ...state, week: { ...week, at }, asked: withAsked(asked, week.hand[at]) };
}

/**
 * A story answering a question was saved. `about`: everyone in it but me, its
 * teller too. It puts this week's question away only when it is one of this
 * week's: a story begun weeks ago mustn't. Who else it was asked about is only
 * ever read from the record, where it went when it was shown: the people in the
 * story may have changed since.
 */
export function questionAnswered(state: ReturningState, about: string[], q: QuestionId, now: Date = new Date()): ReturningState {
  const { week } = state;
  // A hand never has the same question twice, so this is who it was asked about.
  const card = week?.start === weekStart(now) ? week.hand.find((c) => c.q === q && about.includes(c.p)) : undefined;
  const p = card?.p ?? about.find((id) => state.asked.includes(keyOf({ p: id, q })));
  if (!p) return state;
  return { ...state, ...(week && card ? { week: { ...week, answered: true } } : {}), asked: withAsked(state.asked, { p, q }) };
}

/** Whether an older story may show: at most one a month, until it is read, put away, or has been there for 7 days. */
export function mayShowOlder({ month }: ReturningState, now: Date = new Date()): boolean {
  if (month?.key !== monthKey(now)) return true;
  return !month.done && now.getTime() - Date.parse(month.firstShown) <= OLDER_STAYS_MS;
}

/** An older story is on screen. If the server picks another this month, the 7 days go on. The same object when nothing changes. */
export function olderShown(state: ReturningState, storyId: string, now: Date = new Date()): ReturningState {
  const { month } = state;
  if (month?.key !== monthKey(now)) return { ...state, month: { key: monthKey(now), storyId, firstShown: now.toISOString(), done: false } };
  return month.storyId === storyId ? state : { ...state, month: { ...month, storyId } };
}

/** Read or put away: nothing older until next month. */
export function olderDone(state: ReturningState, storyId: string, now: Date = new Date()): ReturningState {
  const { month } = olderShown(state, storyId, now);
  return { ...state, month: { ...month!, done: true } };
}

/**
 * What to say above an older story, claiming no more than its date does
 * (US-RESURF-02). Null when the date gives it no reason to be here.
 */
export function olderHeading(occurred: OccurredDate | null, today: Date = new Date()): string | null {
  if (!occurred || occurred.decade || occurred.to) return null;
  const { year, month, day } = occurred.from;
  if (month !== today.getMonth() + 1 || year >= today.getFullYear()) return null;
  if (occurred.circa) return `This month, around ${year}`;
  return day === today.getDate() ? `On this day in ${year}` : `This month in ${year}`;
}
