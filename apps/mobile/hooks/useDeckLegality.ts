import { useMemo } from 'react';
import { bannedCardNames, type DeckList } from '@riftlog/core';
import { useCatalog } from '@/contexts/catalogContext';

/**
 * The banned cards in a deck (Riot's Standard list, from the catalog), each
 * once. Empty while there's no catalog yet: a deck isn't called illegal on a
 * guess.
 */
export function useBannedCards(list: DeckList | null | undefined): string[] {
  const { index } = useCatalog();
  return useMemo(() => (index && list ? bannedCardNames(list, index) : []), [index, list]);
}
