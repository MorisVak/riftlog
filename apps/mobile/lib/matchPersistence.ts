import { normalizeNote, type CardRef, type Database, type Match } from '@riftlog/core';
import { supabase } from './supabase';
import { DEMO, demoMatch } from './demo';
import { totalPausedMs } from './clock';
import { deliverRoom } from './matchRoom';

type MatchInsert = Database['public']['Tables']['matches']['Insert'];
type GameInsert = Database['public']['Tables']['games']['Insert'];
export type MatchRow = Database['public']['Tables']['matches']['Row'];
export type GameRow = Database['public']['Tables']['games']['Row'];

/** The deck a match was played with, as read back for History. */
export type MatchDeckRef = {
  /** The deck itself — the History link opens this. */
  id: string;
  /** Its CURRENT name (renames show up in old matches too). */
  name: string;
  /** Soft-deleted since: still named, no longer linkable. */
  archivedAt: string | null;
  /** The immutable version the match was played with. */
  versionId: string;
  /** The deck has been edited since: its current list isn't the one played. */
  edited: boolean;
  /** The legend of the version played (from its list). */
  legend: CardRef | null;
  /** The legend of the deck's current version — the printing the deck shows. */
  currentLegend: CardRef | null;
};

/** A match row with its games embedded (newest match first; games by index). */
/** A game as the list reads it: no points, no notes (see LIST_GAME_COLUMNS). */
export type ListGameRow = Pick<
  GameRow,
  'id' | 'game_index' | 'scores_at_end' | 'winner_id' | 'started_at' | 'ended_at'
>;

export type MatchWithGames = MatchRow & {
  games: GameRow[];
  /** null when no deck was chosen (or the match predates deck selection). */
  deck: MatchDeckRef | null;
};

/** A match as History and Home read it: its games without points or notes. */
export type MatchListRow = Omit<MatchWithGames, 'games'> & { games: ListGameRow[] };

const SAVE_TIMEOUT_MS = 20_000;

/**
 * Persist a SETTLED match (and its games) directly to Postgres. The device has
 * already resolved the Bo3 / draw outcome in matchContext — this only writes
 * what's settled, it never re-derives anything.
 *
 * IDs are client-generated UUIDs, so writes are upserts by primary key and are
 * safe to retry. `user_id` is omitted: the DB defaults it to auth.uid(), and
 * RLS pins it. The match row is written before its games (FK dependency).
 *
 * Errors propagate to the caller, the outbox (`lib/sync.ts`), which retries.
 */
export async function saveCompletedMatch(match: Match): Promise<void> {
  if (DEMO) return; // Demo mode writes nothing (lib/demo.ts).
  if (!match.endedAt) {
    throw new Error('saveCompletedMatch called with an unsettled match');
  }

  const matchRow: MatchInsert = {
    id: match.id,
    best_of: match.bestOf,
    winner_id: match.winnerId,
    // jsonb columns: the Player/score shapes are plain JSON at runtime. The
    // chosen deck is NOT copied in here — it's referenced by version id below,
    // and the version already holds the immutable list.
    players: match.players.map(({ deck: _deck, ...player }) => player) as unknown as MatchInsert['players'],
    // The exact deck version p1 played, or null for "no deck". The DB's
    // composite FK only accepts the caller's own versions.
    deck_version_id: match.players.find((p) => p.id === 'p1')?.deck?.versionId ?? null,
    started_at: match.startedAt,
    ended_at: match.endedAt,
    // Timed mode: only the configured limit is persisted — how long the match
    // actually ran (and so whether it went to overtime) is derived from
    // started_at / ended_at. null for an untimed match.
    // `?? null` covers a match queued in the outbox before timed mode existed.
    time_limit_seconds: match.timeLimitSeconds ?? null,
    // Total time the clock was paused (a pause still open at the end counts up
    // to endedAt), so History's "played" excludes it. 0 for untimed matches
    // and for outbox entries queued before pausing existed.
    clock_paused_ms: Math.round(totalPausedMs(match, Date.parse(match.endedAt))),
    host_user_id: match.hostUserId,
    guest_user_ids: match.guestUserIds,
    // The round note; blank is stored as null.
    notes: normalizeNote(match.notes),
  };

  // A connection that hangs counts as failed (Android would wait forever).
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), SAVE_TIMEOUT_MS);
  try {
    const { error: matchError } = await supabase
      .from('matches')
      .upsert(matchRow)
      .abortSignal(timeout.signal);
    if (matchError) throw matchError;

    const gameRows: GameInsert[] = match.games.map((game, index) => ({
      id: game.id,
      match_id: match.id,
      game_index: index,
      scores_at_end: game.scoresAtEnd as unknown as GameInsert['scores_at_end'],
      winner_id: game.winnerId,
      started_at: game.startedAt,
      ended_at: game.endedAt,
      // The point-by-point record for the match detail's timeline. `?? []`
      // covers games (and outbox entries) from before recording existed.
      events: (game.events ?? []) as unknown as GameInsert['events'],
      notes: normalizeNote(game.notes),
    }));

    const { error: gamesError } = await supabase
      .from('games')
      .upsert(gameRows)
      .abortSignal(timeout.signal);
    if (gamesError) throw gamesError;

    // Match mode: the opponent gets their copy. Part of saving, so a lost
    // connection keeps the match queued and this is tried again with it.
    if (match.room) await deliverRoom(match.room, match.id, timeout.signal);
  } finally {
    clearTimeout(timer);
  }
}

// Match history is read from Postgres, newest first, with each match's games
// (by game_index). RLS scopes both tables to the caller's own rows, so no
// user filter is needed. `lib/matchHistory.ts` decides what to read when.

