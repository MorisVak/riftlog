import {
  DeckCodeError,
  decodeDeckCode,
  deckListFromCode,
  looksLikeDeckCode,
  parseDeckText,
  withPrintingsFrom,
  type CatalogIndex,
  type DeckList,
} from '@riftlog/core';

/** Why a deck code couldn't be read, in words. */
export const CODE_MESSAGES: Record<'no_catalog' | 'invalid' | 'newer_format', string> = {
  no_catalog:
    "The card catalog hasn't loaded yet, and it's needed to sort a deck code. Connect to the internet and try again.",
  invalid: "This doesn't look like a valid deck code. Copy it again from Piltover Archive.",
  newer_format:
    'This code comes from a newer Piltover Archive format. Update Riftlog to import it.',
};

export type ReadDeck = {
  list: DeckList | null;
  /** What stops it from being used, one line each. */
  problems: string[];
};

/**
 * A pasted deck, whichever way it was copied: a decklist as text or a deck
 * code. Text only names cards, so those also in `current` keep their art.
 */
export function readDeck(raw: string, index: CatalogIndex, current: DeckList): ReadDeck {
  const text = raw.trim();
  if (text === '') return { list: null, problems: [] };
  if (looksLikeDeckCode(text)) {
    try {
      return { list: deckListFromCode(decodeDeckCode(text), index), problems: [] };
    } catch (e) {
      return {
        list: null,
        problems: [CODE_MESSAGES[e instanceof DeckCodeError ? e.kind : 'invalid']],
      };
    }
  }
  const { list, diagnostics } = parseDeckText(raw);
  const lines = raw.split(/\r\n|\r|\n/);
  const unread = diagnostics.filter((d) => d.severity === 'error');
  const empty =
    !list.legend &&
    !list.champion &&
    [list.main, list.battlefields, list.runes, list.sideboard].every((s) => s.length === 0);
  if (empty) return { list: null, problems: ["This doesn't look like a decklist or a deck code."] };
  return {
    list: withPrintingsFrom(list, current),
    problems: unread.map((d) => {
      const line = d.line === null ? '' : (lines[d.line - 1]?.trim() ?? '');
      return line ? `Couldn't read “${line}”` : d.message;
    }),
  };
}
