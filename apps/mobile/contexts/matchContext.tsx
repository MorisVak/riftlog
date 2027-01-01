import React, { createContext, ReactNode, useContext, useState } from 'react';
import { randomUUID } from 'expo-crypto';
import { EXTRA_TURNS, normalizeNote } from '@riftlog/core';
import type {
  CardRef,
  DeckSnapshot,
  Game,
  Match,
  Player,
  PlayerId,
  ScoringAction,
  ScoringMode,
  SideboardPlan,
} from '@riftlog/core';

/**
 * Defaults a match still falls back on. The pre-match setup sheet now supplies
 * format and player names (see MatchConfig); `playerNames` here is the
 * fallback used when a name field is left blank. The slots are not
 * interchangeable — `p1` is always the device owner, `p2` the opponent.
 */
const DEFAULTS = {
  playerNames: ['You', 'Opponent'] as const,
};

/**
 * Player-supplied configuration for a new match, collected by the pre-match
 * setup sheet. Names may be blank — `startMatch` falls back to DEFAULTS.
 *
 * `timeLimitSeconds` is null for an untimed match (the default). When set, one
 * countdown covers the whole match and keeps running between games; see
 * `Match.timeLimitSeconds` and `lib/clock`.
 */
export type MatchConfig = {
  bestOf: 1 | 3;
  playerNames: [string, string];
  timeLimitSeconds: number | null;
  /**
   * The deck you (p1) are playing, or null for "no deck". Optional in the
   * setup sheet and only offered when signed in. Persisted as the match's
   * `deck_version_id` — the exact immutable version, so later edits, renames,
   * or deleting the deck never change what history says you played.
   */
  deck: DeckSnapshot | null;
  /**
   * The opponent's legend, picked in setup (required there whenever the card
   * catalog is loaded). Stored on p2 for History's visuals; p1's legend comes
   * from `deck`.
   */
  opponentLegend: CardRef | null;
  /**
   * Your legend when no deck is chosen (optional in setup) — for a deck you
   * haven't uploaded yet. A chosen deck's legend wins over it.
   */
  yourLegend: CardRef | null;
  /**
   * How the board scores this match — the profile's setting (`detailed` for
   * guests). Fixed for the whole match; see `Match.scoringMode`.
   */
  scoringMode: ScoringMode;
  /** Match mode: the room your opponent joined (see `Match.room`). */
  room?: Match['room'];
};

/**
 * The result a player declares when ending a game. A real winner, or a draw
 * (recorded as `winnerId: null` on the frozen Game).
 */
export type GameResult = PlayerId | 'draw';

/**
 * Lifecycle phase of the current match. Derived from `match`, never stored —
 * see the derivation in the provider. Drives both the play-screen render and
 * the tab-bar visibility.
 */
export type MatchPhase = 'idle' | 'playing' | 'between-games' | 'over';

export type MatchContextType = {
  match: Match | null;

  // Derived/convenience
  gameStarted: boolean;
  currentGame: Game | null;
  phase: MatchPhase;

  // Match lifecycle
  startMatch: (config: MatchConfig) => void;
  resumeMatch: (match: Match) => void;
  endMatch: () => void;
  /** From the match-over screen: the same players, legends, deck and clock again. */
  rematch: () => void;
  endGame: (result: GameResult) => void;
  advanceGame: () => void;
  concludeMatch: () => void;

  // Timed mode. No-ops on an untimed match or when already in that state.
  pauseClock: () => void;
  resumeClock: () => void;

  /** Your sideboard plans for this matchup (see `Match.sideboard`). */
  setMatchPlans: (matchId: string, update: (plans: SideboardPlan[]) => SideboardPlan[]) => void;
  /** Which of them the break shows. */
  pickMatchPlan: (planId: string) => void;

  /** Count turns after time ran out (see core `timeCall`): +1, or -1 to undo. */
  countTurn: (delta: 1 | -1) => void;

  // Score actions (intent-named, player-oriented)
  /**
   * Score a point, recording HOW it was taken (the button pressed) — or null
   * on a `simple`-mode board, which doesn't ask.
   */
  incrementScore: (playerId: PlayerId, action: ScoringAction | null) => void;
  /** Take a point back (tap on the numeral); recorded as a correction. */
  decrementScore: (playerId: PlayerId) => void;

  // Notes. Work during the match AND on the match-over screen (the match is
  // already saved then — MatchSync re-syncs when notes change).
  /** Set (or clear, with blank text) the note on game `gameIndex`. */
  setGameNote: (gameIndex: number, text: string) => void;
  /** Set (or clear) the note on the whole match — the round. */
  setMatchNote: (text: string) => void;
  setScore: (playerId: PlayerId, value: number) => void;
};

