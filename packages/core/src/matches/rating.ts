/**
 * When to ask for a star rating in the store. The system decides whether its
 * window really shows (Apple: at most three times in 365 days, and not again
 * for a year to someone who already rated), so this only spaces our asks.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Saved matches before the first ask. */
export const RATING_MIN_MATCHES = 5;
/** Days to wait after the first, second and every later ask. */
const WAIT_DAYS = [30, 60, 365] as const;

/** What the device remembers: how often we asked, and when last. */
export type RatingAsks = { count: number; lastAt: number };

export const NO_RATING_ASKS: RatingAsks = { count: 0, lastAt: 0 };

/** Long enough since the last ask? */
export function ratingDue(asks: RatingAsks, now: number): boolean {
  if (asks.count <= 0) return true;
  const days = WAIT_DAYS[Math.min(asks.count, WAIT_DAYS.length) - 1] ?? 365;
  return now - asks.lastAt >= days * DAY_MS;
}

/** The stored value, defensively: anything unreadable counts as never asked. */
export function parseRatingAsks(raw: string | null): RatingAsks {
  if (raw === null) return NO_RATING_ASKS;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return NO_RATING_ASKS;
    const { count, lastAt } = value as Record<string, unknown>;
    if (typeof count !== 'number' || typeof lastAt !== 'number') return NO_RATING_ASKS;
    return { count, lastAt };
  } catch {
    return NO_RATING_ASKS;
  }
}
