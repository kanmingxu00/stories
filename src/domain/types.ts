/** Shared value types used by the client and mirrored by the database. */

export type DatePoint = { year: number; month?: number; day?: number };

/**
 * When a story happened. Precision is implied by which fields are present;
 * `decade` widens `from.year` to its decade. `to` makes it a range.
 * Validated again server-side by app.validate_occurred.
 */
export type OccurredDate = {
  from: DatePoint;
  to?: DatePoint;
  decade?: boolean;
  circa?: boolean;
};
