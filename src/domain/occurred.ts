import type { DatePoint, OccurredDate } from './types';

type Timestamp = string;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = MONTHS;

export const MIN_YEAR = 1000;

export type Precision = 'day' | 'month' | 'year' | 'decade';

export function precisionOf(date: OccurredDate): Precision {
  if (date.decade) return 'decade';
  if (date.from.day != null) return 'day';
  if (date.from.month != null) return 'month';
  return 'year';
}

/** The calendar day of a timestamp. */
export function occurredFromTimestamp(ts: Timestamp): OccurredDate {
  const d = new Date(ts);
  return { from: { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() } };
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function pointKey(p: DatePoint): number {
  return p.year * 10000 + (p.month ?? 1) * 100 + (p.day ?? 1);
}

/** Fuzzy dates sort by their earliest possible point. */
export function occurredSortKey(date: OccurredDate): number {
  const year = date.decade ? Math.floor(date.from.year / 10) * 10 : date.from.year;
  return pointKey({ ...date.from, year });
}

function validatePoint(p: DatePoint, label: string): string | null {
  if (!Number.isInteger(p.year)) return `${label} needs a year.`;
  if (p.day != null && p.month == null) return `${label} has a day but no month.`;
  if (p.month != null && (!Number.isInteger(p.month) || p.month < 1 || p.month > 12)) {
    return `${label} has an invalid month.`;
  }
  if (p.day != null && p.month != null) {
    if (!Number.isInteger(p.day) || p.day < 1 || p.day > daysInMonth(p.year, p.month)) {
      return `${label} has an invalid day.`;
    }
  }
  return null;
}

/** Returns an error message, or null if valid. `now` bounds future dates. No date is valid (TAP-02). */
export function validateOccurred(date: OccurredDate | null, now: Date = new Date()): string | null {
  if (date == null) return null;
  const fromError = validatePoint(date.from, 'The date');
  if (fromError) return fromError;
  if (date.from.year < MIN_YEAR) return 'That year is too early.';
  const today = pointKey({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
  if (occurredSortKey(date) > today) return "A story can't happen in the future.";
  if (date.to) {
    const toError = validatePoint(date.to, 'The end date');
    if (toError) return toError;
    if (pointKey(date.to) < pointKey(date.from)) return 'The end date is before the start.';
  }
  return null;
}

function formatPoint(p: DatePoint): string {
  if (p.month == null) return String(p.year);
  if (p.day == null) return `${MONTHS[p.month - 1]} ${p.year}`;
  return `${MONTHS[p.month - 1]} ${p.day}, ${p.year}`;
}

/** '' for a story with no date yet: callers hide the date (TAP-02). */
export function formatOccurred(date: OccurredDate | null): string {
  if (date == null) return '';
  const base = date.decade ? `${Math.floor(date.from.year / 10) * 10}s` : formatPoint(date.from);
  const range = date.to ? `${base} – ${formatPoint(date.to)}` : base;
  return date.circa ? `c. ${range}` : range;
}

const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function spokenPoint(p: DatePoint): string {
  if (p.month == null) return String(p.year);
  if (p.day == null) return `${FULL_MONTHS[p.month - 1]} ${p.year}`;
  return `${FULL_MONTHS[p.month - 1]} ${p.day}, ${p.year}`;
}

/** The date as VoiceOver should read it: "around 1962", "the 1990s", "1972 to 1975" (US-A11Y-02). */
export function spokenOccurred(date: OccurredDate | null): string {
  if (date == null) return '';
  const base = date.decade ? `the ${Math.floor(date.from.year / 10) * 10}s` : spokenPoint(date.from);
  const range = date.to ? `${base} to ${spokenPoint(date.to)}` : base;
  return date.circa ? `around ${range}` : range;
}

export function formatTimestamp(ts: Timestamp): string {
  return formatPoint(occurredFromTimestamp(ts).from);
}
