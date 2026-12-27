import { describe, expect, it } from 'vitest';
import { emptyDeckList, sectionTotals } from '../decks/sections';
import type { DeckList } from '../types/deck';
import {
  NO_CARD_FILTER,
  addCard,
  artOptions,
  buildCandidates,
  championCandidates,
  changeRune,
  chooseChampion,
  chooseLegend,
  deckBuildIssues,
  dropOffLegend,
  deckStats,
  filterCards,
  moveCard,
  removeCard,
  roomFor,
  runesLikePower,
  sameDeck,
  setCardArt,
} from './build';
import { buildCatalogIndex, type Catalog, type CatalogCard, type CatalogPrinting } from './match';

const card = (id: string, name: string, type: string, domains: string[], extra: Partial<CatalogCard> = {}): CatalogCard => ({
  id, name, name_key: name.toLowerCase().replace(' - ', ', '), type, supertype: null, domains, energy: null,
  might: null, power: null, tags: [], current_text: '', status: 'released', ...extra,
});
const printing = (code: string, card_id: string, extra: Partial<CatalogPrinting> = {}): CatalogPrinting => ({
  code, card_id, set_code: 'OGN', variant: '', alt_art: false, overnumbered: false, signed: false, promo: false,
  image_url: null, storage_path: `cards/${code}.webp`, orientation: 'portrait', artist: null, rarity: null,
  status: 'released', ...extra,
});

const cards = [
  card('riven', 'Riven - The Exile', 'Legend', ['Calm', 'Chaos'], { tags: ['Riven'] }),
  card('jinx', 'Jinx - Loose Cannon', 'Legend', ['Fury', 'Chaos'], { tags: ['Jinx'] }),
  card('rivenC', 'Riven - Shattered', 'Unit', ['Calm'], { supertype: 'Champion', tags: ['Riven'], energy: 3, might: 3, power: 1 }),
  card('rivenF', 'Riven - Furious', 'Unit', ['Fury'], { supertype: 'Champion', tags: ['Riven'], energy: 4 }),
  card('yasuo', 'Yasuo - Windrider', 'Unit', ['Chaos'], { supertype: 'Champion', tags: ['Yasuo'], energy: 5, might: 5 }),
  card('merchant', 'Traveling Merchant', 'Unit', ['Chaos'], { energy: 2, might: 2, current_text: 'When I move, discard 1, then draw 1.' }),
  card('raider', 'Fury Raider', 'Unit', ['Fury'], { energy: 2, current_text: 'As you play me, discard 1.' }),
  card('defy', 'Defy', 'Spell', ['Calm'], { energy: 1, power: 2, current_text: '[Reaction] Counter a spell costing :rb_rune_fury:.' }),
  card('hush', 'Hush', 'Spell', ['Colorless'], { energy: 1 }),
  card('blade', 'Blade of the Exile', 'Gear', ['Calm', 'Chaos'], { supertype: 'Signature', tags: ['Riven'], energy: 3, power: 1 }),
  card('zap', 'Super Mega Rocket', 'Spell', ['Chaos'], { supertype: 'Signature', tags: ['Jinx'], energy: 3 }),
  card('buff', 'Buff', 'Unit', ['Calm'], { supertype: 'Token' }),
  card('bf1', 'Shadow Temple', 'Battlefield', []),
  card('bf2', 'Void Gate', 'Battlefield', []),
  card('calm', 'Calm Rune', 'Rune', ['Calm']),
  card('chaos', 'Chaos Rune', 'Rune', ['Chaos']),
  card('fury', 'Fury Rune', 'Rune', ['Fury']),
];
const catalog: Catalog = {
  version: 1,
  sets: [],
  cards,
  printings: [
    ...cards.map((c, i) => printing(`OGN-${100 + i}`, c.id)),
    printing('OGN-900', 'riven', { overnumbered: true }),
    printing('OGN-900*', 'riven', { variant: '*', signed: true, overnumbered: true }),
    printing('SFD-050', 'riven', { set_code: 'SFD' }), // a plain reprint: looks the same
    printing('OGN-105a', 'merchant', { variant: 'a', alt_art: true }),
  ],
  bans: [],
};
const index = buildCatalogIndex(catalog, '2026-12-27');
const get = (id: string) => index.cardById.get(id)!;
const start = (): DeckList => chooseChampion(chooseLegend(emptyDeckList(), get('riven'), index), get('rivenC'), index);
const times = (n: number, list: DeckList, id: string, section: 'main' | 'sideboard' = 'main') =>
  Array.from({ length: n }).reduce<DeckList>((l) => addCard(l, section, get(id), index), list);

