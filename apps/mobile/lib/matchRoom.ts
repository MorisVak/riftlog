import { isDeckList, type CardRef, type Database, type DeckList, type Match } from '@riftlog/core';
import { supabase } from './supabase';
import { markHistoryStale } from './historyMark';

/**
 * Match mode: a room links two accounts for one match. The host's phone keeps
 * score; once that match is saved, the server makes the other player's copy.
 * Everything goes through RPCs (supabase/migrations/20270102100000_match_rooms.sql).
 */

type Functions = Database['public']['Functions'];
type Json = Functions['match_room']['Returns'];

/** The room as you see it. Names are null while that seat is empty. */
export type Room = {
  id: string;
  role: 'host' | 'guest';
  /** Only for the host, and only while someone can still join. */
  code: string | null;
  hostName: string | null;
  hostLegend: CardRef | null;
  guestName: string | null;
  guestReady: boolean;
  /** For the host only once the other player is ready. */
  guestLegend: CardRef | null;
  started: boolean;
  /** The host's match is saved. */
  finished: boolean;
  /** The other player has their copy. */
  delivered: boolean;
  /** Your own copy of the match. */
  matchId: string | null;
};

export type JoinError = 'not_found' | 'own_room' | 'full' | 'rate_limited';

// Plain JSON at runtime; the generated `Json` type can't see its shape.
const asJson = (card: CardRef | null) => (card ?? undefined) as unknown as Json | undefined;
const asRoom = (data: Json) => data as unknown as Room;

/** Open a room for a new match, or for one that's already saved. */
export async function createRoom(input: {
  bestOf: 1 | 3;
  legend: CardRef | null;
  matchId?: string;
}): Promise<Room> {
  const { data, error } = await supabase.rpc('create_match_room', {
    p_best_of: input.bestOf,
    p_legend: asJson(input.legend),
    p_match_id: input.matchId,
  });
  if (error) throw error;
  return asRoom(data);
}

/** null = the room is gone. */
export async function fetchRoom(id: string): Promise<Room | null> {
  const { data, error } = await supabase.rpc('match_room', { p_room: id });
  if (error) throw error;
  return data ? asRoom(data) : null;
}

export async function setRoomLegend(id: string, legend: CardRef | null): Promise<void> {
  const { error } = await supabase.rpc('set_room_legend', {
    p_room: id,
    p_legend: asJson(legend),
  });
  if (error) throw error;
}

export async function joinRoom(code: string): Promise<Room | JoinError> {
  const { data, error } = await supabase.rpc('join_match_room', { p_code: code });
  if (error) throw error;
  const failed = (data as { error?: JoinError }).error;
  return failed ?? asRoom(data);
}

/** "I'm ready". false = too late, or the room is gone. */
export async function readyInRoom(
  id: string,
  choice: { deckVersionId: string | null; legend: CardRef | null; share: boolean },
): Promise<boolean> {
  const { data, error } = await supabase.rpc('ready_match_room', {
    p_room: id,
    p_deck_version_id: choice.deckVersionId ?? undefined,
    p_legend: asJson(choice.legend),
    p_share: choice.share,
  });
  if (error) throw error;
  return data;
}

/** "Change deck", until the host starts. */
export async function unreadyInRoom(id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('unready_match_room', { p_room: id });
  if (error) throw error;
  return data;
}

export async function leaveRoom(id: string): Promise<void> {
  const { error } = await supabase.rpc('leave_match_room', { p_room: id });
  if (error) throw error;
}

const START_TRIES = 4;
const START_RETRY_MS = 5000;

/** Tell the room its match has begun. Never throws: see MatchSync. */
export async function startRoom(room: NonNullable<Match['room']>, match: Match): Promise<void> {
  for (let i = 0; i < START_TRIES; i++) {
    const { error } = await supabase
      .rpc('start_match_room', {
        p_room: room.id,
        p_match_id: match.id,
        p_best_of: match.bestOf,
        p_legend: asJson(match.players[0]?.legend ?? null),
        p_share: room.share,
      })
      .then(
        (r) => r,
        (e: unknown) => ({ error: e }),
      );
    if (!error) return;
    await new Promise((resolve) => setTimeout(resolve, START_RETRY_MS));
  }
}

/**
 * The match is saved: the other player gets their copy. Safe to repeat.
 * Throws only when the server wasn't reached; an answer, even a refusal, is
 * final and must not keep your own saved match in the queue.
 */
export async function deliverRoom(
  room: NonNullable<Match['room']>,
  matchId: string,
  signal: AbortSignal,
): Promise<void> {
  const { error } = await supabase
    .rpc('deliver_match_room', { p_room: room.id, p_match_id: matchId, p_share: room.share })
    .abortSignal(signal);
  if (!error) return;
  if (!error.code) throw error;
  if (__DEV__) console.warn('[room] delivering failed:', error);
}

// ---- afterwards -------------------------------------------------------------

/** The opponent of a saved match who has it too. */
export type MatchOpponent = {
  name: string | null;
  hasDeck: boolean;
  /** Only if they share it: the version played. */
  deck: { name: string; list: DeckList } | null;
  /** They can see yours. */
  sharing: boolean;
};

/** null = nobody is linked to this match. */
export async function fetchMatchOpponent(matchId: string): Promise<MatchOpponent | null> {
  const { data, error } = await supabase.rpc('match_opponent', { p_match_id: matchId });
  if (error) throw error;
  if (!data) return null;
  const opponent = data as unknown as MatchOpponent;
  return {
    ...opponent,
    deck: opponent.deck && isDeckList(opponent.deck.list) ? opponent.deck : null,
  };
}

/** Let the opponent see the deck you played, or stop. */
export async function shareMatchDeck(matchId: string, share: boolean): Promise<void> {
  const { data, error } = await supabase.rpc('share_match_deck', {
    p_match_id: matchId,
    p_share: share,
  });
  if (error) throw error;
  if (!data) throw new Error('Not linked');
}

/** "Add your deck": any of your decks; the match takes its legend. */
export async function addMatchDeck(matchId: string, deckVersionId: string): Promise<void> {
  const { data, error } = await supabase.rpc('add_match_deck', {
    p_match_id: matchId,
    p_deck_version_id: deckVersionId,
  });
  if (error) throw error;
  if (!data) throw new Error('This match already has a deck');
  markHistoryStale();
}
