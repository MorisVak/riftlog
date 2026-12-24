import type { PlayerId } from '../types/match';

/**
 * When a round's time runs out mid-game (Riftbound Tournament Rules 408.2,
 * updated 2026-10-09): the player whose turn it is finishes it, three more
 * turns are played, then the game ends. A lead of two or more points wins
 * it; anything closer is a draw.
 *
 * The app only counts and says so — the players still end the game.
 */
export const EXTRA_TURNS = 3;
export const TIME_CALL_LEAD = 2;

/**
 * Where the end of the round stands, from how many turns have finished since
 * time ran out: the turn being finished (`current`), extra turn n, or `over`.
 */
export type TimeCall = { kind: 'current' } | { kind: 'extra'; n: number } | { kind: 'over' };

export function timeCall(turnsDone: number): TimeCall {
  if (turnsDone <= 0) return { kind: 'current' };
  if (turnsDone <= EXTRA_TURNS) return { kind: 'extra', n: turnsDone };
  return { kind: 'over' };
}

/** Who takes a game stopped on time; null = a draw. */
export function timeCallWinner(scores: Record<PlayerId, number>): PlayerId | null {
  const lead = scores.p1 - scores.p2;
  if (Math.abs(lead) < TIME_CALL_LEAD) return null;
  return lead > 0 ? 'p1' : 'p2';
}
