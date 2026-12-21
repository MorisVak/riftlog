/**
 * Neeko - Blending In: "If Neeko is in your deck, choose 3 different legends
 * in addition to your starting legend. (Different means none match names.)"
 * Those are the deck's `additionalLegends` — deck codes carry them; text
 * exports list them as extra lines under "Legend:".
 *
 * By name, so it works without the catalog (the text parser uses it too).
 */
import type { CardRef, DeckList } from '../types/deck';
import { normalizeCardName } from '../catalog/names';

export const NEEKO_NAME_KEY = 'neeko, blending in';
/** How many legends Neeko adds. */
export const NEEKO_LEGENDS = 3;

const isNeeko = (card: CardRef | null): boolean =>
  card !== null && normalizeCardName(card.name) === NEEKO_NAME_KEY;

/** Neeko in the deck itself: the chosen champion or the main deck. */
export const playsNeeko = (list: Pick<DeckList, 'champion' | 'main'>): boolean =>
  isNeeko(list.champion) || list.main.some(isNeeko);

/** Neeko only in the sideboard: extra legends are allowed, not required. */
const sidesNeeko = (list: Pick<DeckList, 'sideboard'>): boolean => list.sideboard.some(isNeeko);

export type LegendRuleIssue =
  /** Neeko is in the deck, but not exactly three additional legends. */
  | { kind: 'neeko_needs_legends'; chosen: number }
  /** Additional legends, but no Neeko to bring them. */
  | { kind: 'legends_without_neeko' }
  /** Two of the legends (starting one included) share a name. */
  | { kind: 'legends_repeat' };

/** What's wrong with a deck's additional legends, if anything. */
export function legendRuleIssue(list: DeckList): LegendRuleIssue | null {
  const chosen = list.additionalLegends.reduce((n, c) => n + c.count, 0);
  const inDeck = playsNeeko(list);
  if (chosen > 0 && !inDeck && !sidesNeeko(list)) return { kind: 'legends_without_neeko' };
  if ((inDeck || chosen > 0) && chosen !== NEEKO_LEGENDS) {
    return { kind: 'neeko_needs_legends', chosen };
  }
  const names = [list.legend, ...list.additionalLegends]
    .filter((c): c is CardRef => c !== null)
    .flatMap((c) => Array<string>(c.count).fill(normalizeCardName(c.name)));
  if (new Set(names).size !== names.length) return { kind: 'legends_repeat' };
  return null;
}
