/**
 * Banned cards. A deck with any card on Riot's Standard ban list — in any
 * section, the sideboard and additional legends included — is illegal.
 * Bans come from the catalog (`card_bans`), so a new ban wave needs no app
 * update. Card counts are not legality: they stay warnings (see `sections`).
 */
import type { CardRef, DeckList } from '../types/deck';
import { matchCard, type CardMatch, type CatalogIndex } from './match';

/** Whether a matched card is banned. An unknown card can't be. */
export const isBannedMatch = (match: CardMatch, index: CatalogIndex): boolean =>
  match.kind !== 'unknown' && index.bannedCardIds.has(match.card.id);

const allCards = (list: DeckList): CardRef[] => [
  ...(list.legend ? [list.legend] : []),
  ...(list.champion ? [list.champion] : []),
  ...list.main,
  ...list.battlefields,
  ...list.runes,
  ...list.sideboard,
  ...list.additionalLegends,
  ...(list.unsorted ?? []),
];

/**
 * The banned cards in a deck, by their catalog name, each once (a card in
 * both the main deck and the sideboard counts once), in list order.
 */
export function bannedCardNames(list: DeckList, index: CatalogIndex): string[] {
  const names = new Map<string, string>();
  for (const card of allCards(list)) {
    const match = matchCard(card, index);
    if (match.kind !== 'unknown' && isBannedMatch(match, index)) {
      names.set(match.card.id, match.card.name);
    }
  }
  return [...names.values()];
}

/** Whether a deck holds a banned card. */
export const isDeckIllegal = (list: DeckList, index: CatalogIndex): boolean =>
  bannedCardNames(list, index).length > 0;
