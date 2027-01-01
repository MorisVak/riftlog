import { describe, expect, it } from 'vitest';
import { formatDeckText } from '../decks/formatText';
import { emptyDeckList, sectionTotals } from '../decks/sections';
import type { DeckList } from '../types/deck';
import {
  NO_CARD_FILTER,
  addCard,
  copiesById,
  keepBench,
  splitBench,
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
  groupBySet,
  mainRoom,
  moveCard,
  removeCard,
  roomFor,
  runesLikePower,
  sameDeck,
  setCardArt,
  sortByCost,
} from './build';
import { deckCodeFromList } from './deckFromCode';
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
const times = (n: number, list: DeckList, id: string, section: 'main' | 'sideboard' | 'bench' = 'main') =>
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
      filterCards(catalog.cards, { ...NO_CARD_FILTER, energy }, index).map((c) => c.energy);
    expect(new Set(energies([1, 3]))).toEqual(new Set([1, 3]));
  });

  it('finds words in the card text, only among cards that fit', () => {
    const find = (query: string) =>
      filterCards(buildCandidates('main', get('riven'), index), { ...NO_CARD_FILTER, query }, index).map((c) => c.name);
    expect(find('discard')).toEqual(['Traveling Merchant']); // not the Fury Raider
    expect(find('Discard draw')).toEqual(['Traveling Merchant']);
    expect(find('reaction')).toEqual(['Defy']);
    expect(find('fury')).toEqual([]); // a cost symbol isn't the word
    expect(find('riven')[0]).toBe('Riven - Shattered');
  });
});

