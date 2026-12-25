import { mentionedIds, toPlainText } from './mentions';
import { validateOccurred } from './occurred';
import type { DatePoint, OccurredDate } from './types';

/**
 * Instant feedback while composing. The server re-validates everything
 * (app.validate_draft) and also checks permissions, which this can't.
 */

export type DraftInput = { tellerProfileId: string | null; title: string; body: string; occurred: OccurredDate | null };
export type DraftErrors = Partial<Record<'teller' | 'title' | 'body' | 'mentions' | 'occurred', string>>;

export const LIMITS = { name: 80, label: 40, title: 120, body: 20000, bio: 500 } as const;

export function validateDraft(draft: DraftInput, now: Date = new Date()): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.tellerProfileId) errors.teller = 'Choose who is telling this story.';
  if (draft.title.trim().length > LIMITS.title) errors.title = 'That title is too long.';
  const plain = toPlainText(draft.body).trim();
  if (!plain) errors.body = 'Write the story.';
  else if (plain.length > LIMITS.body) errors.body = 'That story is too long.';
  if (mentionedIds(draft.body).filter((id) => id !== draft.tellerProfileId).length === 0) {
    errors.mentions = 'Choose who this story is about.';
  }
  const occurred = validateOccurred(draft.occurred, now);
  if (occurred) errors.occurred = occurred;
  return errors;
}

/** Whether two dates are the same, however they were built (the server may reorder or drop keys). */
export function sameOccurred(a: OccurredDate | null, b: OccurredDate | null): boolean {
  if (!a || !b) return a === b;
  const same = (x?: DatePoint, y?: DatePoint) =>
    x?.year === y?.year && (x?.month ?? null) === (y?.month ?? null) && (x?.day ?? null) === (y?.day ?? null);
  return same(a.from, b.from) && same(a.to, b.to) && !!a.decade === !!b.decade && !!a.circa === !!b.circa;
}
