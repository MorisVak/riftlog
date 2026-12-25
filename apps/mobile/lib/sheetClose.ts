/**
 * How long to wait after closing a modal route before the stack changes again.
 *
 * Opening a screen (or swapping the stack) while a sheet is still sliding away
 * can leave the native stack stuck on newer iOS versions: the screen shows but
 * takes no touches until the app is killed. iOS gives no reliable "sheet is
 * gone" event for a route that's already popped, so wait out its animation
 * (about 0.5 s) with some room.
 */
export const SHEET_CLOSE_MS = 700;

/** After sign-in two sheets can close in a row (code entry, then login). */
export const LOGIN_CLOSE_MS = 1200;
