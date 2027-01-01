/**
 * Match mode's room codes: six characters, none of them easy to mix up (no I,
 * O, 0 or 1; the server makes them). The QR code is a link to riftlog.net with
 * the code after the `#`, so it also works in the phone's own camera and the
 * code never reaches a server log.
 */
const CODE = /^[A-HJ-NP-Z2-9]{6}$/;
export const ROOM_CODE_LENGTH = 6;
const ROOM_LINK = 'https://www.riftlog.net/join#';

/** As typed ("k7m-4qx") → what can be in a code, upper case, at most six. */
export const cleanRoomCode = (text: string): string =>
  text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH);

export const isRoomCode = (code: string): boolean => CODE.test(code);

/** "K7M4QX" → "K7M 4QX", easier to read out. */
export const formatRoomCode = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`;

export const roomLink = (code: string): string => `${ROOM_LINK}${code}`;

/** The code in a scanned QR code, or null if it isn't one of ours. */
export function roomCodeFromScan(text: string): string | null {
  const match = /^https:\/\/(?:www\.)?riftlog\.net\/join#([A-Za-z0-9]{6})$/.exec(text.trim());
  const code = match?.[1]?.toUpperCase();
  return code && isRoomCode(code) ? code : null;
}
