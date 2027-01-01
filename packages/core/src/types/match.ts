import type { SideboardPlan } from '../decks/sideboardPlan';
import type { CardRef, DeckSnapshot } from './deck';

/**
 * The local identity of a player *within a single match*.
 * Independent of any Supabase user account.
 */
export type PlayerId = 'p1' | 'p2';

export type Player = {
  id: PlayerId;
  name: string;
  gameScore: number;
  gameWins: number;
  xp: number;
  deck?: DeckSnapshot;
  /**
   * The legend this player played: yours from your deck, the opponent's
   * picked in match setup. Absent on matches from before setup asked, and
   * yours when no deck was chosen. Stored with the player in `matches.players`
   * — only ever read back for your own history (never aggregated across users).
   */
  legend?: CardRef;
  /**
   * Forward-compatible: Supabase user ID once auth lands.
   * null for players who don't have a Riftlog account.
   */
  userId: string | null;
};

/** How a point was taken on the board (the three scoring buttons). */
export type ScoringAction = 'conquer' | 'hold' | 'special';

/**
 * How the board scores, a setting on the profile (`profiles.scoring_mode`):
 *
 * - `simple` — shown as "Classic": a plain counter, − and +. What new players
 *   and guests get (playtesters mostly just wanted to count points). Points
 *   are recorded without an action (`PointEvent.action: null`).
 * - `detailed` — say HOW each point was taken: conquer / hold / special.
 */
export type ScoringMode = 'detailed' | 'simple';

export const SCORING_MODES: readonly ScoringMode[] = ['detailed', 'simple'];

/** The stored value, defensively: anything unknown reads as `detailed`. */
export function parseScoringMode(value: unknown): ScoringMode {
  return value === 'simple' ? 'simple' : 'detailed';
}

/**
 * One change to a player's score during a game — the raw material of the
 * match detail's score graph.
 */
export type PointEvent = {
  /** Milliseconds after the game's `startedAt` (wall clock, pauses included). */
  atMs: number;
  playerId: PlayerId;
  /** +1 for a point scored, -1 for a point taken back (tap on the numeral). */
  delta: 1 | -1;
  /**
   * How the point was scored; null for a correction (`delta: -1`), and for
   * every point scored in `simple` mode (no action is asked for).
   */
  action: ScoringAction | null;
};

export type Game = {
  id: string;
  scoresAtEnd: Record<PlayerId, number>;
  winnerId: PlayerId | null;
  startedAt: string; // ISO-8601
  endedAt: string | null;
  /**
   * Every score change in this game, in order. Optional: games played before
   * point recording existed (and outbox entries queued before it) have none,
   * and their detail view shows only the final score.
   */
  events?: PointEvent[];
  /** The player's note on this game (see `normalizeNote`); absent = none. */
  notes?: string;
};

export type Match = {
  id: string;
  bestOf: 1 | 3;
  players: Player[]; // length 2 for v1
  games: Game[]; // includes the in-progress game
  currentGameIndex: number;
  winnerId: PlayerId | null;
  startedAt: string;
  endedAt: string | null;

  /**
   * Timed mode. `null` = untimed (the default).
   *
   * One countdown for the WHOLE match — the Bo1's game, or the entire Bo3
   * series — anchored on the first game's `startedAt`. It never pauses:
   * sideboarding between games in a Bo3 runs on the same clock, and it keeps
   * counting past zero into overtime.
   *
   * Only the configured limit is stored. Remaining time is always *derived*
   * from wall-clock (`limit - (now - firstGame.startedAt) - paused time`), so
   * there is no tick state to keep in sync — backgrounding the app, reloading
   * JS, or restoring an interrupted match from the outbox all recompute the
   * same value. Elapsed time for a finished match comes from
   * `startedAt`/`endedAt`.
   */
  timeLimitSeconds: number | null;

  /**
   * When the clock was paused (ISO-8601), or null while it's running. The
   * players can stop the clock on the board for an interruption — a judge
   * call, a spill — and resume it after.
   */
  clockPausedAt: string | null;

  /**
   * Total milliseconds the clock has spent paused across the match, banked on
   * each resume. Subtracting this (plus any in-progress pause) from wall-clock
   * elapsed is what keeps the countdown derivable rather than ticked.
   */
  clockPausedMs: number;

  /**
   * Forward-compatible for v2 QR co-recording feature.
   * For now: null/empty until auth lands and QR scanning is built.
   */
  hostUserId: string | null;
  guestUserIds: string[];

  /**
   * How this match is scored on the board, fixed when it starts (from the
   * profile's setting), so a profile that loads late can't swap the buttons
   * mid-game. Absent on matches from before the setting = `detailed`. Not
   * persisted to Postgres — the recorded points say how each game was scored.
   */
  scoringMode?: ScoringMode;

  /**
   * Turns finished since time ran out in the current game (see `timeCall`);
   * absent = none yet. Live-board state, not persisted to Postgres.
   */
  turnsDone?: number;

  /**
   * Your sideboard plans that fit the opponent's legend (Bo3 with a deck), so
   * the break shows them without a connection. Absent = not read yet. Only
   * while the match runs: dropped when it ends, never saved with it.
   */
  sideboard?: { plans: SideboardPlan[]; pickedId?: string };

  /**
   * Match mode: the room that links this match with the opponent's account.
   * The server gives them their own copy once it's saved. Not stored with it.
   */
  room?: {
    id: string;
    /** Your opponent may see your deck afterwards. */
    share: boolean;
  };

  notes?: string;
  tags?: string[];
};
