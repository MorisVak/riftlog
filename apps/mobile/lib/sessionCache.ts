import { useSyncExternalStore } from 'react';
import { loadMatchHistory } from './matchHistory';
import type { MatchListRow } from './matchPersistence';
import { fetchMyDecks, type Deck } from './decks';

/**
 * A server read kept **in memory for this session** — never written to the
 * device (Postgres stays the only store; see "Persistence architecture").
 * Screens show what was read last at once and refresh it quietly in the
 * background on focus. A refresh that returns the same data keeps the old
 * objects, so nothing downstream re-renders (memoized rows keep their props).
 * Cleared when the signed-in account changes (`clearSessionCaches`).
 *
 * Why: History and Home re-read every match on every tab switch (300–500 ms
 * on the network) and, with fresh objects each time, redrew every row.
 * A long history isn't read whole each time either (`lib/matchHistory.ts`).
 */
type Snapshot<T> = {
  data: T | null;
  error: string | null;
  /** Only the first part is here yet; the rest is being read. */
  partial: boolean;
};

export type SessionResource<T> = {
  /** Re-read from the server (shared if one is already in flight). */
  refresh: () => Promise<void>;
  /** Change the data in place, e.g. an optimistic delete (and its undo). */
  update: (fn: (cur: T | null) => T | null) => void;
  clear: () => void;
  /** Subscribe / read, for the hooks below (useSyncExternalStore). */
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => Snapshot<T>;
};

/**
 * For lists of `{ id }` rows: a fresh list that reuses the previous row
 * object wherever that row hasn't changed — so after a refresh that adds one
 * match, only that row is new and the other rows don't redraw.
 */
function shareRows<R extends { id: string }>(prev: R[] | null, next: R[]): R[] {
  if (!prev) return next;
  const old = new Map(prev.map((row) => [row.id, row]));
  const rows = next.map((row) => {
    const hit = old.get(row.id);
    // Rows kept from the last read are the same object: nothing to compare.
    return hit && (hit === row || JSON.stringify(hit) === JSON.stringify(row)) ? hit : row;
  });
  return rows.length === prev.length && rows.every((row, i) => row === prev[i]) ? prev : rows;
}

function createResource<R extends { id: string }>(
  /** Gets the rows it returned last, and may show a first part early. */
  fetcher: (have: R[] | null, onFirst: (rows: R[]) => void) => Promise<R[]>,
): SessionResource<R[]> {
  type T = R[];
  let snapshot: Snapshot<T> = { data: null, error: null, partial: false };
  let inFlight: Promise<void> | null = null;
  // Bumped by clear(): a read started for the previous account is dropped.
  let generation = 0;
  const listeners = new Set<() => void>();
  const set = (next: Snapshot<T>) => {
    snapshot = next;
    listeners.forEach((l) => l());
  };

  const refresh = () => {
    if (inFlight) return inFlight;
    const gen = generation;
    // A half-read list isn't one to build on.
    const have = snapshot.partial ? null : snapshot.data;
    inFlight = fetcher(have, (first) => {
      if (gen !== generation || snapshot.data !== null) return;
      set({ data: first, error: null, partial: true });
    })
      .then((data) => {
        if (gen !== generation) return;
        const next = shareRows(snapshot.data, data);
        // Unchanged: keep the objects already on screen (no re-render).
        if (next === snapshot.data && snapshot.error === null && !snapshot.partial) return;
        set({ data: next, error: null, partial: false });
      })
      .catch((e: unknown) => {
        if (gen !== generation) return;
        // With data already on screen, a failed refresh keeps it (offline).
        if (snapshot.data !== null) return;
        set({
          data: null,
          error: e instanceof Error ? e.message : 'Failed to load',
          partial: false,
        });
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };

  return {
    refresh,
    update: (fn) => {
      set({ ...snapshot, data: fn(snapshot.data), error: null });
    },
    clear: () => {
      generation += 1;
      inFlight = null;
      set({ data: null, error: null, partial: false });
    },
    subscribe: (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    getSnapshot: () => snapshot,
  };
}

/** Your matches, newest first, as History and Home read them. */
export const matchHistoryCache = createResource<MatchListRow>(loadMatchHistory);

/** Your decks (not archived), as the Decks tab, Home, Profile and the picker read them. */
export const myDecksCache = createResource<Deck>(fetchMyDecks);

// Named hooks, not a `.use()` method: the React Compiler treats a call named
// `use` like React's `use()` (allowed in conditions) and may skip it on some
// renders, which broke the order of hooks.

/** Your matches (and a first-load error), re-rendering when they change. */
export function useMatchHistory(): Snapshot<MatchListRow[]> {
  return useSyncExternalStore(matchHistoryCache.subscribe, matchHistoryCache.getSnapshot);
}

/** Your decks (and a first-load error), re-rendering when they change. */
export function useMyDecks(): Snapshot<Deck[]> {
  return useSyncExternalStore(myDecksCache.subscribe, myDecksCache.getSnapshot);
}

/** On sign-out or an account switch: nothing read for one account outlives it. */
export function clearSessionCaches() {
  matchHistoryCache.clear();
  myDecksCache.clear();
}
