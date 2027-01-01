import { describe, expect, it } from 'vitest';
import { NO_RATING_ASKS, parseRatingAsks, ratingDue } from './rating';

const DAY = 24 * 60 * 60 * 1000;
const T = Date.UTC(2027, 0, 1);

describe('ratingDue', () => {
  it('asks the first time at once', () => {
    expect(ratingDue(NO_RATING_ASKS, T)).toBe(true);
  });
  it.each([
    [1, 30],
    [2, 60],
    [3, 365],
    [7, 365],
  ])('after ask %i waits %i days', (count, days) => {
    expect(ratingDue({ count, lastAt: T }, T + days * DAY - 1)).toBe(false);
    expect(ratingDue({ count, lastAt: T }, T + days * DAY)).toBe(true);
  });
  it('a clock set back does not ask again', () => {
    expect(ratingDue({ count: 1, lastAt: T }, T - 90 * DAY)).toBe(false);
  });
});

describe('parseRatingAsks', () => {
  it('reads what was stored', () => {
    const asks = { count: 2, lastAt: T };
    expect(parseRatingAsks(JSON.stringify(asks))).toEqual(asks);
  });
  it.each([null, '', 'nope', 'null', '1', '{}', '{"count":"2","lastAt":1}'])(
    'treats %j as never asked',
    (raw) => {
      expect(parseRatingAsks(raw)).toEqual(NO_RATING_ASKS);
    },
  );
});