const MatchContext = createContext<MatchContextType | undefined>(undefined);

const nowIso = () => new Date().toISOString();

/** Game wins a player needs to take the match for the given format. */
const winsToTakeMatch = (bestOf: 1 | 3) => (bestOf === 1 ? 1 : 2);

/**
 * End a match from the current standings: more game wins takes it; level
 * standings are a draw, but only once a game has actually been decided. Stamps
 * endedAt. Pure — returns a new Match.
 *
 * At 0–0 with nothing played there's no result to record — that's an abandon,
 * not a draw — so the match is returned unchanged (no settle). The existing
 * `endGame` caller always passes a games array with the current game frozen,
 * so a game is decided there; the guard only matters for an early conclude.
 */
const settleMatch = (match: Match): Match => {
  const w1 = match.players.find((p) => p.id === 'p1')?.gameWins ?? 0;
  const w2 = match.players.find((p) => p.id === 'p2')?.gameWins ?? 0;

  if (w1 === w2 && !match.games.some((g) => g.endedAt !== null)) return match;

  const winnerId: PlayerId | null = w1 > w2 ? 'p1' : w2 > w1 ? 'p2' : null;
  return { ...match, winnerId, endedAt: nowIso(), sideboard: undefined };
};

const makeGame = (): Game => ({
  id: randomUUID(),
  scoresAtEnd: { p1: 0, p2: 0 },
  winnerId: null,
  startedAt: nowIso(),
  endedAt: null,
  events: [],
});

const makePlayer = (id: PlayerId, name: string): Player => ({
  id,
  name,
  gameScore: 0,
  gameWins: 0,
  xp: 0,
  userId: null,
});

/** A fresh match from its setup. */
const makeMatch = (config: MatchConfig): Match => {
  // Blank name fields fall back to the generic "You" / "Opponent".
  const nameFor = (i: 0 | 1) => config.playerNames[i].trim() || DEFAULTS.playerNames[i];
  // Your legend: the deck's, else the one picked without a deck.
  const legend = config.deck?.list.legend ?? config.yourLegend;

  return {
    id: randomUUID(),
    bestOf: config.bestOf,
    players: [
      {
        ...makePlayer('p1', nameFor(0)),
        ...(config.deck ? { deck: config.deck } : {}),
        ...(legend ? { legend } : {}),
      },
      {
        ...makePlayer('p2', nameFor(1)),
        ...(config.opponentLegend ? { legend: config.opponentLegend } : {}),
      },
    ],
    games: [makeGame()],
    currentGameIndex: 0,
    winnerId: null,
    startedAt: nowIso(),
    endedAt: null,
    // The clock is anchored on game 1's startedAt (stamped in the same tick
    // by makeGame above), so it begins the moment play begins.
    timeLimitSeconds: config.timeLimitSeconds,
    clockPausedAt: null,
    clockPausedMs: 0,
    scoringMode: config.scoringMode,
    ...(config.room ? { room: config.room } : {}),
    hostUserId: null,
    guestUserIds: [],
  };
};