describe('what fits', () => {
  it('offers cards of the legend’s domains, its own signatures and neutral cards', () => {
    expect(buildCandidates('main', get('riven'), index).map((c) => c.id).sort()).toEqual(
      ['blade', 'defy', 'hush', 'merchant', 'rivenC', 'yasuo'],
    );
    expect(championCandidates(get('riven'), index).map((c) => c.id)).toEqual(['rivenC']);
  });

  it('filters by several energy costs at once', () => {
    const energies = (energy: number[]) =>
      filterCards(catalog.cards, { ...NO_CARD_FILTER, energy }).map((c) => c.energy);
    expect(new Set(energies([1, 3]))).toEqual(new Set([1, 3]));
  });

  it('finds words in the card text, only among cards that fit', () => {
    const find = (query: string) =>
      filterCards(buildCandidates('main', get('riven'), index), { ...NO_CARD_FILTER, query }).map((c) => c.name);
    expect(find('discard')).toEqual(['Traveling Merchant']); // not the Fury Raider
    expect(find('Discard draw')).toEqual(['Traveling Merchant']);
    expect(find('reaction')).toEqual(['Defy']);
    expect(find('fury')).toEqual([]); // a cost symbol isn't the word
    expect(find('riven')[0]).toBe('Riven - Shattered');
  });
});

describe('editing', () => {
  it('starts with six runes of each domain and one champion', () => {
    const list = start();
    expect(list.runes.map((r) => [r.name, r.count])).toEqual([['Calm Rune', 6], ['Chaos Rune', 6]]);
    expect(sectionTotals(list).main).toBe(1);
  });

  it('stops at three copies, champion and sideboard included', () => {
    let list = times(5, start(), 'rivenC');
    expect(sectionTotals(list).main).toBe(3);
    expect(roomFor(list, 'sideboard', get('rivenC'), index)).toBe(0);
    list = removeCard(list, 'main', get('rivenC'), index);
    expect(sectionTotals(times(2, list, 'rivenC', 'sideboard')).sideboard).toBe(1);
  });

  it('knows a deck is back to what it was', () => {
    const list = times(1, times(2, start(), 'defy'), 'merchant');
    const gone = removeCard(removeCard(list, 'main', get('defy'), index), 'main', get('defy'), index);
    expect(sameDeck(gone, list)).toBe(false);
    expect(sameDeck(times(2, gone, 'defy'), list)).toBe(true); // other order
    expect(sameDeck(setCardArt(list, get('merchant'), 'OGN-105a', index), list)).toBe(false);
  });

  it('takes one of each battlefield', () => {
    const one = addCard(start(), 'battlefields', get('bf1'), index);
    expect(addCard(one, 'battlefields', get('bf1'), index)).toBe(one);
  });

  it('moves a copy with its printing', () => {
    let list = setCardArt(times(2, start(), 'merchant'), get('merchant'), 'OGN-105a', index);
    list = moveCard(list, 'main', get('merchant'), index);
    expect(list.sideboard).toEqual([{ name: 'Traveling Merchant', code: 'OGN-105a', count: 1 }]);
    expect(moveCard(list, 'sideboard', get('merchant'), index).main[0]?.count).toBe(2);
  });

  it('keeps a full rune deck full while shifting it', () => {
    const list = changeRune(start(), get('chaos'), 1, index);
    expect(list.runes.map((r) => r.count)).toEqual([5, 7]);
  });

  it('swaps the champion with a copy from the main deck', () => {
    const jinx = chooseLegend(times(1, start(), 'yasuo'), get('jinx'), index);
    expect(jinx.champion).toBeNull(); // Riven can't lead Jinx's deck
    expect(jinx.runes.map((r) => r.name)).toEqual(['Fury Rune', 'Chaos Rune']);
    const both = { ...start(), champion: { name: 'Riven - Furious', code: null, count: 1 }, main: [{ name: 'Riven - Shattered', code: 'OGN-102', count: 2 }] };
    const next = chooseChampion(both, get('rivenC'), index);
    expect(next.main.map((r) => [r.name, r.count])).toEqual([['Riven - Furious', 1], ['Riven - Shattered', 1]]);
  });

  it('names what no longer fits after a new legend', () => {
    const list = chooseLegend(times(1, times(2, start(), 'defy'), 'blade'), get('jinx'), index);
    expect(deckBuildIssues(list, index)).toEqual([{ kind: 'off_legend', names: ['Defy', 'Blade of the Exile'] }]);
    const cleaned = dropOffLegend(list, index);
    expect(deckBuildIssues(cleaned, index)).toEqual([]);
    expect(cleaned.main.map((c) => c.name)).not.toContain('Defy');
    expect(dropOffLegend(cleaned, index)).toBe(cleaned);
    expect(addCard(list, 'main', get('defy'), index)).toBe(list); // no more of them either
    expect(buildCandidates('main', null, index)).toEqual([]);
  });
});

