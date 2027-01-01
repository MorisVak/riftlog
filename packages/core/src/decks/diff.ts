import { normalizeCardName } from '../catalog/names';
import type { CardRef, DeckList } from '../types/deck';
import type { DeckSection } from './sections';

/**
 * One card whose count differs between two lists. `before` 0 = added,
 * `after` 0 = removed; otherwise the count changed.
 */
export type DeckCardChange = {
  name: string;
  before: number;
  after: number;
};

/** `bench` only comes up in the builder: saved versions have none. */
type DiffSection = DeckSection | 'unsorted' | 'bench';

export type DeckSectionDiff = {
  section: DiffSection;
  changes: DeckCardChange[];
};

/** Sections compared, in display order. */
const SECTIONS: readonly DiffSection[] = [
  'legend',
  'champion',
  'main',
  'battlefields',
  'runes',
  'sideboard',
  'unsorted',
  'bench',
];

const cardsOf = (list: DeckList, section: DiffSection): CardRef[] => {
  switch (section) {
    case 'unsorted':
    case 'bench':
      return list[section] ?? [];
    case 'legend':
      return [
        ...(list.legend ? [list.legend] : []),
        ...list.additionalLegends,
      ];
    case 'champion':
      return list.champion ? [list.champion] : [];
    default:
      return list[section];
  }
};

/**
 * How cards are matched across versions: by name (text imports carry no
 * codes), with the catalog's normalizer, so "Riven, The Exile" from a text
 * export and "Riven - The Exile" from the deckbuilder or a deck code are the
 * same card. Exported so a UI annotating a list with `diffDeckLists` output
 * matches the same way.
 */
export const deckCardKey = (name: string): string => normalizeCardName(name);

/** Totals per card, keeping the first spelling seen and first-seen order. */
const tally = (cards: readonly CardRef[]) => {
  const map = new Map<string, { name: string; count: number }>();
  for (const c of cards) {
    const k = deckCardKey(c.name);
    const cur = map.get(k);
    if (cur) cur.count += c.count;
    else map.set(k, { name: c.name, count: c.count });
  }
  return map;
};

/**
 * What changed from `before` to `after`, per section — the "before and after"
 * of a deck edit. Only sections with changes are returned (an empty array
 * means the lists are the same). Within a section, cards keep `after`'s order
 * (changed and added), with removed cards last in `before`'s order.
 */
export function diffDeckLists(
  before: DeckList,
  after: DeckList,
): DeckSectionDiff[] {
  const out: DeckSectionDiff[] = [];
  for (const section of SECTIONS) {
    const a = tally(cardsOf(before, section));
    const b = tally(cardsOf(after, section));
    const changes: DeckCardChange[] = [];
    for (const [k, card] of b) {
      const prev = a.get(k)?.count ?? 0;
      if (prev !== card.count) {
        changes.push({ name: card.name, before: prev, after: card.count });
      }
    }
    for (const [k, card] of a) {
      if (!b.has(k)) changes.push({ name: card.name, before: card.count, after: 0 });
    }
    if (changes.length > 0) out.push({ section, changes });
  }
  return out;
}
