import { DEMO, demoMatches } from './demo';
import { historyMark } from './historyMark';
import { fetchHistoryPage, type MatchListRow } from './matchPersistence';

/** The newest matches, read on every visit and shown first. */
export const FIRST_PAGE = 30;
/** Older ones, per request (the server returns at most 1000 rows). */
const PAGE = 500;
/** Changes from another device show up after this at the latest. */
const FULL_EVERY_MS = 10 * 60_000;

/** When everything was last read, and the decks as they were then. */
let full = { at: 0, mark: -1 };

const newestFirst = (a: MatchListRow, b: MatchListRow) => b.ended_at.localeCompare(a.ended_at);

/**
 * Your matches, newest first. The first read shows the newest page at once
 * (`onFirst`) and fetches the rest behind it: search, filters and the count
 * need every match. Later visits read only the newest page and keep the older
 * rows, unless the server's count says something else changed.
 */
export async function loadMatchHistory(
  have: MatchListRow[] | null,
  onFirst: (rows: MatchListRow[]) => void,
): Promise<MatchListRow[]> {
  if (DEMO) return demoMatches();
  const mark = historyMark();
  const at = Date.now();
  const { rows: first, count } = await fetchHistoryPage(0, FIRST_PAGE);
  const last = first[first.length - 1];
  if (!last || count <= first.length) return first;

  const seen = new Set(first.map((m) => m.id));
  if (have && full.mark === mark && at - full.at < FULL_EVERY_MS) {
    const older = have.filter((m) => !seen.has(m.id) && m.ended_at <= last.ended_at);
    if (first.length + older.length === count) return [...first, ...older];
  }

  if (!have) onFirst(first);
  const starts: number[] = [];
  for (let from = first.length; from < count; from += PAGE) starts.push(from);
  const pages = await Promise.all(starts.map((from) => fetchHistoryPage(from, PAGE)));
  // By id: a match saved or deleted meanwhile shifts the pages.
  const all = new Map(first.map((m) => [m.id, m]));
  for (const page of pages) for (const m of page.rows) all.set(m.id, m);
  full = { at, mark };
  return [...all.values()].sort(newestFirst);
}