describe('art', () => {
  it('lists every art of its own, the standard one first', () => {
    expect(artOptions(get('riven'), index).map((o) => [o.code, o.label])).toEqual([
      [null, 'Standard'],
      ['OGN-900', 'Overnumbered'],
      ['OGN-900*', 'Signed'],
    ]);
    expect(artOptions(get('defy'), index)).toHaveLength(1);
  });

  it('puts one art on every copy', () => {
    const list = { ...start(), main: [{ name: 'Riven, Shattered', code: null, count: 1 }, { name: 'Riven - Shattered', code: 'OGN-102', count: 1 }] };
    const next = setCardArt(list, get('rivenC'), 'X', index);
    expect(next.champion?.code).toBe('X');
    expect(next.main).toEqual([{ name: 'Riven, Shattered', code: 'X', count: 2 }]);
  });
});

describe('stats', () => {
  const list = times(3, times(2, times(1, start(), 'blade'), 'defy'), 'merchant');
  const stats = deckStats(list, index);

  it('counts the chosen champion in', () => {
    expect(stats.cards).toBe(7);
    expect(stats.types).toEqual({ Unit: 4, Spell: 2, Gear: 1 });
    expect(stats.curve.map((c) => c.total)).toEqual([0, 2, 3, 2, 0, 0, 0, 0]);
    expect(stats.averageMight).toBe(9 / 4);
    expect(stats.might).toEqual([0, 0, 3, 1]);
    expect(stats.keywords).toEqual([{ word: 'Reaction', cards: 2 }]);
  });

  it('sets power against runes, per domain', () => {
    expect(stats.domains).toEqual([
      { domain: 'calm', cards: 3, power: 5, runes: 6 },
      { domain: 'chaos', cards: 3, power: 0, runes: 6 },
      { domain: 'both', cards: 1, power: 1, runes: null },
    ]);
    const split = runesLikePower(list, index);
    expect(split.runes.map((r) => r.count)).toEqual([11, 1]);
    expect(runesLikePower(split, index)).toBe(split); // nothing left to do
    // A card of another domain doesn't get in the way.
    const stray = { ...list, main: [...list.main, { name: 'Fury Raider', code: null, count: 1 }] };
    expect(runesLikePower(stray, index).runes.map((r) => r.count)).toEqual([11, 1]);
  });
});