const MatchProvider = ({ children }: { children: ReactNode }) => {
  const [match, setMatch] = useState<Match | null>(null);

  const startMatch = (config: MatchConfig) => setMatch(makeMatch(config));

  /**
   * Play the same matchup again, straight from the match-over screen (the
   * finished match was saved when it ended). A new id and a new clock.
   */
  const rematch = () => {
    setMatch((prev) => {
      if (!prev || prev.endedAt === null) return prev;
      const [p1, p2] = prev.players;
      return makeMatch({
        bestOf: prev.bestOf,
        playerNames: [p1?.name ?? '', p2?.name ?? ''],
        timeLimitSeconds: prev.timeLimitSeconds ?? null,
        deck: p1?.deck ?? null,
        yourLegend: p1?.legend ?? null,
        opponentLegend: p2?.legend ?? null,
        scoringMode: prev.scoringMode ?? 'detailed',
        // The opponent gets the rematch too, without joining again.
        room: prev.room,
      });
    });
  };

  /**
   * Rehydrate an in-progress match from the local store on launch (offline
   * recovery). Only restores when nothing is currently active, so it never
   * clobbers a live match. Persistence side-effects live in MatchSync.
   */
  const resumeMatch = (restored: Match) => {
    setMatch((prev) => prev ?? restored);
  };

  const endMatch = () => {
    // Discard the active match. The completed-match write already happened on
    // the endedAt transition (MatchSync); this just clears the in-memory state.
    setMatch(null);
  };

  /**
   * Freeze the current game with the player-declared result, then decide the
   * match. Works generically for Bo1 and Bo3, settling when either the win
   * threshold is reached or the format's games are exhausted:
   *   - Bo1 is always settled after its single game (winner or draw).
   *   - Bo3 is settled once a player reaches 2 game wins, OR after the 3rd
   *     game is played — capped at `bestOf` so draws can't run on forever.
   *   - A drawn game with someone already ahead settles the series too: a draw
   *     can't be replayed, so the game leader takes it (1–0 then a draw is a
   *     win for whoever took game 1). Level standings still play on, so an
   *     opening draw doesn't end a Bo3 at 0–0.
   * On settle, `settleMatch` resolves the winner (or a draw) from standings.
   * When the match isn't settled the game is left frozen and the match enters
   * the `between-games` phase; the next game is created by `advanceGame()`.
   */
  const endGame = (result: GameResult) => {
    setMatch((prev) => {
      if (!prev || prev.endedAt !== null) return prev;
      // Already ended (a double tap): it must not count as a second win.
      if (prev.games[prev.currentGameIndex]?.endedAt !== null) return prev;

      const winnerId: PlayerId | null = result === 'draw' ? null : result;

      const players = prev.players.map((p) =>
        winnerId !== null && p.id === winnerId
          ? { ...p, gameWins: p.gameWins + 1 }
          : p,
      );

      const scoresAtEnd: Record<PlayerId, number> = {
        p1: prev.players.find((p) => p.id === 'p1')?.gameScore ?? 0,
        p2: prev.players.find((p) => p.id === 'p2')?.gameScore ?? 0,
      };

      const games = prev.games.map((g, i) =>
        i === prev.currentGameIndex
          ? { ...g, scoresAtEnd, winnerId, endedAt: nowIso() }
          : g,
      );

      const winsNeeded = winsToTakeMatch(prev.bestOf);
      const reachedWins = players.some((p) => p.gameWins >= winsNeeded);
      // Hard cap: a Bo{n} can never exceed n games. The game just frozen is
      // currentGameIndex; if it was the last slot, the match ends now regardless
      // of standings (all-draws / 1-1-with-a-draw resolve to a draw via
      // settleMatch). Without this, draws never settle and advanceGame() runs
      // unbounded into game 4, 5, 6…
      const capReached = prev.currentGameIndex + 1 >= prev.bestOf;
      // A draw ends the series whenever it leaves someone ahead: the drawn game
      // yields no win, so the standings can't change in the leader's disfavour
      // and there's nothing left to decide — game 1 to p1 then a drawn game 2 is
      // a match win for p1. At level standings (an opening draw, or 1–1) there
      // IS still something to decide, so those play on to the cap.
      const wins = (id: PlayerId) =>
        players.find((p) => p.id === id)?.gameWins ?? 0;
      const drawnWithLeader = winnerId === null && wins('p1') !== wins('p2');

      if (reachedWins || capReached || drawnWithLeader) {
        return settleMatch({ ...prev, players, games });
      }
      return { ...prev, players, games };
    });
  };

  /**
   * Start the next game of a Bo3 after the between-games screen. Resets live
   * scores via a fresh Game and advances the index. No-op if the current game
   * isn't frozen or the match is already over.
   */
  const advanceGame = () => {
    setMatch((prev) => {
      if (!prev || prev.endedAt !== null) return prev;
      const current = prev.games[prev.currentGameIndex];
      if (!current || current.endedAt === null) return prev;

      const nextGame = makeGame();
      return {
        ...prev,
        // Live score lives on Player.gameScore — reset it for the new game.
        players: prev.players.map((p) => ({ ...p, gameScore: 0 })),
        games: [...prev.games, nextGame],
        currentGameIndex: prev.currentGameIndex + 1,
        turnsDone: undefined,
      };
    });
  };

  /**
   * End the series immediately from current standings — the manual escape hatch
   * a Bo3 ("round") needs when it must stop before it's naturally decided (e.g.
   * time runs out at 1–0 or 1–1). `settleMatch` makes the leader the winner, or
   * a draw if level with a game already decided; stamping `endedAt` flips the
   * derived phase to `'over'`, routing to the match overview. No-op if there's
   * no match, it's already over, or nothing has been played (0–0 abandon).
   */
  const concludeMatch = () => {
    setMatch((prev) => {
      if (!prev || prev.endedAt !== null) return prev;
      return settleMatch(prev);
    });
  };

  /**
   * Stop the clock for an interruption. Only the pause *start* is recorded —
   * the elapsed pause is banked on resume, so the countdown stays derived from
   * timestamps instead of being ticked down.
   */
  const pauseClock = () => {
    setMatch((prev) => {
      if (!prev || prev.timeLimitSeconds == null || prev.clockPausedAt) return prev;
      return { ...prev, clockPausedAt: nowIso() };
    });
  };

  /** Resume, banking however long this pause lasted. */
  const resumeClock = () => {
    setMatch((prev) => {
      if (!prev?.clockPausedAt) return prev;
      const paused = Date.now() - Date.parse(prev.clockPausedAt);
      return {
        ...prev,
        clockPausedAt: null,
        clockPausedMs: (prev.clockPausedMs ?? 0) + Math.max(0, paused),
      };
    });
  };

  const setMatchPlans: MatchContextType['setMatchPlans'] = (matchId, update) => {
    setMatch((prev) => {
      if (!prev || prev.id !== matchId || prev.endedAt !== null) return prev;
      return { ...prev, sideboard: { ...prev.sideboard, plans: update(prev.sideboard?.plans ?? []) } };
    });
  };

  const pickMatchPlan = (planId: string) => {
    setMatch((prev) =>
      prev?.sideboard ? { ...prev, sideboard: { ...prev.sideboard, pickedId: planId } } : prev,
    );
  };

  const countTurn = (delta: 1 | -1) => {
    setMatch((prev) => {
      if (!prev || prev.endedAt !== null) return prev;
      const turnsDone = Math.min(EXTRA_TURNS + 1, Math.max(0, (prev.turnsDone ?? 0) + delta));
      return { ...prev, turnsDone };
    });
  };

  const updatePlayer = (
    playerId: PlayerId,
    updater: (player: Player) => Player,
  ) => {
    setMatch((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        players: prev.players.map((p) => (p.id === playerId ? updater(p) : p)),
      };
    });
  };

  /**
   * Change a player's live score by ±1 AND append the matching point event to
   * the current game, in one update so the score and the timeline can't drift.
   * A take-back at 0 changes nothing, so nothing is recorded. Ignored once the
   * current game is frozen (between games / match over).
   */
  const changeScore = (
    playerId: PlayerId,
    delta: 1 | -1,
    action: ScoringAction | null,
  ) => {
    setMatch((prev) => {
      if (!prev || prev.endedAt !== null) return prev;
      const game = prev.games[prev.currentGameIndex];
      const player = prev.players.find((p) => p.id === playerId);
      if (!game || game.endedAt !== null || !player) return prev;
      if (delta === -1 && player.gameScore === 0) return prev;

      const event = {
        atMs: Math.max(0, Date.now() - Date.parse(game.startedAt)),
        playerId,
        delta,
        action,
      };
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId ? { ...p, gameScore: p.gameScore + delta } : p,
        ),
        games: prev.games.map((g, i) =>
          i === prev.currentGameIndex
            ? { ...g, events: [...(g.events ?? []), event] }
            : g,
        ),
      };
    });
  };

  const setGameNote = (gameIndex: number, text: string) => {
    const note = normalizeNote(text) ?? undefined;
    setMatch((prev) => {
      if (!prev || !prev.games[gameIndex]) return prev;
      return {
        ...prev,
        games: prev.games.map((g, i) => (i === gameIndex ? { ...g, notes: note } : g)),
      };
    });
  };

  const setMatchNote = (text: string) => {
    const note = normalizeNote(text) ?? undefined;
    setMatch((prev) => (prev ? { ...prev, notes: note } : prev));
  };

  const incrementScore = (playerId: PlayerId, action: ScoringAction | null) =>
    changeScore(playerId, 1, action);

  const decrementScore = (playerId: PlayerId) => changeScore(playerId, -1, null);

  // Not used by the board; it jumps a score without recording point events, so
  // a game set this way has a timeline that doesn't add up to its final score.
  const setScore = (playerId: PlayerId, value: number) => {
    updatePlayer(playerId, (p) => ({ ...p, gameScore: Math.max(value, 0) }));
  };

  const gameStarted = match !== null && match.endedAt === null;
  const currentGame = match?.games[match.currentGameIndex] ?? null;

  const phase: MatchPhase =
    match === null
      ? 'idle'
      : match.endedAt !== null
        ? 'over'
        : currentGame?.endedAt != null
          ? 'between-games'
          : 'playing';

  return (
    <MatchContext.Provider
      value={{
        match,
        gameStarted,
        currentGame,
        phase,
        startMatch,
        resumeMatch,
        endMatch,
        rematch,
        endGame,
        advanceGame,
        concludeMatch,
        pauseClock,
        resumeClock,
        setMatchPlans,
        pickMatchPlan,
        countTurn,
        setGameNote,
        setMatchNote,
        incrementScore,
        decrementScore,
        setScore,
      }}
    >
      {children}
    </MatchContext.Provider>
  );
};

export const useMatch = () => {
  const context = useContext(MatchContext);
  if (!context) throw new Error('useMatch must be used within MatchProvider');
  return context;
};

export default MatchProvider;
