import { describe, expect, it } from 'vitest';
import { timeCall, timeCallWinner } from './timeCall';

describe('timeCall', () => {
  it('finishes the turn, then counts three more', () => {
    expect([0, 1, 2, 3, 4].map(timeCall)).toEqual([
      { kind: 'current' },
      { kind: 'extra', n: 1 },
      { kind: 'extra', n: 2 },
      { kind: 'extra', n: 3 },
      { kind: 'over' },
    ]);
  });
});

describe('timeCallWinner', () => {
  it('needs a lead of two', () => {
    expect(timeCallWinner({ p1: 5, p2: 3 })).toBe('p1');
    expect(timeCallWinner({ p1: 2, p2: 6 })).toBe('p2');
    expect(timeCallWinner({ p1: 5, p2: 4 })).toBeNull();
    expect(timeCallWinner({ p1: 4, p2: 4 })).toBeNull();
  });
});
