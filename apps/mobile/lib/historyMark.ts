/**
 * Goes up when a deck changes on this device. Match rows show their deck's
 * name and art, so older matches then have to be read again too, not just the
 * newest ones (`lib/matchHistory.ts`).
 */
let mark = 0;
export const historyMark = () => mark;
export const markHistoryStale = () => {
  mark += 1;
};
