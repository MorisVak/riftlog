import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';
import { parseRatingAsks, RATING_MIN_MATCHES, ratingDue } from '@riftlog/core';
import { DEMO } from './demo';
import { countMatches } from './matchPersistence';

/**
 * The store's own star window, after a won match is saved and left with Done.
 * When is decided in core (`ratingDue`); whether it really shows, by the
 * system. One device-local key, like `lib/introPrefs.ts`.
 */

const KEY = 'riftlog.ratingAsks';
/** Let the match-complete screen go first. */
const DELAY_MS = 900;

/** Never throws: a rating must not get in anyone's way. */
export async function maybeAskForRating(isIdle: () => boolean): Promise<void> {
  if (DEMO) return;
  try {
    const asks = parseRatingAsks(await AsyncStorage.getItem(KEY));
    if (!ratingDue(asks, Date.now())) return;
    if (!(await StoreReview.isAvailableAsync())) return;
    if ((await countMatches()) < RATING_MIN_MATCHES) return;
    await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
    // A new match may have started meanwhile: never over a game.
    if (!isIdle()) return;
    await AsyncStorage.setItem(
      KEY,
      JSON.stringify({ count: asks.count + 1, lastAt: Date.now() }),
    );
    await StoreReview.requestReview();
  } catch (e) {
    if (__DEV__) console.warn('[rating] asking failed:', e);
  }
}
