import type { Match } from '@riftlog/core';
import { saveCompletedMatch } from './matchPersistence';
import { matchHistoryCache } from './sessionCache';
import { enqueueOutbox, getOutbox, removeFromOutbox } from './localStore';

/**
 * Offline-tolerant write + flush. Postgres is the source of truth; the outbox is
 * just a retry buffer for completed matches that aren't uploaded yet.
 */

/**
 * Keep a settled match: into the outbox FIRST, then upload in the background.
 * On a very slow connection an upload can hang for a long time; closing the
 * app meanwhile must not lose the match. Resolves once it's safe on the device.
 */
export async function syncCompletedMatch(match: Match): Promise<void> {
  try {
    await enqueueOutbox(match);
  } catch {
    // The device can't store it (full?): the upload is all that's left.
    await saveCompletedMatch(match).catch(() => {});
    void matchHistoryCache.refresh();
    return;
  }
  void flushOutbox();
}

/**
 * Postgres refused the row itself (SQLSTATE class 22, bad data, or 23, a broken
 * constraint). Retrying at once won't help, and neither is it the connection.
 */
const isRefused = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && /^2[23]/.test(String(e.code));

// A single flush at a time — reconnect, foreground, and a new match can all ask
// near-simultaneously. One asked for meanwhile runs right after.
let flushing: Promise<void> | null = null;
let again = false;

/**
 * Upload every queued match, removing each from the outbox on confirmed upload.
 * Idempotent (writes are upserts by id). Stops on a connection failure so we
 * don't spin while offline; the next trigger retries. A match the server
 * refuses stays queued but doesn't hold up the others. Safe to call freely.
 */
export function flushOutbox(): Promise<void> {
  if (flushing) {
    again = true;
    return flushing;
  }
  flushing = (async () => {
    let saved = 0;
    do {
      again = false;
      for (const match of await getOutbox()) {
        try {
          await saveCompletedMatch(match);
          await removeFromOutbox(match);
          saved += 1;
        } catch (e) {
          if (!isRefused(e)) break;
        }
      }
    } while (again);
    // History and Home show the new matches.
    if (saved > 0) void matchHistoryCache.refresh();
  })()
    .catch(() => {})
    .finally(() => {
      flushing = null;
    });
  return flushing;
}