describe('sets', () => {
  const set = (code: string, id: number | null) => ({ code, name: code, released_on: null, deck_code_set_id: id, status: 'released' as const });
  const cards = [
    card('c', 'Aa New', 'Unit', ['Calm'], { energy: 2 }),
    card('b', 'Bb Reprint', 'Unit', ['Calm'], { energy: 2 }),
    card('a', 'Cc Old', 'Unit', ['Calm'], { energy: 2 }),
    card('d', 'Dd Cheap', 'Unit', ['Calm'], { energy: 1 }),
    get('riven'),
  ];
  const own = buildCatalogIndex({
    version: 1,
    sets: [set('SFD', 3), set('PR', null), set('OGN', 0)],
    cards,
    printings: [
      printing('SFD-001', 'c', { set_code: 'SFD' }), printing('PR-001', 'c', { set_code: 'PR' }),
      printing('SFD-002', 'b', { set_code: 'SFD' }), printing('OGN-002', 'b'),
      printing('OGN-003', 'a'), printing('SFD-004', 'd', { set_code: 'SFD' }),
    ],
  });
  const fitting = buildCandidates('main', get('riven'), own);

  it('goes set by set, by energy within each', () => {
    expect(own.sets.map((s) => s.code)).toEqual(['OGN', 'SFD']);
    expect(fitting.map((c) => c.id)).toEqual(['b', 'a', 'd', 'c']);
    const refs = ['Aa New', 'Bb Reprint', 'Dd Cheap'].map((name) => ({ name, code: null, count: 1 }));
    expect(sortByCost(refs, own).map((r) => r.name)).toEqual(['Dd Cheap', 'Bb Reprint', 'Aa New']);
  });

  it('groups by set, reprints under the set that was asked for', () => {
    const ids = (only?: string[]) =>
      groupBySet(fitting, own, only).map((g) => [g.set?.code, g.cards.map((c) => c.id)]);
    expect(ids()).toEqual([['OGN', ['b', 'a']], ['SFD', ['d', 'c']]]);
    const sfd = filterCards(fitting, { ...NO_CARD_FILTER, sets: ['SFD'] }, own);
    expect(groupBySet(sfd, own, ['SFD']).map((g) => g.cards.map((c) => c.id))).toEqual([['d', 'c', 'b']]);
  });

  it('filters by set, a reprint counting for each', () => {
    const ids = (sets: string[]) => filterCards(fitting, { ...NO_CARD_FILTER, sets }, own).map((c) => c.id);
    expect(ids(['OGN'])).toEqual(['b', 'a']);
    expect(ids(['SFD'])).toEqual(['b', 'd', 'c']);
    expect(ids(['OGN', 'SFD'])).toEqual(['b', 'a', 'd', 'c']);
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

  it('stops at 40 cards, the champion\'s place kept free', () => {
    const filler = { name: 'Fury Raider', code: null, count: 38 };
    const list = { ...start(), main: [filler] };
    const full = times(3, list, 'defy');
    expect(sectionTotals(full).main).toBe(40);
    expect(roomFor(full, 'main', get('merchant'), index)).toBe(0);
    const side = times(1, full, 'merchant', 'sideboard');
    expect(moveCard(side, 'sideboard', 'main', get('merchant'), index)).toBe(side);
    expect(deckBuildIssues({ ...full, main: [{ ...filler, count: 40 }] }, index)).toContainEqual({ kind: 'main_size', count: 41 });
    expect(mainRoom({ ...list, champion: null })).toBe(1);
  });

  it('stops at three signature cards', () => {
    const list = { ...start(), main: [{ name: 'Blade of the Exile', code: null, count: 2 }, { name: 'Super Mega Rocket', code: null, count: 1 }] };
    expect(roomFor(list, 'main', get('blade'), index)).toBe(0);
    expect(roomFor(list, 'main', get('defy'), index)).toBe(3);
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
    list = moveCard(list, 'main', 'sideboard', get('merchant'), index);
    expect(list.sideboard).toEqual([{ name: 'Traveling Merchant', code: 'OGN-105a', count: 1 }]);
    expect(moveCard(list, 'sideboard', 'main', get('merchant'), index).main[0]?.count).toBe(2);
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

describe('bench', () => {
  const start = chooseChampion(chooseLegend(emptyDeckList(), get('riven'), index), get('rivenC'), index);

  it('counts toward the three copies, wherever they are', () => {
    let list = times(2, start, 'merchant', 'bench');
    list = times(3, list, 'merchant', 'main');
    expect(list.main[0]?.count).toBe(1);
    expect(copiesById(list, index).get('merchant')).toBe(3);
    // The champion is one of its card's three.
    expect(times(3, start, 'rivenC', 'bench').bench?.[0]?.count).toBe(2);
  });

  it('takes only cards that fit the legend', () => {
    expect(roomFor(start, 'bench', get('raider'), index)).toBe(0);
  });

  it('is no part of the deck: not its size, not what is saved', () => {
    const list = times(3, start, 'merchant', 'bench');
    expect(sectionTotals(list).main).toBe(1);
    const split = splitBench(list);
    expect('bench' in split.list).toBe(false);
    expect(split.bench).toEqual([{ name: 'Traveling Merchant', code: null, count: 3 }]);
    expect(splitBench(start).bench).toEqual([]);
  });

  it('is in no export', () => {
    const list = times(1, times(3, start, 'merchant', 'bench'), 'defy', 'main');
    const without = splitBench(list).list;
    expect(formatDeckText(list)).toBe(formatDeckText(without));
    expect(formatDeckText(list)).not.toContain('Merchant');
    expect(deckCodeFromList(list, index)).toEqual(deckCodeFromList(without, index));
  });

  it('moves copies both ways, and back is the same deck', () => {
    const list = times(1, start, 'merchant', 'main');
    const benched = moveCard(list, 'main', 'bench', get('merchant'), index);
    expect(benched.main).toEqual([]);
    expect(benched.bench?.[0]?.count).toBe(1);
    expect(sameDeck(benched, list)).toBe(false);
    expect(sameDeck(moveCard(benched, 'bench', 'main', get('merchant'), index), list)).toBe(true);
  });

  it('gives its copy to the champion slot', () => {
    const list = times(3, chooseLegend(emptyDeckList(), get('riven'), index), 'rivenC', 'bench');
    const next = chooseChampion(list, get('rivenC'), index);
    expect(next.bench?.[0]?.count).toBe(2);
    expect(copiesById(next, index).get('rivenC')).toBe(3);
  });

  it('stays with a replaced deck as far as it fits', () => {
    const list = times(2, start, 'merchant', 'main');
    const bench = [
      { name: 'Traveling Merchant', code: null, count: 3 },
      { name: 'Fury Raider', code: null, count: 1 },
      { name: 'Defy', code: null, count: 2 },
    ];
    expect(keepBench(list, bench, index).bench).toEqual([
      { name: 'Traveling Merchant', code: null, count: 1 },
      { name: 'Defy', code: null, count: 2 },
    ]);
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

  it('keeps a normal printing as the standard art, and offers the special print', () => {
    const set = (code: string, id: number, released_on: string) => ({ code, name: code, released_on, deck_code_set_id: id, status: 'released' as const });
    const own = buildCatalogIndex({
      version: 1,
      sets: [set('OGN', 0, '2025-10-31'), set('OGS', 1, '2025-10-31'), set('VEN', 5, '2026-07-31'), set('RAD', 6, '2026-10-23')],
      cards: [card('ahri', 'Ahri, Inquisitive', 'Unit', ['Mind']), card('lux', 'Lux, Crownguard', 'Unit', ['Mind']), card('fox', 'Ahri - Confident', 'Unit', ['Mind'])],
      printings: [
        printing('OGN-119', 'ahri'), printing('OGN-119a', 'ahri', { variant: 'a', alt_art: true }), printing('VEN-SP3', 'ahri', { set_code: 'VEN' }),
        printing('OGS-014', 'lux', { set_code: 'OGS' }), printing('VEN-SP6', 'lux', { set_code: 'VEN' }),
        printing('RAD-038', 'fox', { set_code: 'RAD' }), printing('RAD-SP1', 'fox', { set_code: 'RAD' }),
      ],
    });
    const arts = (id: string) => artOptions(own.cardById.get(id)!, own).map((o) => [o.printing.code, o.label]);
    expect(arts('ahri')).toEqual([['OGN-119', 'Standard'], ['OGN-119a', 'Alt art'], ['VEN-SP3', 'Special']]);
    expect(arts('lux')).toEqual([['OGS-014', 'Standard'], ['VEN-SP6', 'Special']]);
    expect(arts('fox')).toEqual([['RAD-038', 'Standard'], ['RAD-SP1', 'Special']]);
  });

  it('puts one art on every copy', () => {
    const list = { ...start(), main: [{ name: 'Riven, Shattered', code: null, count: 1 }, { name: 'Riven - Shattered', code: 'OGN-102', count: 1 }] };
    const next = setCardArt(list, get('rivenC'), 'X', index);
    expect(next.champion?.code).toBe('X');
    expect(next.main).toEqual([{ name: 'Riven, Shattered', code: 'X', count: 2 }]);
  });
});

describe('sortByCost', () => {
  it('sorts by cost whatever the type, unknown cards last, and leaves the list alone', () => {
    const refs = ['Zzz New', 'Riven - Furious', 'Aaa New', 'Defy', 'Riven - Shattered'].map((name) => ({ name, code: null, count: 1 }));
    const names = refs.map((r) => r.name);
    expect(sortByCost(refs, index).map((r) => r.name)).toEqual([
      'Defy', 'Riven - Shattered', 'Riven - Furious', 'Aaa New', 'Zzz New',
    ]);
    expect(refs.map((r) => r.name)).toEqual(names);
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