// matches → deck_versions → decks. Both hops name their FK: decks and
// deck_versions are related both ways (a version's deck, a deck's current
// version), so PostgREST needs the hint to pick one.
// The deck played, shared by the list and the detail.
const DECK_COLUMNS =
  // `legend` is just that field of the version's list (a JSON path, not the
  // whole list): the fallback for matches saved before legends were stored.
  'deck_version:deck_versions!matches_deck_version_fkey(id, legend:list->legend, ' +
  'deck:decks!deck_versions_deck_id_owner_id_fkey(' +
  'id, name, archived_at, current_version_id, ' +
  // The deck's current legend too: its printing (an alt art from a deck
  // code) is what the deck shows, and older versions may name only the card.
  'current:deck_versions!decks_current_version_fkey(legend:list->legend)))';

/**
 * The list (History, Home) reads only what its rows show of each game — not
 * the recorded points (`events`) or notes, which only the match detail
 * needs: they were most of the payload, re-read on every visit.
 */
const LIST_GAME_COLUMNS = 'id, game_index, scores_at_end, winner_id, started_at, ended_at';
const HISTORY_COLUMNS = `*, games(${LIST_GAME_COLUMNS}), ${DECK_COLUMNS}`;
/** The match detail: every game in full (points for the graphs, notes). */
const DETAIL_COLUMNS = `*, games(*), ${DECK_COLUMNS}`;

type HistoryRow<G = GameRow> = MatchRow & {
  games: G[];
  deck_version: {
    id: string;
    legend: CardRef | null;
    deck: {
      id: string;
      name: string;
      archived_at: string | null;
      current_version_id: string | null;
      current: { legend: CardRef | null } | null;
    } | null;
  } | null;
};

const withDeck = <G,>({ deck_version, ...row }: HistoryRow<G>): MatchRow & {
  games: G[];
  deck: MatchDeckRef | null;
} => {
  const deck = deck_version?.deck ?? null;
  return {
    ...row,
    deck:
      deck_version && deck
        ? {
            id: deck.id,
            name: deck.name,
            archivedAt: deck.archived_at,
            versionId: deck_version.id,
            edited: deck.current_version_id !== deck_version.id,
            legend: deck_version.legend ?? null,
            currentLegend: deck.current?.legend ?? null,
          }
        : null,
  };
};

/** `size` matches from the `from`th newest on, and how many there are in all. */
export async function fetchHistoryPage(
  from: number,
  size: number,
): Promise<{ rows: MatchListRow[]; count: number }> {
  const { data, error, count } = await supabase
    .from('matches')
    .select(HISTORY_COLUMNS, { count: 'exact' })
    .order('ended_at', { ascending: false })
    // Two matches ending at the same moment keep their order between pages.
    .order('id')
    .range(from, from + size - 1)
    .order('game_index', { referencedTable: 'games', ascending: true })
    .returns<HistoryRow<ListGameRow>[]>();

  if (error) throw error;
  const rows = (data ?? []).map(withDeck);
  return { rows, count: count ?? from + rows.length };
}

/**
 * One match (games in order, with their point events, plus the deck played)
 * for the match detail screen. null if it doesn't exist or isn't the caller's.
 */
export async function fetchMatch(id: string): Promise<MatchWithGames | null> {
  if (DEMO) return demoMatch(id);
  const { data, error } = await supabase
    .from('matches')
    .select(DETAIL_COLUMNS)
    .eq('id', id)
    .order('game_index', { referencedTable: 'games', ascending: true })
    .returns<HistoryRow[]>()
    .maybeSingle();

  if (error) throw error;
  return data ? withDeck(data) : null;
}

/**
 * Permanently delete a match and all of its games. The `games.match_id` FK is
 * `on delete cascade`, so removing the match row removes its games in the same
 * statement — no orphaned game rows are ever left behind. RLS scopes the delete
 * to the caller's own match (`user_id = auth.uid()`), so a user can only delete
 * their own. Errors propagate to the caller.
 */
export async function deleteMatch(matchId: string): Promise<void> {
  if (DEMO) return;
  const { error } = await supabase.from('matches').delete().eq('id', matchId);
  if (error) throw error;
}

/**
 * Permanently delete several matches (and, by cascade, their games) in one
 * statement — multi-select in History. RLS limits it to the caller's own rows;
 * ids that aren't theirs are simply not deleted.
 */
export async function deleteMatches(matchIds: string[]): Promise<void> {
  if (DEMO) return;
  if (matchIds.length === 0) return;
  const { error } = await supabase.from('matches').delete().in('id', matchIds);
  if (error) throw error;
}

/**
 * Edit the round note on a saved match (match detail, any time later). Owner
 * RLS scopes it; blank text clears it. Returns the stored value.
 */
export async function updateMatchNote(
  matchId: string,
  text: string,
): Promise<string | null> {
  const notes = normalizeNote(text);
  if (DEMO) return notes;
  const { error } = await supabase.from('matches').update({ notes }).eq('id', matchId);
  if (error) throw error;
  return notes;
}

/** Edit one game's note on a saved match. Same rules as `updateMatchNote`. */
export async function updateGameNote(
  gameId: string,
  text: string,
): Promise<string | null> {
  const notes = normalizeNote(text);
  if (DEMO) return notes;
  const { error } = await supabase.from('games').update({ notes }).eq('id', gameId);
  if (error) throw error;
  return notes;
}

/** How many matches you have saved. */
export async function countMatches(): Promise<number> {
  const { count, error } = await supabase
    .from('matches')
    .select('id', { count: 'exact', head: true });
  if (error) throw error;
  return count ?? 0;
}
