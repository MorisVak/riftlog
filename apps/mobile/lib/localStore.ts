import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Match } from '@riftlog/core';

/**
 * Bounded, self-clearing local store for offline tolerance. Postgres is the
 * single source of truth; the device persists EXACTLY two kinds of match data
 * and nothing more — match history is never mirrored locally. (The card
 * catalog cache in lib/catalog.ts is public reference data, not match data.)
 *
 *   1. the single in-progress match (so an interrupted round survives a
 *      kill/restart), and
 *   2. an outbox of completed-but-unsynced matches (flushed on reconnect).
 *
 * Both clear themselves: the in-progress key is removed when the match ends or
 * is discarded; outbox entries are removed once confirmed in Postgres. These
 * two keys are the only match data this app writes to disk.
 *
 * (The Supabase auth session is stored separately by LargeSecureStore; that's
 * the session, not match data.)
 */
const KEYS = {
  inProgress: 'riftlog.inProgressMatch',
  outbox: 'riftlog.outbox',
} as const;

// ---- in-progress match -----------------------------------------------------

export async function saveInProgressMatch(match: Match): Promise<void> {
  await AsyncStorage.setItem(KEYS.inProgress, JSON.stringify(match));
}

export async function loadInProgressMatch(): Promise<Match | null> {
  const raw = await AsyncStorage.getItem(KEYS.inProgress);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Match;
  } catch {
    // Corrupt entry — drop it rather than wedge the app.
    await AsyncStorage.removeItem(KEYS.inProgress);
    return null;
  }
}

export async function clearInProgressMatch(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.inProgress);
}

// ---- outbox (completed-but-unsynced) ---------------------------------------

export async function getOutbox(): Promise<Match[]> {
  const raw = await AsyncStorage.getItem(KEYS.outbox);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Match[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    await AsyncStorage.removeItem(KEYS.outbox);
    return [];
  }
}

// Changes to the outbox run one after another: each reads the list and writes
// it back, so two at once would drop a match.
let outboxChain: Promise<unknown> = Promise.resolve();
const changeOutbox = (change: (cur: Match[]) => Match[]): Promise<void> => {
  const run = outboxChain.then(async () => {
    const next = change(await getOutbox());
    if (next.length === 0) await AsyncStorage.removeItem(KEYS.outbox);
    else await AsyncStorage.setItem(KEYS.outbox, JSON.stringify(next));
  });
  outboxChain = run.catch(() => {});
  return run;
};

/** Append a completed match, de-duped by id (writes are idempotent upserts). */
export const enqueueOutbox = (match: Match): Promise<void> =>
  changeOutbox((cur) => [...cur.filter((m) => m.id !== match.id), match]);

/**
 * Drop the whole queue. Called on sign-out: outbox entries carry NO user_id —
 * `matches.user_id` defaults from `auth.uid()` at insert time — so a match
 * queued by one account and flushed while another is signed in would be
 * written to the wrong user. The queue is only ever valid for the session that
 * filled it.
 */
export const clearOutbox = (): Promise<void> => changeOutbox(() => []);

/** After its upload, unless a newer copy (notes added since) was queued meanwhile. */
export const removeFromOutbox = (uploaded: Match): Promise<void> => {
  const key = JSON.stringify(uploaded);
  return changeOutbox((cur) =>
    cur.filter((m) => m.id !== uploaded.id || JSON.stringify(m) !== key),
  );
};
